import concurrent.futures,hashlib,io,json,sqlite3,tempfile,threading,time,unittest,urllib.error,urllib.request,zipfile
from pathlib import Path
from business import access,analytics,auth,backup,catalog,content,db,service
from business.server import BusinessServer

NOW=1790000000.0
GAME={'id':'ER05','title':'Cámara de niebla de papel','category':'escape','minPlayers':1,'maxPlayers':4,'minMinutes':3,'maxMinutes':25}
class V02(unittest.TestCase):
 def setUp(self):
  tmp=tempfile.TemporaryDirectory();self.addCleanup(tmp.cleanup);self.path=Path(tmp.name)/'business.db';db.migrate(self.path)
  self.actor=auth.create_user(self.path,'a@example.test','long-test-password',now=NOW)
  self.r=service.create_restaurant(self.path,'Restaurante',self.actor,NOW)
  service.record_payment(self.path,self.r['id'],'REC-01','cash',self.actor,NOW)
  catalog.create_game(self.path,GAME,self.actor,NOW)
  self.archive=Path(tmp.name)/'engine.zip'
  with zipfile.ZipFile(self.archive,'w') as z:
   z.writestr('index.html','<!doctype html><link rel="stylesheet" href="style.css"><h1>Engine fixture</h1><script src="main.js"></script>')
   z.writestr('main.js','window.gameReady=true')
   z.writestr('style.css','body{color:teal}')
  self.hash=content.import_package(self.path,self.archive,NOW)
  self.release=catalog.release(self.path,'ER05','2.0',None,NOW,self.actor,NOW,content_hash=self.hash)
 def start(self,now=NOW):return access.start(self.path,self.r['slug'],'ER05',now)
 def test_migrate_v1_in_place(self):
  old=Path(self.path.parent)/'old.db'
  with sqlite3.connect(old) as conn:conn.executescript(db.SCHEMA);conn.execute('PRAGMA user_version=1');conn.execute("INSERT INTO games VALUES ('A06','Original','escape',1,4,5,20,1)")
  db.migrate(old)
  with db.connect(old) as conn:
   self.assertEqual(conn.execute('PRAGMA user_version').fetchone()[0],3)
   self.assertEqual(conn.execute("SELECT title FROM games WHERE id='A06'").fetchone()[0],'Original')
  db.migrate(old)
 def test_suspension_completion_and_security_revocation(self):
  s=self.start();service.action(self.path,self.r['id'],'suspend',self.actor,NOW+20)
  with self.assertRaises(PermissionError):self.start(NOW+21)
  self.assertEqual(access.resume(self.path,s['sessionId'],s['token'],NOW+25)['accessMode'],'completion_only')
  with self.assertRaises(PermissionError):access.resume(self.path,s['sessionId'],s['token'],NOW+1820)
  service.action(self.path,self.r['id'],'reactivate',self.actor,NOW+40)
  service.action(self.path,self.r['id'],'revoke',self.actor,NOW+50)
  with self.assertRaises(PermissionError):access.resume(self.path,s['sessionId'],s['token'],NOW+51)
 def test_renewal_and_rollback_pins_immutable_content(self):
  s=self.start();catalog.rollback(self.path,self.release,self.actor,NOW+5)
  self.assertEqual(access.resume(self.path,s['sessionId'],s['token'],NOW+6)['contentHash'],self.hash)
  with self.assertRaises(PermissionError):self.start(NOW+6)
  with self.assertRaises(ValueError):catalog.release(self.path,'ER05','2.0',None,NOW+10,self.actor,NOW+10,content_hash=self.hash)
  with self.assertRaises(RuntimeError):
   package=self.path.parent/'content'/f'{self.hash}.zip';package.write_bytes(b'modified');content.asset(self.path,self.hash,'index.html')
 def test_package_guard(self):
  bad=self.path.parent/'bad.zip'
  with zipfile.ZipFile(bad,'w') as z:z.writestr('../escape','x');z.writestr('index.html','ok')
  with self.assertRaises(ValueError):content.import_package(self.path,bad)
 def test_filtered_pagination_before_limit(self):
  for n in range(200):service.create_restaurant(self.path,'R'+str(n).zfill(3),self.actor,NOW)
  ids=[r['id'] for r in service.overview(self.path,NOW,limit=100)['restaurants'][:50]]
  service.bulk_action(self.path,ids,'suspend',self.actor,NOW+1)
  page1=service.overview(self.path,NOW+2,state_filter='suspended',limit=20,offset=0)
  page2=service.overview(self.path,NOW+2,state_filter='suspended',limit=20,offset=20)
  self.assertEqual(page1['filteredCount'],50);self.assertEqual(len(page2['restaurants']),20)
  self.assertFalse(set(r['id'] for r in page1['restaurants'])&set(r['id'] for r in page2['restaurants']))
 def test_roulette_and_categories(self):
  for n in range(5):
   g={**GAME,'id':'GAME'+str(n),'category':'microescape','maxMinutes':5};catalog.create_game(self.path,g,self.actor,NOW);catalog.release(self.path,g['id'],'1',None,NOW,self.actor,NOW,content_hash=self.hash)
  ids={g['id'] for g in catalog.eligible(self.path,self.r['id'],NOW,rotation=False)}
  self.assertEqual(len(ids),6)
  selected=catalog.roulette(self.path,self.r['id'],NOW,category='microescape',players=2,max_minutes=5)
  self.assertIn(selected['id'],ids)
  self.assertEqual(analytics.stats(self.path,self.r['id'],NOW-1,NOW+10,NOW)['rouletteUses'],1)
  with self.assertRaises(ValueError):catalog.roulette(self.path,self.r['id'],NOW,players='2')
 def test_event_ack_dedup_and_analytics(self):
  s=self.start();h=hashlib.sha256(s['token'].encode()).hexdigest();e={'id':'event-unique-1','type':'game_completed','at':NOW+2,'activeSeconds':125,'difficulty':'expert'}
  self.assertEqual(analytics.record(self.path,self.r['id'],s['sessionId'],h,[e],NOW+3),1)
  self.assertEqual(analytics.record(self.path,self.r['id'],s['sessionId'],h,[e],NOW+4),0)
  self.assertEqual(analytics.record(self.path,self.r['id'],s['sessionId'],h,[{**e,'id':'different-id'}],NOW+4),0)
  result=analytics.stats(self.path,self.r['id'],NOW-1,NOW+10,NOW+5)
  self.assertEqual(result['completedSessions'],1);self.assertEqual(result['events'][0]['category'],'escape');self.assertEqual(result['games'][0]['completions'],1)
  catalog.set_game_enabled(self.path,self.r['id'],'ER05',False,self.actor,NOW+5)
  self.assertEqual(analytics.stats(self.path,self.r['id'])['preferences'][0]['enabled'],0)
  with self.assertRaises(ValueError):analytics.record(self.path,self.r['id'],s['sessionId'],h,[{**e,'type':'hint_used'}],NOW+5)
 def test_payment_reversal_audited_and_net(self):
  p=service.record_payment(self.path,self.r['id'],'REC-02','transfer',self.actor,NOW+10)
  with self.assertRaises(ValueError):service.reverse_latest_payment(self.path,self.r['id'],service.history(self.path,self.r['id'])['payments'][-1]['id'],'wrong entry',self.actor,NOW+11)
  result=service.reverse_latest_payment(self.path,self.r['id'],p['id'],'Duplicado confirmado',self.actor,NOW+11)
  self.assertEqual(result['paidUntil'],service.history(self.path,self.r['id'])['payments'][-1]['period_end'])
  self.assertEqual(analytics.stats(self.path,self.r['id'])['netMXNCents'],30000)
  with self.assertRaises(ValueError):service.record_payment(self.path,self.r['id'],'REC-02','transfer',self.actor,NOW+12)
 def test_outbox_concurrent_lease_and_retry(self):
  service.update_restaurant(self.path,self.r['id'],{'notice_consent':True},self.actor,NOW)
  end=service.get_restaurant(self.path,self.r['id'])['paid_until'];service.tick(self.path,end)
  delivered=[];lock=threading.Lock()
  def send(item):
   with lock:delivered.append(item['dedupe_key'])
   time.sleep(.05)
  with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:list(pool.map(lambda _:service.deliver_pending(self.path,send,end+1),range(8)))
  self.assertEqual(len(delivered),1)
  with db.connect(self.path) as conn:self.assertEqual(conn.execute("SELECT status FROM outbox").fetchone()[0],'delivered')
 def test_outbox_retry_and_obsolete_notice(self):
  service.update_restaurant(self.path,self.r['id'],{'notice_consent':True},self.actor,NOW)
  end=service.get_restaurant(self.path,self.r['id'])['paid_until'];service.tick(self.path,end)
  self.assertEqual(service.deliver_pending(self.path,lambda item:(_ for _ in ()).throw(RuntimeError('offline')),end+1),['retry'])
  self.assertEqual(service.deliver_pending(self.path,lambda item:None,end+20),[])
  service.record_payment(self.path,self.r['id'],'REC-NEW','cash',self.actor,end+25)
  self.assertEqual(service.deliver_pending(self.path,lambda item:None,end+100),[])
  with db.connect(self.path) as conn:self.assertEqual(conn.execute('SELECT status FROM outbox').fetchone()[0],'superseded')
 def test_snapshot_restoration(self):
  s=self.start();snap=self.path.parent/'snapshot.zip';backup.snapshot(self.path,snap)
  service.action(self.path,self.r['id'],'suspend',self.actor,NOW+20)
  backup.restore(snap,self.path)
  self.assertEqual(service.status(service.get_restaurant(self.path,self.r['id']),NOW+21),'active')
  self.assertIn(b'Engine fixture',content.asset(self.path,self.hash,'index.html')[0])
  self.assertEqual(access.resume(self.path,s['sessionId'],s['token'],NOW+22)['version'],'2.0')
 def test_daily_scheduler_snapshot(self):
  folder=self.path.parent/'backups';app=BusinessServer(('127.0.0.1',0),str(self.path),'http://127.0.0.1:8008',clock=lambda:NOW,backup_dir=folder)
  app.start_scheduler()
  try:
   for _ in range(100):
    files=list(folder.glob('mt-business-*.zip'))
    if files:break
    time.sleep(.02)
   self.assertEqual(len(files),1);self.assertIn('database.sqlite',backup.verify(files[0]))
  finally:app.server_close()
 def test_real_concurrency_payments_sessions_events(self):
  def pay(i):return service.record_payment(self.path,self.r['id'],'P-%03d'%i,'cash',self.actor,NOW+i)
  with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:payments=list(pool.map(pay,range(30)))
  self.assertEqual(len({p['id'] for p in payments}),30)
  with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:sessions=list(pool.map(lambda _:self.start(NOW+100),range(40)))
  self.assertEqual(len({s['sessionId'] for s in sessions}),40)
  def event(pair):
   i,s=pair;h=hashlib.sha256(s['token'].encode()).hexdigest();return analytics.record(self.path,self.r['id'],s['sessionId'],h,[{'id':'event-'+str(i).zfill(8),'type':'game_started','at':NOW+101}],NOW+102)
  with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:accepted=list(pool.map(event,enumerate(sessions)))
  self.assertEqual(sum(accepted),40)

