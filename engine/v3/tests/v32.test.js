import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {validateAdventure} from '../src/schema.js';
import {fresh,restore} from '../src/session.js';
import {takeObject,combineObjects} from '../src/inventory.js';
import {startLayers,installTable,changeLayer,undoLayer,layersComplete} from '../src/modes/layers.js';
import {analyzeBoard,legalMoves,canOperateBoard} from '../src/modes/escape.js';
import {interpret} from '../src/inference.js';
import {evaluate} from '../src/rules.js';
const load=id=>JSON.parse(readFileSync(new URL(`../content/${id}.json`,import.meta.url)));
const a=load('A06'),c=load('C07'),er=load('ER05');
let count=0;
async function mount(id,saved={}){
 const dom=new JSDOM('<div id="app"></div>',{url:`https://example.test/engine/v3/?case=${id}`});
 for(const [k,v] of Object.entries(saved))dom.window.localStorage.setItem(k,v);dom.window.scrollTo=()=>{};
 globalThis.window=dom.window;globalThis.document=dom.window.document;
 globalThis.fetch=async path=>({ok:true,json:async()=>load(String(path).split('/').at(-1).replace('.json','')==='catalog'?'catalog':String(path).split('/').at(-1).replace('.json',''))});
 await import(`../src/app.js?v32=${++count}`);await new Promise(r=>setTimeout(r,0));return dom;
}
const click=(d,action,value)=>{const b=[...d.querySelectorAll(`button[data-action="${action}"]`)].find(x=>value===undefined||x.dataset.value===value);assert.ok(b,`${action}:${value}`);b.click();};
const saved=dom=>Object.fromEntries(Object.keys(dom.window.localStorage).map(k=>[k,dom.window.localStorage.getItem(k)]));
test('three adventures validate; A06 keeps Dot C3 to C4 edge and deeper expert route',()=>{
 for(const story of [a,c,er])assert.deepEqual(validateAdventure(story),[]);
 for(const [mode,min] of [['casual',9],['normal',10],['expert',11]])assert.equal(analyzeBoard(a.escape,mode).depth,min);
 const b={positions:{persona:'A4',carro:'B4',S2:'C2',S3:'B3'}};
 assert.ok(!legalMoves(a.escape,b,'carro').includes('C4'));
 b.positions.carro='C3';b.positions.S3='B3';assert.ok(legalMoves(a.escape,b,'carro').includes('C4'));
 const s=fresh(a,'normal');assert.equal(canOperateBoard(a.escape,s).ok,false);s.seen=['plan-riel','salida-segura'];takeObject(a,s,'tarjeta');takeObject(a,s,'marcador');combineObjects(a,s,'tarjeta','marcador');assert.equal(canOperateBoard(a.escape,s).ok,true);
});
test('C07 authored assets map only canonical IDs and their state variants are real',()=>{
 const byId=Object.fromEntries(c.scenes.map(s=>[s.id,s]));
 assert.ok(byId.mesa.art.src.endsWith('c07-terraza.svg'));assert.ok(byId.imprenta.art.src.endsWith('c07-taller.svg'));
 assert.ok(byId.archivo.objects.some(o=>o.evidenceId==='archive_manifest'));assert.ok(byId.comedor.objects.some(o=>o.evidenceId==='comedor_ticket'));
 for(const scene of [byId.mesa,byId.archivo,byId.imprenta]){
  const pins=scene.objects.filter(o=>o.artId);assert.equal(Object.keys(scene.art.variants).length,2**pins.length);
  for(const [mask,path] of Object.entries(scene.art.variants)){
   const svg=readFileSync(new URL(`../${path.replace('./','')}`,import.meta.url),'utf8');
   for(const [i,pin] of pins.entries()){
    const state=`s-${scene.id==='mesa'?'terraza':scene.id==='imprenta'?'taller':scene.id}-${pin.artId}-${mask[i]==='1'?'inspeccion':'reposo'}`;
    assert.match(svg,new RegExp(`id="${state}"[^>]*>`));assert.doesNotMatch(svg,new RegExp(`id="${state}"[^>]*display="none"`));
   }
  }
 }
});
test('ER05 cannot operate before installation, invalid alignment cannot register, undo is exact',()=>{
 const s=fresh(er,'expert');assert.equal(changeLayer(er.escape,s,'azul','flip').ok,false);
 s.seen=['persiana-plano','guia_actual'];takeObject(er,s,'persiana');takeObject(er,s,'soporte');combineObjects(er,s,'persiana','soporte');assert.equal(installTable(er.escape,s).ok,true);
 assert.equal(changeLayer(er.escape,s,'azul','verify').ok,false);changeLayer(er.escape,s,'azul','flip');assert.equal(changeLayer(er.escape,s,'azul','verify').ok,true);
 changeLayer(er.escape,s,'dorado','rotate');assert.equal(undoLayer(s).ok,true);assert.equal(s.layers.layers.dorado.rotation,0);
 assert.equal(layersComplete(er.escape,s),false);assert.equal(evaluate(er,s).ok,false);
});
test('ER05 each difficulty resolves with stateful layers; expert refutes old guide',()=>{
 for(const mode of Object.keys(er.modes)){
  const s=fresh(er,mode);s.seen=er.evidence.map(e=>e.id);takeObject(er,s,'persiana');takeObject(er,s,'soporte');combineObjects(er,s,'persiana','soporte');installTable(er.escape,s);
  for(const id of er.escape.variants[mode].layers){const target=er.escape.layers.find(l=>l.id===id).target;for(let i=0;i<target.rotation;i++)changeLayer(er.escape,s,id,'rotate');if(target.flipped)changeLayer(er.escape,s,id,'flip');assert.equal(changeLayer(er.escape,s,id,'verify').ok,true);}
  if(mode==='expert'){assert.equal(evaluate(er,s).ok,false);assert.equal(interpret(er,s,'guia-vigente','igual').ok,false);assert.equal(interpret(er,s,'guia-vigente','vigente').ok,true);}
  assert.equal(evaluate(er,s).ok,true);
  s.page='board';const copy=restore(JSON.stringify(s),er);assert.equal(copy.page,'board');assert.deepEqual(copy.layers,s.layers);
 }
});
test('ER05 DOM full route survives interruption, navigation shell stays mounted on actions',async()=>{
 let dom=await mount('ER05'),d=dom.window.document;click(d,'mode','normal');click(d,'go','camarin');const header=d.querySelector('.header');click(d,'inspect','persiana-plano');click(d,'take','persiana');assert.equal(d.querySelector('.header'),header);
 click(d,'go','hub');click(d,'go','ventana');click(d,'inspect','guia_actual');click(d,'take','soporte');click(d,'go','inventory');click(d,'inventory-select','persiana');click(d,'inventory-select','soporte');click(d,'combine');click(d,'go','board');
 click(d,'install-table');click(d,'layer-action','negro:verify');click(d,'layer-action','azul:flip');click(d,'layer-action','azul:verify');click(d,'layer-action','dorado:rotate');
 const checkpoint=saved(dom);dom.window.close();dom=await mount('ER05',checkpoint);d=dom.window.document;assert.equal(d.querySelector('[data-value="dorado:rotate"]').closest('.layer-card').textContent.includes('90°'),true);
 click(d,'layer-action','dorado:rotate');click(d,'layer-action','dorado:verify');click(d,'go','hub');click(d,'go','prensa');click(d,'inspect','registro_capas');click(d,'go','hub');click(d,'go','camarin');click(d,'inspect','sello-fecha');click(d,'go','board');click(d,'solve');assert.match(d.querySelector('.finish').textContent,/ilustración/);dom.window.close();
});
test('ER05 corrupted checkpoint resets and old cases still have separate sessions',()=>{
 const s=fresh(er,'normal');s.layers.layers.azul.rotation=99;assert.deepEqual(restore(JSON.stringify(s),er),fresh(er));assert.notEqual(fresh(a).adventureId,fresh(er).adventureId);
});
test('V3.1 saves migrate A06/C07 without losing seen, board or consumed objects',()=>{
 const old=fresh(a,'normal');old.contentVersion='3.1.0';old.page='board';old.seen=['plan-riel','salida-segura'];takeObject(a,old,'tarjeta');takeObject(a,old,'marcador');combineObjects(a,old,'tarjeta','marcador');old.escape.positions.caja=undefined;const restored=restore(JSON.stringify(old),a);
 assert.equal(restored.contentVersion,'3.2.0');assert.equal(restored.page,'board');assert.ok(restored.inventory.held.includes('guia'));
 assert.equal(takeObject(a,restored,'tarjeta').ok,false);
 const past=fresh(c);past.contentVersion='3.1.0';past.page='mesa';past.seen=['viral_crop'];assert.equal(restore(JSON.stringify(past),c).page,'mesa');
});
test('board reset needs two touches and does not erase collected clues',async()=>{
 const dom=await mount('A06'),d=dom.window.document;click(d,'mode','casual');click(d,'go','biblioteca');click(d,'inspect','registro-carro');click(d,'go','board');click(d,'select-piece','S2');click(d,'move-selected','B2');
 click(d,'restart-board');let s=JSON.parse(dom.window.localStorage.getItem('mt:v3:A06'));assert.equal(s.escape.positions.S2,'B2');assert.equal(s.restartArmed,true);
 click(d,'restart-board');s=JSON.parse(dom.window.localStorage.getItem('mt:v3:A06'));assert.equal(s.escape.positions.S2,'A2');assert.ok(s.seen.includes('registro-carro'));dom.window.close();
});
test('C07 illustrated phone hotspot changes both evidence and visible art state',async()=>{
 const dom=await mount('C07'),d=dom.window.document;click(d,'mode','casual');click(d,'go','mesa');
 assert.ok(d.querySelector('.authored-art').getAttribute('src').endsWith('-0.svg'));
 const phone=d.querySelector('.scene-stage [data-action="object-state"][data-value="fotografia:abierta"]');assert.ok(phone);phone.click();
 assert.ok(d.querySelector('.authored-art').getAttribute('src').endsWith('-1.svg'));
 assert.match(d.querySelector('.focus-card').textContent,/foto/i);assert.equal(d.activeElement.dataset.value,'viral_crop');dom.window.close();
});
