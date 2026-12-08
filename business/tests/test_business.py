import concurrent.futures,json,sqlite3,tempfile,threading,time,unittest,urllib.error,urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
from business import access,analytics,auth,catalog,db,qr,service
from business.clock import add_month,add_local_days
from business.server import BusinessServer

ZONE=ZoneInfo('America/Monterrey')
def stamp(y,m,d,h=12):return datetime(y,m,d,h,tzinfo=ZONE).timestamp()
GAME={'id':'ER05','title':'Cámara de niebla de papel','category':'escape','minPlayers':1,'maxPlayers':4,'minMinutes':10,'maxMinutes':25}
class BusinessTests(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup);self.path=Path(self.temp.name)/'business.db';db.migrate(self.path)
  self.now=stamp(2027,1,31);self.admin=auth.create_user(self.path,'admin@example.test','sufficient-password',now=self.now)
 def restaurant(self,name='Local'):
  return service.create_restaurant(self.path,name,self.admin,self.now)
 def paid(self,name='Local'):
  r=self.restaurant(name);service.record_payment(self.path,r['id'],'REF-'+name,'cash',self.admin,self.now);return r
 def game(self):
  catalog.create_game(self.path,GAME,self.admin,self.now);return catalog.release(self.path,'ER05','1.0','/engine/v3/?case=ER05',self.now,self.admin,self.now)
 def test_month_boundary_and_grace(self):
  r=self.paid();end=service.get_restaurant(self.path,r['id'])['paid_until'];self.assertEqual(datetime.fromtimestamp(end,ZONE).day,28)
  self.assertEqual(service.status(service.get_restaurant(self.path,r['id']),end),'grace')
  self.assertEqual(service.status(service.get_restaurant(self.path,r['id']),add_local_days(end,3)),'expired')
  self.assertEqual(add_month(stamp(2028,1,31)),stamp(2028,2,29))
 def test_payment_renewal_idempotency_and_precedence(self):
  r=self.paid();id=r['id'];first=service.get_restaurant(self.path,id)['paid_until']
  duplicate=service.record_payment(self.path,id,'REF-Local','cash',self.admin,self.now)
  self.assertEqual(duplicate['period_end'],first)
  service.record_payment(self.path,id,'second','transfer',self.admin,self.now+60)
  self.assertEqual(service.get_restaurant(self.path,id)['paid_until'],add_month(first))
  service.action(self.path,id,'suspend',self.admin,self.now)
  self.assertEqual(service.status(service.get_restaurant(self.path,id),self.now),'suspended')
  service.action(self.path,id,'cancel_end',self.admin,self.now)
  self.assertEqual(service.status(service.get_restaurant(self.path,id),add_month(first)),'cancelled')
  with self.assertRaises(ValueError):service.record_payment(self.path,id,'third','cash',self.admin,self.now)
 def test_notices_recovery_and_audit(self):
  r=self.paid();id=r['id'];end=service.get_restaurant(self.path,id)['paid_until']
  self.assertEqual(service.tick(self.path,add_local_days(end,-5)),1)
  self.assertEqual(service.tick(self.path,add_local_days(end,-5)),0)
  self.assertEqual(service.tick(self.path,end),1)
  self.assertEqual(service.tick(self.path,add_local_days(end,3)),1)
  self.assertEqual(len(service.history(self.path,id)['actions']),2)
  service.record_payment(self.path,id,'late','cash',self.admin,add_local_days(end,4))
  with db.connect(self.path) as conn:self.assertEqual(conn.execute("SELECT COUNT(*) FROM outbox WHERE status='pending'").fetchone()[0],0)
 def test_qr_is_permanent_and_valid(self):
  r=self.paid();url=r['qrUrl'];self.assertIn(r['slug'],url);self.assertTrue(qr.svg(url).startswith(b'<svg'));self.assertEqual(qr.png(url)[:8],b'\x89PNG\r\n\x1a\n')
  service.action(self.path,r['id'],'suspend',self.admin,self.now)
  self.assertEqual(service.public_url('http://127.0.0.1:8008',service.get_restaurant(self.path,r['id'])['slug']),url)
 def test_catalog_rotation_rollback_and_pinned_session(self):
  r=self.paid();rid=self.game();self.assertEqual(catalog.eligible(self.path,r['id'],self.now)[0]['id'],'ER05')
  session=access.start(self.path,r['slug'],'ER05',self.now)
  catalog.rollback(self.path,rid,self.admin,self.now+2)
  self.assertEqual(access.resume(self.path,session['sessionId'],session['token'],self.now+3)['version'],'1.0')
  service.action(self.path,r['id'],'suspend',self.admin,self.now+4)
  with self.assertRaises(PermissionError):access.start(self.path,r['slug'],'ER05',self.now+5)
  self.assertEqual(access.resume(self.path,session['sessionId'],session['token'],self.now+5)['accessMode'],'completion_only')
 def test_events_minimal_deduplicated_and_isolated(self):
  r=self.paid();other=self.paid('Other');self.game();s=access.start(self.path,r['slug'],'ER05',self.now)
  event={'id':'unique-event-1','type':'game_completed','difficulty':'normal','activeSeconds':120,'at':self.now}
  import hashlib
  token=hashlib.sha256(s['token'].encode()).hexdigest()
  self.assertEqual(analytics.record(self.path,r['id'],s['sessionId'],token,[event],self.now),1)
  self.assertEqual(analytics.record(self.path,r['id'],s['sessionId'],token,[event],self.now),0)
  with self.assertRaises(ValueError):analytics.record(self.path,r['id'],s['sessionId'],token,[{**event,'answer':'intimate'}],self.now)
  self.assertEqual(analytics.stats(self.path,other['id'])['sessions'],0)
 def test_backup_and_restore(self):
  self.paid();backup=Path(self.temp.name)/'snapshot.db';db.backup(self.path,backup)
  with db.connect(backup) as conn:self.assertEqual(conn.execute('PRAGMA integrity_check').fetchone()[0],'ok')
  self.assertEqual(service.overview(backup,self.now)['totals']['active'],1)
 def test_scale_1000_and_batch_atomicity(self):
  for n in range(1000):self.restaurant('Local '+str(n))
  start=time.perf_counter();overview=service.overview(self.path,self.now);elapsed=time.perf_counter()-start
  self.assertEqual(overview['totals']['pending'],1000);self.assertEqual(len(overview['restaurants']),100);self.assertLess(elapsed,10)
  ids=[x['id'] for x in overview['restaurants'][:50]]
  self.assertEqual(service.bulk_action(self.path,ids,'suspend',self.admin,self.now),50)
  with self.assertRaises(ValueError):service.bulk_action(self.path,ids+['absent'],'reactivate',self.admin,self.now)
  self.assertEqual(service.overview(self.path,self.now)['totals']['suspended'],50)

