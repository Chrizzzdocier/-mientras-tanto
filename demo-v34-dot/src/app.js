import { validateAdventure } from './schema.js';
import { createStore, fresh } from './session.js';
import { attempt, evaluate } from './rules.js';
import { interpret, demonstrate, isDemonstrated } from './inference.js';
import { renderComparison } from './comparison.js';
import { startBoard, movePiece, undoMove, canOperateBoard } from './modes/escape.js';
import { takeObject, combineObjects, setObjectState } from './inventory.js';
import {installTable,changeLayer,undoLayer} from './modes/layers.js';
import {renderLayerView} from './views/layers.js';
import {renderBoardView, escapeLabel, escapeModeDescription} from './views/board.js';
import {mountSocial} from './social.js';
import {defaultCatalogFilters,renderCatalog,updateCatalogFilter,rouletteProposal} from './views/catalog.js';
import {animatePortrait} from './characters.js';
import {connectBusiness,protectedSession,bindCatalog,matchesReleaseVersion} from './business-bridge.js';
import {validateCatalog} from './catalog.js';
import {activeClock} from './active-time.js';

const root = document.querySelector('#app');
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button = (label, action, value = '', className = '') => `<button type="button" class="${className}" data-action="${action}" data-value="${escape(value)}">${label}</button>`;
let storage;
try { storage = window.localStorage; } catch { storage = { getItem() { throw Error('storage unavailable'); }, setItem() { throw Error('storage unavailable'); } }; }
let story, store, state, catalog, notice = '', business=null, scope='';
const clock=activeClock(Date.now(),!document.hidden);
const catalogFilters=defaultCatalogFilters();
let proposal=null,lastProposal=null,teardownSocial=null,socialId=null,loadGeneration=0;
const canWrite=(starting=false)=>!business||(business.canMutate?.({starting})??true);
function leaveSocial(){if(typeof teardownSocial==='function')teardownSocial();teardownSocial=null;socialId=null;root.dataset.page='';root.dataset.caseId='';}
function showBusinessStatus(status){
 const statusBox=document.querySelector('#business-status');if(!statusBox)return;
 const p=statusBox.querySelector('p'), b=statusBox.querySelector('button');
 const text=!status.writer?'Esta pestaña es de consulta. Cierra la pestaña que tiene la partida y recarga aquí.'
  :['denied','expired'].includes(status.authorization)?'El acceso ya no está vigente. Conserva tu avance; vuelve a abrir la partida desde el QR.'
  :status.authorization==='offline'?'Sin conexión. Puedes continuar en esta pestaña mientras el acceso siga vigente. Los eventos se enviarán al reconectar.'
  :status.accessMode==='completion_only'?'El acceso cambió. Puedes terminar la partida empezada, pero no iniciar otra.'
  :!status.persistent?'El navegador no permite guardar de forma duradera. Mantén esta pestaña abierta.':'';
 if(p.textContent!==text)p.textContent=text;
 statusBox.hidden=!text;b.hidden=status.writer&&status.authorization!=='denied'&&status.authorization!=='expired';
}
function stopWrite(){notice='Puedes consultar el avance, pero esta pestaña no puede guardarlo ahora. Comprueba el acceso o vuelve a la pestaña que está jugando.';drawAndFocus(null,true);}
function openCatalog(){
 if(business)return;
 if(socialId){leaveSocial();loadAdventure(catalog.adventures.find(x=>x.engine!=='social').id,'push',null,true).catch(showError);return;}
 go('catalog');
}
function trackActive(){clock.tick(state,Date.now(),!document.hidden&&canWrite());}
function recordBusiness(type){if(business)void business.record(type,{difficulty:state.mode,...(type==='game_completed'?{activeSeconds:Math.min(7200,Math.round(state.activeSeconds||0))}:{})});}

