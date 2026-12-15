import {eligibleGames,mayStart,roundsFor} from './eligibility.js';
import {migrateSocialToMix} from './social.js';
import { validateAdventure } from './schema.js';
import { createStore, fresh } from './session.js';
import { attempt, evaluate } from './rules.js';
import { interpret, demonstrate, isDemonstrated } from './inference.js';
import { renderComparison } from './comparison.js';
import { startBoard, legalMoves, movePiece, undoMove, canOperateBoard } from './modes/escape.js';
import { takeObject, combineObjects, setObjectState } from './inventory.js';
import {startLayers,installTable,changeLayer,undoLayer} from './modes/layers.js';
import {renderLayerView} from './views/layers.js';
import {animatePortrait} from './characters.js';
import {connectBusiness,protectedSession,bindCatalog,authorizeReplay,authorizedConfiguration} from './business-bridge.js';
import {validateCatalog,compatible,spin} from './catalog.js';
import {activeClock} from './active-time.js';
import {roulettePlan} from './roulette.js';
import {rotatingPick,recordSpin} from './rotation.js';
import {entryPage} from './navigation.js';
import {startSocial,restoreSocial,socialCard,chooseSocial,advanceSocial,eligibleSocial,cardsFor} from './social.js';

const root = document.querySelector('#app');
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button = (label, action, value = '', className = '') => `<button type="button" class="${className}" data-action="${action}" data-value="${escape(value)}">${label}</button>`;
let storage;
try { storage = window.localStorage; } catch { storage = { getItem() { throw Error('storage unavailable'); }, setItem() { throw Error('storage unavailable'); } }; }
let loadToken=0;
let socialIndex=null;
let story, store, state, catalog, notice = '', business=null, scope='', rouletteChoice=null,roulettePhase=null,rouletteToken=0, pendingReset=null, resumePrompt=false,replayBusy=false,startPrompt=null;
const clock=activeClock(Date.now(),!document.hidden);
const catalogFilters={category:'',players:2,maxMinutes:30,age:18,trust:1,difficulty:'normal',ambience:'mix'};
const spinKey='mt:v3:roulette-history';
function spinHistory(){try{const value=JSON.parse(storage.getItem(spinKey));return Array.isArray(value)?value.filter(x=>typeof x==='string'):[]}catch{return []}}
function trackActive(){clock.tick(state,Date.now(),!document.hidden);}
function recordBusiness(type){if(business)void business.record(type,{difficulty:state.mode,...(type==='game_completed'?{activeSeconds:Math.min(7200,Math.round(state.activeSeconds||0))}:{})});}
const usedKey=id=>`mt:v3:cards:${story.version||'legacy'}:${id}`;
function cardHistory(){try{const raw=JSON.parse(storage.getItem(usedKey(story.id)));const valid=ids=>Array.isArray(ids)?ids.filter(id=>story.cards.some(c=>c.id===id)):[];return Array.isArray(raw)?{used:valid(raw),all:valid(raw),cycles:0}:{used:valid(raw?.used),all:valid(raw?.all),cycles:raw?.cycles||0}}catch{return {used:[],all:[],cycles:0}}}
function saveCardHistory(history){try{storage.setItem(usedKey(story.id),JSON.stringify(history))}catch{}}
function usedCards(){return cardHistory().used}
function markCard(){if(story.type!=='social')return;const id=socialCard(story,state.social)?.id;if(!id||state.social.markedStep===state.social.step&&state.social.markedId===id)return;const history=cardHistory();const eligible=cardsFor(story,state.social.options.age,state.social.options.trust,state.social.options.ambience).map(c=>c.id);if(history.used.includes(id)&&!eligible.every(x=>history.used.includes(x)))return;if(eligible.length&&eligible.every(x=>history.used.includes(x))){history.used=[];history.cycles++}if(!history.used.includes(id))history.used.push(id);if(!history.all.includes(id))history.all.push(id);saveCardHistory(history);state.social.markedStep=state.social.step;state.social.markedId=id}
function beginCycle(){if(state.social.cycle){const history=cardHistory();history.used=[];history.cycles++;saveCardHistory(history)}}
function restaurantReturn(){try{const url=new URL(document.referrer);return url.origin===location.origin&&/^\/r\/[a-z0-9-]+\/?$/.test(url.pathname)?url.href:null}catch{return null}}
function newSessionNotice(){return `<section class="card"><h2>Otra partida en este restaurante</h2><p>Escanea de nuevo el QR para iniciar una sesión autorizada.</p>${restaurantReturn()?button('Volver al catálogo del restaurante','restaurant','','primary full'):''}</section>`}
function resetDialog(){return pendingReset?`<div class="reset-backdrop"><section class="reset-dialog" role="alertdialog" aria-modal="true" aria-labelledby="reset-title" aria-describedby="reset-copy"><h2 id="reset-title">¿Empezar de nuevo?</h2><p id="reset-copy">Se borrará el avance de esta partida. Tu historial de tarjetas vistas se conserva.</p>${button('Sí, iniciar partida nueva','reset-confirm','','primary full')}${button('Conservar mi partida','reset-cancel','','quiet full')}</section></div>`:''}
function askReset(mode){if(business){notice='Para reiniciar una partida protegida, termina primero o abre una nueva sesión desde el QR.';commit(null);return;}pendingReset=mode;draw();root.querySelector('[data-action="reset-cancel"]')?.focus()}
async function replay(){if(replayBusy)return;if(business){replayBusy=true;notice='Solicitando otra partida…';draw();try{const url=await authorizeReplay({storage,sessionId:scope,gameId:story.id,version:story.type==='social'?story.version:story.contentVersion,context:business.context});window.location.assign(url)}catch(error){notice=error.message;replayBusy=false;draw()}return}restart(state.mode)}
function restart(mode){pendingReset=null;resumePrompt=false;notice='';if(story.type==='social'){
 state={page:'social',history:[],scrollByPage:{},viewSnapshots:[],focusKey:null,activeSeconds:0,mode:'normal',social:startSocial(story,state.social.options,crypto.getRandomValues(new Uint32Array(1))[0],usedCards())};beginCycle();markCard();
}else{state=fresh(story,mode||state.mode);state.page='hub'}
 clock.reset(Date.now(),!document.hidden);window.history.replaceState({mt:true,caseId:story.id,page:state.page,stack:[],depth:0},'',window.location.href);commit(null);
}

