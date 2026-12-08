import { validateAdventure } from './schema.js';
import { createStore } from './session.js';
import { attempt, evaluate } from './rules.js';
import { interpret, demonstrate, isDemonstrated } from './inference.js';
import { renderComparison } from './comparison.js';

const root = document.querySelector('#app');
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button = (label, action, value = '', className = '') => `<button type="button" class="${className}" data-action="${action}" data-value="${escape(value)}">${label}</button>`;
let storage;
try { storage = window.localStorage; } catch { storage = { getItem() { throw Error('storage unavailable'); }, setItem() { throw Error('storage unavailable'); } }; }
let story, store, state, catalog, notice = '';

function drawAndFocus(key, move = false) {
  draw();
  if (!move && !key) return;
  const candidate = [...root.querySelectorAll('button[data-action]')].find(b => `${b.dataset.action}:${b.dataset.value}` === key);
  (candidate || root.querySelector('#main'))?.focus({ preventScroll: true });
}
function commit(key = state.focusKey, move = true) { state.focusKey = key; store.save(state); drawAndFocus(key, move); }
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
function sceneArt(theme) {
  const colors = { kitchen:['#54706d','#b99267'], dining:['#6b746d','#bb795f'], entry:['#557584','#d6ab77'], office:['#756d7d','#a88166'] }[theme] || ['#59777a','#b48763'];
  return `<svg class="art" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="240" fill="${colors[0]}"/><path d="M0 160h400v80H0z" fill="${colors[1]}"/><path d="M0 165h400M80 165 35 240M190 165 180 240M300 165 335 240" stroke="#15262b" opacity=".38"/><rect x="36" y="38" width="94" height="99" rx="5" fill="#183744" stroke="#dfc8a2" stroke-width="7"/><path d="M82 40v95M38 88h90" stroke="#dfc8a2" stroke-width="4"/><rect x="240" y="70" width="102" height="107" rx="9" fill="#263e45" stroke="#e1bd83" stroke-width="6"/><circle cx="315" cy="127" r="5" fill="#f6d895"/><ellipse cx="190" cy="200" rx="94" ry="19" fill="#192a31" opacity=".3"/></svg>`;
}
function portrait(c) { const a=c.appearance; return `<div class="portrait" aria-hidden="true"><svg viewBox="0 0 200 180"><circle cx="100" cy="94" r="81" fill="#8f785e"/><path d="M24 177Q27 121 100 128Q173 121 176 177" fill="${escape(a.coat)}"/><ellipse cx="100" cy="76" rx="41" ry="52" fill="${escape(a.skin)}"/><path d="M59 79Q45 13 99 21Q147 11 144 76L130 46Q95 58 59 79" fill="${escape(a.hair)}"/><circle cx="84" cy="80" r="3" fill="#332b2c"/><circle cx="115" cy="80" r="3" fill="#332b2c"/><path d="M86 107Q100 117 113 106" fill="none" stroke="#71473c" stroke-width="3" stroke-linecap="round"/><path d="M77 133 100 151 123 133" fill="${escape(a.accent)}"/></svg></div>`; }
function header() {
 const title = story.scenes.find(x => x.id === state.page)?.title || story.characters.find(x => `person:${x.id}` === state.page)?.name ||
   ({home:story.title,hub:'Mapa',notes:'Cuaderno',suspects:'Personas',compare:'Comparar',accuse:'Hipótesis',catalog:'Aventuras',win:'Caso resuelto'}[state.page] || story.mechanics.find(x => `puzzle:${x.id}` === state.page)?.id || 'Mientras Tanto');
 return `<header class="header">${button('←','back','','icon')}<div><small>MIENTRAS TANTO · V3.0</small><strong>${escape(title)}</strong></div>${button('Ayuda','hint','','quiet')}${button('Pausar','pause','','quiet')}</header>`;
}
function home() {
 return `<div class="hero">${sceneArt(story.scenes[0].theme)}<div class="hero-text"><span class="eyebrow">UN MISTERIO EN TU MESA</span><h1>${escape(story.title)}</h1><p>${escape(story.tagline)}</p></div></div>${state.history.length ? button('Continuar donde lo dejaste','continue','','primary full') : ''}<h2>Comenzar partida</h2><div class="stack">${Object.keys(story.modes).map((id,i)=>button(`<strong>${['Casual','Normal','Experto'][i]}</strong><small>${['Unir las pistas esenciales','Explicar la falsa contradicción','Distinguir fuentes y eventos anteriores'][i]}</small>`,'mode',id,'tile')).join('')}</div>${button('Explorar otras aventuras','go','catalog','quiet full')}`;
}
function catalogView() {
 return `<div class="intro"><h1>Aventuras</h1><p>Elige un caso. Cada partida se guarda por separado en este navegador.</p></div><div class="stack">${catalog.adventures.map(x=>button(`<strong>${escape(x.title)}</strong><small>${escape(x.status)}</small>`,'case',x.id,'tile '+(story.id===x.id?'selected':''))).join('')}</div>`;
}
function hub() { return `<div class="intro"><span class="eyebrow">INVESTIGACIÓN EN CURSO</span><h1>Explora el restaurante</h1><p>${state.seen.length} pruebas encontradas. Puedes pausar y volver cuando quieras.</p></div><div class="scene-grid">${story.scenes.map(r=>button(`${sceneArt(r.theme)}<span><b>${escape(r.title)}</b><small>${r.objects.filter(o=>state.seen.includes(o.evidenceId)).length}/${r.objects.length} objetos</small></span>`,'go',r.id,'scene-card')).join('')}</div>${button('Construir hipótesis →','go','accuse','primary full')}`; }
function room(r) { const e=evidence(state.selectedEvidence); return `<div class="eyebrow">TOCA UN OBJETO PARA EXAMINARLO</div><div class="scene-stage">${sceneArt(r.theme)}${r.objects.map(o=>button(`<span class="pin-icon">${state.seen.includes(o.evidenceId)?'✓':'+'}</span><span class="pin-label">${escape(evidence(o.evidenceId).title)}</span>`,'inspect',o.evidenceId,'pin '+(state.seen.includes(o.evidenceId)?'found':''))).map((html,i)=>html.replace('class="pin ',`style="left:${r.objects[i].x}%;top:${r.objects[i].y}%" class="pin `)).join('')}</div>${e?`<section class="card focus-card"><span class="eyebrow">OBJETO EXAMINADO</span><h2>${escape(e.title)}</h2><p>${escape(e.summary)}</p><details><summary>Leer el registro completo</summary><p>${escape(e.detail)}</p></details></section>`:'<p class="prompt">Los marcadores señalan los objetos que puedes investigar.</p>'}`; }
function suspects() { return `<div class="intro"><h1>Personas</h1><p>Habla con cada persona. Las declaraciones quedarán en tu cuaderno.</p></div><div class="people-grid">${story.characters.map(c=>button(`${portrait(c)}<strong>${escape(c.name)}</strong><small>${escape(c.role)} · ${c.dialogue.filter(d=>state.talked.includes(d.id)).length}/${c.dialogue.length}</small>`,'go',`person:${c.id}`,'person-card')).join('')}</div>`; }
function person(c) { const d=c.dialogue.find(x=>x.id===state.selectedDialogue); return `${portrait(c)}<div class="speech" aria-live="polite">${escape(d?.text||'¿Qué quieres saber?')}</div><div class="stack">${c.dialogue.map(x=>button(`${escape(x.topic)} ${state.talked.includes(x.id)?'✓':''}`,'talk',x.id,'tile')).join('')}</div>`; }
function notes() {
 return `<div class="intro"><h1>Tu cuaderno</h1><p>${state.seen.length} objetos y ${state.talked.length} declaraciones. El cuaderno está disponible en todas las dificultades.</p></div>${button('Comparar dos evidencias →','go','compare','primary full')}<h2>Objetos y registros</h2>${state.seen.length?state.seen.map(id=>{const e=evidence(id);return `<details class="note"><summary>${escape(e.title)}</summary><p>${escape(e.detail)}</p></details>`}).join(''):'<p class="prompt">Explora las habitaciones para encontrar pruebas.</p>'}<h2>Declaraciones</h2>${state.talked.map(id=>{const c=story.characters.find(x=>x.dialogue.some(d=>d.id===id)),d=c.dialogue.find(x=>x.id===id);return `<details class="note"><summary>${escape(c.name)} · ${escape(d.topic)}</summary><p>${escape(d.text)}</p></details>`}).join('')}`;
}
function puzzle(m) { const digits=state.puzzles[m.id]||'000'; if(m.type==='combination') return `<div class="card"><span class="eyebrow">MECANISMO · CANDADO</span><h1>Introduce el código</h1><p>La pizarra contiene el orden de los pedidos.</p><div class="digits">${[0,1,2].map(i=>button(`<span class="sr-only">Aumentar cifra ${i+1}</span><b aria-hidden="true">${digits[i]}</b>`,'digit',`${m.id}:${i}`,'digit')).join('')}</div>${button('Probar combinación','attempt',m.id,'primary full')}</div>${state.seen.includes(m.clue)?`<div class="card">${escape(evidence(m.clue).detail)}</div>`:''}`;
 const sequence=state.puzzles[m.id]||'';return `<div class="card"><span class="eyebrow">MECANISMO · SELLO</span><h1>Ordena las figuras</h1><div class="slots">${sequence.split('').map(v=>escape(m.options.find(o=>o.value===v)?.label||'')).join(' · ')||'· · ·'}</div><div class="choices">${m.options.map(o=>button(escape(o.label),'symbol',`${m.id}:${o.value}`,'symbol')).join('')}</div>${button('Borrar selección','clear',m.id,'quiet full')}${button('Abrir sello','attempt',m.id,'primary full')}</div>${state.seen.includes('manual')?`<div class="card">${escape(evidence('manual').detail)}</div>`:''}`; }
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
 let content=page==='home'?home():page==='catalog'?catalogView():page==='hub'?hub():page==='notes'?notes():page==='compare'?renderComparison(story,state,button,escape,evidence):page==='suspects'?suspects():page==='accuse'?accuse():page==='win'?`<div class="card finish"><span class="eyebrow">CASO RESUELTO</span><h1>La verdad estaba en los detalles</h1><p>${escape(story.conclusion.text)}</p>${button('Volver al mapa','go','hub','primary full')}</div>`:story.scenes.some(r=>r.id===page)?room(story.scenes.find(r=>r.id===page)):page.startsWith('person:')?person(story.characters.find(c=>`person:${c.id}`===page)):puzzle(story.mechanics.find(m=>`puzzle:${m.id}`===page));
 root.innerHTML=`${header()}<main id="main" tabindex="-1">${content}</main>${notice?`<div class="toast" role="status">${escape(notice)}</div>`:''}${page==='home'||page==='catalog'?'':`<nav class="bottom" aria-label="Navegación principal">${button('⌂<small>Mapa</small>','go','hub')}${button('♙<small>Personas</small>','go','suspects')}${button('▤<small>Cuaderno</small>','go','notes')}${button('⇄<small>Comparar</small>','go','compare')}</nav>`}${!store.available()?'<p class="storage-warning" role="alert">Tu navegador no permite guardar esta partida. Mantén la pestaña abierta para conservar el avance.</p>':''}`;
}
root.addEventListener('click',event=>{
 const el=event.target.closest('button[data-action]');if(!el)return;
 const {action,value}=el.dataset; notice='';
 const focusKey=`${action}:${value}`;
 switch(action){
 case 'go':go(value);return;
 case 'back':back();return;
 case 'pause':go('home');return;
 case 'continue':back();return;
 case 'case':loadAdventure(value,'push').catch(showError);return;
 case 'mode':state.mode=value;go('hub');return;
 case 'inspect':{const m=story.mechanics.find(m=>m.evidenceId===value);if(m){go(`puzzle:${m.id}`);return;}if(!state.seen.includes(value))state.seen.push(value);state.selectedEvidence=value;notice=`Guardada: ${evidence(value).title}.`;break;}
 case 'talk':if(!state.talked.includes(value))state.talked.push(value);state.selectedDialogue=value;break;
 case 'digit':{const [id,index]=value.split(':');const a=(state.puzzles[id]||'000').split('');a[+index]=String((+a[+index]+1)%10);state.puzzles[id]=a.join('');break;}
 case 'symbol':{const [id,v]=value.split(':');const m=story.mechanics.find(x=>x.id===id);const current=state.puzzles[id]||'';state.puzzles[id]=(current.length>=m.solution.length?'':current)+v;break;}
 case 'clear':state.puzzles[value]='';break;
 case 'attempt':{const outcome=attempt(story,state,value,state.puzzles[value]||'');notice=outcome.ok?`Prueba guardada: ${evidence(outcome.revealed).title}.`:outcome.reason;break;}
 case 'compare-select':{const pair=state.compareSelection;state.compareSelection=pair.includes(value)?pair.filter(id=>id!==value):[...pair.slice(-1),value];break;}
 case 'interpret':{const [comparisonId,relationId]=value.split(':');notice=interpret(story,state,comparisonId,relationId).reason;break;}
 case 'claim':state.selectedClaim=value;break;
 case 'claim-proof':{const id=state.selectedClaim||story.claims[0].id;const list=state.claimSelections[id]||[];state.claimSelections[id]=list.includes(value)?list.filter(x=>x!==value):[...list,value];break;}
 case 'demonstrate':notice=demonstrate(story,state,value,state.claimSelections[value]||[]).reason;break;
 case 'suspect':state.suspect=value;break;
 case 'action-choice':state.actionChoice=value;break;
 case 'answer':{const [id,answer]=value.split(':');state.answers[id]=answer;break;}
 case 'proof':state.proof=state.proof.includes(value)?state.proof.filter(x=>x!==value):[...state.proof,value];break;
 case 'solve':{const outcome=evaluate(story,state);if(outcome.ok){state.completed=true;go('win');return;}notice=outcome.reason;break;}
 case 'hint':{const next=story.hints.find(id=>!state.seen.includes(id));notice=next?`Puedes buscar ${evidence(next).title} y compararlo con otra fuente.`:'Compara dos registros y explica qué demuestra cada uno.';state.hints++;break;}
 }
 commit(focusKey);
});
window.addEventListener('popstate',event=>{
 if(!state)return;
 if(event.state?.mt && event.state.caseId!==story.id){loadAdventure(event.state.caseId,'none',event.state).catch(showError);return;}
 if(event.state?.mt && event.state.caseId===story.id){state.page=event.state.page;state.history=[...event.state.stack];const previous=event.state.snapshot||{};state.selectedEvidence=previous.selectedEvidence||null;state.selectedDialogue=previous.selectedDialogue||null;state.viewSnapshots=state.viewSnapshots.slice(0,state.history.length);notice='';commit(previous.focusKey||null);window.scrollTo(0,state.scrollByPage[state.page]||0);}
 else back();
});
function showError(error){root.innerHTML=`<main class="card"><h1>No pudimos abrir la aventura</h1><p>Comprueba la conexión y vuelve a intentarlo.</p><button onclick="location.reload()">Reintentar</button></main>`;console.error(error);}
async function loadAdventure(id, historyMode='replace', snapshot=null) {
 const item=catalog.adventures.find(x=>x.id===id);if(!item)throw Error('Caso no incluido en catálogo');
 const response=await fetch(`./content/${item.file}`);if(!response.ok)throw Error(`HTTP ${response.status}`);
 const next=await response.json();const errors=validateAdventure(next);if(errors.length)throw Error(errors.join('; '));
 if(next.id!==item.id)throw Error('ID de aventura diferente al catálogo');
 if(store&&state)store.save(state);
 story=next;store=createStore(storage,story);state=store.load();notice='';
 const url=new URL(window.location.href);url.searchParams.set('case',id);
 if(snapshot){state.page=snapshot.page;state.history=[...snapshot.stack];state.selectedEvidence=snapshot.snapshot?.selectedEvidence||null;state.selectedDialogue=snapshot.snapshot?.selectedDialogue||null;}
 const historyData={mt:true,caseId:id,page:state.page,stack:[...state.history],depth:(window.history.state?.depth||0)+(historyMode==='push'?1:0)};
 if(historyMode==='push')window.history.pushState(historyData,'',url);
 else if(historyMode==='replace')window.history.replaceState(historyData,'',url);
 drawAndFocus(state.focusKey,!!state.focusKey);
}
async function boot(){try{const response=await fetch('./content/catalog.json');if(!response.ok)throw Error(`HTTP ${response.status}`);catalog=await response.json();await loadAdventure(new URL(window.location.href).searchParams.get('case')||catalog.adventures[0].id);}catch(error){showError(error);}}
boot();