function drawAndFocus(key, move = false) {
  draw();
  if(state.page.startsWith('person:')){const c=story.characters.find(x=>`person:${x.id}`===state.page),d=c?.dialogue.find(x=>x.id===state.selectedDialogue);animatePortrait(root.querySelector('.layered-portrait'),d?.gesture||'reposo',c?.id);}
  if (!move && !key) return;
  const candidate = [...root.querySelectorAll('button[data-action]')].find(b => `${b.dataset.action}:${b.dataset.value}` === key);
  (candidate || root.querySelector('#main'))?.focus({ preventScroll: true });
}
function commit(key = state.focusKey, move = true) { state.focusKey = key; if(canWrite()&&state.page!=='catalog')store.save(state); drawAndFocus(key, move); }
function go(page) {
  const previous={selectedEvidence:state.selectedEvidence,selectedDialogue:state.selectedDialogue,focusKey:state.focusKey};
  if (state.page !== page) {
    state.scrollByPage[state.page] = window.scrollY || 0;
    state.history.push(state.page);state.viewSnapshots.push(previous);
    window.history.replaceState({...window.history.state,snapshot:previous},'',window.location.href);
  }
  state.page = page; state.selectedEvidence = null; state.selectedDialogue = null; notice = '';
  window.history.pushState({ mt: true, caseId: story.id, page, stack: [...state.history], depth:(window.history.state?.depth||0)+1 }, '', window.location.href);
  commit(null); window.scrollTo(0, state.scrollByPage[page] || 0);
}
function back() {
  if(window.history.state?.mt && window.history.state.depth>0){window.history.back();return;}
  state.page = state.history.pop() || 'hub'; notice = '';
  const previous=state.viewSnapshots.pop()||{};
  state.selectedEvidence=previous.selectedEvidence||null;state.selectedDialogue=previous.selectedDialogue||null;
  commit(previous.focusKey||null); window.scrollTo(0, state.scrollByPage[state.page] || 0);
}
const evidence = id => story.evidence.find(e => e.id === id);
function sceneArt(theme,art=null) {
  if(art){const mask=(art.stateEvidence||[]).map(id=>state.seen.includes(id)?'1':'0').join('');return `<img class="art authored-art${art.viewBox?.[2]===360&&art.viewBox?.[3]===224?' landscape-art':''}" src="${escape(art.variants?.[mask]||art.src)}" alt="Escenario ilustrado explorable">`;}
  if(theme==='diorama')return '<img class="art diorama-art" src="./assets/diorama-reference.svg" alt="Diorama de mesa de café con menú, taza y sobre">';
  if(theme==='library')return `<svg class="art" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="wall"><stop stop-color="#273e3c"/><stop offset="1" stop-color="#547467"/></linearGradient></defs><rect width="400" height="240" fill="url(#wall)"/><path d="M0 170 190 115 400 176v64H0" fill="#78694f"/><path d="M16 30h98v147H16zm133-21h98v159h-98zm134 26h96v145h-96" fill="#382d28" stroke="#d4aa70" stroke-width="8"/><g fill="#b77f58"><path d="M26 60h78v12H26zm0 43h78v12H26zm134-52h78v12h-78zm0 43h78v12h-78zm134-26h76v12h-76zm0 43h76v12h-76"/></g><path d="M0 210 200 145 400 210" fill="none" stroke="#d2b077" stroke-width="5"/><circle cx="205" cy="179" r="21" fill="#ead0a2"/><path d="M165 219h115" stroke="#233837" stroke-width="9"/></svg>`;
  const colors = { kitchen:['#54706d','#b99267'], dining:['#6b746d','#bb795f'], entry:['#557584','#d6ab77'], office:['#756d7d','#a88166'] }[theme] || ['#59777a','#b48763'];
  return `<svg class="art" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="240" fill="${colors[0]}"/><path d="M0 160h400v80H0z" fill="${colors[1]}"/><path d="M0 165h400M80 165 35 240M190 165 180 240M300 165 335 240" stroke="#15262b" opacity=".38"/><rect x="36" y="38" width="94" height="99" rx="5" fill="#183744" stroke="#dfc8a2" stroke-width="7"/><path d="M82 40v95M38 88h90" stroke="#dfc8a2" stroke-width="4"/><rect x="240" y="70" width="102" height="107" rx="9" fill="#263e45" stroke="#e1bd83" stroke-width="6"/><circle cx="315" cy="127" r="5" fill="#f6d895"/><ellipse cx="190" cy="200" rx="94" ry="19" fill="#192a31" opacity=".3"/></svg>`;
}
function portrait(c) { if(c.portrait){const expression=c.dialogue.find(d=>d.id===state.selectedDialogue)?.expression||'neutra';return `<div class="portrait layered-portrait" aria-label="Retrato ilustrado de ${escape(c.name)}">${['01-posterior.svg','02-torso.svg','03-rostro.svg',`04-cara-${expression}.svg`].map((file,i)=>`<img data-layer="${['back','torso','head','face'][i]}" src="${escape(c.portrait+file)}" alt="">`).join('')}</div>`;} const a=c.appearance; return `<div class="portrait" aria-hidden="true"><svg viewBox="0 0 200 180"><circle cx="100" cy="94" r="81" fill="#8f785e"/><path d="M24 177Q27 121 100 128Q173 121 176 177" fill="${escape(a.coat)}"/><ellipse cx="100" cy="76" rx="41" ry="52" fill="${escape(a.skin)}"/><path d="M59 79Q45 13 99 21Q147 11 144 76L130 46Q95 58 59 79" fill="${escape(a.hair)}"/><circle cx="84" cy="80" r="3" fill="#332b2c"/><circle cx="115" cy="80" r="3" fill="#332b2c"/><path d="M86 107Q100 117 113 106" fill="none" stroke="#71473c" stroke-width="3" stroke-linecap="round"/><path d="M77 133 100 151 123 133" fill="${escape(a.accent)}"/></svg></div>`; }
function header() {
 const title = story.scenes.find(x => x.id === state.page)?.title || story.characters.find(x => `person:${x.id}` === state.page)?.name ||
   ({home:story.title,hub:'Mapa',notes:'Cuaderno',suspects:'Personas',compare:'Comparar',accuse:'Hipótesis',catalog:'Aventuras',win:'Caso resuelto',board:escapeLabel(story),inventory:'Mochila'}[state.page] || story.mechanics.find(x => `puzzle:${x.id}` === state.page)?.id || 'Mientras Tanto');
 return `<header class="header">${state.page==='catalog'?'':button('<span aria-hidden="true">←</span><span class="sr-only">Volver</span>','back','','icon')}<div><small>MIENTRAS TANTO · V3.4</small><strong>${escape(title)}</strong></div>${!['home','catalog','win'].includes(state.page)?button('Ayuda','hint','','quiet')+button('Pausar','pause','','quiet'):''}</header>`;
}
function home() {
 const running=state.history.some(x=>!['home','catalog'].includes(x))&&!state.completed;
 const startAllowed=canWrite(true)&&(!business||!state.businessStarted);
 return `<div class="hero">${sceneArt(story.scenes[0].theme,story.scenes[0].art)}<div class="hero-text"><span class="eyebrow">${story.type==='escape'?'ESCAPE ROOM EN TU MESA':'UNA AVENTURA EN TU MESA'}</span><h1>${escape(story.title)}</h1><p>${escape(story.tagline)}</p></div></div>${running ? button('Continuar donde lo dejaste','continue','','primary full') : ''}${startAllowed?`<h2>Comenzar partida</h2><div class="stack">${Object.keys(story.modes).map((id,i)=>button(`<strong>${['Casual','Normal','Experto'][i]}</strong><small>${escape(story.escape?escapeModeDescription(story,id):['Pistas esenciales','Explicar contradicciones','Reconstruir fuentes y alcance'][i])}</small>`,'mode',id,'tile')).join('')}</div>`:!running?'<p class="prompt">No se puede iniciar una partida nueva con este acceso. Usa el QR de tu mesa para iniciar otra sesión.</p>':''}${business?'':button('Explorar otras aventuras','go','catalog','quiet full')}`;
}
function catalogView(){return renderCatalog(catalog,catalogFilters,{protectedMode:!!business,proposal,activeId:story?.id});}
function hub() {
 const sceneCards=story.scenes.map(r=>button(`${sceneArt(r.theme,r.art)}<span><b>${escape(r.title)}</b><small>${r.objects.filter(o=>state.seen.includes(o.evidenceId)).length}/${r.objects.length} objetos</small></span>`,'go',r.id,'scene-card')).join('');
 return `<div class="intro"><span class="eyebrow">${story.type==='escape'?'ESCAPE ROOM · SIN CRONÓMETRO':'INVESTIGACIÓN EN CURSO'}</span><h1>Explora los espacios</h1><p>${story.type==='escape'?'Consulta pistas y manipula objetos. Los mecanismos conservan cada movimiento.':'Las pistas que descubras quedan en tu cuaderno.'}</p></div><div class="scene-grid">${sceneCards}</div>${story.escape?button(story.presentation?.label ? `Abrir ${escape(escapeLabel(story))} →` : story.escape.kind==='layers'?'Abrir mesa de luz →':'Abrir tablero espacial →','go','board','primary full'):button('Construir hipótesis →','go','accuse','primary full')}`;
}
function objectArt(o){const src=o.stateArt?.[state.inventory.states[o.id]];return src?`<img class="item-art" src="${escape(src)}" alt="">`:`<span aria-hidden="true">${o.collectible?'◇':'▣'}</span>`;}
function room(r) {
 const e=evidence(state.selectedEvidence),objects=(story.objects||[]).filter(o=>o.sceneId===r.id&&o.initialState!=='ausente');
 const pins=r.objects.map(o=>{const obj=objects.find(x=>x.transitions?.some(t=>t.reveals===o.evidenceId));const transition=obj?.transitions?.find(t=>t.from===state.inventory.states[obj.id]);
  return {evidence:o.evidenceId,x:o.x,y:o.y,action:transition?'object-state':'inspect',value:transition?`${obj.id}:${transition.to}`:o.evidenceId};});
 const controls=pins.map(pin=>button(`<span class="pin-icon">${state.seen.includes(pin.evidence)?'✓':'✦'}</span><span class="pin-label">${escape(evidence(pin.evidence).title)}</span>`,pin.action,pin.value,'pin '+(state.seen.includes(pin.evidence)?'found':''))
  .replace('class="pin ',`data-x="${pin.x}" data-y="${pin.y}" class="pin `)).join('');
 const index=`<details class="scene-index"><summary>Lista accesible de elementos</summary><div class="stack">${pins.map(pin=>button(`${escape(evidence(pin.evidence).title)} ${state.seen.includes(pin.evidence)?'✓':''}`,pin.action,pin.value,'tile')).join('')}</div></details>`;
 return `<div class="eyebrow">EXPLORA · TOCA LOS OBJETOS</div><div class="scene-stage ${r.theme==='diorama'?'diorama-stage':''}">${sceneArt(r.theme,r.art)}${controls}</div>${index}${e?`<section class="card focus-card" aria-live="polite"><span class="eyebrow">OBJETO EXAMINADO</span><h2>${escape(e.title)}</h2><p>${escape(e.summary)}</p><details><summary>Ver detalles</summary><p>${escape(e.detail)}</p></details></section>`:'<p class="prompt">Investiga los elementos de la escena. Las fuentes se guardan automáticamente.</p>'}${objects.length?`<h2>Objetos manipulables</h2><div class="object-grid">${objects.map(o=>`<section class="object-card"><div class="object-icon">${objectArt(o)}</div><strong>${escape(o.title)}</strong><small>Estado: ${escape(state.inventory.states[o.id])}</small>${o.collectible?button(state.inventory.held.includes(o.id)?'Guardado ✓':state.inventory.acquired?.includes(o.id)?'Ya utilizado':'Recoger','take',o.id,'quiet full'):(o.transitions||[]).filter(t=>t.from===state.inventory.states[o.id]).map(t=>button('Manipular objeto','object-state',`${o.id}:${t.to}`,'quiet full')).join('')}</section>`).join('')}</div>`:''}${story.escape?button(story.presentation?.label ? `Abrir ${escape(escapeLabel(story))} →` : story.escape.kind==='layers'?'Abrir mesa de luz →':'Mover piezas del tablero →','go','board','primary full'):''}`;
}
function inventoryView() {
 const held=state.inventory.held;
 return `<div class="intro"><span class="eyebrow">MOCHILA</span><h1>Objetos reunidos</h1><p>Selecciona dos objetos para combinarlos. Tus pistas siguen en el cuaderno.</p></div><div class="object-grid">${held.map(id=>{const o=story.objects.find(o=>o.id===id);return button(`<span class="object-icon">${objectArt(o)}</span><strong>${escape(o.title)}</strong><small>${escape(state.inventory.states[id])}</small>`,'inventory-select',id,'object-card '+(state.inventorySelection?.includes(id)?'selected':''))}).join('')||'<p>Explora escenas y recoge objetos útiles.</p>'}</div><p>${(state.inventorySelection||[]).length}/2 objetos seleccionados</p>${button('Combinar objetos','combine','','primary full')}`;
}
function boardView(){return renderBoardView(story,state,button,escape);}
function suspects() { return `<div class="intro"><h1>Personas</h1><p>Habla con cada persona. Las declaraciones quedarán en tu cuaderno.</p></div><div class="people-grid">${story.characters.map(c=>button(`${portrait(c)}<strong>${escape(c.name)}</strong><small>${escape(c.role)} · ${c.dialogue.filter(d=>state.talked.includes(d.id)).length}/${c.dialogue.length}</small>`,'go',`person:${c.id}`,'person-card')).join('')}</div>`; }
function person(c) { const d=c.dialogue.find(x=>x.id===state.selectedDialogue); return `${portrait(c)}<div class="speech" aria-live="polite">${escape(d?.text||'¿Qué quieres saber?')}</div><div class="stack">${c.dialogue.map(x=>button(`${escape(x.topic)} ${state.talked.includes(x.id)?'✓':''}`,'talk',x.id,'tile')).join('')}</div>`; }
function notes() {
 return `<div class="intro"><h1>Tu cuaderno</h1><p>${state.seen.length} objetos y ${state.talked.length} declaraciones. El cuaderno está disponible en todas las dificultades.</p></div>${button('Comparar dos evidencias →','go','compare','primary full')}<h2>Objetos y registros</h2>${state.seen.length?state.seen.map(id=>{const e=evidence(id);return `<details class="note"><summary>${escape(e.title)}</summary><p>${escape(e.detail)}</p></details>`}).join(''):'<p class="prompt">Explora las habitaciones para encontrar pruebas.</p>'}<h2>Declaraciones</h2>${state.talked.map(id=>{const c=story.characters.find(x=>x.dialogue.some(d=>d.id===id)),d=c.dialogue.find(x=>x.id===id);return `<details class="note"><summary>${escape(c.name)} · ${escape(d.topic)}</summary><p>${escape(d.text)}</p></details>`}).join('')}`;
}
function puzzle(m) {
 if(m.type==='assembly'){
  const selected=state.assemblySelections[m.id]||[];
  return `<div class="intro"><span class="eyebrow">DOCUMENTO MANIPULABLE</span><h1>${m.id==='rearmar'?'Reconstruye el aviso':'Clasifica las fuentes'}</h1><p>Selecciona una respuesta en cada posición. El cuaderno sigue disponible abajo.</p></div><div class="assembly">${m.slots.map((slot,i)=>`<section class="assembly-slot"><h2>${escape(slot.label)}</h2><div class="choices">${slot.options.map(o=>button(escape(o.label),'assembly-choice',`${m.id}:${i}:${o.value}`,'choice '+(selected[i]===o.value?'selected':''))).join('')}</div></section>`).join('')}</div>${button('Comprobar documento','attempt',m.id,'primary full')}`;
 }
 const digits=state.puzzles[m.id]||'000'; if(m.type==='combination') return `<div class="card"><span class="eyebrow">MECANISMO · CANDADO</span><h1>Introduce el código</h1><p>La pizarra contiene el orden de los pedidos.</p><div class="digits">${[0,1,2].map(i=>button(`<span class="sr-only">Aumentar cifra ${i+1}</span><b aria-hidden="true">${digits[i]}</b>`,'digit',`${m.id}:${i}`,'digit')).join('')}</div>${button('Probar combinación','attempt',m.id,'primary full')}</div>${state.seen.includes(m.clue)?`<div class="card">${escape(evidence(m.clue).detail)}</div>`:''}`;
 const sequence=state.puzzles[m.id]||'';return `<div class="card"><span class="eyebrow">MECANISMO · SELLO</span><h1>Ordena las figuras</h1><div class="slots">${sequence.split('').map(v=>escape(m.options.find(o=>o.value===v)?.label||'')).join(' · ')||'· · ·'}</div><div class="choices">${m.options.map(o=>button(escape(o.label),'symbol',`${m.id}:${o.value}`,'symbol')).join('')}</div>${button('Borrar selección','clear',m.id,'quiet full')}${button('Abrir sello','attempt',m.id,'primary full')}</div>${state.seen.includes('manual')?`<div class="card">${escape(evidence('manual').detail)}</div>`:''}`;
}
function accuse() {
 const rule=story.modes[state.mode];
 const selectedClaim=story.claims?.find(c=>c.id===state.selectedClaim) || story.claims?.[0];
 const selected=state.claimSelections[selectedClaim?.id]||[];
 const claims=story.claims?.length?`<h2>Demuestra una afirmación</h2><div class="stack">${story.claims.map(c=>button(`${escape(c.text)} ${isDemonstrated(story,state,c.id)?'✓':''}`,'claim',c.id,'tile '+(selectedClaim?.id===c.id?'selected':''))).join('')}</div><p class="prompt">Elegida: ${escape(selectedClaim.text)}. Usa solo las fuentes que respaldan esta afirmación.</p><div class="stack">${state.seen.map(id=>button(escape(evidence(id).title),'claim-proof',id,'tile '+(selected.includes(id)?'selected':''))).join('')}</div>${button('Demostrar afirmación','demonstrate',selectedClaim.id,'primary full')}<p>${(rule.objectives||[]).filter(id=>isDemonstrated(story,state,id)).length}/${(rule.objectives||[]).length} afirmaciones necesarias demostradas</p>`:
 `<h2>Pruebas seleccionadas: ${state.proof.length}/${rule.required.length}</h2><div class="stack">${state.seen.map(id=>button(escape(evidence(id).title),'proof',id,'tile '+(state.proof.includes(id)?'selected':''))).join('')}</div>`;
 return `<div class="intro"><span class="eyebrow">TU CONCLUSIÓN</span><h1>Defiende tu hipótesis</h1><p>Descubrir una fuente, interpretarla y demostrar una afirmación son pasos distintos.</p></div>${claims}${story.conclusion.culprit?`<h2>¿Quién intervino?</h2><div class="choices">${story.characters.map(c=>button(escape(c.name),'suspect',c.id,'choice '+(state.suspect===c.id?'selected':''))).join('')}</div>`:''}${story.conclusion.actionOptions?`<h2>${escape(story.conclusion.actionLabel)}</h2><div class="choices">${story.conclusion.actionOptions.map(o=>button(escape(o.label),'action-choice',o.id,'choice '+(state.actionChoice===o.id?'selected':''))).join('')}</div>`:''}${(story.resolution?.prompts||[]).map(p=>`<h2>${escape(p.question)}</h2><div class="choices">${p.options.map(o=>button(escape(o.label),'answer',`${p.id}:${o.id}`,'choice '+(state.answers[p.id]===o.id?'selected':''))).join('')}</div>`).join('')}${button('Presentar conclusión','solve','','primary full')}`;
}
function draw() {
 const page=state.page;
 let content=page==='home'?home():page==='catalog'?catalogView():page==='hub'?hub():page==='board'&&story.escape?(story.escape.kind==='layers'?renderLayerView(story,state,button,escape):boardView()):page==='inventory'?inventoryView():page==='notes'?notes():page==='compare'?renderComparison(story,state,button,escape,evidence):page==='suspects'?suspects():page==='accuse'?accuse():page==='win'?`<div class="card finish"><span class="eyebrow">AVENTURA COMPLETADA</span><h1>${story.presentation?.winTitle?escape(story.presentation.winTitle):story.escape?'Servicio entregado':'La verdad estaba en los detalles'}</h1><p>${escape(story.conclusion.text)}</p>${button('Volver al mapa','go','hub','primary full')}${business?'':button('Otra partida','go','home','quiet full')}</div>`:story.scenes.some(r=>r.id===page)?room(story.scenes.find(r=>r.id===page)):page.startsWith('person:')?person(story.characters.find(c=>`person:${c.id}`===page)):puzzle(story.mechanics.find(m=>`puzzle:${m.id}`===page));
 const nav=story.escape?[['⌂','Mapa','hub'],['▦',story.presentation?.navLabel|| (story.escape.kind==='layers'?'Mesa':'Tablero'),'board'],['◇','Mochila','inventory'],['▤','Cuaderno','notes'],...(story.comparisons?.length?[['⇄','Comparar','compare']]:[])]:[['⌂','Mapa','hub'],['♙','Personas','suspects'],['▤','Cuaderno','notes'],['⇄','Comparar','compare'],...(story.objects?.length?[['◇','Mochila','inventory']]:[])];
 const toast=notice?`<div class="toast" role="status">${escape(notice)}</div>`:'';
 if(root.dataset.page===page&&root.dataset.caseId===story.id){
   root.querySelector('#main').innerHTML=content;
   root.querySelector('.toast')?.remove();if(toast)root.querySelector('#main').insertAdjacentHTML('afterend',toast);
 }else{
   root.innerHTML=`${header()}<main id="main" tabindex="-1">${content}</main>${toast}${page==='home'||page==='catalog'?'':`<nav class="bottom" aria-label="Navegación principal">${nav.map(([icon,label,id])=>button(`${icon}<small>${label}</small>`,'go',id)).join('')}</nav>`}${!store.available()?'<p class="storage-warning" role="alert">Tu navegador no permite guardar esta partida. Mantén la pestaña abierta para conservar el avance.</p>':''}`;
   root.dataset.page=page;root.dataset.caseId=story.id;
 }
  for(const pin of root.querySelectorAll('.pin[data-x]')){pin.style.left=pin.dataset.x+'%';pin.style.top=pin.dataset.y+'%'}
  for(const sheet of root.querySelectorAll('.layer-sheet[data-turn]')){sheet.style.setProperty('--turn',sheet.dataset.turn+'deg');sheet.style.setProperty('--mirror',sheet.dataset.mirror)}
}
root.addEventListener('click',event=>{
 const el=event.target.closest('button[data-action]');if(!el)return;
 const {action,value}=el.dataset; notice='';
 if(action!=='reload'&&!canWrite(action==='mode')){stopWrite();return;}
 trackActive();
 let focusKey=`${action}:${value}`;
 switch(action){
 case 'reload':window.location.reload();return;
 case 'go':if(business&&value==='catalog')return;go(value);return;
 case 'back':back();return;
 case 'pause':recordBusiness('game_paused');go('home');return;
 case 'continue':recordBusiness('game_resumed');back();return;
 case 'case':if(!business){proposal=null;loadAdventure(value,'push').catch(showError);}return;
 case 'roulette':if(!business){proposal=rouletteProposal(catalog,catalogFilters,lastProposal);lastProposal=proposal?.id||lastProposal;commit(proposal?`roulette-accept:${proposal.id}`:focusKey);}return;
 case 'roulette-cancel':proposal=null;commit('roulette:');return;
 case 'roulette-accept':if(!business&&proposal?.id===value){proposal=null;loadAdventure(value,'push').catch(showError);}return;
 case 'mode':if(!story.modes[value]||(business&&state.businessStarted))return;state=fresh(story,value);clock.reset(Date.now(),!document.hidden);if(business){state.businessStarted=true;recordBusiness('game_started');}go('hub');return;
 case 'install-table':notice=installTable(story.escape,state).reason;break;
 case 'layer-action':{const [id,operation]=value.split(':');notice=changeLayer(story.escape,state,id,operation).reason;break;}
 case 'undo-layer':notice=undoLayer(state).reason;break;
 case 'select-piece':state.restartArmed=false;state.escape.selected=value;break;
 case 'move-selected':{if(!state.escape.selected){notice='Selecciona primero una ficha.';break;}const gate=canOperateBoard(story.escape,state);if(!gate.ok){notice=gate.reason;break;}const result=movePiece(story.escape,state.escape,state.escape.selected,value);notice=result.ok?(result.completed?(story.presentation?.boardComplete||'Posiciones aseguradas.'):'Movimiento guardado.'):result.reason;state.escape.selected=null;break;}
 case 'undo':state.restartArmed=false;notice=undoMove(story.escape,state.escape)?'Último paso deshecho.':'Aún no hay pasos para deshacer.';state.escape.selected=null;break;
 case 'restart-board':if(!state.restartArmed){state.restartArmed=true;notice='Vuelve a pulsar para confirmar el reinicio del tablero. Tus pistas se conservan.';}else{state.escape=startBoard(story.escape,state.mode);state.restartArmed=false;notice='Tablero reiniciado.';}break;
 case 'take':notice=takeObject(story,state,value).reason;break;
 case 'object-state':{const [id,next]=value.split(':');const result=setObjectState(story,state,id,next);notice=result.reason;if(result.ok&&result.revealed){state.selectedEvidence=result.revealed;focusKey=`inspect:${result.revealed}`;}break;}
 case 'inventory-select':{const list=state.inventorySelection||[];state.inventorySelection=list.includes(value)?list.filter(id=>id!==value):[...list.slice(-1),value];break;}
 case 'combine':{const [a,b]=state.inventorySelection||[];notice=combineObjects(story,state,a,b).reason;if(a&&b)state.inventorySelection=[];break;}
 case 'assembly-choice':{const [id,index,choice]=value.split(':');const selection=state.assemblySelections[id]||[];selection[+index]=choice;state.assemblySelections[id]=selection;break;}
 case 'inspect':{const m=story.mechanics.find(m=>m.evidenceId===value);if(m){go(`puzzle:${m.id}`);return;}if(!state.seen.includes(value))state.seen.push(value);state.selectedEvidence=value;notice=`Guardada: ${evidence(value).title}.`;break;}
 case 'talk':if(!state.talked.includes(value))state.talked.push(value);state.selectedDialogue=value;break;
 case 'digit':{const [id,index]=value.split(':');const a=(state.puzzles[id]||'000').split('');a[+index]=String((+a[+index]+1)%10);state.puzzles[id]=a.join('');break;}
 case 'symbol':{const [id,v]=value.split(':');const m=story.mechanics.find(x=>x.id===id);const current=state.puzzles[id]||'';state.puzzles[id]=(current.length>=m.solution.length?'':current)+v;break;}
 case 'clear':state.puzzles[value]='';break;
 case 'attempt':{const mechanic=story.mechanics.find(m=>m.id===value);const answer=mechanic.type==='assembly'?(state.assemblySelections[value]||[]).join('|'):(state.puzzles[value]||'');const outcome=attempt(story,state,value,answer);notice=outcome.ok?`Prueba guardada: ${evidence(outcome.revealed).title}.`:outcome.reason;break;}
 case 'compare-select':{const pair=state.compareSelection;state.compareSelection=pair.includes(value)?pair.filter(id=>id!==value):[...pair.slice(-1),value];break;}
 case 'interpret':{const [comparisonId,relationId]=value.split(':');notice=interpret(story,state,comparisonId,relationId).reason;break;}
 case 'claim':state.selectedClaim=value;break;
 case 'claim-proof':{const id=state.selectedClaim||story.claims[0].id;const list=state.claimSelections[id]||[];state.claimSelections[id]=list.includes(value)?list.filter(x=>x!==value):[...list,value];break;}
 case 'demonstrate':notice=demonstrate(story,state,value,state.claimSelections[value]||[]).reason;break;
 case 'suspect':state.suspect=value;break;
 case 'action-choice':state.actionChoice=value;break;
 case 'answer':{const [id,answer]=value.split(':');state.answers[id]=answer;break;}
 case 'proof':state.proof=state.proof.includes(value)?state.proof.filter(x=>x!==value):[...state.proof,value];break;
 case 'solve':{const outcome=evaluate(story,state);if(outcome.ok){state.completed=true;if(!state.businessCompleted){state.businessCompleted=true;recordBusiness('game_completed');}go('win');return;}notice=outcome.reason;break;}
 case 'hint':{const stages=story.escape?.variants[state.mode]?.hints||story.hintStages;notice=stages?.[Math.min(state.hintStep,stages.length-1)]||'Revisa tu cuaderno y compara dos fuentes.';state.hintStep++;state.hints++;recordBusiness('hint_used');break;}
 }
 commit(focusKey);
});
root.addEventListener('change',event=>{
 const name=event.target.dataset.filter;if(!name||business||!state)return;
 const value=event.target.value;updateCatalogFilter(catalogFilters,event.target);proposal=null;draw();
 [...root.querySelectorAll('[data-filter]')].find(x=>x.dataset.filter===name&&(x.type!=='checkbox'||x.value===value))?.focus({preventScroll:true});
});
window.addEventListener('popstate',event=>{
 if(socialId){if(event.state?.mt&&event.state.caseId!==socialId)loadAdventure(event.state.caseId,'none',event.state).catch(showError);return;}
 if(!state)return;
 if(event.state?.mt && event.state.caseId!==story.id){loadAdventure(event.state.caseId,'none',event.state).catch(showError);return;}
 if(event.state?.mt && event.state.caseId===story.id){state.page=event.state.page;state.history=[...event.state.stack];const previous=event.state.snapshot||{};state.selectedEvidence=previous.selectedEvidence||null;state.selectedDialogue=previous.selectedDialogue||null;state.viewSnapshots=state.viewSnapshots.slice(0,state.history.length);notice='';commit(previous.focusKey||null);window.scrollTo(0,state.scrollByPage[state.page]||0);}
 else back();
});
document.addEventListener('visibilitychange',()=>{trackActive();if(state&&store&&canWrite()&&state.page!=='catalog')store.save(state)});
window.addEventListener('pagehide',()=>{trackActive();if(state&&store&&canWrite()&&state.page!=='catalog')store.save(state)});
function showError(error){root.innerHTML=`<main class="card"><h1>No pudimos abrir la aventura</h1><p>Comprueba la conexión y vuelve a intentarlo.</p><button data-action="reload">Reintentar</button></main>`;console.error(error);}
async function loadAdventure(id, historyMode='replace', snapshot=null, showCatalog=false) {
 const load=++loadGeneration;
 const item=catalog.adventures.find(x=>x.id===id);if(!item||item.playable!==true)throw Error('Caso no incluido en catálogo');
 if(business&&(item.id!==business.context.gameId||!matchesReleaseVersion(item.contentVersion,business.context.version)))throw Error('Versión de juego distinta a la autorizada');
 if(item.engine==='social'){
  if(store&&state&&canWrite()&&state.page!=='catalog')store.save(state);
  leaveSocial();story=store=state=null;socialId=id;
  const url=new URL(window.location.href);url.searchParams.set('case',id);
  const historyData={mt:true,caseId:id,page:'social',stack:[],depth:(window.history.state?.depth||0)+(historyMode==='push'?1:0)};
  if(historyMode==='push')window.history.pushState(historyData,'',url);
  else if(historyMode==='replace')window.history.replaceState(historyData,'',url);
  const dispose=await mountSocial({root,gameId:id,scope,context:business?.context,returnCatalog:business?undefined:openCatalog,
    recordBusiness:(type,fields,eventId)=>business?.record(type,fields,eventId),defaultFilters:{...catalogFilters},canMutate:business?business.canMutate?.bind(business):undefined});
  if(load!==loadGeneration){if(typeof dispose==='function')dispose();return;}
  teardownSocial=dispose;return;
 }
 const response=await fetch(`./content/${item.file}`);if(!response.ok)throw Error(`HTTP ${response.status}`);
 const next=await response.json();if(load!==loadGeneration)return;
 const errors=validateAdventure(next);if(errors.length)throw Error(errors.join('; '));
 if(next.id!==item.id||next.contentVersion!==item.contentVersion)throw Error('ID o versión de aventura diferente al catálogo');
 if(store&&state&&canWrite()&&state.page!=='catalog')store.save(state);
 if(socialId)leaveSocial();
 story=next;store=createStore(storage,story,scope);state=store.load();notice='';clock.reset(Date.now(),!document.hidden);
 const url=new URL(window.location.href);if(showCatalog)url.searchParams.delete('case');else url.searchParams.set('case',id);
 if(snapshot&&snapshot.page!=='social'){state.page=snapshot.page;state.history=[...snapshot.stack];state.selectedEvidence=snapshot.snapshot?.selectedEvidence||null;state.selectedDialogue=snapshot.snapshot?.selectedDialogue||null;}
 if(showCatalog)state.page='catalog';
 if(business&&state.page==='catalog')state.page='home';
 const historyData={mt:true,caseId:id,page:state.page,stack:[...state.history],depth:(window.history.state?.depth||0)+(historyMode==='push'?1:0)};
 if(historyMode==='push')window.history.pushState(historyData,'',url);
 else if(historyMode==='replace')window.history.replaceState(historyData,'',url);
 drawAndFocus(state.focusKey,!!state.focusKey);
}
async function boot(){
 try{
 scope=protectedSession(window.location.pathname)||'';business=await connectBusiness();business?.subscribe?.(showBusinessStatus);
 const response=await fetch('./content/catalog.json');if(!response.ok)throw Error(`HTTP ${response.status}`);
 const all=await response.json();validateCatalog(all);catalog=bindCatalog(all,business?.context);
 const requested=business?.context.gameId||new URL(window.location.href).searchParams.get('case');
 await loadAdventure(requested||catalog.adventures.find(x=>x.engine!=='social').id,'replace',null,!requested&&!business);
 }catch(error){showError(error);}
}
document.querySelector('#business-status button')?.addEventListener('click',()=>window.location.reload());
boot();
