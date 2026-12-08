"""Local only HTTP application. Bind loopback; require TLS/review before any public deployment."""
import argparse,hashlib,json,mimetypes,os,re,threading,time
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs,urlsplit
from .db import migrate,connect
from . import service,auth,catalog,access,analytics,qr
ROOT=Path(__file__).resolve().parent

class Handler(BaseHTTPRequestHandler):
    server_version='MientrasTantoBusiness/0.1.1'
    def _headers(self,status=200,kind='application/json; charset=utf-8',length=0,cookie=None):
        self.send_response(status);self.send_header('Content-Type',kind);self.send_header('Content-Length',str(length))
        self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer');self.send_header('X-Frame-Options','DENY')
        self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'")
        if cookie:self.send_header('Set-Cookie',cookie)
        self.end_headers()
    def send_data(self,value,status=200,cookie=None):
        data=json.dumps(value,ensure_ascii=False,default=str).encode();self._headers(status,length=len(data),cookie=cookie);self.wfile.write(data)
    def send_bytes(self,data,kind,status=200):self._headers(status,kind,len(data));self.wfile.write(data)
    def read_json(self):
        size=int(self.headers.get('Content-Length','0'))
        if size<=0 or size>16384:raise ValueError('Invalid request size')
        value=json.loads(self.rfile.read(size))
        if not isinstance(value,dict):raise ValueError('Object expected')
        return value
    def token(self):
        cookie=SimpleCookie();cookie.load(self.headers.get('Cookie',''))
        return cookie['mt_admin'].value if 'mt_admin' in cookie else None
    def user(self,write=False,admin=False,restaurant_id=None):
        user=auth.session(self.server.db_path,self.token(),self.server.clock())
        if admin and user['role']!='admin':raise PermissionError('Administrator required')
        if restaurant_id and user['role']!='admin' and user['restaurant_id']!=restaurant_id:raise PermissionError('Restaurant access denied')
        if write and self.headers.get('X-CSRF')!=user['csrf']:raise PermissionError('CSRF token required')
        return user
    def origin_check(self):
        origin=self.headers.get('Origin')
        if origin and origin!=f'http://{self.headers.get("Host")}':raise PermissionError('Cross-origin write denied')
    def route(self,method):
        parsed=urlsplit(self.path);path=parsed.path;parts=[x for x in path.split('/') if x]
        qs=parse_qs(parsed.query);now=self.server.clock()
        if method=='GET' and path in {'/admin','/admin/','/'}:return self.file('static/admin.html')
        if method=='GET' and path.startswith('/static/'):
            if path not in {'/static/admin.js','/static/client.js','/static/style.css','/static/engine-adapter.js'}:raise ValueError('Unknown asset')
            return self.file(path[1:])
        if method=='GET' and len(parts)==2 and parts[0]=='r':
            service.by_slug(self.server.db_path,parts[1]);return self.file('static/client.html')
        if method=='POST' and path=='/api/login':
            body=self.read_json();u=auth.login(self.server.db_path,body.get('email'),body.get('password'),now)
            secure='; Secure' if self.server.public_base.startswith('https://') else ''
            cookie=f"mt_admin={u.pop('token')}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800{secure}"
            return self.send_data(u,cookie=cookie)
        if method=='GET' and path=='/api/me':
            u=self.user();return self.send_data({'id':u['id'],'email':u['email'],'role':u['role'],'restaurantId':u['restaurant_id'],'csrf':u['csrf']})
        if method=='POST' and path=='/api/logout':
            self.user(write=True);auth.logout(self.server.db_path,self.token());return self.send_data({'ok':True},cookie='mt_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0')
        if len(parts)>=3 and parts[:2]==['api','public']:
            slug=parts[2];r=service.by_slug(self.server.db_path,slug);state=service.status(r,now)
            if len(parts)==3 and method=='GET':
                return self.send_data({'name':r['name'],'status':state,'games':catalog.eligible(self.server.db_path,r['id'],now) if state in {'active','grace'} else []})
            if len(parts)==4 and parts[3]=='sessions' and method=='POST':return self.send_data(access.start(self.server.db_path,slug,self.read_json().get('gameId'),now),201)
            if len(parts)==4 and parts[3]=='roulette' and method=='POST':
                filters=self.read_json();allowed={'category','players','max_minutes'}
                if set(filters)-allowed:raise ValueError('Invalid filters')
                game=catalog.roulette(self.server.db_path,r['id'],now,**filters);return self.send_data({'gameId':game['id'],'title':game['title']})
        if len(parts)>=3 and parts[:2]==['api','sessions']:
            sid=parts[2];token=self.headers.get('Authorization','').removeprefix('Bearer ')
            session=access.resume(self.server.db_path,sid,token,now)
            if len(parts)==3 and method=='GET':return self.send_data(session)
            if len(parts)==4 and parts[3]=='events' and method=='POST':
                count=analytics.record(self.server.db_path,session['restaurantId'],sid,hashlib.sha256(token.encode()).hexdigest(),self.read_json().get('events'),now)
                return self.send_data({'accepted':count})
        if len(parts)>=2 and parts[:2]==['api','admin']:
            if path=='/api/admin/overview' and method=='GET':
                self.user();filter=qs.get('status',[''])[0];query=qs.get('q',[''])[0][:100]
                if self.user()['role']=='owner':
                    r=service.get_restaurant(self.server.db_path,self.user()['restaurant_id'])
                    return self.send_data({'restaurants':[{**r,'status':service.status(r,now)}],'totals':{service.status(r,now):1},'alerts':[],'exceptions':0})
                service.tick(self.server.db_path,now);return self.send_data(service.overview(self.server.db_path,now,query,filter))
            if path=='/api/admin/restaurants' and method=='POST':
                u=self.user(write=True,admin=True);body=self.read_json();return self.send_data(service.create_restaurant(self.server.db_path,body.get('name'),u['id'],now,body.get('contactEmail'),self.server.public_base,body.get('graceDays',3),body.get('reminderDays',5)),201)
            if path=='/api/admin/bulk' and method=='POST':
                u=self.user(write=True,admin=True);body=self.read_json();return self.send_data({'changed':service.bulk_action(self.server.db_path,body.get('ids'),body.get('action'),u['id'],now)})
            if path=='/api/admin/games' and method=='POST':
                u=self.user(write=True,admin=True);return self.send_data({'id':catalog.create_game(self.server.db_path,self.read_json(),u['id'],now)},201)
            if path=='/api/admin/releases' and method=='POST':
                u=self.user(write=True,admin=True);b=self.read_json();return self.send_data({'id':catalog.release(self.server.db_path,b['gameId'],b['version'],b['contentUrl'],b['startsAt'],u['id'],now)},201)
            if path=='/api/admin/releases' and method=='GET':
                self.user(admin=True);return self.send_data(catalog.releases(self.server.db_path))
            if len(parts)==4 and parts[2]=='releases' and method=='POST' and parts[3]:
                u=self.user(write=True,admin=True);catalog.rollback(self.server.db_path,parts[3],u['id'],now);return self.send_data({'ok':True})
            if path=='/api/admin/stats' and method=='GET':
                u=self.user();return self.send_data(analytics.stats(self.server.db_path,u['restaurant_id'] if u['role']=='owner' else None))
            if len(parts)>=4 and parts[2]=='restaurants':
                id=parts[3];u=self.user(restaurant_id=id,write=method!='GET',admin=method!='GET');
                if len(parts)==4 and method=='GET':
                    r=service.get_restaurant(self.server.db_path,id)
                    return self.send_data({**r,'status':service.status(r,now),'history':service.history(self.server.db_path,id)})
                if len(parts)==4 and method=='PATCH':return self.send_data(service.update_restaurant(self.server.db_path,id,self.read_json(),u['id'],now))
                if len(parts)==5 and parts[4] in {'qr.svg','qr.png'} and method=='GET':
                    slug=service.get_restaurant(self.server.db_path,id)['slug'];url=service.public_url(self.server.public_base,slug)
                    data=qr.svg(url) if parts[4]=='qr.svg' else qr.png(url)
                    return self.send_bytes(data,'image/svg+xml' if parts[4]=='qr.svg' else 'image/png')
                if len(parts)==5 and parts[4]=='payments' and method=='POST':
                    b=self.read_json();return self.send_data(service.record_payment(self.server.db_path,id,b.get('reference'),b.get('method'),u['id'],now,b.get('amount'),b.get('currency')),201)
                if len(parts)==5 and parts[4]=='actions' and method=='POST':
                    b=self.read_json();return self.send_data(service.action(self.server.db_path,id,b.get('action'),u['id'],now))
                if len(parts)==5 and parts[4]=='preferences' and method=='POST':
                    b=self.read_json();catalog.set_game_enabled(self.server.db_path,id,b['gameId'],b['enabled'],u['id'],now);return self.send_data({'ok':True})
                if len(parts)==5 and parts[4]=='stats' and method=='GET':return self.send_data(analytics.stats(self.server.db_path,id))
        raise ValueError('Unknown route')
    def file(self,relative):
        file=ROOT/relative
        if not file.is_file():raise ValueError('File missing')
        kind=mimetypes.guess_type(file.name)[0] or 'application/octet-stream'
        self.send_bytes(file.read_bytes(),kind+'; charset=utf-8' if kind.startswith('text/') else kind)
    def handle_request(self,method):
        try:
            if method!='GET':self.origin_check()
            self.route(method)
        except PermissionError as ex:self.send_data({'error':str(ex)},403)
        except (ValueError,KeyError,TypeError) as ex:self.send_data({'error':str(ex)},400)
        except Exception:
            self.log_error('Unexpected application error');self.send_data({'error':'Unexpected server error'},500)
    def do_GET(self):self.handle_request('GET')
    def do_POST(self):self.handle_request('POST')
    def do_PATCH(self):self.handle_request('PATCH')

class BusinessServer(ThreadingHTTPServer):
    daemon_threads=True
    def __init__(self,address,db_path,public_base,clock=time.time):
        if address[0] not in {'127.0.0.1','localhost'}:raise ValueError('Local server binds loopback only')
        self.db_path=db_path;self.public_base=public_base;self.clock=clock;self.scheduler_stop=threading.Event();migrate(db_path)
        super().__init__(address,Handler)
    def start_scheduler(self):
        def work():
            while not self.scheduler_stop.is_set():
                try:service.tick(self.db_path,self.clock())
                except Exception:pass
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