class HttpTests(unittest.TestCase):
 restaurant=BusinessTests.restaurant
 paid=BusinessTests.paid
 game=BusinessTests.game
 def setUp(self):
  BusinessTests.setUp(self);self.r=self.paid();self.game();self.app=BusinessServer(('127.0.0.1',0),str(self.path),'http://127.0.0.1:8008',clock=lambda:self.now)
  self.thread=threading.Thread(target=self.app.serve_forever,daemon=True);self.thread.start();self.addCleanup(self.stop)
 def stop(self):self.app.shutdown();self.app.server_close();self.thread.join(timeout=3)
 def request(self,path,method='GET',data=None,headers=None):
  body=None if data is None else json.dumps(data).encode();request=urllib.request.Request(f'http://127.0.0.1:{self.app.server_port}'+path,data=body,headers=headers or {},method=method)
  try:
   with urllib.request.urlopen(request,timeout=5) as response:return response.status,response.headers,response.read()
  except urllib.error.HTTPError as error:return error.code,error.headers,error.read()
 def test_public_session_admin_security(self):
  code,headers,body=self.request('/r/'+self.r['slug']);self.assertEqual(code,200);self.assertIn(b'viewport',body)
  code,_,body=self.request('/api/public/'+self.r['slug']);self.assertEqual(json.loads(body)['games'][0]['id'],'ER05')
  self.assertEqual(self.request('/api/admin/overview')[0],403)
  code,headers,body=self.request('/api/login','POST',{'email':'admin@example.test','password':'sufficient-password'},{'Content-Type':'application/json'});self.assertEqual(code,200)
  csrf=json.loads(body)['csrf'];cookie=headers['Set-Cookie'].split(';')[0]
  self.assertEqual(self.request('/api/admin/restaurants/'+self.r['id']+'/actions','POST',{'action':'suspend'},{'Cookie':cookie,'Content-Type':'application/json'})[0],403)
  code,_,body=self.request('/api/admin/restaurants/'+self.r['id']+'/qr.png',headers={'Cookie':cookie});self.assertEqual(code,200);self.assertEqual(body[:8],b'\x89PNG\r\n\x1a\n')
  code,_,body=self.request('/api/public/'+self.r['slug']+'/sessions','POST',{'gameId':'ER05'},{'Content-Type':'application/json'});s=json.loads(body)
  code,_,body=self.request('/api/admin/restaurants/'+self.r['id']+'/actions','POST',{'action':'suspend'},{'Cookie':cookie,'X-CSRF':csrf,'Content-Type':'application/json'});self.assertEqual(code,200)
  self.assertEqual(self.request('/api/public/'+self.r['slug']+'/sessions','POST',{'gameId':'ER05'},{'Content-Type':'application/json'})[0],403)
  self.assertEqual(self.request('/api/sessions/'+s['sessionId'],headers={'Authorization':'Bearer '+s['token']})[0],403)
 def test_owner_isolation_and_status(self):
  other=self.paid('Other');auth.create_user(self.path,'owner@example.test','owner-password-123','owner',self.r['id'],self.now)
  code,headers,body=self.request('/api/login','POST',{'email':'owner@example.test','password':'owner-password-123'},{'Content-Type':'application/json'});cookie=headers['Set-Cookie'].split(';')[0];csrf=json.loads(body)['csrf']
  h={'Cookie':cookie,'X-CSRF':csrf,'Content-Type':'application/json'}
  self.assertEqual(self.request('/api/admin/restaurants/'+other['id'],headers=h)[0],403)
  self.assertEqual(self.request('/api/admin/restaurants','POST',{'name':'Nope'},h)[0],403)
  self.assertEqual(len(json.loads(self.request('/api/admin/overview',headers=h)[2])['restaurants']),1)
  self.assertEqual(self.request('/api/admin/restaurants/'+self.r['id']+'/stats',headers=h)[0],200)
