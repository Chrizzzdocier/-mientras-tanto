"""Mixed localhost HTTP probe; no public systems, browsers or commercial SLA."""
import concurrent.futures,hashlib,json,resource,statistics,tempfile,threading,time,urllib.error,urllib.request,zipfile
from pathlib import Path
from business import auth,backup,catalog,content,db,service,analytics
from business.server import BusinessServer,Handler
Handler.log_message=lambda *args:None
GAME={'id':'ER05','title':'Fixture','category':'microescape','minPlayers':1,'maxPlayers':4,'minMinutes':3,'maxMinutes':5}

def percentile(samples,p):return round(sorted(samples)[min(len(samples)-1,int((len(samples)-1)*p))],1)
def scenario(size,players):
 with tempfile.TemporaryDirectory() as folder:
  path=Path(folder)/'business.db';db.migrate(path);now=time.time();actor=auth.create_user(path,'load@example.test','load-test-password',now=now)
  created=[]
  for i in range(size):
   r=service.create_restaurant(path,f'Restaurante {i:04d}',actor,now);created.append(r)
   if i<max(1,players//4) or i%4==0:service.record_payment(path,r['id'],f'PAY-{i}','cash',actor,now)
  catalog.create_game(path,GAME,actor,now)
  engine=Path(folder)/'fixture.zip'
  with zipfile.ZipFile(engine,'w') as z:
   z.writestr('index.html','<script src="main.js"></script>');z.writestr('main.js','window.fixture=true');z.writestr('style.css','body{}')
  digest=content.import_package(path,engine,now);catalog.release(path,'ER05','fixture',None,now,actor,now,content_hash=digest)
  app=BusinessServer(('127.0.0.1',0),str(path),'http://127.0.0.1:8008');worker=threading.Thread(target=app.serve_forever,daemon=True);worker.start();root=f'http://127.0.0.1:{app.server_port}'
  timings=[];errors=[];lock=threading.Lock();codes={};started=time.perf_counter()
  def call(uri,method='GET',body=None,headers=None):
   req=urllib.request.Request(root+uri,data=json.dumps(body).encode() if body is not None else None,headers=headers or {},method=method)
   t=time.perf_counter()
   try:
    with urllib.request.urlopen(req,timeout=20) as response:result=response.status,response.headers,response.read()
   except urllib.error.HTTPError as ex:result=ex.code,ex.headers,ex.read()
   except Exception as ex:result=0,{},str(ex).encode()
   with lock:
    timings.append((time.perf_counter()-t)*1000);codes[result[0]]=codes.get(result[0],0)+1
    if result[0] not in (200,201,304):errors.append([uri,result[0],result[2][:100].decode(errors='replace')])
   return result
  try:
   def play(i):
    r=created[i%max(1,min(size,players//4))];slug=r['slug'];call('/api/public/'+slug)
    status,h,data=call('/api/public/'+slug+'/sessions','POST',{'gameId':'ER05'},{'Content-Type':'application/json'})
    if status!=201:return
    session=json.loads(data);sid=session['sessionId'];cookie=h['Set-Cookie'].split(';')[0]
    for asset in ('index.html','main.js','style.css'):
     call('/play/'+sid+'/'+asset,headers={'Cookie':cookie})
    call('/play/'+sid+'/context',headers={'Cookie':cookie})
    event={'id':'load-'+sid,'type':'game_completed','difficulty':'normal','activeSeconds':120,'at':now}
    call('/play/'+sid+'/events','POST',{'events':[event]},{'Cookie':cookie,'Content-Type':'application/json'})
    call('/api/sessions/'+sid,headers={'Authorization':'Bearer '+session['token']})
   def operator(i):
    if i%4==0:service.tick(path,now)
    if i%4==1:service.record_payment(path,created[size-1-i%size]['id'],'RENEW-'+str(i),'transfer',actor,now)
    if i%4==2:analytics.stats(path,now=now)
    if i%4==3:backup.snapshot(path,Path(folder)/('snapshot-'+str(i)+'.zip'))
   def suspend_unused():
    target=created[-1]['id'];service.action(path,target,'suspend',actor,now)
    service.action(path,target,'reactivate',actor,now+1)
   with concurrent.futures.ThreadPoolExecutor(max_workers=24) as pool:
    jobs=[pool.submit(play,i) for i in range(players)]+[pool.submit(operator,i) for i in range(12)]+[pool.submit(suspend_unused)]
    for job in concurrent.futures.as_completed(jobs):job.result()
   elapsed=time.perf_counter()-started
   with db.connect(path) as conn:
    sessions=conn.execute('SELECT COUNT(*) FROM play_sessions').fetchone()[0]
    events=conn.execute('SELECT COUNT(*) FROM events').fetchone()[0]
   return {'restaurants':size,'players':players,'requests':len(timings),'workers':24,'codes':codes,'errors':errors[:10],
           'sessions':sessions,'events':events,'elapsedSeconds':round(elapsed,2),'rps':round(len(timings)/elapsed,1),
           'p50Ms':percentile(timings,.50),'p95Ms':percentile(timings,.95),'p99Ms':percentile(timings,.99),
           'peakRssKiB':resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,'cpuSeconds':round(resource.getrusage(resource.RUSAGE_SELF).ru_utime+resource.getrusage(resource.RUSAGE_SELF).ru_stime,2)}
  finally:app.shutdown();app.server_close();worker.join(timeout=5)
if __name__=='__main__':
 result=[scenario(50,40),scenario(200,80),scenario(1000,120)]
 print(json.dumps(result,indent=2));assert all(not item['errors'] and item['sessions']==item['players'] and item['events']==item['players'] for item in result)
