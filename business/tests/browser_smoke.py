"""Real headless Chromium smoke run at mobile widths. Optional: python -m business.tests.browser_smoke"""
import json, tempfile, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from business import auth,db,service,catalog
from business.server import BusinessServer

with tempfile.TemporaryDirectory() as root:
 evidence=Path('business/evidence/v03');evidence.mkdir(parents=True,exist_ok=True)
 path=Path(root)/'browser.db';db.migrate(path);now=time.time()
 admin=auth.create_user(path,'admin@example.test','browser-test-password')
 game={'id':'ER05','title':'Cámara de niebla de papel','category':'escape','minPlayers':1,'maxPlayers':4,'minMinutes':10,'maxMinutes':25}
 catalog.create_game(path,game,admin,now);catalog.release(path,'ER05','1.0','/engine/v3/?case=ER05',now-10,admin,now)
 app=BusinessServer(('127.0.0.1',0),str(path),f'http://127.0.0.1:8008')
 app.public_base=f'http://127.0.0.1:{app.server_port}';app.public_origin=app.public_base
 app.start_scheduler();thread=threading.Thread(target=app.serve_forever,daemon=True);thread.start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
   results=[]
   for width in (320,375,390):
    page=browser.new_page(viewport={'width':width,'height':720},device_scale_factor=1,is_mobile=True,has_touch=True)
    errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(f'http://127.0.0.1:{app.server_port}/admin/');page.get_by_label('Correo',exact=True).fill('admin@example.test');page.get_by_label('Contraseña').fill('browser-test-password');page.get_by_role('button',name='Entrar').click()
    page.get_by_role('heading',name='Establecimientos').wait_for()
    if width==375:
     page.get_by_label('Nombre',exact=True).first.fill('Café de prueba');page.get_by_role('button',name='Crear establecimiento').click();page.get_by_text('Café de prueba').wait_for()
     page.get_by_role('button',name='Abrir').first.click();page.get_by_text('QR permanente:').wait_for()
     page.get_by_placeholder('Referencia única o recibo').fill('EFECTIVO-001');page.once('dialog',lambda dialog:dialog.accept());page.get_by_role('button',name='Registrar $300 MXN').click();page.get_by_text('Pago registrado').wait_for()
     r=service.overview(path)['restaurants'][0]
     client=browser.new_page(viewport={'width':width,'height':720},is_mobile=True,has_touch=True)
     client.goto(f'http://127.0.0.1:{app.server_port}/r/{r["slug"]}');client.get_by_text('Cámara de niebla de papel').wait_for();client.get_by_role('button',name='Empezar').click();client.get_by_text('Partida guardada').wait_for();client.reload();client.get_by_role('button',name='Continuar').wait_for();client.close()
    page.screenshot(path=str(evidence/f'admin-{width}.png'),full_page=True)
    results.append({'width':width,'horizontalOverflow':page.evaluate('document.documentElement.scrollWidth > innerWidth'),'pageErrors':errors})
    page.close()
   browser.close()
   print(json.dumps(results))
   assert all(not r['horizontalOverflow'] and not r['pageErrors'] for r in results)
 finally:app.shutdown();app.server_close();thread.join(timeout=3)