class HTTP(unittest.TestCase):
 start=V02.start
 def setUp(self):
  V02.setUp(self);self.app=BusinessServer(('127.0.0.1',0),str(self.path),'http://127.0.0.1:8008',clock=lambda:NOW)
  thread=threading.Thread(target=self.app.serve_forever,daemon=True);thread.start();self.addCleanup(lambda:(self.app.shutdown(),self.app.server_close(),thread.join(timeout=3)))
 def request(self,path,method='GET',body=None,headers=None):
  req=urllib.request.Request(f'http://127.0.0.1:{self.app.server_port}'+path,data=json.dumps(body).encode() if body is not None else None,headers=headers or {},method=method)
  try:
   with urllib.request.urlopen(req,timeout=10) as r:return r.status,r.headers,r.read()
  except urllib.error.HTTPError as e:return e.code,e.headers,e.read()
 def test_gated_assets_and_origin(self):
  code,_,body=self.request('/play/random/index.html');self.assertEqual(code,403)
  code,h,body=self.request('/api/public/'+self.r['slug']+'/sessions','POST',{'gameId':'ER05'},{'Origin':'http://127.0.0.1:8008','Content-Type':'application/json'});self.assertEqual(code,201)
  s=json.loads(body);cookie=h['Set-Cookie'].split(';')[0];self.assertEqual(self.request(s['contentUrl'],headers={'Cookie':cookie})[0],200)
  sid=s['sessionId'];code,_,body=self.request('/play/'+sid+'/context',headers={'Cookie':cookie});self.assertEqual(json.loads(body)['version'],'2.0')
  event={'id':'http-event-001','type':'game_completed','difficulty':'normal','activeSeconds':180,'at':NOW}
  code,_,body=self.request('/play/'+sid+'/events','POST',{'events':[event]},{'Cookie':cookie,'Content-Type':'application/json'})
  self.assertEqual(code,200);self.assertEqual(json.loads(body)['acknowledgedIds'],[event['id']])
  self.assertEqual(analytics.stats(self.path,self.r['id'])['completedSessions'],1)
  catalog.rollback(self.path,self.release,self.actor,NOW+1)
  self.assertEqual(self.request(s['contentUrl'],headers={'Cookie':cookie})[0],200)
  self.assertEqual(self.request('/api/public/'+self.r['slug']+'/sessions','POST',{'gameId':'ER05'},{'Content-Type':'application/json'})[0],403)
  self.assertEqual(self.request(s['contentUrl'])[0],403)
  self.assertEqual(self.request('/api/public/'+self.r['slug']+'/sessions','POST',{'gameId':'ER05'},{'Origin':'https://evil.test','Content-Type':'application/json'})[0],403)
 def test_https_mode_and_rate_limit(self):
  with self.assertRaises(ValueError):BusinessServer(('127.0.0.1',0),str(self.path),'https://play.example.test')
  secure=BusinessServer(('127.0.0.1',0),str(self.path),'https://play.example.test',clock=lambda:NOW,trusted_proxy=True)
  thread=threading.Thread(target=secure.serve_forever,daemon=True);thread.start()
  try:
   url=f'http://127.0.0.1:{secure.server_port}/api/login'
   req=urllib.request.Request(url,data=b'{}',headers={'Host':'play.example.test','Content-Type':'application/json'})
   with self.assertRaises(urllib.error.HTTPError) as denied:urllib.request.urlopen(req,timeout=5)
   self.assertEqual(denied.exception.code,403)
   bad={'email':'a@example.test','password':'wrong-password'}
   for i in range(6):
    req=urllib.request.Request(url,data=json.dumps(bad).encode(),headers={'Host':'play.example.test','X-Forwarded-Proto':'https','Origin':'https://play.example.test','Content-Type':'application/json'})
    try:urllib.request.urlopen(req,timeout=5)
    except urllib.error.HTTPError as e:code=e.code
    self.assertEqual(code,403 if i<5 else 429)
  finally:secure.shutdown();secure.server_close();thread.join(timeout=3)
 def test_parallel_http_starts_and_commercial_suspension(self):
  slug=self.r['slug'];headers={'Content-Type':'application/json'}
  with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
   results=list(pool.map(lambda _:self.request('/api/public/'+slug+'/sessions','POST',{'gameId':'ER05'},headers),range(30)))
  self.assertEqual([code for code,_,_ in results].count(201),30)
  session=json.loads(results[0][2]);service.action(self.path,self.r['id'],'suspend',self.actor,NOW+1);self.app.clock=lambda:NOW+2
  with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
   denied=list(pool.map(lambda _:self.request('/api/public/'+slug+'/sessions','POST',{'gameId':'ER05'},headers)[0],range(20)))
  self.assertEqual(set(denied),{403})
  code,_,body=self.request('/api/sessions/'+session['sessionId'],headers={'Authorization':'Bearer '+session['token']})
  self.assertEqual(code,200);self.assertEqual(json.loads(body)['accessMode'],'completion_only')
