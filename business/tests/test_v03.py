"""Regressions for the independent V0.2 audit. No public server is contacted."""
import hashlib,json,shutil,sqlite3,tempfile,threading,time,unittest,urllib.request
from pathlib import Path
from business import access,backup,content,db,notices,service
from business.tests import test_v02 as base
NOW=base.NOW

class V03(unittest.TestCase):
 setUp=base.V02.setUp
 start=base.V02.start
 def test_migrate_v2_preserves_rows_and_defaults_consent_off(self):
  old=self.path.parent/'v2.db'
  with sqlite3.connect(old) as conn:
   conn.executescript(db.SCHEMA+db.MIGRATION_2)
   conn.execute('PRAGMA user_version=2')
   conn.execute("INSERT INTO games VALUES ('A06','Biblioteca','escape',1,4,5,25,1)")
  db.migrate(old);db.migrate(old)
  with db.connect(old) as conn:
   self.assertEqual(conn.execute('PRAGMA user_version').fetchone()[0],3)
   self.assertEqual(conn.execute("SELECT title FROM games WHERE id='A06'").fetchone()[0],'Biblioteca')
 def test_assets_do_not_renew_session_and_integrity_sweep(self):
  s=self.start();sid=s['sessionId']
  with db.connect(self.path) as conn:before=conn.execute('SELECT expires_at,last_seen_at FROM play_sessions WHERE id=?',(sid,)).fetchone()
  for _ in range(30):
   access.resume(self.path,sid,s['token'],NOW+10,renew=False)
   self.assertIn(b'Engine fixture',content.asset(self.path,self.hash,'index.html')[0])
  with db.connect(self.path) as conn:after=conn.execute('SELECT expires_at,last_seen_at FROM play_sessions WHERE id=?',(sid,)).fetchone()
  self.assertEqual(tuple(before),tuple(after));self.assertEqual(content.verify_packages(self.path),1)
  archive=self.path.parent/'content'/f'{self.hash}.zip';archive.write_bytes(b'tampered')
  with self.assertRaises(RuntimeError):content.asset(self.path,self.hash,'index.html')
  with self.assertRaises(RuntimeError):content.verify_packages(self.path)
 def test_incremental_migration_consent_and_simulated_delivery(self):
  with db.connect(self.path) as conn:
   self.assertEqual(conn.execute('PRAGMA user_version').fetchone()[0],3)
   self.assertEqual(conn.execute('SELECT notice_consent FROM restaurants').fetchone()[0],0)
  end=service.get_restaurant(self.path,self.r['id'])['paid_until'];service.tick(self.path,end)
  ledger=self.path.parent/'receipts.jsonl'
  self.assertEqual(notices.simulate(self.path,ledger,end+1),[]);self.assertFalse(ledger.exists())
  service.update_restaurant(self.path,self.r['id'],{'notice_consent':True},self.actor,NOW)
  self.assertEqual(notices.simulate(self.path,ledger,end+1),['delivered'])
  self.assertEqual(len(ledger.read_text().splitlines()),1)
  self.assertEqual(notices.simulate(self.path,ledger,end+2),[])
  with self.assertRaises(ValueError):service.update_restaurant(self.path,self.r['id'],{'notice_consent':1},self.actor,NOW)
 def test_grouped_alerts_page_after_filter(self):
  for i in range(27):
   r=service.create_restaurant(self.path,'Alerta '+str(i),self.actor,NOW)
   service.record_payment(self.path,r['id'],'PAY-'+str(i),'cash',self.actor,NOW)
  end=service.get_restaurant(self.path,self.r['id'])['paid_until'];service.tick(self.path,end)
  first=service.alerts(self.path,10,0);last=service.alerts(self.path,10,20)
  self.assertEqual(first['total'],28);self.assertEqual(len(first['items']),10)
  self.assertEqual(len(last['items']),8);self.assertEqual(sum(g['count'] for g in first['groups']),28)
 def test_host_loss_restore_separate_directory(self):
  s=self.start();snap=self.path.parent/'off-host.zip';backup.snapshot(self.path,snap)
  new=tempfile.TemporaryDirectory();self.addCleanup(new.cleanup)
  restored=Path(new.name)/'business.db';backup.restore(snap,restored)
  self.assertEqual(access.resume(restored,s['sessionId'],s['token'],NOW+5)['contentHash'],self.hash)
  self.assertIn(b'Engine fixture',content.asset(restored,self.hash,'index.html')[0])

class HTTP03(unittest.TestCase):
 setUp=base.HTTP.setUp
 request=base.HTTP.request
 def test_nat_40_devices_asset_revalidation_without_writes(self):
  headers={'Content-Type':'application/json'};slug=self.r['slug'];sessions=[]
  for _ in range(40):
   code,h,body=self.request('/api/public/'+slug+'/sessions','POST',{'gameId':'ER05'},headers)
   self.assertEqual(code,201);sessions.append((json.loads(body),h['Set-Cookie'].split(';')[0]))
  sid=sessions[0][0]['sessionId']
  with db.connect(self.path) as conn:before=conn.execute('SELECT last_seen_at FROM play_sessions WHERE id=?',(sid,)).fetchone()[0]
  for session,cookie in sessions:
   for asset in ['index.html','main.js','style.css']:
    code,h,_=self.request('/play/'+session['sessionId']+'/'+asset,headers={'Cookie':cookie});self.assertEqual(code,200)
    self.assertIn('private',h['Cache-Control']);self.assertIn('must-revalidate',h['Cache-Control'])
    self.assertIn("script-src 'self'",h['Content-Security-Policy'])
    self.assertNotIn('unsafe-inline',h['Content-Security-Policy'])
   code,h,_=self.request('/play/'+session['sessionId']+'/main.js',headers={'Cookie':cookie,'If-None-Match':h['ETag']})
   # The last ETag is for style.css; this GET is still authorized and returns the JS.
   self.assertEqual(code,200)
   for _ in range(16):
    self.assertEqual(self.request('/play/'+session['sessionId']+'/index.html',headers={'Cookie':cookie})[0],200)
  with db.connect(self.path) as conn:after=conn.execute('SELECT last_seen_at FROM play_sessions WHERE id=?',(sid,)).fetchone()[0]
  self.assertEqual(before,after)
  first,cookie=sessions[0]
  code,h,_=self.request(first['contentUrl'],headers={'Cookie':cookie});etag=h['ETag']
  self.assertEqual(self.request(first['contentUrl'],headers={'Cookie':cookie,'If-None-Match':etag})[0],304)
  service.action(self.path,self.r['id'],'revoke',self.actor,NOW+1);self.app.clock=lambda:NOW+2
  self.assertEqual(self.request(first['contentUrl'],headers={'Cookie':cookie,'If-None-Match':etag})[0],403)
