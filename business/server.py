"""Local only HTTP application. Bind loopback; require TLS/review before any public deployment."""
import argparse,hashlib,json,mimetypes,os,re,threading,time
from datetime import datetime
from zoneinfo import ZoneInfo
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs,urlsplit
from .db import migrate,connect
from . import service,auth,catalog,access,analytics,qr,content,backup
ROOT=Path(__file__).resolve().parent
class RateLimitError(Exception):pass

class Handler(BaseHTTPRequestHandler):
    server_version='MientrasTantoBusiness/0.3'
    def _headers(self,status=200,kind='application/json; charset=utf-8',length=0,cookie=None,cache=None,etag=None):
        self.send_response(status);self.send_header('Content-Type',kind);self.send_header('Content-Length',str(length))
        self.send_header('Cache-Control',cache or 'no-store');self.send_header('X-Content-Type-Options','nosniff')
        if etag:self.send_header('ETag',etag)
        self.send_header('Referrer-Policy','no-referrer');self.send_header('X-Frame-Options','DENY')
        self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'")
        if cookie:self.send_header('Set-Cookie',cookie)
        self.end_headers()
    def send_data(self,value,status=200,cookie=None):
        data=json.dumps(value,ensure_ascii=False,default=str).encode();self._headers(status,length=len(data),cookie=cookie);self.wfile.write(data)
    def send_bytes(self,data,kind,status=200,cache=None,etag=None):
        if etag and self.headers.get('If-None-Match')==etag:
            self._headers(304,kind,0,cache=cache,etag=etag);return
        self._headers(status,kind,len(data),cache=cache,etag=etag);self.wfile.write(data)
    def read_json(self):
        if self.headers.get('Content-Type','').split(';')[0].strip().lower()!='application/json':raise ValueError('JSON content type required')
        size=int(self.headers.get('Content-Length','0'))
        if size<=0 or size>16384:raise ValueError('Invalid request size')
        value=json.loads(self.rfile.read(size))
        if not isinstance(value,dict):raise ValueError('Object expected')
        return value
    def token(self):
        cookie=SimpleCookie();cookie.load(self.headers.get('Cookie',''))
        return cookie['mt_admin'].value if 'mt_admin' in cookie else None
    def play_token(self,sid):
        cookie=SimpleCookie();cookie.load(self.headers.get('Cookie',''))
        key='mt_play_'+sid
        return cookie[key].value if key in cookie else None
    def play_cookie(self,sid,token):
        secure='; Secure' if self.server.secure_mode else ''
        return f'mt_play_{sid}={token}; HttpOnly; SameSite=Strict; Path=/play/{sid}/; Max-Age=7200{secure}'
    def user(self,write=False,admin=False,restaurant_id=None):
        user=auth.session(self.server.db_path,self.token(),self.server.clock())
        if admin and user['role']!='admin':raise PermissionError('Administrator required')
        if restaurant_id and user['role']!='admin' and user['restaurant_id']!=restaurant_id:raise PermissionError('Restaurant access denied')
        if write and self.headers.get('X-CSRF')!=user['csrf']:raise PermissionError('CSRF token required')
        return user
    def origin_check(self):
        origin=self.headers.get('Origin')
        if origin and origin!=self.server.public_origin:raise PermissionError('Cross-origin write denied')
    def date_filters(self,qs):
        try:return (float(qs['since'][0]) if 'since' in qs else None,float(qs['until'][0]) if 'until' in qs else None)
        except (ValueError,OverflowError):raise ValueError('Invalid date filter') from None
    def page(self,qs,default=50):
        try:limit=int(qs.get('limit',[default])[0]);offset=int(qs.get('offset',[0])[0])
        except ValueError:raise ValueError('Invalid page') from None
        if not 1<=limit<=200 or not 0<=offset<=1000000:raise ValueError('Invalid page')
        return limit,offset
    def route(self,method):
        parsed=urlsplit(self.path);path=parsed.path;parts=[x for x in path.split('/') if x]
        qs=parse_qs(parsed.query);now=self.server.clock()
        if len(parts)>=3 and parts[0]=='play':
            sid=parts[1];token=self.play_token(sid)
            session=access.resume(self.server.db_path,sid,token,now,renew=(len(parts)==3 and parts[2] in {'context','events'}))
            if not session['contentHash']:raise PermissionError('No protected content')
            if len(parts)==3 and parts[2]=='context' and method=='GET':return self.send_data(session)
            if len(parts)==3 and parts[2]=='events' and method=='POST':
                events=self.read_json().get('events')
                count=analytics.record(self.server.db_path,session['restaurantId'],sid,hashlib.sha256(token.encode()).hexdigest(),events,now)
                return self.send_data({'accepted':count,'acknowledgedIds':[e['id'] for e in events]})
            if method!='GET':raise ValueError('Invalid content route')
            data,kind=content.asset(self.server.db_path,session['contentHash'],'/'.join(parts[2:]))
            etag='"'+session['contentHash']+'-'+hashlib.sha256('/'.join(parts[2:]).encode()).hexdigest()[:16]+'"'
            return self.send_bytes(data,kind,cache='private, max-age=0, must-revalidate',etag=etag)
        if method=='GET' and path in {'/admin','/admin/','/'}:return self.file('static/admin.html')
        if method=='GET' and path.startswith('/static/'):
            if path not in {'/static/admin.js','/static/client.js','/static/session-store.mjs','/static/style.css','/static/engine-adapter.js'}:raise ValueError('Unknown asset')
            return self.file(path[1:])
        if method=='GET' and len(parts)==2 and parts[0]=='r':
            service.by_slug(self.server.db_path,parts[1]);return self.file('static/client.html')
        if method=='POST' and path=='/api/login':
            body=self.read_json();key='login:'+str(body.get('email','')).lower()[:254]+':'+self.server.client_ip(self)
            self.server.limit(key,5,900,now,record=False)
            try:u=auth.login(self.server.db_path,body.get('email'),body.get('password'),now)
            except PermissionError:
                self.server.limit(key,5,900,now,record=True);raise
            self.server.clear_limit(key)
            secure='; Secure' if self.server.secure_mode else ''
            cookie=f"mt_admin={u.pop('token')}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800{secure}"
            return self.send_data(u,cookie=cookie)
        if method=='GET' and path=='/api/me':
            u=self.user();return self.send_data({'id':u['id'],'email':u['email'],'role':u['role'],'restaurantId':u['restaurant_id'],'csrf':u['csrf']})
        if method=='POST' and path=='/api/logout':
            self.user(write=True);auth.logout(self.server.db_path,self.token());return self.send_data({'ok':True},cookie='mt_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0')
        if len(parts)>=3 and parts[:2]==['api','public']:
            slug=parts[2];r=service.by_slug(self.server.db_path,slug);state=service.status(r,now)
            if len(parts)==3 and method=='GET':
                games=catalog.eligible(self.server.db_path,r['id'],now,rotation=False,require_package=self.server.secure_mode) if state in {'active','grace'} else []
                featured=catalog.eligible(self.server.db_path,r['id'],now,require_package=self.server.secure_mode) if games else []
                return self.send_data({'name':r['name'],'status':state,'games':games,'featuredIds':[g['id'] for g in featured]})
            if len(parts)==4 and parts[3]=='sessions' and method=='POST':
                session=access.start(self.server.db_path,slug,self.read_json().get('gameId'),now,require_package=self.server.secure_mode)
                return self.send_data(session,201,cookie=self.play_cookie(session['sessionId'],session['token']))
            if len(parts)==4 and parts[3]=='roulette' and method=='POST':
                filters=self.read_json();allowed={'category','players','max_minutes'}
                if set(filters)-allowed:raise ValueError('Invalid filters')
                game=catalog.roulette(self.server.db_path,r['id'],now,require_package=self.server.secure_mode,**filters);return self.send_data({'gameId':game['id'],'title':game['title']})
        if len(parts)>=3 and parts[:2]==['api','sessions']:
            sid=parts[2];token=self.headers.get('Authorization','').removeprefix('Bearer ')
            session=access.resume(self.server.db_path,sid,token,now)
            if len(parts)==3 and method=='GET':return self.send_data(session,cookie=self.play_cookie(sid,token))
            if len(parts)==4 and parts[3]=='events' and method=='POST':
                events=self.read_json().get('events')
                count=analytics.record(self.server.db_path,session['restaurantId'],sid,hashlib.sha256(token.encode()).hexdigest(),events,now)
                return self.send_data({'accepted':count,'acknowledgedIds':[e['id'] for e in events]})
        if len(parts)>=2 and parts[:2]==['api','admin']:
            if path=='/api/admin/alerts' and method=='GET':
                self.user(admin=True);limit,offset=self.page(qs,25);return self.send_data(service.alerts(self.server.db_path,min(limit,100),offset))
            if path=='/api/admin/overview' and method=='GET':
                self.user();filter=qs.get('status',[''])[0];query=qs.get('q',[''])[0];limit,offset=self.page(qs)
                if self.user()['role']=='owner':
                    r=service.get_restaurant(self.server.db_path,self.user()['restaurant_id'])
                    return self.send_data({'restaurants':[{**r,'status':service.status(r,now)}],'totals':{service.status(r,now):1},'alerts':[],'exceptions':0})
                return self.send_data(service.overview(self.server.db_path,now,query,filter,limit,offset,self.server.get_overview_snapshot(now)))
            if path=='/api/admin/restaurants' and method=='POST':
                u=self.user(write=True,admin=True);body=self.read_json();return self.send_data(service.create_restaurant(self.server.db_path,body.get('name'),u['id'],now,body.get('contactEmail'),self.server.public_base,body.get('graceDays',3),body.get('reminderDays',5)),201)
            if path=='/api/admin/bulk' and method=='POST':
                u=self.user(write=True,admin=True);body=self.read_json();return self.send_data({'changed':service.bulk_action(self.server.db_path,body.get('ids'),body.get('action'),u['id'],now)})
            if path=='/api/admin/games' and method=='POST':
                u=self.user(write=True,admin=True);return self.send_data({'id':catalog.create_game(self.server.db_path,self.read_json(),u['id'],now)},201)
            if path=='/api/admin/releases' and method=='POST':
                u=self.user(write=True,admin=True);b=self.read_json()
                if self.server.secure_mode and not b.get('contentHash'):raise ValueError('Immutable content package required')
                return self.send_data({'id':catalog.release(self.server.db_path,b['gameId'],b['version'],b.get('contentUrl'),b['startsAt'],u['id'],now,content_hash=b.get('contentHash'))},201)
            if path=='/api/admin/releases' and method=='GET':
                self.user(admin=True);limit,offset=self.page(qs);return self.send_data(catalog.releases(self.server.db_path,min(limit,100),offset))
            if len(parts)==4 and parts[2]=='releases' and method=='POST' and parts[3]:
                u=self.user(write=True,admin=True);catalog.rollback(self.server.db_path,parts[3],u['id'],now);return self.send_data({'ok':True})
            if path=='/api/admin/stats' and method=='GET':
                u=self.user();since,until=self.date_filters(qs);return self.send_data(analytics.stats(self.server.db_path,u['restaurant_id'] if u['role']=='owner' else None,since,until,now))
            if len(parts)>=4 and parts[2]=='restaurants':
                id=parts[3];u=self.user(restaurant_id=id,write=method!='GET',admin=method!='GET');
                if len(parts)==4 and method=='GET':
                    r=service.get_restaurant(self.server.db_path,id)
                    limit,offset=self.page(qs);return self.send_data({**r,'status':service.status(r,now),'history':service.history(self.server.db_path,id,min(limit,100),offset)})
                if len(parts)==4 and method=='PATCH':return self.send_data(service.update_restaurant(self.server.db_path,id,self.read_json(),u['id'],now))
                if len(parts)==5 and parts[4] in {'qr.svg','qr.png'} and method=='GET':
                    slug=service.get_restaurant(self.server.db_path,id)['slug'];url=service.public_url(self.server.public_base,slug)
                    data=qr.svg(url) if parts[4]=='qr.svg' else qr.png(url)
                    return self.send_bytes(data,'image/svg+xml' if parts[4]=='qr.svg' else 'image/png')
                if len(parts)==5 and parts[4]=='payments' and method=='POST':
                    b=self.read_json();return self.send_data(service.record_payment(self.server.db_path,id,b.get('reference'),b.get('method'),u['id'],now,b.get('amount'),b.get('currency')),201)
                if len(parts)==7 and parts[4]=='payments' and parts[6]=='reverse' and method=='POST':
                    b=self.read_json();return self.send_data(service.reverse_latest_payment(self.server.db_path,id,parts[5],b.get('reason'),u['id'],now))
                if len(parts)==5 and parts[4]=='actions' and method=='POST':
                    b=self.read_json();return self.send_data(service.action(self.server.db_path,id,b.get('action'),u['id'],now))
                if len(parts)==5 and parts[4]=='preferences' and method=='POST':
                    b=self.read_json();catalog.set_game_enabled(self.server.db_path,id,b['gameId'],b['enabled'],u['id'],now);return self.send_data({'ok':True})
                if len(parts)==5 and parts[4]=='preferences' and method=='GET':return self.send_data(catalog.preferences(self.server.db_path,id))
                if len(parts)==5 and parts[4]=='stats' and method=='GET':
                    since,until=self.date_filters(qs);return self.send_data(analytics.stats(self.server.db_path,id,since,until,now))
        raise ValueError('Unknown route')
    def file(self,relative):
        file=ROOT/relative
        if not file.is_file():raise ValueError('File missing')
        kind=mimetypes.guess_type(file.name)[0] or 'application/octet-stream'
        self.send_bytes(file.read_bytes(),kind+'; charset=utf-8' if kind.startswith('text/') else kind)
    def handle_request(self,method):
        try:
            self.server.validate_transport(self)
            ip=self.server.client_ip(self);now=self.server.clock();path=urlsplit(self.path).path;parts=[p for p in path.split('/') if p]
            self.server.limit('ip:'+ip,5000,60,now,record=True)
            if path=='/api/login':self.server.limit('login-ip:'+ip,60,60,now,record=True)
            elif len(parts)==4 and parts[:2]==['api','public'] and parts[3]=='sessions' and method=='POST':
                self.server.limit('start:'+ip+':'+parts[2],120,60,now,record=True)
            elif len(parts)>=3 and parts[0]=='play':
                self.server.limit('session:'+ip+':'+parts[1],600,60,now,record=True)
            elif len(parts)>=3 and parts[:2]==['api','sessions']:
                self.server.limit('session:'+ip+':'+parts[2],600,60,now,record=True)
            if method!='GET':self.origin_check()
            self.route(method)
            if method!='GET' and self.path.startswith('/api/admin/'):self.server.clear_overview_snapshot()
        except RateLimitError:self.send_data({'error':'Too many requests'},429)
        except PermissionError as ex:self.send_data({'error':str(ex)},403)
        except (ValueError,KeyError,TypeError) as ex:self.send_data({'error':str(ex)},400)
        except Exception:
            self.log_error('Unexpected application error');self.send_data({'error':'Unexpected server error'},500)
    def do_GET(self):self.handle_request('GET')
    def do_POST(self):self.handle_request('POST')
    def do_PATCH(self):self.handle_request('PATCH')

