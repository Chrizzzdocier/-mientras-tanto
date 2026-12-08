import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const { chromium }=require('playwright');
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const artifacts=fileURLToPath(new URL('../artifacts/',import.meta.url));mkdirSync(artifacts,{recursive:true});
const server=spawn('python3',['-m','http.server','8765','--directory','../..'],{cwd:new URL('../',import.meta.url).pathname,stdio:'ignore'});
let browser;
try{
 await new Promise(resolve=>setTimeout(resolve,500));
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 const base='http://127.0.0.1:8765/engine/v3/';
 for(const width of [320,375,390,1280]){
  const page=await browser.newPage({viewport:{width,height:760},hasTouch:width<600,isMobile:width<600});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'?case=C01');await page.getByRole('heading',{name:'El mural que cambió de acera'}).waitFor();
  await page.getByRole('button',{name:/Casual/}).click();
  await page.getByRole('button',{name:/Mural/}).click();
  for(const id of ['E1','E5']){
   await page.locator(`[data-action="inspect"][data-value="${id}"]`).click();
   assert.equal(await page.evaluate(()=>document.activeElement?.dataset.value),id);
  }
  await page.reload();assert.match(await page.locator('.focus-card').innerText(),/Plano/);
  const dims=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));
  assert.ok(dims.scroll<=dims.viewport,`overflow at ${width}: ${JSON.stringify(dims)}`);
  await page.getByRole('button',{name:/Cuaderno/}).click();await page.getByRole('button',{name:/Comparar dos/}).click();
  assert.equal(await page.locator('.compare-card').count(),0);
  assert.deepEqual(errors,[]);
  console.log(`PASS ${width}px: launch, touch navigation, focus, reload, notes, no horizontal overflow`);
  await page.close();
  const escapePage=await browser.newPage({viewport:{width,height:760},hasTouch:width<600,isMobile:width<600});
  const escapeErrors=[];escapePage.on('pageerror',e=>escapeErrors.push(e.message));
  await escapePage.goto(base+'?case=A06');await escapePage.getByRole('button',{name:/Casual/}).click();
  await escapePage.getByRole('button',{name:/Tablero espacial/}).click();
  await escapePage.locator('[data-action="select-piece"][data-value="S2"]').click();
  await escapePage.locator('[data-action="move-selected"][data-value="B2"]').click();
  await escapePage.reload();
  assert.ok((await escapePage.locator('[data-action="select-piece"][data-value="S2"]').innerText()).includes('B2'));
  assert.ok(await escapePage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await escapePage.screenshot({path:`${artifacts}/a06-${width}.png`,fullPage:true});
  assert.deepEqual(escapeErrors,[]);console.log(`PASS A06 ${width}px: board movement, reload, no overflow`);await escapePage.close();
  const light=await browser.newPage({viewport:{width,height:760},hasTouch:width<600,isMobile:width<600});
  const lightErrors=[];light.on('pageerror',e=>lightErrors.push(e.message));await light.goto(base+'?case=ER05');
  await light.getByRole('button',{name:/Casual/}).click();await light.getByRole('button',{name:/Mesa de luz/}).click();
  assert.equal(await light.locator('.layer-card').count(),2);
  assert.ok(await light.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await light.screenshot({path:`${artifacts}/er05-${width}.png`,fullPage:true});
  assert.deepEqual(lightErrors,[]);console.log(`PASS ER05 ${width}px: light table, no overflow`);await light.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await page.goto(base);await page.getByRole('button',{name:'Explorar otras aventuras'}).click();
 await page.locator('[data-action="case"][data-value="C01"]').click();
 await page.getByRole('heading',{name:'El mural que cambió de acera'}).waitFor();
 console.log('PASS catalog switches adventure without changing core');
 await page.close();
} finally {if(browser)await browser.close();server.kill();}
