"""Repeatable local simulation for 50/200/1000 restaurant accounts."""
import json,tempfile,time,urllib.request,threading
from pathlib import Path
from business import auth,db,service
from business.server import BusinessServer

results=[]
for size in (50,200,1000):
 with tempfile.TemporaryDirectory() as directory:
  path=Path(directory)/'db.sqlite';db.migrate(path);actor=auth.create_user(path,'admin@example.test','benchmark-password')
  start=time.perf_counter()
  for n in range(size):service.create_restaurant(path,f'Restaurante {n:04d}',actor)
  setup=time.perf_counter()-start
  app=BusinessServer(('127.0.0.1',0),str(path),'http://127.0.0.1:8008');thread=threading.Thread(target=app.serve_forever,daemon=True);thread.start()
  try:
   start=time.perf_counter();service.tick(path);tick=time.perf_counter()-start
   request=urllib.request.Request(f'http://127.0.0.1:{app.server_port}/api/login',data=json.dumps({'email':'admin@example.test','password':'benchmark-password'}).encode(),headers={'Content-Type':'application/json'})
   with urllib.request.urlopen(request) as response:cookie=response.headers['Set-Cookie'].split(';')[0]
   durations=[]
   for _ in range(20):
    request=urllib.request.Request(f'http://127.0.0.1:{app.server_port}/api/admin/overview',headers={'Cookie':cookie})
    start=time.perf_counter()
    with urllib.request.urlopen(request,timeout=5) as response:
     payload=json.load(response);assert sum(payload['totals'].values())==size
    durations.append((time.perf_counter()-start)*1000)
   results.append({'restaurants':size,'setupSeconds':round(setup,3),'tickMilliseconds':round(tick*1000,1),'overviewP95Milliseconds':round(sorted(durations)[18],1),'requests':20})
  finally:app.shutdown();app.server_close();thread.join(timeout=3)
print(json.dumps(results,indent=2))
