import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
const content={
 'catalog.json':JSON.parse(readFileSync(new URL('../content/catalog.json',import.meta.url))),
 'receta-secreta.json':JSON.parse(readFileSync(new URL('../content/receta-secreta.json',import.meta.url))),
 'C01.json':JSON.parse(readFileSync(new URL('../content/C01.json',import.meta.url))),
 'A06.json':JSON.parse(readFileSync(new URL('../content/A06.json',import.meta.url))),
 'C07.json':JSON.parse(readFileSync(new URL('../content/C07.json',import.meta.url)))
};
let count=0;
async function mount(saved={},caseId='receta-secreta'){
 const dom=new JSDOM('<!doctype html><div id="app"></div>',{url:`https://example.test/engine/v3/?case=${caseId}`});
 for(const [key,value] of Object.entries(saved))dom.window.localStorage.setItem(key,value);
 dom.window.scrollTo=()=>{};globalThis.window=dom.window;globalThis.document=dom.window.document;
 globalThis.fetch=async path=>({ok:true,json:async()=>structuredClone(content[String(path).split('/').at(-1)])});
 await import(`../src/app.js?integration=${++count}`);await new Promise(r=>setTimeout(r,0));
 return dom;
}
const click=(d,action,value)=>{const el=[...d.querySelectorAll(`button[data-action="${action}"]`)].find(x=>value===undefined||x.dataset.value===value);assert.ok(el,`missing ${action}:${value}`);el.click();return el;};
const checkpoint=dom=>Object.fromEntries(Object.keys(dom.window.localStorage).map(k=>[k,dom.window.localStorage.getItem(k)]));
test('QA focus regression: five keyboard inspections keep focus on chosen object',async()=>{
 const dom=await mount();const d=dom.window.document;click(d,'mode','normal');click(d,'go','room0');
 for(const id of ['clock','board','lock']){
  if(id==='lock')break;
  click(d,'inspect',id);assert.equal(d.activeElement.dataset.value,id);
  assert.match(d.querySelector('[role="status"]').textContent,/Guardada/);
 }
 click(d,'go','hub');click(d,'go','room1');for(const id of ['ticket','video','napkin']){click(d,'inspect',id);assert.equal(d.activeElement.dataset.value,id);}
 dom.window.close();
});
test('catalog switches cases with separate saves and restores exact context',async()=>{
 let dom=await mount();let d=dom.window.document;click(d,'mode','normal');click(d,'go','suspects');click(d,'go','person:nico');click(d,'talk','2-1');assert.equal(d.activeElement.dataset.value,'2-1');
 const saved=checkpoint(dom);dom.window.close();dom=await mount(saved);d=dom.window.document;assert.match(d.querySelector('.speech').textContent,/checador/);assert.equal(d.activeElement.dataset.value,'2-1');
 click(d,'pause');click(d,'go','catalog');click(d,'case','C01');await new Promise(r=>setTimeout(r,0));assert.match(d.querySelector('h1').textContent,/mural/);
 click(d,'mode','casual');click(d,'go','mural');click(d,'inspect','E1');assert.equal(d.activeElement.dataset.value,'E1');
 const saved2=checkpoint(dom);assert.ok(saved2['mt:v3:C01']);assert.ok(saved2['mt:v3:receta-secreta']);dom.window.close();
 dom=await mount(saved2,'C01');d=dom.window.document;assert.match(d.querySelector('.focus-card').textContent,/Foto automática/);dom.window.close();
});
test('C01 comparison, exact proof, alternative and action are playable in DOM',async()=>{
 const dom=await mount({},'C01'),d=dom.window.document;click(d,'mode','casual');
 click(d,'go','mural');for(const id of ['E1','E5'])click(d,'inspect',id);
 click(d,'go','hub');click(d,'go','taller');for(const id of ['E2','E3','E6'])click(d,'inspect',id);
 click(d,'go','compare');click(d,'compare-select','E1');click(d,'compare-select','E6');assert.equal(d.querySelectorAll('.compare-card').length,2);
 click(d,'interpret','marca-alternativa:uno');assert.equal(JSON.parse(dom.window.localStorage.getItem('mt:v3:C01')).interpreted.length,0);
 click(d,'interpret','marca-alternativa:dos');click(d,'compare-select','E6');click(d,'compare-select','E3');click(d,'interpret','ventana:critico');
 click(d,'go','hub');click(d,'go','accuse');click(d,'claim-proof','E1');click(d,'claim-proof','E6');click(d,'claim-proof','E5');click(d,'demonstrate','carro-triangular');assert.match(d.querySelector('[role="status"]').textContent,/no sustentan/);
 click(d,'claim-proof','E5');click(d,'demonstrate','carro-triangular');click(d,'claim','acceso-critico');click(d,'claim-proof','E1');click(d,'claim-proof','E3');click(d,'demonstrate','acceso-critico');
 click(d,'suspect','beto');click(d,'action-choice','panel-norte');click(d,'solve');assert.match(d.querySelector('h1').textContent,/verdad/);dom.window.close();
});
test('mobile CSS defines targets and 320px adaptation without claiming device testing',()=>{
 const css=readFileSync(new URL('../src/style.css',import.meta.url),'utf8');assert.match(css,/min-height:48px/);assert.match(css,/@media\(max-width:360px\)/);assert.match(css,/safe-area-inset-bottom/);
});
test('browser back restores selected object, and forward returns to notes',async()=>{
 const dom=await mount({},'C01'),d=dom.window.document;click(d,'mode','normal');click(d,'go','mural');click(d,'inspect','E1');click(d,'go','notes');
 assert.equal(d.querySelector('.focus-card'),null);
 dom.window.history.back();await new Promise(r=>setTimeout(r,25));
 assert.match(d.querySelector('.focus-card')?.textContent||'',/Foto automática/);
 assert.equal(d.activeElement.dataset.value,'E1');
 dom.window.history.forward();await new Promise(r=>setTimeout(r,25));
 assert.match(d.querySelector('h1').textContent,/cuaderno/);
 dom.window.close();
});
test('browser back and forward across cases restores correct catalogue context',async()=>{
 const dom=await mount(),d=dom.window.document;click(d,'go','catalog');click(d,'case','C01');await new Promise(r=>setTimeout(r,10));assert.match(d.querySelector('h1').textContent,/mural/);
 dom.window.history.back();await new Promise(r=>setTimeout(r,40));assert.match(d.querySelector('h1').textContent,/Aventuras/);assert.match(d.querySelector('.header strong').textContent,/Aventuras/);
 dom.window.history.forward();await new Promise(r=>setTimeout(r,40));assert.match(d.querySelector('h1').textContent,/mural/);dom.window.close();
});