function drawAndFocus(key, move = false) {
  draw();
  if(state.page.startsWith('person:')){const c=story.characters.find(x=>`person:${x.id}`===state.page),d=c?.dialogue.find(x=>x.id===state.selectedDialogue);animatePortrait(root.querySelector('.layered-portrait'),d?.gesture||'reposo',c?.id);}
  if (!move && !key) return;
  const candidate = [...root.querySelectorAll('button[data-action]')].find(b => `${b.dataset.action}:${b.dataset.value}` === key);
  (candidate || root.querySelector('#main'))?.focus({ preventScroll: true });
}
function commit(key = state.focusKey, move = true) { state.focusKey = key; store.save(state); drawAndFocus(key, move); }
function go(page) {
  if(page!=='catalog')cancelRoulette();
  if(page==='catalog'&&state.page!=='catalog')state.returnPage=state.page;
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
  cancelRoulette();
  if(story.type==='social'&&!state.history.length){go('catalog');return;}
  if(window.history.state?.mt && window.history.state.depth>0){window.history.back();return;}
  state.page = state.history.pop() || 'hub'; notice = '';
  const previous=state.viewSnapshots.pop()||{};
  state.selectedEvidence=previous.selectedEvidence||null;state.selectedDialogue=previous.selectedDialogue||null;
  commit(previous.focusKey||null); window.scrollTo(0, state.scrollByPage[state.page] || 0);
}
const evidence = id => story.evidence.find(e => e.id === id);
function sceneArt(theme,art=null) {
  if(art){const mask=(art.stateEvidence||[]).map(id=>state.seen.includes(id)?'1':'0').join('');return `<img class="art authored-art" src="${escape(art.variants?.[mask]||art.src)}" alt="Escenario ilustrado explorable">`;}
  if(theme==='diorama')return '<img class="art diorama-art" src="./assets/diorama-reference.svg" alt="Diorama de mesa de café con menú, taza y sobre">';
  if(theme==='library')return `<svg class="art" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="wall"><stop stop-color="#273e3c"/><stop offset="1" stop-color="#547467"/></linearGradient></defs><rect width="400" height="240" fill="url(#wall)"/><path d="M0 170 190 115 400 176v64H0" fill="#78694f"/><path d="M16 30h98v147H16zm133-21h98v159h-98zm134 26h96v145h-96" fill="#382d28" stroke="#d4aa70" stroke-width="8"/><g fill="#b77f58"><path d="M26 60h78v12H26zm0 43h78v12H26zm134-52h78v12h-78zm0 43h78v12h-78zm134-26h76v12h-76zm0 43h76v12h-76"/></g><path d="M0 210 200 145 400 210" fill="none" stroke="#d2b077" stroke-width="5"/><circle cx="205" cy="179" r="21" fill="#ead0a2"/><path d="M165 219h115" stroke="#233837" stroke-width="9"/></svg>`;
  const colors = { kitchen:['#54706d','#b99267'], dining:['#6b746d','#bb795f'], entry:['#557584','#d6ab77'], office:['#756d7d','#a88166'] }[theme] || ['#59777a','#b48763'];
  return `<svg class="art" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="240" fill="${colors[0]}"/><path d="M0 160h400v80H0z" fill="${colors[1]}"/><path d="M0 165h400M80 165 35 240M190 165 180 240M300 165 335 240" stroke="#15262b" opacity=".38"/><rect x="36" y="38" width="94" height="99" rx="5" fill="#183744" stroke="#dfc8a2" stroke-width="7"/><path d="M82 40v95M38 88h90" stroke="#dfc8a2" stroke-width="4"/><rect x="240" y="70" width="102" height="107" rx="9" fill="#263e45" stroke="#e1bd83" stroke-width="6"/><circle cx="315" cy="127" r="5" fill="#f6d895"/><ellipse cx="190" cy="200" rx="94" ry="19" fill="#192a31" opacity=".3"/></svg>`;
}
function portrait(c) { if(c.portrait){const expression=c.dialogue.find(d=>d.id===state.selectedDialogue)?.expression||'neutra';return `<div class="portrait layered-portrait" aria-label="Retrato ilustrado de ${escape(c.name)}">${['01-posterior.svg','02-torso.svg','03-rostro.svg',`04-cara-${expression}.svg`].map((file,i)=>`<img data-layer="${['back','torso','head','face'][i]}" src="${escape(c.portrait+file)}" alt="">`).join('')}</div>`;} const a=c.appearance; return `<div class="portrait" aria-hidden="true"><svg viewBox="0 0 200 180"><circle cx="100" cy="94" r="81" fill="#8f785e"/><path d="M24 177Q27 121 100 128Q173 121 176 177" fill="${escape(a.coat)}"/><ellipse cx="100" cy="76" rx="41" ry="52" fill="${escape(a.skin)}"/><path d="M59 79Q45 13 99 21Q147 11 144 76L130 46Q95 58 59 79" fill="${escape(a.hair)}"/><circle cx="84" cy="80" r="3" fill="#332b2c"/><circle cx="115" cy="80" r="3" fill="#332b2c"/><path d="M86 107Q100 117 113 106" fill="none" stroke="#71473c" stroke-width="3" stroke-linecap="round"/><path d="M77 133 100 151 123 133" fill="${escape(a.accent)}"/></svg></div>`; }
function header() {
 if(story.type==='social')return `<header class="header">${button('←','back','','icon')}<div><small>MIENTRAS TANTO · V3.5</small><strong>${state.page==='catalog'?'Aventuras':escape(story.title)}</strong></div>${state.page==='catalog'?'':button('Pausar','pause','','quiet')}</header>`;
 const title = story.scenes.find(x => x.id === state.page)?.title || story.characters.find(x => `person:${x.id}` === state.page)?.name ||
   ({home:story.title,hub:'Mapa',notes:'Cuaderno',suspects:'Personas',compare:'Comparar',accuse:'Hipótesis',catalog:'Aventuras',win:'Caso resuelto',board:'Tablero',inventory:'Mochila'}[state.page] || story.mechanics.find(x => `puzzle:${x.id}` === state.page)?.id || 'Mientras Tanto');
 return `<header class="header">${button('←','back','','icon')}<div><small>MIENTRAS TANTO · V3.5</small><strong>${escape(title)}</strong></div>${state.page==='catalog'?'':button('Ayuda','hint','','quiet')}${state.page==='catalog'?'':button('Pausar','pause','','quiet')}</header>`;
}
function home() {
 return `<div class="hero">${sceneArt(story.scenes[0].theme,story.scenes[0].art)}<div class="hero-text"><span class="eyebrow">${story.type==='escape'?'ESCAPE ROOM EN TU MESA':'UNA AVENTURA EN TU MESA'}</span><h1>${escape(story.title)}</h1><p>${escape(story.tagline)}</p></div></div>${state.history.length ? button('Continuar partida','continue','','primary full') : ''}${state.history.length?button('Reiniciar partida','reset',state.mode,'quiet full'):''}<h2>Partida nueva · elige dificultad</h2><div class="stack">${Object.keys(story.modes).map((id,i)=>button(`<strong>${['Casual','Normal','Experto'][i]}</strong><small>${story.type==='escape'?(story.escape.kind==='layers'?['Dos capas con guías','Tres capas y marcas','Tres capas y guía antigua'][i]:['Rieles visibles','Prepara guía y rieles','Caja adicional y rutas alternativas'][i]):['Pistas esenciales','Explicar contradicciones','Reconstruir fuentes y alcance'][i]}</small>`,'mode',id,'tile')).join('')}</div>${button('Explorar otras aventuras','go','catalog','quiet full')}`;
}
const icon=id=>`<img class="game-icon" src="./assets/icons/${escape(id)}.svg" alt="">`;
const categoryNames={misterio:'Misterios',escape:'Escape rooms',microescape:'Microescapes',citas:'Primeras citas',parejas:'Parejas',camaraderia:'Camaradería',verdad_reto:'Verdad o reto',dilemas:'Dilemas',familia:'Familia',clasicos:'Clásicos'};
function catalogView() {
 const select=(name,label,options)=>`<label class="catalog-filter">${label}<select data-filter="${name}">${options.map(([value,text])=>`<option value="${escape(value)}" ${String(catalogFilters[name])===String(value)?'selected':''}>${escape(text)}</option>`).join('')}</select></label>`;
 const filters=`<details class="catalog-filter-panel"><summary>⚙ Ajustar la mesa <small>${catalogFilters.players} personas · ${catalogFilters.maxMinutes} min</small></summary><div class="catalog-filters">${select('category','Tipo de juego',[['','Todos'],...[...new Set(catalog.adventures.map(x=>x.category))].map(x=>[x,categoryNames[x]||x])])}${select('players','Personas',Array.from({length:8},(_,i)=>[i+1,String(i+1)]))}${select('maxMinutes','Tiempo disponible',[[5,'5 min'],[10,'10 min'],[15,'15 min'],[30,'30 min']])}${select('difficulty','Acertijos',[['casual','Casual'],['normal','Normal'],['expert','Experto']])}${select('age','Persona más joven',[[6,'6+'],[13,'13+'],[18,'18+']])}${select('ambience','Ambiente social',[['mix','Un poco de todo'],['laugh','Reír'],['connect','Conocernos'],['deep','Profundizar']])}${select('trust','Confianza en juegos sociales',[[1,'Ligera'],[2,'Cercana'],[3,'Alta']])}</div></details>`;
 const matches=eligibleGames(catalog,socialIndex,catalogFilters),list=business?catalog.adventures:matches;
 const card=x=>button(`${icon(x.id)}<span class="catalog-card-copy"><small>${escape(categoryNames[x.category]||x.category)}</small><strong>${escape(x.title)}</strong><em>${x.duration.min}–${x.duration.max} min · ${x.players.min}–${x.players.max} personas</em></span><span class="catalog-card-arrow" aria-hidden="true">↗</span>`,'case',x.id,`catalog-game ${x.engine} ${x.id===story.id?'is-current':''}`);
 const families=[['social','Juegos para conversar','citas,parejas,camaraderia,verdad_reto,dilemas,familia'],['escape','Escape rooms','escape,microescape'],['misterio','Misterios','misterio']];
 const groups=families.map(([key,label,types])=>{const entries=list.filter(x=>types.split(',').includes(x.category));return entries.length?`<section class="catalog-group" ${key==='social'?'id="social-games"':'id="adventures"'}><h2><span class="category-mark ${key}" aria-hidden="true"></span>${label} <small>${entries.length}</small></h2><div class="catalog-grid">${entries.map(card).join('')}</div></section>`:''}).join('');
 const rouletteItems=business?[]:eligibleGames(catalog,socialIndex,catalogFilters,{socialOnly:true});
 const candidates=rouletteItems.map(x=>`<span class="roulette-candidate" data-candidate="${escape(x.id)}">${icon(x.id)}<small>${escape(x.title)}</small></span>`).join('');
 const active=rouletteChoice||roulettePhase&&rouletteItems.find(x=>x.id===roulettePhase.id);
 const wheel=business?'':`<section class="roulette-theater" aria-label="Ruleta de juegos"><div class="roulette-head"><small>EL AZAR ELIGE. TÚ DECIDES.</small><h2>La ruleta de la mesa</h2></div><div class="roulette-candidates" aria-label="Juegos elegibles">${candidates||'<p>No hay juegos compatibles. Ajusta la mesa.</p>'}</div><div class="roulette-spotlight" aria-hidden="true">${active?icon(active.id):'<span class="roulette-star">✦</span>'}<strong>${active?escape(active.title):'¿Qué jugamos?'}</strong></div><p class="sr-only" id="roulette-status" role="status" aria-live="polite">${rouletteChoice?`La ruleta eligió ${escape(rouletteChoice.title)}`:roulettePhase?'Girando la ruleta':''}</p>${rouletteChoice?`<div class="roulette-result"><div>${icon(rouletteChoice.id)}<strong>${escape(rouletteChoice.title)}</strong><small>${rouletteChoice.duration.min}–${rouletteChoice.duration.max} minutos</small></div>${button('Jugar ahora','roulette-confirm','','primary')}${button('Girar otra vez','roulette','','quiet')}${button('Volver a explorar','roulette-cancel','','quiet')}</div>`:roulettePhase?button('Cancelar giro','roulette-cancel','','quiet full'):rouletteItems.length?button('Girar la ruleta','roulette','','primary full'):'<p class="catalog-empty">Prueba otros filtros para encontrar una aventura.</p>'}</section>`;
 const moods=[['laugh','Reír','Retos y ocurrencias','spark'],['connect','Conocernos','Historias y gustos','cups'],['deep','Profundizar','Arte, sueños y vida','leaf'],['mix','Mezcla','Un poco de todo','star']];
 const moodIcon={spark:'✳',cups:'◔',leaf:'✿',star:'✦'};
 const last=(()=>{try{return storage.getItem('mt:v3:last-game')}catch{return null}})();
 const hero=`<section class="table-welcome catalog-lead"><img class="welcome-illustration" src="./assets/sobremesa-v361.svg" alt="Dos cartas de juego junto a una taza de café"><div class="welcome-copy"><small class="brand-wordmark">mientras tanto.</small><h1>Los mejores momentos ocurren entre platos.</h1><p>¿Qué se les antoja hoy?</p></div><div class="mood-grid" role="group" aria-label="Ambiente de la partida">${moods.map(([id,label,caption,mark])=>button(`<span class="mood-symbol" aria-hidden="true">${moodIcon[mark]}</span><strong>${label}</strong><small>${caption}</small>`,'ambience',id,'mood '+id+(catalogFilters.ambience===id?' selected':''))).join('')}</div><div class="welcome-actions">${last&&catalog.adventures.some(x=>x.id===last)?button('Continuar mi partida','continue-last',last,'welcome-resume'):''}${business?'':button('Sorpréndeme con la ruleta ↓','roulette-jump','','welcome-spin')}${button('Misterios y aventuras','adventure-jump','','welcome-browse')}${button('Elegir juego social','catalog-jump','','welcome-browse')}</div></section>`;
 return `${hero}${business?'':filters}${wheel}<div id="catalog-games">${groups||'<div class="catalog-empty">No hay juegos elegibles. Ajusta los filtros de la mesa.</div>'}</div>`;
}
async function startRoulette(){
 if(business||roulettePhase)return;
 const items=eligibleGames(catalog,socialIndex,catalogFilters,{socialOnly:true});if(!items.length)return;
 const winner=rotatingPick(items,spinHistory());if(!winner)return;
 const token=++rouletteToken,frames=roulettePlan(items,winner,{reduced:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches});
 rouletteChoice=null;roulettePhase={id:items[0].id};draw();
 for(const frame of frames){if(token!==rouletteToken)return;
  if(frame.delay)await new Promise(resolve=>setTimeout(resolve,frame.delay));if(token!==rouletteToken)return;
  roulettePhase={id:frame.id};const target=root.querySelector('.roulette-spotlight');if(target){target.innerHTML=`${icon(frame.id)}<strong>${escape(items.find(x=>x.id===frame.id).title)}</strong>`;target.classList.toggle('roulette-tick',!frame.final);for(const candidate of root.querySelectorAll('[data-candidate]'))candidate.classList.toggle('in-spotlight',candidate.dataset.candidate===frame.id)}
 }
 if(token!==rouletteToken)return;rouletteChoice=winner;roulettePhase=null;try{storage.setItem(spinKey,JSON.stringify(recordSpin(spinHistory(),winner.id)))}catch{}draw();root.querySelector('.roulette-result')?.scrollIntoView?.({block:'nearest'});root.querySelector('[data-action="roulette-confirm"]')?.focus({preventScroll:true});
}
function cancelRoulette(){rouletteToken++;rouletteChoice=null;roulettePhase=null;}
function socialView(){
 const s=state.social,card=socialCard(story,s),turn=s.step%s.options.players+1;
 if(resumePrompt&&s.status!=='finished')return `<section class="card"><h1>Tu partida está guardada</h1><p>Ronda ${s.step+1} de ${s.options.rounds}.</p>${s.migrationNotice?`<p role="status">${escape(s.migrationNotice)}</p>`:''}${button('Continuar partida','social-resume','','primary full')}${button('Partida nueva','reset','','quiet full')}${button('Catálogo','go','catalog','quiet full')}</section>`;
 if(s.status==='finished')return `<section class="ending social-ending"><span class="ending-mark" aria-hidden="true">✦</span><small>LA MESA SIGUE ABIERTA</small><h1>Una ronda más</h1><p>${escape(story.closing)}</p>${button(replayBusy?'Preparando…':'Otra partida','replay','','primary full')}${button('Cambiar ambiente o juego','go','catalog','quiet full')}</section>`;
 if(s.status==='paused')return `<section class="card"><h1>Partida pausada</h1><p>Ronda ${s.step+1} de ${s.options.rounds}. La tarjeta visible se conserva.</p>${s.migrationNotice?`<p role="status">${escape(s.migrationNotice)}</p>`:''}${button('Retomar','social-resume','','primary full')}${button('Partida nueva','reset','','quiet full')}${button('Catálogo','go','catalog','quiet full')}</section>`;
 return `<section class="intro"><span class="eyebrow">${escape(({laugh:'Reír',connect:'Conocernos',deep:'Profundizar',mix:'Mezcla'})[s.options.ambience]||'Mezcla')} · Turno ${turn} de ${s.options.players}</span><h1>${escape(story.title)}</h1><p>Ronda ${s.step+1} de ${s.options.rounds}. Puedes pasar sin penalización.</p></section>${story.category==='reto'&&!card?`<div class="choices">${button('Verdad','social-choice','verdad','choice')}${button('Reto','social-choice','reto','choice')}</div>`:card?`<section class="card social-card" aria-live="polite"><small>${escape(card.kind)}</small><h2>${escape(card.prompt)}</h2>${card.followUp?`<p class="card-followup">${escape(card.followUp)}</p>`:''}${card.alternative&&card.alternative.trim()!==card.prompt.trim()?`<details><summary>Una opción más sencilla</summary><p>${escape(card.alternative)}</p></details>`:''}</section>${button('Seguimos','social-next','','primary full')}${button('Saltar tarjeta','social-skip','','quiet full')}`:'<p>No hay tarjeta compatible.</p>'}${button('Pausar','pause','','quiet full')}${button('Partida nueva','reset','','quiet full')}${button('Catálogo','go','catalog','quiet full')}`;
}
function hub() {
 const sceneCards=story.scenes.map(r=>button(`${sceneArt(r.theme,r.art)}<span><b>${escape(r.title)}</b><small>${r.objects.filter(o=>state.seen.includes(o.evidenceId)).length}/${r.objects.length} objetos</small></span>`,'go',r.id,'scene-card')).join('');
 return `<div class="intro"><span class="eyebrow">${story.type==='escape'?'ESCAPE ROOM · SIN CRONÓMETRO':'INVESTIGACIÓN EN CURSO'}</span><h1>Explora los espacios</h1><p>${story.type==='escape'?'Consulta pistas y manipula objetos. Los mecanismos conservan cada movimiento.':'Las pistas que descubras quedan en tu cuaderno.'}</p></div><div class="scene-grid">${sceneCards}</div>${story.escape?button(story.escape.kind==='layers'?'Abrir mesa de luz →':'Abrir tablero espacial →','go','board','primary full'):button('Construir hipótesis →','go','accuse','primary full')}`;
}
function objectArt(o){const src=o.stateArt?.[state.inventory.states[o.id]];return src?`<img class="item-art" src="${escape(src)}" alt="">`:`<span aria-hidden="true">${o.collectible?'◇':'▣'}</span>`;}
function room(r) {
 const e=evidence(state.selectedEvidence),objects=(story.objects||[]).filter(o=>o.sceneId===r.id&&o.initialState!=='ausente');
 const pins=r.objects.map(o=>{const obj=objects.find(x=>x.transitions?.some(t=>t.reveals===o.evidenceId));const transition=obj?.transitions?.find(t=>t.from===state.inventory.states[obj.id]);
  return {evidence:o.evidenceId,x:o.x,y:o.y,action:transition?'object-state':'inspect',value:transition?`${obj.id}:${transition.to}`:o.evidenceId};});
 const controls=pins.map(pin=>button(`<span class="pin-icon">${state.seen.includes(pin.evidence)?'✓':'✦'}</span><span class="pin-label">${escape(evidence(pin.evidence).title)}</span>`,pin.action,pin.value,'pin '+(state.seen.includes(pin.evidence)?'found':''))
  .replace('class="pin ',`data-x="${pin.x}" data-y="${pin.y}" class="pin `)).join('');
 const index=`<details class="scene-index"><summary>Lista accesible de elementos</summary><div class="stack">${pins.map(pin=>button(`${escape(evidence(pin.evidence).title)} ${state.seen.includes(pin.evidence)?'✓':''}`,pin.action,pin.value,'tile')).join('')}</div></details>`;
 return `<div class="eyebrow">EXPLORA · TOCA LOS OBJETOS</div><div class="scene-stage ${r.theme==='diorama'?'diorama-stage':''}" ${r.art?.viewBox?`data-ratio="${r.art.viewBox[2]}/${r.art.viewBox[3]}"`:''}>${sceneArt(r.theme,r.art)}${controls}</div>${index}${e?`<section class="card focus-card" aria-live="polite"><span class="eyebrow">OBJETO EXAMINADO</span><h2>${escape(e.title)}</h2><p>${escape(e.summary)}</p><details><summary>Ver detalles</summary><p>${escape(e.detail)}</p></details></section>`:'<p class="prompt">Investiga los elementos de la escena. Las fuentes se guardan automáticamente.</p>'}${objects.length?`<h2>Objetos manipulables</h2><div class="object-grid">${objects.map(o=>`<section class="object-card"><div class="object-icon">${objectArt(o)}</div><strong>${escape(o.title)}</strong><small>Estado: ${escape(state.inventory.states[o.id])}</small>${o.collectible?button(state.inventory.held.includes(o.id)?'Guardado ✓':state.inventory.acquired?.includes(o.id)?'Ya utilizado':'Recoger','take',o.id,'quiet full'):(o.transitions||[]).filter(t=>t.from===state.inventory.states[o.id]).map(t=>button('Manipular objeto','object-state',`${o.id}:${t.to}`,'quiet full')).join('')}</section>`).join('')}</div>`:''}${story.escape?button(story.escape.kind==='layers'?'Abrir mesa de luz →':'Mover piezas del tablero →','go','board','primary full'):''}`;
}
function inventoryView() {
 const held=state.inventory.held;
 return `<div class="intro"><span class="eyebrow">MOCHILA</span><h1>Objetos reunidos</h1><p>Selecciona dos objetos para combinarlos. Tus pistas siguen en el cuaderno.</p></div><div class="object-grid">${held.map(id=>{const o=story.objects.find(o=>o.id===id);return button(`<span class="object-icon">${objectArt(o)}</span><strong>${escape(o.title)}</strong><small>${escape(state.inventory.states[id])}</small>`,'inventory-select',id,'object-card '+(state.inventorySelection?.includes(id)?'selected':''))}).join('')||'<p>Explora escenas y recoge objetos útiles.</p>'}</div><p>${(state.inventorySelection||[]).length}/2 objetos seleccionados</p>${button('Combinar objetos','combine','','primary full')}`;
}
function boardView(){
 const config=story.escape,b=state.escape;
 const occupant=cell=>Object.entries(b.positions).find(([,v])=>v===cell)?.[0];
 const available=b.selected?legalMoves(config,b,b.selected):[];
 return `<div class="board-intro"><span class="eyebrow">${escape(story.presentation?.label||'Tablero espacial')}</span><h1>${escape(story.presentation?.goal||'Mueve las piezas')}</h1><p>${escape(story.presentation?.description||'Toca una ficha y luego un cuadro contiguo. Consulta el cuaderno.')}</p></div><div class="library-set"><div class="board-grid" role="group" aria-label="Tablero espacial">${config.cells.map(cell=>{const id=occupant(cell),piece=config.pieces.find(x=>x.id===id),selected=id===b.selected;return button(`<small>${cell}</small><span aria-hidden="true">${piece?.asset?`<img src="${escape(piece.asset)}" alt="">`:escape(piece?.symbol||'·')}</span><em>${escape(piece?.title||'')}</em>`,id?'select-piece':'move-selected',id||cell,`board-cell ${id?'occupied':''} ${selected?'selected':''} ${available.includes(cell)?'reachable':''}`)}).join('')}</div></div><p class="board-status" role="status">${b.completed?'Posiciones aseguradas. Presenta la resolución.':b.selected?`${escape(config.pieces.find(p=>p.id===b.selected)?.title)}: ${available.length} cuadros disponibles.`:'Toca una ficha para mostrar sus movimientos.'}</p><div class="board-tools">${button('Deshacer paso','undo','','quiet')}${button(state.restartArmed?'Confirmar reinicio':'Reiniciar tablero','restart-board','','quiet')}${button('Consultar plano','go','notes','quiet')}</div>${button('Comprobar salida','solve','','primary full')}`;
}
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
function startDialog(){return startPrompt?`<div class="reset-backdrop"><section class="reset-dialog" role="dialog" aria-modal="true" aria-labelledby="start-title"><h2 id="start-title">${escape(startPrompt.title)}</h2><p>Tu partida guardada: ${escape(startPrompt.saved)}. Para ${escape(startPrompt.requested)}, inicia una partida nueva.</p>${startPrompt.canStart?button('Empezar con este ambiente','start-new','','primary full'):''}${startPrompt.canMix?button('Continuar en Mezcla','start-mix','','quiet full'):''}${startPrompt.canContinue?button('Continuar partida guardada','start-continue','','quiet full'):''}${button('Volver sin cambiar nada','start-cancel','','quiet full')}</section></div>`:''}
function draw() {
 if(story.type==='social'){root.innerHTML=`${header()}<main id="main" tabindex="-1">${state.page==='catalog'?catalogView():socialView()}</main>${notice?`<div class="toast" role="status">${escape(notice)}</div>`:''}${resetDialog()}${startDialog()}`;root.dataset.page=state.page;root.dataset.caseId=story.id;return;}
 const page=state.page;
 let content=page==='home'?home():page==='catalog'?catalogView():page==='hub'?hub():page==='board'&&story.escape?(story.escape.kind==='layers'?renderLayerView(story,state,button,escape):boardView()):page==='inventory'?inventoryView():page==='notes'?notes():page==='compare'?renderComparison(story,state,button,escape,evidence):page==='suspects'?suspects():page==='accuse'?accuse():page==='win'?`<div class="ending adventure-ending finish"><span class="ending-mark" aria-hidden="true">✦</span><span class="eyebrow">AVENTURA COMPLETADA</span><h1>${story.escape?'Servicio entregado':'La verdad estaba en los detalles'}</h1><p>${escape(story.conclusion.text)}</p>${button(replayBusy?'Preparando…':'Otra partida','replay','','primary full')}${button('Explorar otros juegos','go','catalog','quiet full')}</div>`:story.scenes.some(r=>r.id===page)?room(story.scenes.find(r=>r.id===page)):page.startsWith('person:')?person(story.characters.find(c=>`person:${c.id}`===page)):puzzle(story.mechanics.find(m=>`puzzle:${m.id}`===page));
 const nav=story.escape?[['⌂','Mapa','hub'],['▦',story.escape.kind==='layers'?'Mesa':'Tablero','board'],['◇','Mochila','inventory'],['▤','Cuaderno','notes'],...(story.comparisons?.length?[['⇄','Comparar','compare']]:[])]:[['⌂','Mapa','hub'],['♙','Personas','suspects'],['▤','Cuaderno','notes'],['⇄','Comparar','compare'],...(story.objects?.length?[['◇','Mochila','inventory']]:[])];
 const toast=notice?`<div class="toast" role="status">${escape(notice)}</div>`:'';
 if(root.dataset.page===page&&root.dataset.caseId===story.id){
   root.querySelector('#main').innerHTML=content;
   root.querySelector('.toast')?.remove();if(toast)root.querySelector('#main').insertAdjacentHTML('afterend',toast);
 }else{
   root.innerHTML=`${header()}<main id="main" tabindex="-1">${content}</main>${toast}${page==='home'||page==='catalog'?'':`<nav class="bottom" aria-label="Navegación principal">${nav.map(([icon,label,id])=>button(`${icon}<small>${label}</small>`,'go',id)).join('')}</nav>`}${!store.available()?'<p class="storage-warning" role="alert">Tu navegador no permite guardar esta partida. Mantén la pestaña abierta para conservar el avance.</p>':''}`;
   root.dataset.page=page;root.dataset.caseId=story.id;
 }
  for(const pin of root.querySelectorAll('.pin[data-x]')){pin.style.left=pin.dataset.x+'%';pin.style.top=pin.dataset.y+'%'}
  for(const stage of root.querySelectorAll('.scene-stage[data-ratio]')){const [width,height]=stage.dataset.ratio.split('/').map(Number);if(width>0&&height>0)stage.style.aspectRatio=`${width}/${height}`}
  for(const sheet of root.querySelectorAll('.layer-sheet[data-turn]')){sheet.style.setProperty('--turn',sheet.dataset.turn+'deg');sheet.style.setProperty('--mirror',sheet.dataset.mirror)}
  root.querySelector('.reset-backdrop')?.remove();root.insertAdjacentHTML('beforeend',resetDialog()+startDialog());
}
root.addEventListener('click',event=>{
 const el=event.target.closest('button[data-action]');if(!el)return;
 const {action,value}=el.dataset; notice='';
 trackActive();
 let focusKey=`${action}:${value}`;
 switch(action){
 case 'start-cancel':startPrompt=null;draw();return;
 case 'start-new':{const id=startPrompt?.id;startPrompt=null;if(id)loadAdventure(id,'push',null,'new').catch(showError);return;}
 case 'start-continue':{const id=startPrompt?.id;startPrompt=null;if(id)loadAdventure(id,'push',null,'restore').catch(showError);return;}
 case 'start-mix':{const id=startPrompt?.id;startPrompt=null;if(id)loadAdventure(id,'push',null,'mix-consent').catch(showError);return;}
 case 'replay':void replay();return;
 case 'social-skip':if(advanceSocial(state.social)){markCard();if(state.social.status==='finished'&&!state.businessCompleted){state.businessCompleted=true;recordBusiness('game_completed')}}commit(null);return;
 case 'reset':askReset(value||state.mode);return;
 case 'reset-cancel':pendingReset=null;drawAndFocus(null);return;
 case 'reset-confirm':restart(pendingReset);return;
 case 'restaurant':if(restaurantReturn())window.location.assign(restaurantReturn());return;
 case 'social-choice':if(chooseSocial(story,state.social,value)){markCard();commit(focusKey)}return;
 case 'social-next':if(advanceSocial(state.social)){markCard();if(state.social.status==='finished'&&!state.businessCompleted){state.businessCompleted=true;recordBusiness('game_completed')}}commit(null);return;
 case 'social-resume':resumePrompt=false;state.social.status='playing';markCard();recordBusiness('game_resumed');commit(null);return;
 case 'reload':window.location.reload();return;
 case 'go':resumePrompt=false;go(value);return;
 case 'back':back();return;
 case 'pause':recordBusiness('game_paused');if(story.type==='social'){state.social.status='paused';commit(null);return;}go('home');return;
 case 'continue':recordBusiness('game_resumed');back();return;
 case 'ambience':catalogFilters.ambience=value;cancelRoulette();draw();root.querySelector('[data-action="ambience"][data-value="'+value+'"]')?.focus({preventScroll:true});return;
 case 'continue-last':prepareOpen(value,'continue').catch(showError);return;
 case 'adventure-jump':root.querySelector('#adventures')?.scrollIntoView({behavior:'smooth'});return;
 case 'catalog-jump':root.querySelector('#social-games')?.scrollIntoView({behavior:'smooth'});return;
 case 'roulette-jump':root.querySelector('.roulette-theater')?.scrollIntoView({behavior:'smooth'});return;
 case 'case':cancelRoulette();prepareOpen(value).catch(showError);return;
 case 'roulette':cancelRoulette();void startRoulette();return;
 case 'roulette-confirm':if(rouletteChoice){const chosen=rouletteChoice;cancelRoulette();if(!eligibleGames(catalog,socialIndex,catalogFilters,{socialOnly:true}).some(x=>x.id===chosen.id)){notice='Los filtros cambiaron. Vuelve a girar.';draw();return;}prepareOpen(chosen.id).catch(showError)}return;
 case 'roulette-cancel':cancelRoulette();draw();return;
 case 'mode':if(business&&value!==authorizedConfiguration(business.context).difficulty){notice='La dificultad de esta sesión ya fue autorizada. Inicia otra partida desde el QR para cambiarla.';draw();return;}if(state.history.length||state.completed){askReset(value);return;}state=fresh(story,value);if(business){state.businessStarted=true;recordBusiness('game_started')}go('hub');return;
 case 'install-table':notice=installTable(story.escape,state).reason;break;
 case 'layer-action':{const [id,operation]=value.split(':');notice=changeLayer(story.escape,state,id,operation).reason;break;}
 case 'undo-layer':notice=undoLayer(state).reason;break;
 case 'select-piece':state.restartArmed=false;state.escape.selected=value;break;
 case 'move-selected':{if(!state.escape.selected){notice='Selecciona primero una ficha.';break;}const gate=canOperateBoard(story.escape,state);if(!gate.ok){notice=gate.reason;break;}const result=movePiece(story.escape,state.escape,state.escape.selected,value);notice=result.ok?(result.completed?'Posiciones aseguradas.':'Movimiento guardado.'):result.reason;state.escape.selected=null;break;}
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
root.addEventListener('change',event=>{const name=event.target.dataset.filter;if(!name||!(name in catalogFilters))return;catalogFilters[name]=['players','maxMinutes','age','trust'].includes(name)?Number(event.target.value):event.target.value;cancelRoulette();draw();const panel=root.querySelector('.catalog-filter-panel');if(panel)panel.open=true;root.querySelector(`[data-filter="${name}"]`)?.focus({preventScroll:true})});
window.addEventListener('popstate',event=>{
 cancelRoulette();
 if(!state)return;
 if(event.state?.mt && event.state.caseId!==story.id){loadAdventure(event.state.caseId,'none',event.state).catch(showError);return;}
 if(event.state?.mt && event.state.caseId===story.id){state.page=event.state.page;state.history=[...event.state.stack];const previous=event.state.snapshot||{};state.selectedEvidence=previous.selectedEvidence||null;state.selectedDialogue=previous.selectedDialogue||null;state.viewSnapshots=state.viewSnapshots.slice(0,state.history.length);notice='';commit(previous.focusKey||null);window.scrollTo(0,state.scrollByPage[state.page]||0);}
 else back();
});
document.addEventListener('visibilitychange',()=>{trackActive();if(state&&store)store.save(state)});
document.addEventListener('keydown',event=>{if(!pendingReset)return;if(event.key==='Escape'){event.preventDefault();pendingReset=null;drawAndFocus(null)}else if(event.key==='Tab'){const buttons=[...root.querySelectorAll('.reset-dialog button')];if(!buttons.length)return;const index=buttons.indexOf(document.activeElement);if(event.shiftKey&&index<=0){event.preventDefault();buttons.at(-1).focus()}else if(!event.shiftKey&&index===buttons.length-1){event.preventDefault();buttons[0].focus()}}});
window.addEventListener('pagehide',()=>{trackActive();if(state&&store)store.save(state)});
function showError(error){root.innerHTML=`<main class="card"><h1>No pudimos abrir la aventura</h1><p>${escape(error?.message||'Comprueba la conexión y vuelve a intentarlo.')}</p><button data-action="reload">Reintentar</button></main>`;console.error(error);}
async function prepareOpen(id,selection='manual'){
 const item=catalog.adventures.find(x=>x.id===id);if(!item)throw Error('Juego ausente');
 if(business){await loadAdventure(id,'push',null,'restore');return;}
 let saved;try{saved=JSON.parse(storage.getItem(`mt:v3:${id}`))}catch{}
 const source=await (await fetch(`./content/${item.file}`)).json();const game=item.engine==='social'?source.games.find(g=>g.id===id):source;
 const checkpoint=item.engine==='social'?saved?.social&&restoreSocial(game,JSON.stringify(saved.social)):saved&&saved.history?.length||saved?.completed;
 const canMix=item.engine==='social'&&!checkpoint&&saved?.social&&!!migrateSocialToMix(game,JSON.stringify(saved.social));
 if(selection==='continue'&&checkpoint){await loadAdventure(id,'push',null,'restore');return;}
 if(saved&&(item.engine==='social'?saved.social:checkpoint)){startPrompt={canContinue:!!checkpoint,canMix,canStart:!business&&mayStart(item,catalog,socialIndex,catalogFilters),id,title:item.title,saved:item.engine==='social'?checkpoint?`${{laugh:'Reír',connect:'Conocernos',deep:'Profundizar',mix:'Mezcla'}[checkpoint.options.ambience]||'Mezcla'} · ${checkpoint.options.players} personas`:'versión anterior incompatible; se conserva hasta que elijas empezar de nuevo':'aventura anterior',requested:item.engine==='social'?`${{laugh:'Reír',connect:'Conocernos',deep:'Profundizar',mix:'Mezcla'}[catalogFilters.ambience]} · ${catalogFilters.players} personas`:'una aventura desde el inicio'};draw();return;}
 if(!mayStart(item,catalog,socialIndex,catalogFilters))throw Error('Este juego no tiene suficientes tarjetas compatibles con tu selección');
 await loadAdventure(id,'push',null,'new');
}
async function loadAdventure(id, historyMode='replace', snapshot=null, intent='restore') {
 const token=++loadToken;
 const item=catalog.adventures.find(x=>x.id===id);if(!item)throw Error('Caso no incluido en catálogo');
 const response=await fetch(`./content/${item.file}`);if(!response.ok)throw Error(`HTTP ${response.status}`);
 const source=await response.json();if(token!==loadToken)return;const social=item.engine==='social';const next=social?source.games.find(g=>g.id===id):source;
 if(!next)throw Error('Juego ausente del paquete');const errors=social?[]:validateAdventure(next);if(errors.length)throw Error(errors.join('; '));
 if(next.id!==item.id)throw Error('ID de aventura diferente al catálogo');
 if(business&&(social?next.version:next.contentVersion)!==business.context.version)throw Error('Versión de juego distinta a la autorizada');
 const authorized=business?authorizedConfiguration(business.context):null;
 if(business&&!mayStart(item,{...catalog,adventures:[item]},socialIndex,authorized))throw Error('La configuración autorizada no es compatible con este contenido. Se conservó la partida.');
 if(business&&intent==='new')throw Error('Se necesita una nueva sesión autorizada por Business');
 if(intent==='new'&&!mayStart(item,catalog,socialIndex,catalogFilters))throw Error('Este juego ya no es compatible con los filtros de la mesa');
 if(store&&state)store.save(state);
 pendingReset=null;resumePrompt=false;let newSocial=false;
 if(social){story={...next,type:'social',scenes:[],characters:[],mechanics:[]};const key=`mt:v3:${scope?scope+':':''}${id}`;
  store={available:()=>true,save:s=>{try{storage.setItem(key,JSON.stringify(s))}catch{}},load:()=>{let saved;try{saved=JSON.parse(storage.getItem(key))}catch{};
   const selected=authorized||{...catalogFilters,players:Math.max(next.minPlayers,Math.min(next.maxPlayers,catalogFilters.players))};
   const options={players:selected.players,age:selected.age,trust:selected.trust,rounds:roundsFor(item,selected.players),ambience:selected.ambience};
   const restored=intent==='new'?null:saved&& (intent==='mix-consent'?migrateSocialToMix(next,JSON.stringify(saved.social)):restoreSocial(next,JSON.stringify(saved.social)));
   if(business&&saved?.social&&restored&&Object.entries(options).some(([key,value])=>restored.options[key]!==value))throw Error('El avance guardado no coincide con la autorización. Se conservó para su recuperación.');
   if(saved?.social&&intent!=='new'&&!restored)throw Error('La partida anterior requiere una decisión de recuperación');resumePrompt=!!restored&&restored.status!=='finished';newSocial=!restored;return restored?{...saved,social:restored}:{page:'social',history:[],scrollByPage:{},viewSnapshots:[],focusKey:null,activeSeconds:0,mode:'normal',social:startSocial(next,options,crypto.getRandomValues(new Uint32Array(1))[0],usedCards())}}};
 }else{story=next;store=createStore(storage,story,scope)}
 let previousRaw=null;if(business&&!social)try{previousRaw=storage.getItem(store.key)}catch{}
 state=intent==='new'&&!social?fresh(story):store.load();
 if(business&&!social){
  if(previousRaw&&state.mode!==authorized.difficulty)throw Error('El avance guardado no coincide con la dificultad autorizada. Se conservó para su recuperación.');
  if(!previousRaw){state=fresh(story,authorized.difficulty);state.page='hub';state.businessStarted=true;recordBusiness('game_started')}
 }
 if(!snapshot)state.page=entryPage(state,story);notice='';clock.reset(Date.now(),!document.hidden);
 if(social&&business&&!state.businessStarted){state.businessStarted=true;recordBusiness('game_started');store.save(state)}
 if(social&&!resumePrompt){if(newSocial)beginCycle();markCard();store.save(state)}
 if(social&&intent==='mix-consent')store.save(state);
 const url=new URL(window.location.href);url.searchParams.set('case',id);
 if(snapshot){state.page=snapshot.page;state.history=[...snapshot.stack];state.selectedEvidence=snapshot.snapshot?.selectedEvidence||null;state.selectedDialogue=snapshot.snapshot?.selectedDialogue||null;}
 const historyData={mt:true,caseId:id,page:state.page,stack:[...state.history],depth:(window.history.state?.depth||0)+(historyMode==='push'?1:0)};
 if(historyMode==='push'){window.history.pushState(historyData,'',url);try{storage.setItem('mt:v3:last-game',id)}catch{}}
 else if(historyMode==='replace')window.history.replaceState(historyData,'',url);
 drawAndFocus(state.focusKey,!!state.focusKey);
}
async function boot(){try{scope=protectedSession(window.location.pathname)||'';business=await connectBusiness();if(business)authorizedConfiguration(business.context);const response=await fetch('./content/catalog.json');if(!response.ok)throw Error(`HTTP ${response.status}`);const all=await response.json();validateCatalog(all);catalog=bindCatalog(all,business?.context);const socialResponse=await fetch('./content/social-v163-candidate.json');if(!socialResponse.ok)throw Error('Social content unavailable');socialIndex=await socialResponse.json();const initial=new URL(window.location.href).searchParams.get('case');try{await loadAdventure(business?.context.gameId||initial||catalog.adventures[0].id)}catch(error){if(!business&&initial&&String(error.message).includes('decisión de recuperación')){store=null;state=null;await loadAdventure(catalog.adventures.find(x=>x.engine!=='social').id);state.page='catalog';draw();await prepareOpen(initial);return}throw error}if(!business&&!initial){state.returnPage=state.page;state.page='catalog';const clean=new URL(window.location.href);clean.searchParams.delete('case');window.history.replaceState({mt:true,caseId:story.id,page:'catalog',stack:[],depth:0},'',clean);draw() }}catch(error){showError(error);}}
boot();
