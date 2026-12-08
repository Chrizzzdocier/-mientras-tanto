"""Local concurrent HTTP simulation; illustrative capacity, not production SLA."""
import concurrent.futures,json,statistics,tempfile,threading,time,urllib.error,urllib.request
from pathlib import Path
from business import auth,db,service
from business.server import BusinessServer

results=[]
for size in (50,200,1000):
 with tempfile.TemporaryDirectory() as directory:
  path=Path(directory)/'business.db';db.migrate(path);actor=auth.create_user(path,'benchmark@example.test','benchmark-password')
  now=time.time();created=[]
  for n in range(size):
   r=service.create_restaurant(path,f'Restaurante {n:04d}',actor,now);created.append(r)
   if n%4==0:service.record_payment(path,r['id'],f'PAY-{n}','cash',actor,now)
   if n%10==1:service.action(path,r['id'],'suspend',actor,now)
  with db.atomic(path) as conn:
   for n in range(2,size,10):conn.execute('UPDATE restaurants SET paid_until=? WHERE id=?',(now-4*86400,created[n]['id']))
   for n in range(3,size,10):conn.execute('UPDATE restaurants SET paid_until=? WHERE id=?',(now-86400,created[n]['id']))
  app=BusinessServer(('127.0.0.1',0),str(path),'http://127.0.0.1:8008');thread=threading.Thread(target=app.serve_forever,daemon=True);thread.start()
  try:
   root=f'http://127.0.0.1:{app.server_port}'
   req=urllib.request.Request(root+'/api/login',data=json.dumps({'email':'benchmark@example.test','password':'benchmark-password'}).encode(),headers={'Content-Type':'application/json'})
   with urllib.request.urlopen(req) as r:cookie=r.headers['Set-Cookie'].split(';')[0]
   def call(i):
    request=urllib.request.Request(root+'/api/admin/overview?status='+('expired' if i%3==0 else '')+'&limit=50&offset='+str((i%4)*50),headers={'Cookie':cookie})
    started=time.perf_counter()
    try:
     with urllib.request.urlopen(request,timeout=10) as response:
      data=json.load(response);assert sum(data['totals'].values())==size
      return (time.perf_counter()-started)*1000,None
    except Exception as error:return (time.perf_counter()-started)*1000,str(error)
   started=time.perf_counter()
   with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:out=list(pool.map(call,range(100)))
   elapsed=time.perf_counter()-started;durations=sorted(t for t,_ in out)
   result={'restaurants':size,'mixedStates':service.overview(path,now)['totals'],'requests':len(out),'parallelWorkers':16,'errors':[e for _,e in out if e][:10],
           'p95Ms':round(durations[94],1),'p99Ms':round(durations[98],1),'throughputRps':round(len(out)/elapsed,1)}
   results.append(result)
  finally:app.shutdown();app.server_close();thread.join(timeout=5)
print(json.dumps(results,indent=2))
assert all(not r['errors'] for r in results)