class BusinessServer(ThreadingHTTPServer):
    daemon_threads=True
    request_queue_size=128
    def __init__(self,address,db_path,public_base,clock=time.time,trusted_proxy=False,backup_dir=None):
        if address[0] not in {'127.0.0.1','localhost'}:raise ValueError('Local server binds loopback only')
        parsed=urlsplit(public_base)
        if parsed.scheme not in {'http','https'} or not parsed.netloc or parsed.path not in {'','/'} or parsed.query or parsed.fragment or parsed.username or parsed.password:raise ValueError('Invalid public base')
        if parsed.scheme=='https' and not trusted_proxy:raise ValueError('HTTPS requires explicitly trusted local proxy')
        if parsed.scheme=='http' and parsed.hostname not in {'localhost','127.0.0.1'}:raise ValueError('Public access requires HTTPS')
        self.secure_mode=parsed.scheme=='https';self.trusted_proxy=trusted_proxy;self.public_origin=parsed.scheme+'://'+parsed.netloc
        self.rate_lock=threading.Lock();self.rate_buckets={};self.overview_lock=threading.Lock();self.overview_cached=None
        self.connection_slots=threading.BoundedSemaphore(128)
        self.db_path=db_path;self.public_base=public_base;self.clock=clock;self.backup_dir=Path(backup_dir) if backup_dir else None;self.scheduler_stop=threading.Event();migrate(db_path)
        super().__init__(address,Handler)
    def process_request(self,request,client_address):
        if not self.connection_slots.acquire(blocking=False):
            try:request.sendall(b'HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\nRetry-After: 1\r\n\r\n')
            finally:self.shutdown_request(request)
            return
        try:super().process_request(request,client_address)
        except BaseException:self.connection_slots.release();raise
    def process_request_thread(self,request,client_address):
        try:
            request.settimeout(15)
            super().process_request_thread(request,client_address)
        finally:self.connection_slots.release()
    def validate_transport(self,request):
        if self.secure_mode:
            if request.headers.get('X-Forwarded-Proto')!='https' or request.headers.get('Host')!=urlsplit(self.public_base).netloc:raise PermissionError('HTTPS proxy required')
        elif request.headers.get('Host','').split(':')[0] not in {'127.0.0.1','localhost'}:raise PermissionError('Local host required')
    def client_ip(self,request):
        if self.trusted_proxy:
            value=request.headers.get('X-Forwarded-For','').split(',')[0].strip()
            if re.fullmatch(r'[0-9a-fA-F.:]{3,45}',value):return value
        return request.client_address[0]
    def limit(self,key,max_hits,window,now,record):
        with self.rate_lock:
            recent=[t for t in self.rate_buckets.get(key,[]) if t>now-window]
            if len(recent)>=max_hits:raise RateLimitError()
            if record:recent.append(now)
            self.rate_buckets[key]=recent
            if len(self.rate_buckets)>10000:
                self.rate_buckets={k:v for k,v in self.rate_buckets.items() if v and v[-1]>now-900}
    def clear_limit(self,key):
        with self.rate_lock:self.rate_buckets.pop(key,None)
    def get_overview_snapshot(self,now):
        with self.overview_lock:
            if self.overview_cached is None or now-self.overview_cached[0]>=1 or now<self.overview_cached[0]:
                self.overview_cached=(now,service.overview_snapshot(self.db_path,now))
            return self.overview_cached[1]
    def clear_overview_snapshot(self):
        with self.overview_lock:self.overview_cached=None
    def start_scheduler(self):
        def work():
            while not self.scheduler_stop.is_set():
                try:
                    if service.tick(self.db_path,self.clock()):self.clear_overview_snapshot()
                except Exception as ex:
                    with connect(self.db_path) as db:db.execute('INSERT INTO scheduler_errors(job,message,at) VALUES (?,?,?)',('reminders',str(ex)[:200],self.clock()))
                if self.backup_dir:
                    try:
                        today=datetime.fromtimestamp(self.clock(),ZoneInfo('America/Monterrey')).strftime('%Y-%m-%d')
                        target=self.backup_dir/f'mt-business-{today}.zip'
                        if not target.exists():
                            backup.snapshot(self.db_path,target)
                            for old in sorted(self.backup_dir.glob('mt-business-????-??-??.zip'))[:-14]:old.unlink()
                    except Exception as ex:
                        with connect(self.db_path) as db:db.execute('INSERT INTO scheduler_errors(job,message,at) VALUES (?,?,?)',('backup',str(ex)[:200],self.clock()))
                if self.scheduler_stop.wait(60):break
        threading.Thread(target=work,daemon=True).start()
    def server_close(self):
        self.scheduler_stop.set();super().server_close()

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--db',default='business/local.db');parser.add_argument('--port',type=int,default=8008);parser.add_argument('--base',default='http://127.0.0.1:8008');args=parser.parse_args()
    app=BusinessServer(('127.0.0.1',args.port),args.db,args.base);app.start_scheduler();print(f'Panel: http://127.0.0.1:{args.port}/admin/',flush=True)
    try:app.serve_forever()
    finally:app.server_close()
if __name__=='__main__':main()
