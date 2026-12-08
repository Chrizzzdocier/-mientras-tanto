import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {validateAdventure} from '../src/schema.js';
import {fresh,restore} from '../src/session.js';
import {legalMoves,movePiece,undoMove,startBoard,analyzeBoard} from '../src/modes/escape.js';
import {takeObject,setObjectState,combineObjects} from '../src/inventory.js';
import {attempt,evaluate} from '../src/rules.js';
import {interpret,demonstrate} from '../src/inference.js';
const a06=JSON.parse(readFileSync(new URL('../content/A06.json',import.meta.url)));
const c07=JSON.parse(readFileSync(new URL('../content/C07.json',import.meta.url)));
let serial=0;
async function mount(caseId,saved={}){
 const dom=new JSDOM('<div id="app"></div>',{url:`https://example.test/engine/v3/?case=${caseId}`});
 for(const [k,v] of Object.entries(saved))dom.window.localStorage.setItem(k,v);
 dom.window.scrollTo=()=>{};globalThis.window=dom.window;globalThis.document=dom.window.document;
 globalThis.fetch=async path=>({ok:true,json:async()=>JSON.parse(readFileSync(new URL(`../content/${String(path).split('/').at(-1)}`,import.meta.url)))});
 await import(`../src/app.js?expansion=${++serial}`);await new Promise(r=>setTimeout(r,0));return dom;
}
function click(d,action,value){const el=[...d.querySelectorAll(`button[data-action="${action}"]`)].find(x=>value===undefined||x.dataset.value===value);assert.ok(el,`missing ${action}:${value}`);el.click();}
const saved=dom=>Object.fromEntries(Object.keys(dom.window.localStorage).map(k=>[k,dom.window.localStorage.getItem(k)]));
test('A06/C07 validate, all three board modes are reachable and invalid moves preserve state',()=>{
 assert.deepEqual(validateAdventure(a06),[]);assert.deepEqual(validateAdventure(c07),[]);
 for(const mode of Object.keys(a06.modes))assert.equal(analyzeBoard(a06.escape,mode).solvable,true);
 const b=startBoard(a06.escape,'expert'),before=structuredClone(b);
 assert.equal(movePiece(a06.escape,b,'carro','C2').ok,false);assert.deepEqual(b,before);
 assert.ok(legalMoves(a06.escape,b,'caja').includes('C1'));assert.equal(movePiece(a06.escape,b,'caja','B1').ok,false);
 movePiece(a06.escape,b,'caja','C1');assert.equal(undoMove(a06.escape,b),true);assert.deepEqual(b.positions,before.positions);
});
test('A06 object state, recipe and session recovery preserve mechanism and current page',()=>{
 const s=fresh(a06,'expert');assert.equal(takeObject(a06,s,'tarjeta').ok,false);
 assert.equal(setObjectState(a06,s,'plano','abierto').ok,true);assert.ok(s.seen.includes('plan-riel'));
 s.seen.push('salida-segura');assert.equal(takeObject(a06,s,'tarjeta').ok,true);assert.equal(takeObject(a06,s,'marcador').ok,true);
 assert.equal(combineObjects(a06,s,'tarjeta','marcador').ok,true);assert.ok(s.inventory.held.includes('guia'));
 s.page='board';movePiece(a06.escape,s.escape,'caja','C1');s.escape.selected='carro';
 const restored=restore(JSON.stringify(s),a06);assert.equal(restored.page,'board');assert.equal(restored.escape.positions.caja,'C1');assert.equal(restored.escape.selected,'carro');assert.ok(restored.inventory.held.includes('guia'));
});
test('C07 alternative evidence sets need interpretation and reject indiscriminate selection',()=>{
 const s=fresh(c07,'normal');s.seen=c07.evidence.map(e=>e.id);
 assert.equal(demonstrate(c07,s,'alcance',['viral_crop','original_crop']).ok,false);
 assert.equal(interpret(c07,s,'foto-original','parcial').ok,true);
 assert.equal(demonstrate(c07,s,'alcance',['viral_crop','original_crop','layout_proof']).ok,false);
 assert.equal(demonstrate(c07,s,'alcance',['viral_crop','original_crop']).ok,true);
 for(const [comparison,relation] of [['servicio-archivo','canales'],['origen-foto','revision4']])assert.equal(interpret(c07,s,comparison,relation).ok,true);
 assert.equal(demonstrate(c07,s,'servicio',['dispatch_ledger','original_crop']).ok,true);
 assert.equal(demonstrate(c07,s,'procedencia',['archive_manifest','viral_crop']).ok,true);
 assert.equal(evaluate(c07,s).ok,false);
 assert.equal(attempt(c07,s,'clasificar','archivo|archivo').ok,false);
 assert.equal(attempt(c07,s,'clasificar','archivo|servicio').ok,true);s.answers.aviso='terraza';
 assert.equal(evaluate(c07,s).ok,true);
 const alt=fresh(c07,'casual');alt.seen=c07.evidence.map(e=>e.id);
 for(const [comparison,relation] of [['foto-imprenta','parcial'],['servicio-imprenta','canales']])assert.equal(interpret(c07,alt,comparison,relation).ok,true);
 assert.equal(demonstrate(c07,alt,'alcance',['viral_crop','layout_proof']).ok,true);
 assert.equal(demonstrate(c07,alt,'servicio',['dispatch_ledger','layout_proof']).ok,true);alt.answers.aviso='terraza';
 assert.equal(evaluate(c07,alt).ok,true);
});
test('DOM A06 touch actions, undo and resumed board preserve exact cell and selection',async()=>{
 let dom=await mount('A06'),d=dom.window.document;click(d,'mode','expert');click(d,'go','biblioteca');click(d,'object-state','plano:abierto');click(d,'take','tarjeta');click(d,'go','hub');click(d,'go','deposito');click(d,'inspect','salida-segura');click(d,'take','marcador');click(d,'go','inventory');click(d,'inventory-select','tarjeta');click(d,'inventory-select','marcador');click(d,'combine');click(d,'go','board');
 click(d,'select-piece','caja');click(d,'move-selected','C1');click(d,'select-piece','carro');
 let data=saved(dom);dom.window.close();dom=await mount('A06',data);d=dom.window.document;
 assert.equal(d.querySelector('.board-cell.selected').dataset.value,'carro');assert.equal(d.querySelector('[data-action="select-piece"][data-value="caja"]').textContent.includes('C1'),true);
 click(d,'undo');assert.ok(d.querySelector('[data-action="select-piece"][data-value="caja"]').textContent.includes('C2'));
 click(d,'restart-board');assert.match(d.querySelector('.toast').textContent,/confirmar/);click(d,'restart-board');assert.match(d.querySelector('.toast').textContent,/reiniciado/);dom.window.close();
});
test('DOM C07 document selections and inventory survive reload',async()=>{
 let dom=await mount('C07'),d=dom.window.document;click(d,'mode','normal');click(d,'go','mesa');click(d,'object-state','fotografia:abierta');click(d,'take','trozo-foto');click(d,'go','hub');click(d,'go','imprenta');click(d,'inspect','layout_proof');click(d,'take','tira-imprenta');click(d,'go','inventory');
 click(d,'inventory-select','trozo-foto');click(d,'inventory-select','tira-imprenta');click(d,'combine');assert.match(d.querySelector('.object-grid').textContent,/Cabecera ensamblada/);
 click(d,'go','hub');click(d,'go','archivo');click(d,'inspect','archive_manifest');click(d,'go','hub');click(d,'go','imprenta');click(d,'inspect','dispatch_ledger');click(d,'go','hub');click(d,'go','imprenta');click(d,'inspect','source-sorter');
 click(d,'assembly-choice','clasificar:0:archivo');let data=saved(dom);dom.window.close();dom=await mount('C07',data);d=dom.window.document;
 assert.ok(d.querySelector('[data-value="clasificar:0:archivo"].selected'));click(d,'assembly-choice','clasificar:1:servicio');click(d,'attempt','clasificar');assert.match(d.querySelector('[role="status"]').textContent,/Prueba guardada/);dom.window.close();
});
test('A06 complete route via legal moves, expert requires guide and both goals',()=>{
 const config=a06.escape,s=fresh(a06,'expert');s.seen=['plan-riel','registro-carro','salida-segura'];
 const key=positions=>JSON.stringify(config.pieces.map(p=>positions[p.id]||null));
 const queue=[{positions:s.escape.positions,path:[]}],seen=new Set([key(s.escape.positions)]);let solution;
 for(let i=0;i<queue.length;i++){
  const item=queue[i];if(Object.entries(config.goals).every(([id,dest])=>item.positions[id]===dest)){solution=item.path;break;}
  for(const p of config.pieces){if(!item.positions[p.id])continue;for(const dest of legalMoves(config,{positions:item.positions},p.id)){
   const positions={...item.positions,[p.id]:dest},id=key(positions);if(!seen.has(id)){seen.add(id);queue.push({positions,path:[...item.path,[p.id,dest]]});}
  }}
 }
 assert.ok(solution.length>=6);for(const [piece,dest] of solution)assert.equal(movePiece(config,s.escape,piece,dest).ok,true);
 assert.equal(evaluate(a06,s).ok,false);
 setObjectState(a06,s,'plano','abierto');takeObject(a06,s,'tarjeta');takeObject(a06,s,'marcador');combineObjects(a06,s,'tarjeta','marcador');
 assert.equal(evaluate(a06,s).ok,true);
});
test('C07 expert reconstruction requires matching comparison, assembly, and final decision',()=>{
 const s=fresh(c07,'expert');s.seen=c07.evidence.map(e=>e.id).filter(id=>!['clasifica_fuente','rearmar_cabecera'].includes(id));s.answers.aviso='terraza';
 for(const [id,relation] of [['foto-original','parcial'],['servicio-archivo','canales'],['origen-foto','revision4']])assert.equal(interpret(c07,s,id,relation).ok,true);
 for(const [claim,proof] of [['alcance',['viral_crop','original_crop']],['servicio',['dispatch_ledger','original_crop']],['procedencia',['archive_manifest','viral_crop']]])assert.equal(demonstrate(c07,s,claim,proof).ok,true);
 assert.equal(evaluate(c07,s).ok,false);assert.equal(attempt(c07,s,'clasificar','archivo|servicio').ok,true);assert.equal(attempt(c07,s,'rearmar','terraza|cerrado').ok,true);
 assert.equal(demonstrate(c07,s,'reconstruccion',['archive_manifest','rearmar_cabecera']).ok,false);
 assert.equal(interpret(c07,s,'cabecera-manifiesto','filas').ok,true);
 assert.equal(demonstrate(c07,s,'reconstruccion',['archive_manifest','rearmar_cabecera']).ok,true);
 assert.equal(evaluate(c07,s).ok,true);
});
