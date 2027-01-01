import {atelier,workshop,prologue} from './taller.js';
let mini,miniTimer,miniMode;
function pauseMini(){
 const m=state.mesa;
 if(m.status!=='playing')return;
 if(m.until){m.remaining=Math.max(0,m.until-Date.now());m.until=0}
 mini.cover(m);
 m.status='paused';recordBusiness('game_paused');commit(null,false)
}
async function loadMini(item,historyMode,intent,token,selection){
 const [runtime,bank]=await Promise.all([import('./mesa.js'),getJSON('./content/'+item.file)]);
 if(token!==loadToken)return;
 const cfg=business?authorizedConfiguration(business.context):{...catalogFilters};
 const key='mt:v3:'+(scope?scope+':':'')+item.id;
 let saved;try{saved=JSON.parse(storage.getItem(key))}catch{}
 const mode=bank.modes?.find(m=>m.id===item.id);
 if(!mode&&!bank.boards?.includes(item.id))throw Error('El juego no está en su banco.');
 if(!business&&intent!=='new'&&saved?.mesa?.status!=='finished'&&blockRestore(item,saved,cfg))return;
 if(!mayStart(item,catalog,socialIndex,cfg)){
  if(!business){showCatalog();notice=`${item.title} requiere ${item.players.min}–${item.players.max} personas y edad ${item.ageMin}+. Ajusta la mesa para jugar.`;draw();return}
  throw Error('La configuración no coincide con la sesión.');
 }
 const valid=saved?.mesa&&runtime.validMesa(saved.mesa,item,mode,cfg.players);
 if(business&&saved?.mesa&&!valid)throw Error('No pudimos recuperar este tablero. Vuelve al QR para abrir otra partida.');
 if(!business&&saved?.mesa&&!valid&&intent!=='new'&&saved.mesa.status!=='finished'){
  startPrompt={canContinue:false,canMix:false,canStart:true,id:item.id,title:item.title,message:'Cambió la mesa. Si empiezan otra partida se reemplaza el avance de este juego.'};draw();return
 }
 const resume=valid&&intent!=='new'&&(business||saved.mesa.status!=='finished');
 if(store&&state)store.save(state);
 mini=runtime;miniMode=mode;story={...item,type:'classic'};checkpointConflict=false;resumePrompt=false;pendingReset=null;startPrompt=null;notice='';wheelOpen=null;
 let durable=true;
 store={key,available:()=>durable,save:s=>{try{storage.setItem(key,JSON.stringify({...s,mesa:mini.frozenMesa(s.mesa)}))}catch{durable=false}}};
 guardStore();
 if(resume){state=saved;state.page='classic';if(state.mesa.ballotInterrupted)state.mesa.restartNotice=true}
 else{
  const lot=mode?mini.deal(mode,storage,saved?.mesa):0;
  state={page:'classic',mode:cfg.difficulty,history:[],viewSnapshots:[],scrollByPage:{},focusKey:null,activeSeconds:0,mesa:mini.startMesa(item.id,cfg.players,mode,lot)};
  recordBusiness('game_started')
 }
 clock.reset(Date.now(),!document.hidden);
 const url=new URL(location.href);url.searchParams.set('case',item.id);url.hash='';
 if(historyMode!=='none')history[historyMode==='push'?'pushState':'replaceState']({mt:true,caseId:item.id,page:'classic',stack:[],depth:0},'',url);
 if(!business)try{storage.setItem('mt:v3:last-game',item.id)}catch{}
 commit(null,false);window.scrollTo(0,0)
}
function actMini(action,value,automatic=false){
 const s=state.mesa;
 if(action==='pause'){pauseMini();return}
 if(action==='mesa-resume'&&s.status==='paused'){
  if(s.remaining!=null){s.until=Date.now()+s.remaining;delete s.remaining}
  s.status='playing';recordBusiness('game_resumed');commit(null,false);return
 }
 if(action==='mesa-again'&&s.status==='finished'){
  if(business)void replay();else loadAdventure(story.id,'replace',null,'new').catch(showError);return
 }
 if(!action.startsWith('mesa-')||!automatic&&mini.soloBot(s))return;
 const before=s.step;
 if(!mini.moveMesa(s,action.slice(5),Number(value)))return;
 if(s.status==='finished'&&!state.businessCompleted){state.businessCompleted=true;recordBusiness(s.queue&&s.skipped===s.queue.length?'game_skipped':'game_completed')}
 commit(null,false);if(s.step!==before||s.status==='finished')window.scrollTo(0,0)
}
function miniEffects(){
 const s=state.mesa;
 if(s.status!=='playing'||checkpointConflict||document.hidden)return;
 const run=(fn,ms)=>{miniTimer=setTimeout(()=>{if(state?.mesa===s&&!checkpointConflict&&!document.hidden)fn()},ms)};
 if(mini.soloBot(s))run(()=>actMini(s.id==='B01'?'mesa-place':'mesa-edge',mini.botPlay(s),true),480);
 else if(s.id==='B03'&&s.flipped.length===2)run(()=>actMini('mesa-cover',0,true),Math.max(50,s.until-Date.now()));
 else if(s.id==='P06'&&s.ran){
  const t=root.querySelector('.mini-clock'),sec=Math.max(0,Math.ceil((s.until-Date.now())/1000));
  if(t)t.textContent=sec?sec+' s':'¡Tiempo!';if(sec)run(miniEffects,170)
 }
}
function miniSuggestion(){
 if(business||state.mesa.status!=='finished')return '';
 const route=ROUTES.find(r=>r.games.includes(story.id));
 const next=route?.games.find(id=>id!==story.id&&mayStart(catalog.adventures.find(x=>x.id===id),catalog,socialIndex,catalogFilters));
 return next?'<section class="mini-suggest">'+button('También pueden jugar · '+escape(catalog.adventures.find(x=>x.id===next).title),'case',next,'quiet full')+'</section>':'';
}
function miniDraw(){
 const active=state.mesa.status==='playing';
 root.dataset.page='classic';root.dataset.caseId=story.id;
 root.innerHTML=`<header class="header">${catalogButton()}<div><small>MIENTRAS TANTO</small><strong>${escape(story.title)}</strong></div>${active?button('Pausar','pause','','quiet'):''}</header><main class="mini-main" id="main" tabindex="-1">${mini.viewMesa(state.mesa,miniMode)}${miniSuggestion()}${notice?`<p role="status">${escape(notice)}</p>`:''}${!store.available()?'<p role="alert">El guardado está desactivado. Mantén esta pestaña abierta.</p>':''}</main>`;
 miniEffects()
}

let validateAdventure,createStore,fresh,attempt,evaluate,interpret,demonstrate,isDemonstrated,renderComparison,startBoard,legalMoves,movePiece,undoMove,canOperateBoard,takeObject,combineObjects,setObjectState,startLayers,installTable,changeLayer,undoLayer,renderLayerView,animatePortrait;
let adventurePromise=null;
async function ensureAdventureRuntime(){if(!adventurePromise)adventurePromise=import('./adventure-runtime.js').then(m=>{validateAdventure=m.validateAdventure;createStore=m.createStore;fresh=m.fresh;attempt=m.attempt;evaluate=m.evaluate;interpret=m.interpret;demonstrate=m.demonstrate;isDemonstrated=m.isDemonstrated;renderComparison=m.renderComparison;startBoard=m.startBoard;legalMoves=m.legalMoves;movePiece=m.movePiece;undoMove=m.undoMove;canOperateBoard=m.canOperateBoard;takeObject=m.takeObject;combineObjects=m.combineObjects;setObjectState=m.setObjectState;startLayers=m.startLayers;installTable=m.installTable;changeLayer=m.changeLayer;undoLayer=m.undoLayer;renderLayerView=m.renderLayerView;animatePortrait=m.animatePortrait;}).catch(error=>{adventurePromise=null;throw error});return adventurePromise}
let dilemmaFor=()=>null;
let dilemmaPromise=null;
async function ensureDilemmas(){if(!dilemmaPromise)dilemmaPromise=Promise.all([import('./dilemmas-v372.js'),import('./dilemmas-v18.js'),import('./dilemmas-dot19.js')]).then(([oldBank,newBank,dotBank])=>{dilemmaFor=card=>(story?.version==='1.8.1-dot19'?dotBank:story?.version==='1.8.0-editorial'?newBank:oldBank).dilemmaFor(card)}).catch(error=>{dilemmaPromise=null;throw error});return dilemmaPromise}
import {eligibleGames,mayStart,roundsFor} from './eligibility.js?v=103';
import {migrateSocialToMix} from './social.js';
import {connectBusiness,protectedSession,bindCatalog,authorizeReplay,authorizedConfiguration,restaurantSlug} from './business-bridge.js';
import {validateCatalog,compatible,spin} from './catalog.js';
import {activeClock} from './active-time.js';
import {roulettePlan,wheelSteps} from './roulette.js';
import {sectorGeometry} from './wheel-geometry.js';
import {rotatingPick,recordSpin} from './rotation.js';
import {ROUTES,TOPICS,CULTURE_TOPICS,restorePreferences,toggle,routeItems,intersection} from './discovery.js';
import {entryPage,sameTableCheckpoint} from './navigation.js?v=104';
import {startSocial,restoreSocial,socialCard,chooseSocial,advanceSocial,eligibleSocial,cardsFor} from './social.js';
import {validateTrivia,triviaCandidates,startTrivia,restoreTrivia,currentQuestion,answerTrivia,nextTrivia} from './trivia.js?v=103';

const root = document.querySelector('#app');
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button = (label, action, value = '', className = '') => `<button type="button" class="${className}" data-action="${action}" data-value="${escape(value)}"${['category-toggle','topic-toggle','culture-toggle','vote-toggle','table-filter','ambience'].includes(action)?` aria-pressed="${className.split(' ').includes('chosen')?'true':'false'}"`:''}>${label}</button>`;
let storage;
try { storage = window.localStorage; } catch { storage = { getItem() { throw Error('storage unavailable'); }, setItem() { throw Error('storage unavailable'); } }; }
let loadToken=0;
let socialIndex=null;
let topicPromise=null;
const jsonCache=new Map();
function deadline(promise,ms=12000){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('La conexión está tardando demasiado. Reintenta sin perder tu avance.')),ms)})]).finally(()=>clearTimeout(timer))}
function getJSON(path){if(!jsonCache.has(path)){const controller=new AbortController();const request=deadline((async()=>{const response=await fetch(path,{signal:controller.signal});if(!response.ok)throw Error(`HTTP ${response.status}`);return response.json()})()).catch(error=>{controller.abort();jsonCache.delete(path);throw error});jsonCache.set(path,request)}return jsonCache.get(path)}
async function ensureTopics(){if(!topicPromise)topicPromise=getJSON('./content/social-topics-v17.json').then(data=>{topicMap=data.cards}).catch(error=>{topicPromise=null;throw error});return topicPromise}
let dilemmaSelection=null;
let checkpointConflict=false;
function guardStore(){const save=store.save.bind(store);store.save=value=>{if(!checkpointConflict)save(value)}}

let topicMap={};
let triviaBank=null;
const triviaHistoryKey=id=>'mt:v3:trivia-seen:'+id;
function readTriviaHistory(id){try{const raw=JSON.parse(storage.getItem(triviaHistoryKey(id))||'[]');return Array.isArray(raw)?raw.filter(x=>typeof x==='string'):[]}catch{return []}}
function saveTriviaHistory(id,ids){try{storage.setItem(triviaHistoryKey(id),JSON.stringify([...new Set(ids)]))}catch{}}
function startTrackedTrivia(bank,id,seed,previous,categories,settings){
 const eligible=new Set(triviaCandidates(bank,id,categories,settings).map(q=>q.id));
 const all=new Set(bank.questions.filter(q=>q.game===id).map(q=>q.id));
 let seen=[...new Set([...readTriviaHistory(id),...((previous?.queue||[]).slice(0,Math.min((previous?.step??-1)+1,previous?.queue?.length||0)))])].filter(q=>all.has(q));
 if(eligible.size&&[...eligible].every(q=>seen.includes(q))){const recent=seen.filter(q=>eligible.has(q)).slice(-Math.min(10,Math.floor(eligible.size/2)));seen=[...seen.filter(q=>!eligible.has(q)),...recent]} // new cycle only for the selected difficulty/age/topics
 saveTriviaHistory(id,seen);
 return startTrivia(bank,id,seed,seen,categories,settings);
}
function markTrivia(q){if(!q?.id)return;const seen=readTriviaHistory(story.id);if(seen.at(-1)!==q.id)saveTriviaHistory(story.id,[...seen.filter(id=>id!==q.id),q.id]);}
let optionChoice=null,optionPhase=null,optionToken=0;
function tagged(game,tags=topicMap){return {...game,cards:game.cards.map(card=>({...card,topics:tags[card.id]||[]}))}}
async function savedBank(item,saved){
 const version=saved?.social?.contentVersion||saved?.trivia?.contentVersion;
 if(!version||version===item.contentVersion)return null;
 if(item.engine==='social'&&version==='1.12.0-sobremesa')return {source:await getJSON('./content/social-mesa-110.json'),tags:topicMap};
 if(item.engine==='trivia'&&version==='5.0.0-sobremesa')return {source:await getJSON('./content/trivia-130.json')};
 if(item.engine==='trivia'&&version==='4.0.0-sobremesa')return {source:await getJSON('./content/trivia-120.json')};
 if(item.engine==='trivia'&&version==='3.7.9-editorial-v1.9')return {source:await getJSON('./content/trivia-dot19.json')};
 if(item.engine==='social'&&version==='1.11.0-dot19')return {source:await getJSON('./content/social-dot19-mesa.json'),tags:topicMap};
 if(item.engine==='social'&&version==='1.10.0-mesa')return {source:await getJSON('./content/social-v110.json'),tags:topicMap};
 if(item.engine==='trivia'&&version==='3.7.9-sobremesa')return {source:await getJSON('./content/trivia-v379.json')};
 if(item.engine==='social'&&version==='1.9.0-sobremesa')return {source:await getJSON('./content/social-v19.json'),tags:topicMap};
 if(item.engine==='social'&&version==='1.8.0-editorial')return {source:await getJSON('./content/social-v18.json'),tags:topicMap};
 if(item.engine==='social'&&version==='1.7.0-editorial'){const bank=await getJSON('./content/social-v17.json');return {source:bank,tags:topicMap}}
 if(item.engine==='social'&&['1.5.0','1.5.1','1.6.0-candidate','1.6.1-candidate','1.6.2-candidate','1.6.3-candidate'].includes(version)){
  const [bank,tags]=await Promise.all([getJSON(version==='1.5.1'?'./content/social-v15.json':'./content/social-v163-candidate.json'),getJSON('./content/social-topics-v37.json')]);
  const game=bank.games.find(g=>g.id===item.id);return game?.version===version?{source:bank,tags:tags.cards}:null;
 }
 if(item.engine==='trivia'&&version==='3.7.8-sobremesa')return {source:await getJSON('./content/trivia-v378.json')};
 if(item.engine==='trivia'&&version==='3.7.2-experimental')return {source:await getJSON('./content/trivia-v372.json')};
 if(item.engine==='trivia'&&['3.7.0-experimental','3.7.1-dot17'].includes(version))return {source:await getJSON(version==='3.7.0-experimental'?'./content/trivia-v37.json':'./content/trivia-v17.json')};
 return null;
}
let story, store, state, catalog, notice = '', business=null, scope='', rouletteChoice=null,roulettePhase=null,rouletteToken=0, rouletteScope='all',rouletteOpening=false,openToken=0,pendingReset=null, resumePrompt=false,replayBusy=false,startPrompt=null;
const clock=activeClock(Date.now(),!document.hidden);
const catalogFilters={category:'',players:2,maxMinutes:30,age:18,trust:2,difficulty:'normal',ambience:'mix'};
const tableKey='mt:v110:table:'+location.pathname.replace(/\/index\.html$/, '/');
try{const settings=JSON.parse(sessionStorage.getItem(tableKey));if(Number.isInteger(settings?.players)&&settings.players>=1&&settings.players<=8&&[6,13,18].includes(settings.age)){catalogFilters.players=settings.players;catalogFilters.age=settings.age}}catch{}
function simplePreferences(raw){const p=restorePreferences(raw);return {...p,topics:[],cultureTopics:[],votes:[],unionConsent:false}}
let discovery;try{discovery=simplePreferences(storage.getItem('mt:v37:discovery'))}catch{discovery=simplePreferences(null)}
let voteDraft=[];
let openAmbience=null;
let multiMode=false, wheelOpen=null, optionOpen=null;
function saveDiscovery(){try{storage.setItem('mt:v37:discovery',JSON.stringify(discovery))}catch{}}
function filtersForDiscovery(){return {...catalogFilters,category:'',topics:discovery.topics,cultureTopics:discovery.cultureTopics}}
function filtersForRoute(route){return {...filtersForDiscovery(),ambience:'mix'}}
const spinKey='mt:v3:roulette-history';
function spinHistory(scope='all'){try{const value=JSON.parse(storage.getItem(spinKey+':'+scope)||storage.getItem(spinKey));return Array.isArray(value)?value.filter(x=>typeof x==='string'):[]}catch{return []}}
function trackActive(){clock.tick(state,Date.now(),!document.hidden);}
function recordBusiness(type){
 if(!business)return;
 const round=state.social||state.trivia||state.mesa;
 const size=state.social?.options.rounds??round?.queue?.length;
 const skipped=round?.skipped??round?.passed??0;
 const totals=['game_completed','game_skipped'].includes(type)&&size?{played:size-skipped,skipped}:{};
 void business.record(type,{difficulty:state.mode,...totals,...(type==='game_completed'?{activeSeconds:Math.min(7200,Math.round(state.activeSeconds||0))}:{})});}
const usedKey=id=>`mt:v3:cards:${story.version||'legacy'}:${id}`;
function cardHistory(){try{let raw=JSON.parse(storage.getItem(usedKey(story.id)));if(!raw&&['1.7.0-editorial','1.8.0-editorial','1.9.0-sobremesa','1.11.0-dot19','1.12.0-sobremesa','1.13.0-mesa','1.8.1-dot19'].includes(story.version)){const versions=['1.12.0-sobremesa','1.11.0-dot19','1.10.0-mesa','1.8.0-editorial','1.7.0-editorial','1.6.3-candidate','1.6.2-candidate','1.6.1-candidate','1.5.1'];for(const version of versions){const old=JSON.parse(storage.getItem(`mt:v3:cards:${version}:${story.id}`));if(old){raw=old;break}}}const valid=ids=>Array.isArray(ids)?ids.filter(id=>story.cards.some(c=>c.id===id)):[];return Array.isArray(raw)?{used:valid(raw),all:valid(raw),cycles:0}:{used:valid(raw?.used),all:valid(raw?.all),cycles:raw?.cycles||0}}catch{return {used:[],all:[],cycles:0}}}
function saveCardHistory(history){try{storage.setItem(usedKey(story.id),JSON.stringify(history))}catch{}}
function usedCards(){return cardHistory().used}
function markCard(){if(story.type!=='social')return;const id=socialCard(story,state.social)?.id;if(!id||state.social.markedStep===state.social.step&&state.social.markedId===id)return;const history=cardHistory();const eligible=cardsFor(story,state.social.options.age,state.social.options.trust,state.social.options.ambience,state.social.options.topics).map(c=>c.id);if(history.used.includes(id)&&!eligible.every(x=>history.used.includes(x)))return;if(eligible.length&&eligible.every(x=>history.used.includes(x))){history.used=[];history.cycles++}if(!history.used.includes(id))history.used.push(id);if(!history.all.includes(id))history.all.push(id);saveCardHistory(history);state.social.markedStep=state.social.step;state.social.markedId=id}
function beginCycle(){if(state.social.cycle){const history=cardHistory();history.used=[];history.cycles++;saveCardHistory(history)}}
function restaurantReturn(){try{const url=new URL(document.referrer);return url.origin===location.origin&&/^\/r\/[a-z0-9-]+\/?$/.test(url.pathname)?url.href:null}catch{return null}}
function newSessionNotice(){return `<section class="card"><h2>Otra partida en este restaurante</h2><p>Escanea de nuevo el QR para iniciar una sesión autorizada.</p>${restaurantReturn()?button('Volver al catálogo del restaurante','restaurant','','primary full'):''}</section>`}
function resetDialog(){return pendingReset?`<div class="reset-backdrop"><section class="reset-dialog" role="alertdialog" aria-modal="true" aria-labelledby="reset-title" aria-describedby="reset-copy"><h2 id="reset-title">¿Empezar de nuevo?</h2><p id="reset-copy">Se borrará el avance de esta partida. Tu historial de tarjetas vistas se conserva.</p>${button('Sí, iniciar partida nueva','reset-confirm','','primary full')}${button('Conservar mi partida','reset-cancel','','quiet full')}</section></div>`:''}
function askReset(mode){if(business){notice='Para reiniciar una partida protegida, termina primero o abre una nueva sesión desde el QR.';commit(null);return;}pendingReset=mode;draw();root.querySelector('[data-action="reset-cancel"]')?.focus()}
async function replay(){if(replayBusy)return;if(business){replayBusy=true;notice='Solicitando otra partida…';draw();try{const url=await authorizeReplay({storage,sessionId:scope,gameId:story.id,version:story.type==='social'?story.version:story.contentVersion,context:business.context});window.location.assign(url)}catch(error){notice=error.message;replayBusy=false;draw()}return}restart(state.mode)}
async function restart(mode){
 if(replayBusy)return;
 // A restored V1.7 checkpoint keeps its bank until a new session is explicitly requested.
 if(!business&&story.type==='social'&&story.version!==catalog.adventures.find(x=>x.id===story.id)?.contentVersion){
  const priorStory=story,priorState=state,priorStore=store,priorToken=loadToken;
  const item=catalog.adventures.find(x=>x.id===priorStory.id);
  replayBusy=true;pendingReset=null;notice='Preparando otra partida…';draw();
  try{
   const source=await getJSON(`./content/${item.file}`);
   if(story!==priorStory||state!==priorState||store!==priorStore||loadToken!==priorToken||checkpointConflict)return;
   const next=tagged(source.games.find(g=>g.id===item.id));
   if(next.version!==item.contentVersion||!eligibleSocial(next,{...priorState.social.options,rounds:roundsFor(item,priorState.social.options.players),ambience:'mix',topics:[],trust:Math.max(2,priorState.social.options.trust)}))throw Error('No hay una nueva partida compatible con esta configuración. Conservamos tu partida anterior.');
   story={...next,type:'social',scenes:[],characters:[],mechanics:[]};
  }catch(error){if(story===priorStory&&state===priorState&&store===priorStore){notice=error.message;draw()}return}
  finally{replayBusy=false;if(story===priorStory&&state===priorState&&store===priorStore)draw()}
 }
 if(!business&&story.type==='trivia'){
  const item=catalog.adventures.find(x=>x.id===story.id);
  if(item&&item.contentVersion!==triviaBank.version){
   const priorStory=story,priorState=state,priorToken=loadToken;
   replayBusy=true;pendingReset=null;notice='Preparando otra ronda…';draw();
   try{const candidate=await getJSON('./content/'+item.file);if(story!==priorStory||state!==priorState||loadToken!==priorToken||checkpointConflict)return;validateTrivia(candidate);if(candidate.version!==item.contentVersion||!triviaCandidates(candidate,story.id,state.trivia.categories,{age:state.trivia.age,difficulty:state.trivia.difficulty}).length)throw Error('No hay una ronda compatible con esta configuración.');triviaBank=candidate;story={...story,contentVersion:candidate.version};}catch(error){notice=error.message;draw();return}finally{replayBusy=false;}
  }
 }
 dilemmaSelection=null;pendingReset=null;resumePrompt=false;notice='';if(story.type==='trivia'){
 const previous=state.trivia;state={page:'trivia',history:[],scrollByPage:{},viewSnapshots:[],focusKey:null,activeSeconds:0,mode:'normal',trivia:startTrackedTrivia(triviaBank,story.id,crypto.getRandomValues(new Uint32Array(1))[0],previous,[],{age:previous.age??catalogFilters.age,difficulty:previous.difficulty??catalogFilters.difficulty})};
}else if(story.type==='social'){
 state={page:'social',history:[],scrollByPage:{},viewSnapshots:[],focusKey:null,activeSeconds:0,mode:'normal',social:startSocial(story,{...state.social.options,rounds:roundsFor(catalog.adventures.find(x=>x.id===story.id),state.social.options.players),ambience:'mix',topics:[],trust:Math.max(2,state.social.options.trust)},crypto.getRandomValues(new Uint32Array(1))[0],usedCards())};beginCycle();markCard();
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
  if(business&&page==='catalog'){
    const table=business.context.tableId;
    const slug=restaurantSlug(storage,scope)||(/^[a-f0-9]{32}$/.test(table||'')?'m-'+table:null);
    if(slug){store.save(state);window.location.assign('/r/'+slug);return;}
    notice='Escanea de nuevo el QR para volver a todas las categorías. Tu partida está guardada.';draw();return;
  }
  if(page==='catalog'&&!business){cancelRoulette();store.save(state);showCatalog();window.scrollTo(0,0);return;}
  if(page!=='catalog')cancelRoulette();
  if(page==='catalog'){wheelOpen=null;optionOpen=null;multiMode=false;}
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
  if(story.type==='catalog')return;
  if(['social','trivia'].includes(story.type)&&!state.history.length){go('catalog');return;}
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
function catalogButton(){return button('<svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg><span>Catálogo</span>','go','catalog','quiet catalog-return')}
function localCheckpoint(key) {
 let durable=true;
 return {key,available:()=>durable,save(value){
  try{storage.setItem(key,JSON.stringify(value));durable=true}
  catch{durable=false}
 }};
}
function saveWarning(){
 return !store.available()?'<p role="alert" class="save-alert">El guardado está desactivado. Mantén esta pestaña abierta.</p>':'';
}
function header() {
 if(story.type==='trivia')return `<header class="header">${catalogButton()}<div><small>MIENTRAS TANTO</small><strong>${state.page==='catalog'?'Juegos':escape(story.title)}</strong></div>${state.page==='catalog'||(state.social||state.trivia)?.status==='finished'||(state.social||state.trivia)?.status==='paused'||resumePrompt?'':button('Pausar','pause','','quiet')}</header>`;
 if(story.type==='social')return `<header class="header">${catalogButton()}<div><small>MIENTRAS TANTO</small><strong>${state.page==='catalog'?'Aventuras':escape(story.title)}</strong></div>${state.page==='catalog'||(state.social||state.trivia)?.status==='finished'||(state.social||state.trivia)?.status==='paused'||resumePrompt?'':button('Pausar','pause','','quiet')}</header>`;
 const title = story.scenes.find(x => x.id === state.page)?.title || story.characters.find(x => `person:${x.id}` === state.page)?.name ||
   ({home:story.title,hub:'Mapa',notes:'Cuaderno',suspects:'Personas',compare:'Comparar',accuse:'Hipótesis',catalog:'Aventuras',win:'Caso resuelto',board:'Tablero',inventory:'Mochila'}[state.page] || ({lock:'Candado',folder:'Sello',rearmar:'Reconstruir aviso',clasificar:'Clasificar fuentes'}[story.mechanics.find(x => `puzzle:${x.id}` === state.page)?.id] || 'Mecanismo') || 'Mientras Tanto');
 return `<header class="header">${button('<span aria-hidden="true">←</span><span class="sr-only">Atrás</span>','back','','icon')}<div><small>MIENTRAS TANTO</small><strong>${escape(title)}</strong></div>${state.page==='catalog'?'':catalogButton()}${state.page==='catalog'?'':button(state.hintStep>=2?'Ayuda final':'Ayuda','hint','','quiet')}${state.page==='catalog'||(state.social||state.trivia)?.status==='finished'||(state.social||state.trivia)?.status==='paused'||resumePrompt?'':button('Pausar','pause','','quiet')}</header>`;
}
function home() {
 const resumed=state.history.length>0;
 if(resumed)return `<section class="card"><h1>En pausa</h1><p>${escape(story.title)} · ${state.seen.length} pistas en el cuaderno.</p>${button('Continuar partida','continue','','primary full')}${button('Repetir caso',business?'replay':'reset',state.mode,'quiet full')}</section>`;
 if(story.escape)return prologue(story,button,escape)+`<details class="game-actions"><summary>Dificultad y reinicio</summary>${resumed?button('Reiniciar partida','reset',state.mode,'quiet'):''}<p>Elegir dificultad para una partida nueva</p><div class="choice-row">${Object.keys(story.modes).map((id,i)=>button(['Casual','Normal','Experto'][i],'mode',id,'quiet')).join('')}</div></details>`;
 return `<div class="hero">${sceneArt(story.scenes[0].theme,story.scenes[0].art)}<div class="hero-text"><span class="eyebrow">${story.type==='escape'?'ESCAPE ROOM EN TU MESA':'UNA AVENTURA EN TU MESA'}</span><h1>${escape(story.title)}</h1><p>${escape(story.tagline)}</p></div></div>${resumed?button('Continuar partida','continue','','primary full'):button('Comenzar','mode','normal','primary full')}<details class="game-actions"><summary>Dificultad y reinicio</summary>${resumed?button('Reiniciar partida','reset',state.mode,'quiet'):''}<p>Elegir dificultad para una partida nueva</p><div class="choice-row">${Object.keys(story.modes).map((id,i)=>button(['Casual','Normal','Experto'][i],'mode',id,'quiet')).join('')}</div></details>`;
}
const icon=id=>`<img class="game-icon" src="./assets/icons/${escape(catalog?.adventures.some(x=>x.id===id)?'illustrated-'+id:id)}.svg" alt="" loading="lazy" decoding="async">`;
const candidateIcon=item=>catalog?.adventures.some(x=>x.id===item.id)?icon(item.id):'<span class="option-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z"/></svg></span>';
const categoryNames={misterio:'Misterios',escape:'Escape rooms',microescape:'Microescapes',citas:'Conocernos',parejas:'Conocernos',camaraderia:'Camaradería',verdad_reto:'Verdad o reto',dilemas:'Dilemas',familia:'Familia',clasicos:'Clásicos',cultura:'Cultura general'};
function wheelItems(scope){
 const eligible=eligibleGames(catalog,socialIndex,filtersForRoute(scope));
 let items=scope==='all'?routeItems(eligible,discovery.categories):routeItems(eligible,[scope]);
 if(discovery.votes.length){const agreed=intersection(discovery.votes,items.map(x=>x.id));
  if(agreed.length||!discovery.unionConsent)items=items.filter(x=>agreed.includes(x.id));
  else {const union=new Set(discovery.votes.flat());items=items.filter(x=>union.has(x.id))}}
 return items;
}
function wheelDial(items,active){
 if(items.length<2)return `<div class="wheel-single" data-pointer-id="${escape(active?.id||items[0]?.id||'')}">${items.length?'Una opción compatible. No hace falta girar.':'No hay opciones compatibles.'}</div>`;
 const angle=active?.angle||0,geometry=sectorGeometry(items.length);
 return `<div class="wheel-stage"><div class="wheel-pointer" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M2 3h20L12 21Z"/></svg></div><div class="wheel-dial ${items.length>10?'dense':''} ${items.length>29?'packed':''}" data-pointer-id="${escape(active?.id||items[0].id)}" data-angle="${angle}" data-order="${escape(items.map(x=>x.id).join(','))}"><div class="wheel-plate" data-sector-count="${items.length}">${items.map((x,i)=>`<span class="wheel-sector" title="${escape(x.title)}">${candidateIcon(x)}</span>`).join('')}</div><div class="wheel-hub" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2l2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z"/></svg></div></div></div>`;
}
function optionItems(scope){
 if(scope==='topic')return (discovery.topics.length?TOPICS.filter(([id])=>discovery.topics.includes(id)):TOPICS).map(([id,title])=>({id,title}));
 if(scope==='culture-topic')return (discovery.cultureTopics.length?CULTURE_TOPICS.filter(([id])=>discovery.cultureTopics.includes(id)):CULTURE_TOPICS).map(([id,title])=>({id,title}));
 if(scope==='truth-kind')return [{id:'verdad',title:'Verdad'},{id:'reto',title:'Reto'}];
 if(scope==='turn'&&state?.social)return Array.from({length:state.social.options.players},(_,i)=>({id:String(i+1),title:`Persona ${i+1}`}));
 return [];
}
function optionWheelMarkup(scope){
 const items=optionItems(scope),active=optionChoice?.scope===scope?optionChoice:optionPhase?.scope===scope?optionPhase:null;
 const selected=active&&items.find(x=>x.id===active.id),result=optionChoice?.scope===scope&&selected;
 return `<section class="option-wheel" data-option-scope="${scope}" aria-label="Sorteo opcional">${wheelDial(items,active)}<div class="option-candidates">${items.map(x=>`<span data-candidate="${escape(x.id)}" class="${selected?.id===x.id?'in-spotlight':''}">${escape(x.title)}</span>`).join('')}</div><p class="option-spotlight" data-spin-id="${escape(selected?.id||'')}">${selected?escape(selected.title):items.length?'Elijan o dejen que decida la suerte':'Sin opciones'}</p><p class="sr-only" role="status" aria-live="polite">${result?`Resultado: ${escape(selected.title)}`:optionPhase?.scope===scope?'Girando':''}</p>${result?`<div class="option-result" data-result-id="${escape(selected.id)}">${button('Usar '+escape(selected.title),'option-confirm',scope,'primary full')}${button('Volver a girar','option-spin',scope,'quiet full')}${button('Mantener elección anterior','option-cancel',scope,'quiet full')}</div>`:optionPhase?.scope===scope?button('Cancelar giro','option-cancel',scope,'quiet full'):items.length?button(items.length===1?'Mostrar única opción':'Girar entre estas opciones','option-spin',scope,'quiet full'):'<p>Ajusten la selección directamente.</p>'}</section>`;
}
function wheelMarkup(scope,items){
 if(business)return '';
 const active=rouletteScope===scope?(rouletteChoice||roulettePhase):null;
 const selected=active&&items.find(x=>x.id===active.id);
 const candidates=items.map(x=>`<span class="roulette-candidate ${selected?.id===x.id?'in-spotlight':''}" data-candidate="${escape(x.id)}">${icon(x.id)}<small>${escape(x.title)}</small></span>`).join('');
 const result=rouletteChoice?.scope===scope&&selected;
 const label=scope==='all'?'La ruleta de la mesa':`Sorpresa en ${ROUTES.find(x=>x.id===scope)?.label||'esta categoría'}`;
 return `<section class="roulette-theater context-wheel" data-scope="${scope}" aria-label="${escape(label)}"><div class="roulette-head"><small>EL AZAR ELIGE. USTEDES DECIDEN.</small><h2>${escape(label)}</h2></div>${wheelDial(items,active)}<div class="roulette-candidates" aria-label="Opciones reales">${candidates||'<p>Sin coincidencias con estos ajustes.</p>'}</div><div class="roulette-spotlight" data-spin-id="${escape(selected?.id||'')}" aria-hidden="true">${selected?icon(selected.id):'<svg class="roulette-star" aria-hidden="true" viewBox="0 0 24 24" width="40" height="40" fill="currentColor"><path d="M12 2l2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z"/></svg>'}<strong>${selected?escape(selected.title):items.length===1?escape(items[0].title):'¿Qué jugamos?'}</strong></div><p class="sr-only" role="status" aria-live="polite">${result?`Resultado: ${escape(selected.title)}`:roulettePhase?.scope===scope?'Girando':items.length===1?`Una opción: ${escape(items[0].title)}`:''}</p>${result?`<div class="roulette-result" data-result-id="${escape(selected.id)}"><div>${icon(selected.id)}<strong>${escape(selected.title)}</strong><small>${selected.duration.min}–${selected.duration.max} min</small></div>${button('Jugar este juego','roulette-confirm',scope,'primary')}${button('Volver a girar','roulette',scope,'quiet')}${button('Seguir eligiendo','roulette-cancel',scope,'quiet')}</div>`:roulettePhase?.scope===scope?button('Cancelar giro','roulette-cancel',scope,'quiet full'):items.length?button(items.length===1?'Mostrar esta opción':'Girar la ruleta','roulette',scope,'primary full'):'<p class="catalog-empty">Elige otra combinación. No cambiamos tus preferencias automáticamente.</p>'}</section>`;
}
function paintWheel(wheel,items,frame,reduced){
 const target=wheel?.querySelector('[data-spin-id]'),dial=wheel?.querySelector('.wheel-dial');
 if(target){const item=items[frame.index];target.dataset.spinId=frame.id;
  if(target.classList.contains('roulette-spotlight'))target.innerHTML=`${candidateIcon(item)}<strong>${escape(item.title)}</strong>`;
  else target.textContent=item.title;
  target.classList.toggle('roulette-tick',!frame.final);
  for(const candidate of wheel.querySelectorAll('[data-candidate]'))candidate.classList.toggle('in-spotlight',candidate.dataset.candidate===frame.id)}
 if(dial){dial.dataset.pointerId=frame.id;dial.dataset.angle=String(frame.angle);const plate=dial.querySelector('.wheel-plate');plate.style.setProperty('--counter',(-frame.angle)+'deg');plate.style.transitionDuration=`${reduced?0:frame.delay}ms`;plate.style.transform=`rotate(${frame.angle}deg)`}
}
function wheelResultMatches(wheel,choice,currentIds,resultSelector){
 const dial=wheel?.querySelector('.wheel-dial,.wheel-single');
 return !!wheel&&!!choice&&wheel.querySelector(resultSelector)?.dataset.resultId===choice.id&&
  wheel.querySelector('[data-spin-id]')?.dataset.spinId===choice.id&&dial?.dataset.pointerId===choice.id&&
  currentIds.join(',')===choice.ids.join(',')&&
  (dial.classList.contains('wheel-single')||dial.dataset.order===choice.ids.join(',')&&Number(dial.dataset.angle)===choice.angle);
}
function catalogView(){
 const choiceButtons=(name,options)=>`<fieldset class="table-choice"><legend>${{players:'Personas',maxMinutes:'Tiempo disponible',age:'Edad mínima',trust:'Confianza',difficulty:'Acertijos'}[name]}</legend><div class="choice-row">${options.map(([value,label])=>button(escape(label),'table-filter',`${name}:${value}`,`choice-chip ${String(catalogFilters[name])===String(value)?'chosen':''}`)).join('')}</div></fieldset>`;
 const filters=business?'':`<details class="catalog-filter-panel table-settings"><summary>Ajustar la mesa <small>${catalogFilters.players} ${catalogFilters.players===1?'persona':'personas'}</small></summary><div class="table-controls">${choiceButtons('players',Array.from({length:8},(_,i)=>[i+1,String(i+1)]))}${choiceButtons('age',[[6,'6+'],[13,'13+'],[18,'18+']])}</div></details>`;
 const reason=x=>{if(x.players.min>catalogFilters.players)return `Para ${x.players.min} o más personas`;if(x.players.max<catalogFilters.players)return `Hasta ${x.players.max} personas`;if(x.ageMin>catalogFilters.age)return `Para ${x.ageMin}+`;if(x.duration.min>catalogFilters.maxMinutes)return `Desde ${x.duration.min} min`;if(x.engine==='social')return 'Ajusta la edad o las personas de la mesa';if(x.engine==='trivia')return 'No hay preguntas compatibles con la edad';return 'Prueba otra dificultad'};
 const card=(x,route)=>{const eligible=mayStart(x,catalog,socialIndex,filtersForRoute(route));return `<div class="catalog-entry ${eligible?'':'is-ineligible'}">${button(`${icon(x.id)}<span class="catalog-card-copy"><small>${escape((x.engine==='classic'?x.id.startsWith('B')?'Tablero':ROUTES.find(r=>r.games.includes(x.id))?.label||'En corto':categoryNames[x.category]||x.category))}</small><strong>${escape(x.title)}</strong>${x.tagline?'<small>'+escape(x.tagline)+'</small>':''}<em>${x.duration.min}–${x.duration.max} min · ${x.players.min}–${x.players.max} personas</em>${eligible?'':`<span class="eligibility-reason">${escape(reason(x))}</span>`}</span><span class="catalog-card-arrow" aria-hidden="true">↗</span>`,'case',x.id,`catalog-game ${x.engine} ${x.id===story.id?'is-current':''}`)}</div>`};
 const routes=ROUTES.map(route=>{const entries=catalog.adventures.filter(x=>route.games.includes(x.id));if(!entries.length)return '';return `<section class="catalog-group route-group" id="route-${route.id}" data-route="${route.id}"><div class="route-heading"><h2>${escape(route.label)} <small>${entries.length}</small></h2>${business?'':button(wheelOpen===route.id?'Cerrar ruleta':'Sorpréndeme','wheel-open',route.id,'quiet route-surprise')}</div>${route.id==='board'&&catalog.adventures.some(x=>x.id==='B01')?`<div class="board-size"><span>${catalogFilters.players===1?'En Cuatro cafés y Cierra la cuenta juegas contra el celular.':'¿Juegas sin compañía?'}</span>${button(catalogFilters.players===1?'Volver a mi mesa':'Jugar a solas','solo-table','','quiet')}</div>`:''}<div class="catalog-grid">${entries.map(x=>card(x,route.id)).join('')}</div>${wheelOpen===route.id?wheelMarkup(route.id,wheelItems(route.id)):''}</section>`}).join('');
 const choice=ROUTES.filter(r=>!business||catalog.adventures.some(x=>r.games.includes(x.id))).map(r=>`<div class="route-tile ${r.tone}"><button type="button" class="route-choice ${r.tone}" data-action="route-jump" data-value="${r.id}">${icon('route-'+r.id)}<strong>${escape(r.label)}</strong><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5l7 7-7 7"/></svg></button>${business?'':`<button type="button" class="route-check ${discovery.categories.includes(r.id)?'chosen':''}" data-action="category-toggle" data-value="${r.id}" aria-label="${discovery.categories.includes(r.id)?'Excluir':'Incluir'} ${escape(r.label)} en la ruleta" aria-pressed="${discovery.categories.includes(r.id)}"><span aria-hidden="true">${discovery.categories.includes(r.id)?'✓':''}</span></button>`}</div>`).join('');

 const last=(()=>{try{const id=storage.getItem('mt:v3:last-game'),s=JSON.parse(storage.getItem('mt:v3:'+id));return !s||s.completed||[s.social,s.trivia,s.mesa].some(v=>v?.status==='finished')?null:id}catch{return null}})();
 const hero=`<section class="table-welcome catalog-lead"><img class="welcome-illustration" src="./assets/sobremesa-v361.svg" alt="Dos cartas de juego junto a una taza de café"><div class="welcome-copy"><small class="brand-wordmark">mientras tanto.</small><h1>Los mejores momentos ocurren entre platos.</h1><p>¿Qué se les antoja hoy?</p></div><nav class="route-grid" aria-label="Elegir qué jugar">${choice}</nav><div class="welcome-actions">${last&&catalog.adventures.some(x=>x.id===last)?button('Continuar partida','continue-last',last,'welcome-resume'):''}${business?'':button(wheelOpen==='all'?'Cerrar ruleta':'Sorpréndeme','wheel-open','all','welcome-spin')}${button('Ver todos los juegos','catalog-jump','','welcome-browse')}</div></section>`;
 return `${hero}${filters}<div id="catalog-games">${routes}</div>${wheelOpen==='all'?`<section class="catalog-wheel-end">${wheelMarkup('all',wheelItems('all'))}</section>`:''}`;
}
async function startRoulette(scope='all'){
 if(business||roulettePhase)return;
 const items=wheelItems(scope);if(!items.length){notice='Elige otra categoría o ajusta el número de personas.';draw();return}
 const winner=rotatingPick(items,spinHistory(scope));if(!winner)return;
 const token=++rouletteToken,reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const frames=wheelSteps(items,roulettePlan(items,winner,{reduced}));
 startPrompt=null;rouletteChoice=null;rouletteScope=scope;roulettePhase={scope,id:items[0].id,angle:0};draw();
 for(const frame of frames){if(token!==rouletteToken)return;
  roulettePhase={scope,id:frame.id,angle:frame.angle};paintWheel(root.querySelector(`.roulette-theater[data-scope="${scope}"]`),items,frame,reduced);
  if(frame.delay)await new Promise(resolve=>setTimeout(resolve,frame.delay));if(token!==rouletteToken)return;
 }
 if(token!==rouletteToken)return;
 if(frames.at(-1).id!==winner.id||!wheelItems(scope).some(x=>x.id===winner.id)){cancelRoulette();notice='Cambió la mesa durante el giro. Elige de nuevo.';draw();return}
 rouletteChoice=Object.freeze({scope,id:winner.id,angle:frames.at(-1).angle,ids:Object.freeze(items.map(x=>x.id))});roulettePhase=null;
 try{storage.setItem(spinKey+':'+scope,JSON.stringify(recordSpin(spinHistory(scope),winner.id)))}catch{}
 draw();root.querySelector(`.roulette-theater[data-scope="${scope}"] .roulette-result`)?.scrollIntoView?.({block:'nearest'});
 root.querySelector(`.roulette-theater[data-scope="${scope}"] [data-action="roulette-confirm"]`)?.focus({preventScroll:true});
}
async function startOptionRoulette(scope){
 if(business&&!['truth-kind','turn'].includes(scope)||optionPhase)return;const items=optionItems(scope);if(!items.length)return;
 const winner=rotatingPick(items,spinHistory('option:'+scope)),reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const token=++optionToken,frames=wheelSteps(items,roulettePlan(items,winner,{reduced}));
 optionChoice=null;optionPhase={scope,id:items[0].id,angle:0};draw();
 for(const frame of frames){if(token!==optionToken)return;optionPhase={scope,id:frame.id,angle:frame.angle};paintWheel(root.querySelector(`[data-option-scope="${scope}"]`),items,frame,reduced);if(frame.delay)await new Promise(resolve=>setTimeout(resolve,frame.delay));if(token!==optionToken)return}
 if(optionItems(scope).map(x=>x.id).join(',')!==items.map(x=>x.id).join(',')){cancelRoulette();notice='Cambió la selección. Vuelve a girar.';draw();return}
 optionChoice=Object.freeze({scope,id:winner.id,angle:frames.at(-1).angle,ids:Object.freeze(items.map(x=>x.id))});optionPhase=null;
 try{storage.setItem(spinKey+':option:'+scope,JSON.stringify(recordSpin(spinHistory('option:'+scope),winner.id)))}catch{}
 draw();root.querySelector(`[data-option-scope="${scope}"] [data-action="option-confirm"]`)?.focus({preventScroll:true});
}
function cancelRoulette(){if(rouletteOpening){openToken++;loadToken++}rouletteToken++;rouletteChoice=null;roulettePhase=null;rouletteOpening=false;optionToken++;optionChoice=null;optionPhase=null;}
function socialPrompt(card,s){const d=dilemmaFor(card);if(!d){
 const hint=/-MT1[12]0-/.test(card.id)?({S02:'Adivina qué diría la otra persona. Después, que te cuente si le atinaste.',S04:'Elijan a alguien de la mesa y cuenten por qué.'})[story.id]:'';
 return `<h2>${escape(card.prompt)}</h2>${hint?`<p class="card-followup">${hint}</p>`:''}`
}const key=`${story.id}:${s.seed}:${s.step}:${card.id}`;const chosen=dilemmaSelection?.key===key?dilemmaSelection.value:null;return `<div class="dilemma-prompt"><h2>${escape(d.question)}</h2><div class="dilemma-options" role="group" aria-label="Alternativas">${['a','b'].map((letter,i)=>`${i?'<div class="dilemma-divider" aria-hidden="true"><span>o</span></div>':''}<button type="button" class="dilemma-option option-${letter}" data-action="dilemma-pick" data-value="${letter}" aria-pressed="${chosen===letter}"><span class="option-letter">${letter.toUpperCase()}</span><span>${escape(d[letter])}</span>${chosen===letter?'<span class="option-check" aria-hidden="true">✓</span>':''}</button>`).join('')}</div><p class="dilemma-followup">${escape(d.followUp)}</p></div>`}
function socialView(){
 const s=state.social,card=socialCard(story,s),turn=(s.step+(s.turnOffset||0))%s.options.players+1;
 if(resumePrompt&&s.status!=='finished')return `<section class="card"><h1>Tu partida está guardada</h1><p>Ronda ${s.step+1} de ${s.options.rounds}.</p>${s.migrationNotice?`<p role="status">${escape(s.migrationNotice)}</p>`:''}${button('Continuar partida','social-resume','','primary full')}${button('Partida nueva',business?'replay':'reset','','quiet full')}</section>`;
 if(s.status==='finished')return `<section class="ending social-ending"><span class="ending-mark" aria-hidden="true">✦</span><small>LA MESA SIGUE ABIERTA</small><h1>${s.skipped===s.step?'¿Probamos otro juego?':'Una ronda más'}</h1><p>${s.skipped===s.step?'Pueden elegir otra categoría en el catálogo.':escape(story.closing)}</p>${button(replayBusy?'Preparando…':'Otra partida','replay','','primary full')}${button('Ver otros juegos','go','catalog','quiet full')}</section>`;
 if(s.status==='paused')return `<section class="card"><h1>Partida pausada</h1><p>Carta ${s.step+1} de ${s.options.rounds}.</p>${s.migrationNotice?`<p role="status">${escape(s.migrationNotice)}</p>`:''}${button('Retomar','social-resume','','primary full')}${button('Partida nueva',business?'replay':'reset','','quiet full')}</section>`;
 return `<section class="intro social-intro"><span class="eyebrow">Turno ${turn} de ${s.options.players}</span><h1>${escape(story.title)}</h1><p>Carta ${s.step+1} de ${s.options.rounds}.</p></section>${story.category==='reto'&&!card?`<div class="choices">${button('Verdad','social-choice','verdad','choice')}${button('Reto','social-choice','reto','choice')}</div>${button('Sortear','option-reveal','truth-kind','quiet')}${optionOpen==='truth-kind'?optionWheelMarkup('truth-kind'):''}`:card?`<section class="card social-card" aria-live="polite"><small>${escape(({retoequipo:'Reto en equipo',reparto:'¿Quién de aquí?',perspectivas:'Para platicar',mision:'Misión',negociacion:'Negociación',adivina:'Adivina'})[card.kind]||card.kind)}</small>${socialPrompt(card,s)}${card.followUp?`<p class="card-followup">${escape(card.followUp)}</p>`:''}${card.alternative&&card.alternative.trim()!==card.prompt.trim()?`<details><summary>Una opción más sencilla</summary><p>${escape(card.alternative)}</p></details>`:''}</section>${button('Seguimos','social-next','','primary full')}${button('Saltar tarjeta','social-skip','','quiet full')}`:'<p>No hay tarjeta compatible.</p>'}<nav class="social-inline-actions" aria-label="Acciones de partida">${button('Partida nueva',business?'replay':'reset','','quiet')}</nav>`;
}
function triviaClosing(score,total){const ratio=score/Math.max(1,total);return ratio===1?['¡Se lucieron!','No se les escapó ninguna. ¿Se animan a otra ronda?']:ratio>=.8?['¡Qué buena racha!','Les faltó muy poco para una ronda perfecta.']:ratio>=.5?['¡Nada mal!','Hubo sorpresas y varios aciertos.']:['Siempre hay algo nuevo','La próxima ronda puede traer preguntas que conozcan mejor.']}
function triviaView(){const s=state.trivia,q=currentQuestion(triviaBank,s);
 if(resumePrompt&&s.status!=='finished')return `<section class="card"><h1>Tu ronda está guardada</h1><p>Pregunta ${s.step+1} de ${s.queue.length}.</p>${button('Continuar','trivia-resume','','primary full')}${button('Nueva ronda',business?'replay':'reset','','quiet full')}</section>`;
 if(s.status==='paused')return `<section class="card"><h1>Ronda pausada</h1>${button('Retomar','trivia-resume','','primary full')}</section>`;
 if(s.status==='finished'){const [title,detail]=triviaClosing(s.score,s.queue.length);return `<section class="ending trivia-ending"><span class="ending-mark" aria-hidden="true">✦</span><h1>${title}</h1><p class="trivia-final-score"><strong>${s.score} ${s.score===1?'acierto':'aciertos'}</strong> de ${s.queue.length} preguntas</p><p>${detail}</p>${button('Otra ronda','replay','','primary full')}</section>`;}
 markTrivia(q);const answered=s.answer!==null,format=q.visual?'Busca el dibujo':q.format==='intruder'?'Encuentra el intruso':q.format==='estimate'?'Haz una estimación':story.id==='Q02'?'¿Tú qué dices?':q.category==='logica'?'Piensa en la pista':'Elige una respuesta';return `<section class="intro trivia-intro"><div class="trivia-progress"><span>Pregunta ${s.step+1} de ${s.queue.length}</span><span class="trivia-score">${s.score} ${s.score===1?'acierto':'aciertos'}</span></div><progress max="${s.queue.length}" value="${s.step+(answered?1:0)}" aria-label="Progreso de la ronda"></progress></section><section class="card trivia-card"><span class="eyebrow">${escape(format)}</span><h2>${escape(q.prompt)}</h2>${q.format==='intruder'?'<p class="trivia-invitation">¿Qué tienen en común las otras tres opciones?</p>':q.format==='estimate'?'<p class="trivia-invitation">¿Qué cifra te suena más probable?</p>':''}<div class="choices">${q.options.map((o,i)=>button(`<span class="option-letter">${String.fromCharCode(65+i)}</span>${q.visual?`<span aria-hidden="true" class="fx-pic fx-s${q.visual[o]}"></span>`:''}<span>${escape(o)}${answered&&i===q.answer?'<b class="answer-mark">✓ Correcta</b>':answered&&i===s.answer?'<b class="answer-mark">Tu elección</b>':''}</span>`,'trivia-answer',String(i),`choice ${q.visual?'is-picture':''} ${answered&&i===q.answer?'correct':''} ${answered&&i===s.answer&&i!==q.answer?'incorrect':''}`)).join('')}</div>${answered?`<p role="status">${escape(q.explanation)}</p>`:''}</section>${answered?button(s.step===s.queue.length-1?'Ver resultado':'Siguiente pregunta','trivia-next','','primary full'):''}`;
}
function hub() {
 if(story.escape)return atelier(story,state,button,escape);
 const sceneCards=story.scenes.map(r=>button(`${sceneArt(r.theme,r.art)}<span><b>${escape(r.title)}</b><small>${r.objects.filter(o=>state.seen.includes(o.evidenceId)).length}/${r.objects.length} objetos</small></span>`,'go',r.id,'scene-card')).join('');
 return `<div class="intro"><span class="eyebrow">${story.type==='escape'?'ESCAPE ROOM · SIN CRONÓMETRO':'INVESTIGACIÓN EN CURSO'}</span><h1>Explora los espacios</h1><p>${story.type==='escape'?'Consulta pistas y manipula objetos. Los mecanismos conservan cada movimiento.':'Las pistas que descubras quedan en tu cuaderno.'}</p></div><div class="scene-grid">${sceneCards}</div>${story.escape?button(story.escape.kind==='layers'?'Abrir mesa de luz →':'Abrir tablero espacial →','go','board','primary full'):button('Construir hipótesis →','go','accuse','primary full')}`;
}
function objectArt(o){const src=o.stateArt?.[state.inventory.states[o.id]];return src?`<img class="item-art" src="${escape(src)}" alt="">`:`<span aria-hidden="true">${o.collectible?'◇':'▣'}</span>`;}
function room(r) {
 const e=evidence(state.selectedEvidence),objects=(story.objects||[]).filter(o=>o.sceneId===r.id&&o.initialState!=='ausente');
 const pins=r.objects.map(o=>{const obj=objects.find(x=>x.transitions?.some(t=>t.reveals===o.evidenceId));const transition=obj?.transitions?.find(t=>t.from===state.inventory.states[obj.id]);
  return {evidence:o.evidenceId,x:o.x,y:o.y,action:transition?'object-state':'inspect',value:transition?`${obj.id}:${transition.to}`:o.evidenceId};});
 if(story.escape)return workshop(story,state,r,pins,objects,button,escape,evidence);
 const controls=pins.map(pin=>button(`<span class="pin-icon">${state.seen.includes(pin.evidence)?'✓':'✦'}</span><span class="pin-label">${escape(evidence(pin.evidence).title)}</span>`,pin.action,pin.value,'pin '+(state.seen.includes(pin.evidence)?'found':''))
  .replace('class="pin ',`data-x="${pin.x}" data-y="${pin.y}" class="pin `)).join('');
 const index=`<details class="scene-index"><summary>Lista accesible de elementos</summary><div class="stack">${pins.map(pin=>button(`${escape(evidence(pin.evidence).title)} ${state.seen.includes(pin.evidence)?'✓':''}`,pin.action,pin.value,'tile')).join('')}</div></details>`;
 return `<div class="eyebrow">EXPLORA · TOCA LOS OBJETOS</div><div class="scene-stage ${r.theme==='diorama'?'diorama-stage':''}" ${r.art?.viewBox?`data-ratio="${r.art.viewBox[2]}/${r.art.viewBox[3]}"`:''}>${sceneArt(r.theme,r.art)}${controls}</div>${index}${e?`<section class="card focus-card" aria-live="polite"><span class="eyebrow">OBJETO EXAMINADO</span><h2>${escape(e.title)}</h2><p>${escape(e.summary)}</p><details><summary>Ver detalles</summary><p>${escape(e.detail)}</p></details></section>`:'<p class="prompt">Investiga los elementos de la escena. Las fuentes se guardan automáticamente.</p>'}${objects.length?`<h2>Objetos manipulables</h2><div class="object-grid">${objects.map(o=>`<section class="object-card"><div class="object-icon">${objectArt(o)}</div><strong>${escape(o.title)}</strong><small>Estado: ${escape(state.inventory.states[o.id])}</small>${o.collectible?button(state.inventory.held.includes(o.id)?'Guardado ✓':state.inventory.acquired?.includes(o.id)?'Ya utilizado':'Recoger','take',o.id,'quiet full'):(o.transitions||[]).filter(t=>t.from===state.inventory.states[o.id]).map(t=>button('Manipular objeto','object-state',`${o.id}:${t.to}`,'quiet full')).join('')}</section>`).join('')}</div>`:''}${story.escape?button(story.escape.kind==='layers'?'Abrir mesa de luz →':'Mover piezas del tablero →','go','board','primary full'):''}`;
}
function inventoryView() {
 const held=state.inventory.held,selection=(state.inventorySelection||[]).filter(id=>held.includes(id)),selected=selection.map(id=>story.objects.find(o=>o.id===id)?.title).filter(Boolean);
 const status=selected.length===2?`${selected[0]} + ${selected[1]}`:selected.length===1?`${selected[0]} · elige otro objeto`:'Toca un objeto para empezar';
 return `<div class="intro"><span class="eyebrow">MOCHILA</span><h1>Objetos reunidos</h1><p>Elige dos objetos. Puedes cambiar tu selección sin perder nada.</p></div><div class="object-grid inventory-grid">${held.map(id=>{const o=story.objects.find(o=>o.id===id),active=selection.includes(id);return `<button type="button" class="object-card inventory-item ${active?'selected':''}" data-action="inventory-select" data-value="${escape(id)}" aria-pressed="${active}"><span class="object-icon">${objectArt(o)}</span><strong>${escape(o.title)}</strong><small>${escape(state.inventory.states[id])}</small><span class="item-selection">${active?'Seleccionado ✓':'Elegir'}</span></button>`}).join('')||'<p>Explora escenas y recoge objetos útiles.</p>'}</div><p class="inventory-status" role="status">${escape(status)}</p><button type="button" class="primary full" data-action="combine" ${selected.length===2?'':'disabled'}>Combinar los dos objetos</button>${button('Ver pistas guardadas','go','notes','quiet full')}`;
}
function boardView(){
 const config=story.escape,b=state.escape;
 if(!canOperateBoard(config,state).ok){
  const need=config.boardRequires[state.mode].find(id=>!state.seen.includes(id));
  const recipe=story.recipes.find(r=>r.reveals===need);
  if(recipe){
   const required=recipe.inputs.map(id=>story.objects.find(o=>o.id===id));
   const missing=required.filter(o=>!state.inventory.held.includes(o.id));
   return `<section class="card before-board"><span class="eyebrow">ANTES DE MOVER LAS PIEZAS</span><h1>Arma la guía del tablero</h1><p>${missing.length?'Busca estos objetos en el mapa y guárdalos en la mochila.':'Ya tienes las dos piezas. Abre la mochila y combínalas.'}</p>${required.map(o=>missing.includes(o)?button(escape(o.title)+' · '+escape(story.scenes.find(r=>r.id===o.sceneId).title),'go',o.sceneId,'quiet full'):`<p>✓ ${escape(o.title)}</p>`).join('')}${button('Abrir mochila','go','inventory',missing.length?'quiet full':'primary full')}</section>`
  }
 }
 const occupant=cell=>Object.entries(b.positions).find(([,v])=>v===cell)?.[0];
 const available=b.selected?legalMoves(config,b,b.selected):[];
 const goalList=Object.entries(config.goals).map(([id,cell])=>`<li>${escape(config.pieces.find(p=>p.id===id).title)} → ${escape(cell)} · <strong>${b.positions[id]===cell?'En destino ✓':'Pendiente'}</strong></li>`).join('');
 return `<div class="board-intro t-board-intro"><span class="eyebrow">${escape(story.presentation?.label||'Tablero espacial')}</span><h1>${escape(story.presentation?.goal||'Lleva al visitante y al carro a destino. Asegura ambos estantes al terminar.')}</h1><p>${escape(story.presentation?.description||'Toca una ficha y luego un cuadro contiguo. Consulta el cuaderno.')}</p></div><div class="library-set"><div class="board-grid" role="group" aria-label="Tablero espacial">${config.cells.map(cell=>{const id=occupant(cell),piece=config.pieces.find(x=>x.id===id),selected=id===b.selected;return button(`<small>${cell}</small><span aria-hidden="true">${piece?.asset?`<img src="${escape(piece.asset)}" alt="">`:escape(piece?.symbol||'·')}</span><em>${escape(piece?.title||'')}</em>`,id?'select-piece':'move-selected',id||cell,`board-cell ${Object.values(config.goals).includes(cell)?'dock':''} ${id?'occupied':''} ${selected?'selected':''} ${available.includes(cell)?'reachable':''}`)}).join('')}</div></div><details open class="note t-note"><summary>Destinos completados (${Object.entries(config.goals).filter(([id,cell])=>b.positions[id]===cell).length}/${Object.keys(config.goals).length})</summary><ul>${goalList}</ul></details><p class="board-status" role="status">${b.completed?'Posiciones aseguradas. Presenta la resolución.':b.selected?`${escape(config.pieces.find(p=>p.id===b.selected)?.title)}: ${available.length} cuadros disponibles.`:'Toca una ficha para mostrar sus movimientos.'}</p><div class="board-tools">${button('Deshacer paso','undo','','quiet')}${button(state.restartArmed?'Confirmar reinicio':'Reiniciar tablero','restart-board','','quiet')}${button('Consultar plano','go','notes','quiet')}</div>${button('Comprobar salida','solve','','primary full')}`;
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
 const targets=rule.objectives||[],pending=targets.filter(id=>!isDemonstrated(story,state,id));
 const progress=targets.length?`<p class="case-progress">${targets.length-pending.length} de ${targets.length} afirmaciones necesarias respaldadas.</p>`:'';
 const selectedClaim=story.claims?.find(c=>c.id===state.selectedClaim) || story.claims?.find(c=>c.id===pending[0]) || story.claims?.[0];
 if(selectedClaim)state.selectedClaim=selectedClaim.id;
 const selected=state.claimSelections[selectedClaim?.id]||[];
 const compared=(story.comparisons||[]).filter(c=>state.interpreted.includes(c.id)&&[c.left,c.right].every(id=>state.seen.includes(id)));
 const reuse=compared.length?`<details class="note"><summary>Comparaciones interpretadas (${compared.length})</summary><p>Elige una para reemplazar la selección actual de fuentes. Decide si respalda tu afirmación.</p>${compared.map(c=>button(escape(evidence(c.left).title+' + '+evidence(c.right).title),'claim-reuse',c.id,'tile')).join('')}</details>`:'';
 const claims=story.claims?.length?`<h2>Demuestra una afirmación</h2><div class="stack">${story.claims.map(c=>button(`${escape(c.text)} <small>· ${rule.objectives.includes(c.id)?'Necesaria':'Opcional'} · ${isDemonstrated(story,state,c.id)?'Respaldada ✓':'Pendiente'}</small>`,'claim',c.id,'tile '+(selectedClaim?.id===c.id?'selected':''))).join('')}</div><p class="prompt">Elegida: ${escape(selectedClaim.text)}. Usa solo las fuentes que respaldan esta afirmación.</p>${reuse}${button('Comparar fuentes','go','compare','quiet full')}<div class="stack">${state.seen.map(id=>button(escape(evidence(id).title),'claim-proof',id,'tile '+(selected.includes(id)?'selected':''))).join('')}</div>${button('Demostrar afirmación','demonstrate',selectedClaim.id,'primary full')}`:
 `<h2>Pruebas seleccionadas: ${state.proof.length}/${rule.required.length}</h2><div class="stack">${state.seen.map(id=>button(escape(evidence(id).title),'proof',id,'tile '+(state.proof.includes(id)?'selected':''))).join('')}</div>`;
 return `<div class="intro"><span class="eyebrow">TU CONCLUSIÓN</span><h1>Defiende tu hipótesis</h1>${progress}<p>${targets.length?'Elige una afirmación pendiente y reúne las pistas que la demuestran.':'Elige las pruebas que respaldan tu conclusión.'}</p></div>${claims}${story.conclusion.culprit?`<h2>¿Quién intervino?</h2><div class="choices">${story.characters.map(c=>button(escape(c.name),'suspect',c.id,'choice '+(state.suspect===c.id?'selected':''))).join('')}</div>`:''}${story.conclusion.actionOptions?`<h2>${escape(story.conclusion.actionLabel)}</h2><div class="choices">${story.conclusion.actionOptions.map(o=>button(escape(o.label),'action-choice',o.id,'choice '+(state.actionChoice===o.id?'selected':''))).join('')}</div>`:''}${(story.resolution?.prompts||[]).map(p=>`<h2>${escape(p.question)}</h2><div class="choices">${p.options.map(o=>button(escape(o.label),'answer',`${p.id}:${o.id}`,'choice '+(state.answers[p.id]===o.id?'selected':''))).join('')}</div>`).join('')}${button('Presentar conclusión','solve','','primary full')}`;
}
function startDialog(){return startPrompt?`<div class="reset-backdrop"><section class="reset-dialog" role="dialog" aria-modal="true" aria-labelledby="start-title"><h2 id="start-title">${escape(startPrompt.title)}</h2><p>${escape(startPrompt.message)}</p>${startPrompt.canContinue?button('Continuar partida guardada','start-continue','','primary full'):''}${startPrompt.canMix?button('Recuperar partida','start-mix','',startPrompt.canContinue?'quiet full':'primary full'):''}${startPrompt.canStart?button('Empezar una partida nueva','start-new','',startPrompt.canContinue||startPrompt.canMix?'quiet full':'primary full'):''}${button('Volver sin cambiar nada','start-cancel','','quiet full')}</section></div>`:''}
function draw() {
 clearTimeout(miniTimer);
 const openPanels=[...root.querySelectorAll('details[open]')].map(el=>el.className).filter(Boolean);
 const restorePanels=()=>{ for(const dial of root.querySelectorAll('.wheel-dial')){const plate=dial.querySelector('.wheel-plate'),count=Number(plate.dataset.sectorCount);plate.style.background=sectorGeometry(count).background;plate.style.transform='rotate('+Number(dial.dataset.angle)+'deg)';plate.style.setProperty('--counter',(-Number(dial.dataset.angle))+'deg');[...plate.querySelectorAll('.wheel-sector')].forEach((el,i)=>el.style.setProperty('--sector-angle',i*360/count+'deg'));}for(const name of openPanels){const el=[...root.querySelectorAll('details')].find(x=>x.className===name);if(el)el.open=true}};
 if(checkpointConflict){root.innerHTML=`<main class="card" role="alert"><h1>Esta partida cambió en otra pestaña</h1><p>Para conservar el avance más reciente, recarga antes de seguir jugando aquí.</p>${button('Recargar partida','reload','','primary full')}</main>`;return;}
 if(story.type==='classic'){miniDraw();return}
 if(story.type==='catalog'){root.innerHTML=`<header class="header"><strong>Aventuras</strong></header><main id="main" tabindex="-1">${catalogView()}</main>${notice?`<div class="toast" role="status">${escape(notice)}</div>`:''}${startDialog()}`;root.dataset.page='catalog';root.dataset.caseId='catalog';restorePanels();return;}
 if(story.type==='trivia'){root.innerHTML=`${header()}<main id="main" tabindex="-1">${saveWarning()}${state.page==='catalog'?catalogView():triviaView()}</main>${notice?`<div class="toast" role="status">${escape(notice)}</div>`:''}${resetDialog()}${startDialog()}`;root.dataset.page=state.page;root.dataset.caseId=story.id;restorePanels();return;}
 if(story.type==='social'){root.innerHTML=`${header()}<main id="main" tabindex="-1">${saveWarning()}${state.page==='catalog'?catalogView():socialView()}</main>${notice?`<div class="toast" role="status">${escape(notice)}</div>`:''}${resetDialog()}${startDialog()}`;root.dataset.page=state.page;root.dataset.caseId=story.id;restorePanels();return;}
 const page=state.page;
 let content=page==='home'?home():page==='catalog'?catalogView():page==='hub'?hub():page==='board'&&story.escape?(story.escape.kind==='layers'?renderLayerView(story,state,button,escape):boardView()):page==='inventory'?inventoryView():page==='notes'?notes():page==='compare'?renderComparison(story,state,button,escape,evidence):page==='suspects'?suspects():page==='accuse'?accuse():page==='win'?`<div class="ending adventure-ending finish"><span class="ending-mark" aria-hidden="true">✦</span><span class="eyebrow">AVENTURA COMPLETADA</span><h1>${story.escape?'Servicio entregado':'La verdad estaba en los detalles'}</h1><p>${escape(story.conclusion.text)}</p>${button(replayBusy?'Preparando…':'Repetir caso','replay','','primary full')}${button('Explorar otros juegos','go','catalog','quiet full')}</div>`:story.scenes.some(r=>r.id===page)?room(story.scenes.find(r=>r.id===page)):page.startsWith('person:')?person(story.characters.find(c=>`person:${c.id}`===page)):puzzle(story.mechanics.find(m=>`puzzle:${m.id}`===page));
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
  restorePanels();
}
root.addEventListener('click',event=>{
 const el=event.target.closest('button[data-action]');if(!el||checkpointConflict&&el.dataset.action!=='reload')return;
 const {action,value}=el.dataset; notice='';
 trackActive();
 if(story?.type==='classic'&&(action==='pause'||action.startsWith('mesa-'))){actMini(action,value);return}
 let focusKey=`${action}:${value}`;
 switch(action){
 case 'start-cancel':startPrompt=null;draw();return;
 case 'start-new':{const id=startPrompt?.id;startPrompt=null;if(id)loadAdventure(id,'push',null,'new').catch(showError);return;}
 case 'start-continue':{const id=startPrompt?.id;startPrompt=null;if(id)loadAdventure(id,'push',null,'restore').catch(showError);return;}
 case 'start-mix':{const id=startPrompt?.id;startPrompt=null;if(id)loadAdventure(id,'push',null,'mix-consent').catch(showError);return;}
 case 'replay':void replay();return;
 case 'dilemma-pick':{const card=socialCard(story,state.social);if(!dilemmaFor(card)||!['a','b'].includes(value))return;dilemmaSelection={key:`${story.id}:${state.social.seed}:${state.social.step}:${card.id}`,value};drawAndFocus(focusKey,true);return;}
 case 'dilemma-clear':dilemmaSelection=null;draw();return;
 case 'social-skip':{
  dilemmaSelection=null;cancelRoulette();const s=state.social;
  if(advanceSocial(s)){s.skipped=(s.skipped||0)+1;markCard();
   if(s.status==='finished'&&!state.businessCompleted){state.businessCompleted=true;recordBusiness(s.skipped===s.step?'game_skipped':'game_completed')}
  }commit(null);return;
 }
 case 'reset':askReset(value||state.mode);return;
 case 'reset-cancel':pendingReset=null;drawAndFocus(null);return;
 case 'reset-confirm':restart(pendingReset);return;
 case 'restaurant':if(restaurantReturn())window.location.assign(restaurantReturn());return;
 case 'social-choice':cancelRoulette();if(chooseSocial(story,state.social,value)){markCard();commit(focusKey)}return;
 case 'truth-random':{const options=[{id:'verdad'},{id:'reto'}],choice=rotatingPick(options,spinHistory('truth-kind'));if(chooseSocial(story,state.social,choice.id)){try{storage.setItem(spinKey+':truth-kind',JSON.stringify(recordSpin(spinHistory('truth-kind'),choice.id)))}catch{}markCard();commit(null)}return;}
 case 'option-reveal':optionOpen=optionOpen===value?null:value;cancelRoulette();draw();if(['topic','culture-topic'].includes(value)){const panel=root.querySelector('.table-settings');if(panel)panel.open=true;}return;
 case 'option-spin':if(optionPhase)return;void startOptionRoulette(value);return;
 case 'option-cancel':cancelRoulette();draw();return;
 case 'option-confirm':{
  const chosen=optionChoice;if(!chosen||chosen.scope!==value)return;
  const wheel=root.querySelector(`[data-option-scope="${value}"]`);
  if(!wheelResultMatches(wheel,chosen,optionItems(value).map(x=>x.id),'.option-result')){cancelRoulette();notice='El resultado cambió. Elige de nuevo.';draw();return}
  if(value==='topic'){discovery.topics=[chosen.id];saveDiscovery();cancelRoulette();draw();return}
  if(value==='culture-topic'){discovery.cultureTopics=[chosen.id];saveDiscovery();cancelRoulette();draw();return}
  if(value==='truth-kind'){cancelRoulette();if(chooseSocial(story,state.social,chosen.id)){markCard();commit(null)}return}
  if(value==='turn'&&state.social){state.social.turnOffset=(Number(chosen.id)-1-state.social.step+state.social.options.players)%state.social.options.players;cancelRoulette();commit(null);return}
  return;
 }
 case 'social-next':dilemmaSelection=null;cancelRoulette();if(advanceSocial(state.social)){markCard();if(state.social.status==='finished'&&!state.businessCompleted){state.businessCompleted=true;recordBusiness('game_completed')}}commit(null);return;
 case 'social-resume':resumePrompt=false;state.social.status='playing';markCard();recordBusiness('game_resumed');commit(null);return;
 case 'reload':window.location.reload();return;
 case 'go':if(value==='catalog'&&story.type==='classic'&&(state.mesa.until||mini?.privateCard(state.mesa)))pauseMini();resumePrompt=false;go(value);return;
 case 'back':back();return;
 case 'pause':cancelRoulette();recordBusiness('game_paused');if(story.type==='social'||story.type==='trivia'){(state.social||state.trivia).status='paused';commit(null);return;}go('home');return;
 case 'trivia-answer':if(answerTrivia(triviaBank,state.trivia,Number(value)))commit(null);return;
 case 'trivia-next':if(nextTrivia(state.trivia)){if(state.trivia.status==='finished'&&!state.businessCompleted){state.businessCompleted=true;recordBusiness('game_completed')}commit(null)}return;
 case 'trivia-resume':resumePrompt=false;state.trivia.status='playing';recordBusiness('game_resumed');commit(null);return;
 case 'continue':recordBusiness('game_resumed');back();return;
 case 'ambience':catalogFilters.ambience=value;cancelRoulette();draw();{const panel=root.querySelector('.table-settings');if(panel)panel.open=true;}return;
 case 'route-jump':root.querySelector('#route-'+value)?.scrollIntoView?.({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;
 case 'multi-mode':multiMode=!multiMode;draw();return;
 case 'wheel-open':cancelRoulette();wheelOpen=wheelOpen===value?null:value;draw();if(wheelOpen)root.querySelector(wheelOpen==='all'?'.catalog-wheel-end':`#route-${wheelOpen} .roulette-theater`)?.scrollIntoView?.({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});return;
 case 'solo-table':{
  const solo=catalogFilters.players!==1;
  try{if(solo)sessionStorage.setItem(tableKey+':group',String(catalogFilters.players))}catch{}
  let group=2;try{const n=Number(sessionStorage.getItem(tableKey+':group'));if(Number.isInteger(n)&&n>1&&n<=8)group=n}catch{}
  catalogFilters.players=solo?1:group;
  try{sessionStorage.setItem(tableKey,JSON.stringify({players:catalogFilters.players,age:catalogFilters.age}))}catch{}
  cancelRoulette();draw();root.querySelector('#route-board')?.scrollIntoView?.({block:'start'});return
 }
 case 'table-filter':{const [name,raw]=value.split(':');if(!(name in catalogFilters))return;catalogFilters[name]=['players','maxMinutes','age','trust'].includes(name)?Number(raw):raw;try{sessionStorage.setItem(tableKey,JSON.stringify({players:catalogFilters.players,age:catalogFilters.age}))}catch{}cancelRoulette();draw();const panel=root.querySelector('.table-settings');if(panel)panel.open=true;root.querySelector(`[data-action="table-filter"][data-value="${value}"]`)?.focus({preventScroll:true});return;}
 case 'category-toggle':discovery.categories=toggle(discovery.categories,value);discovery.unionConsent=false;saveDiscovery();cancelRoulette();drawAndFocus(focusKey,true);return;
 case 'categories-all':discovery.categories=ROUTES.map(x=>x.id);saveDiscovery();cancelRoulette();drawAndFocus(focusKey,true);return;
 case 'categories-clear':discovery.categories=[];saveDiscovery();cancelRoulette();drawAndFocus(focusKey,true);return;
 case 'topic-toggle':discovery.topics=toggle(discovery.topics,value);saveDiscovery();cancelRoulette();draw();{const panel=root.querySelector('.table-settings');if(panel)panel.open=true;}return;
 case 'topics-all':discovery.topics=TOPICS.map(x=>x[0]);saveDiscovery();cancelRoulette();draw();{const panel=root.querySelector('.table-settings');if(panel)panel.open=true;}return;
 case 'topics-clear':discovery.topics=[];saveDiscovery();cancelRoulette();draw();{const panel=root.querySelector('.table-settings');if(panel)panel.open=true;}return;
 case 'topic-random':{const options=discovery.topics.length?TOPICS.filter(x=>discovery.topics.includes(x[0])):TOPICS;const chosen=rotatingPick(options.map(([id,label])=>({id,title:label})),spinHistory('topic'));discovery.topics=[chosen.id];saveDiscovery();try{storage.setItem(spinKey+':topic',JSON.stringify(recordSpin(spinHistory('topic'),chosen.id)))}catch{}cancelRoulette();notice=`Tema elegido: ${chosen.title}`;draw();return;}
 case 'culture-toggle':discovery.cultureTopics=toggle(discovery.cultureTopics,value);saveDiscovery();cancelRoulette();draw();{const panel=root.querySelector('.table-settings');if(panel)panel.open=true;}return;
 case 'culture-all':discovery.cultureTopics=CULTURE_TOPICS.map(x=>x[0]);saveDiscovery();cancelRoulette();draw();{const panel=root.querySelector('.table-settings');if(panel)panel.open=true;}return;
 case 'culture-clear':discovery.cultureTopics=[];saveDiscovery();cancelRoulette();draw();{const panel=root.querySelector('.table-settings');if(panel)panel.open=true;}return;
 case 'culture-random':{const options=discovery.cultureTopics.length?CULTURE_TOPICS.filter(x=>discovery.cultureTopics.includes(x[0])):CULTURE_TOPICS;const chosen=rotatingPick(options.map(([id,label])=>({id,title:label})),spinHistory('culture-topic'));discovery.cultureTopics=[chosen.id];saveDiscovery();try{storage.setItem(spinKey+':culture-topic',JSON.stringify(recordSpin(spinHistory('culture-topic'),chosen.id)))}catch{}notice=`Tema elegido: ${chosen.title}`;draw();return;}
 case 'vote-toggle':voteDraft=toggle(voteDraft,value);drawAndFocus(focusKey,true);return;
 case 'vote-add':if(voteDraft.length){discovery.votes.push([...voteDraft]);voteDraft=[];discovery.unionConsent=false;saveDiscovery();cancelRoulette();draw()}return;
 case 'vote-clear':discovery.votes=[];voteDraft=[];discovery.unionConsent=false;saveDiscovery();cancelRoulette();drawAndFocus(focusKey,true);return;
 case 'vote-union':discovery.unionConsent=true;cancelRoulette();drawAndFocus(focusKey,true);return;
 case 'continue-last':prepareOpen(value,'continue').catch(showError);return;
 case 'adventure-jump':root.querySelector('#route-escape')?.scrollIntoView?.({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;
 case 'catalog-jump':root.querySelector('#catalog-games')?.scrollIntoView?.({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;
 case 'roulette-jump':root.querySelector('.catalog-wheel-end')?.scrollIntoView?.({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;
 case 'case':cancelRoulette();startPrompt=null;prepareOpen(value,'manual',el.closest('[data-route]')?.dataset.route).catch(showError);return;
 case 'roulette':if(roulettePhase||rouletteOpening)return;cancelRoulette();void startRoulette(value||'all');return;
 case 'roulette-confirm':if(rouletteChoice?.scope===value&&!rouletteOpening){const chosen=rouletteChoice;
  const wheel=root.querySelector(`.roulette-theater[data-scope="${value}"]`);
  if(!wheelResultMatches(wheel,chosen,wheelItems(value).map(x=>x.id),'.roulette-result')){cancelRoulette();notice='El resultado ya no coincide con las opciones. Vuelve a elegir.';draw();return}
  rouletteOpening=true;void prepareOpen(chosen.id,'manual',chosen.scope).catch(showError).finally(()=>{rouletteOpening=false})}return;
 case 'roulette-cancel':cancelRoulette();wheelOpen=null;draw();return;
 case 'mode':if(business&&value!==authorizedConfiguration(business.context).difficulty){notice='La dificultad de esta sesión ya fue autorizada. Inicia otra partida desde el QR para cambiarla.';draw();return;}if(state.history.length||state.completed){askReset(value);return;}state=fresh(story,value);if(business){state.businessStarted=true;recordBusiness('game_started')}go('hub');return;
 case 'install-table':notice=installTable(story.escape,state).reason;break;
 case 'layer-action':{const [id,operation]=value.split(':');notice=changeLayer(story.escape,state,id,operation).reason;break;}
 case 'undo-layer':notice=undoLayer(state).reason;break;
 case 'select-piece':state.restartArmed=false;state.escape.selected=value;break;
 case 'move-selected':{if(!state.escape.selected){notice='Selecciona primero una ficha.';break;}const gate=canOperateBoard(story.escape,state);if(!gate.ok){notice=gate.reason;break;}const result=movePiece(story.escape,state.escape,state.escape.selected,value);notice=result.ok?(result.completed?'Posiciones aseguradas.':'Movimiento guardado.'):result.reason;state.escape.selected=null;break;}
 case 'undo':state.restartArmed=false;notice=undoMove(story.escape,state.escape)?'Último paso deshecho.':'Aún no hay pasos para deshacer.';state.escape.selected=null;break;
 case 'restart-board':if(!state.restartArmed){state.restartArmed=true;notice='Vuelve a pulsar para confirmar el reinicio del tablero. Tus pistas se conservan.';}else{state.escape=startBoard(story.escape,state.mode);state.restartArmed=false;notice='Tablero reiniciado.';}break;
 case 'take':{
 const item=story.objects.find(o=>o.id===value),need=item?.requires?.find(x=>!state.seen.includes(x));
 if(story.escape&&need){notice='Revisa primero «'+evidence(need).title+'».';break}
 const pickup=takeObject(story,state,value);notice=story.escape&&pickup.ok?'':pickup.reason;break;
}
 case 'object-state':{const [id,next]=value.split(':');const result=setObjectState(story,state,id,next);notice=result.reason;if(result.ok&&result.revealed){if(story.escape)notice='';state.selectedEvidence=result.revealed;focusKey=`inspect:${result.revealed}`;}break;}
 case 'inventory-select':{const list=state.inventorySelection||[];state.inventorySelection=list.includes(value)?list.filter(id=>id!==value):[...list.slice(-1),value];break;}
 case 'combine':{const [a,b]=state.inventorySelection||[];notice=combineObjects(story,state,a,b).reason;if(a&&b)state.inventorySelection=[];break;}
 case 'assembly-choice':{const [id,index,choice]=value.split(':');const selection=state.assemblySelections[id]||[];selection[+index]=choice;state.assemblySelections[id]=selection;break;}
 case 'inspect':{const m=story.mechanics.find(m=>m.evidenceId===value);if(m){go(`puzzle:${m.id}`);return;}if(!state.seen.includes(value))state.seen.push(value);state.selectedEvidence=value;notice=story.escape?'':`Guardada: ${evidence(value).title}.`;break;}
 case 'talk':if(!state.talked.includes(value))state.talked.push(value);state.selectedDialogue=value;break;
 case 'digit':{const [id,index]=value.split(':');const a=(state.puzzles[id]||'000').split('');a[+index]=String((+a[+index]+1)%10);state.puzzles[id]=a.join('');break;}
 case 'symbol':{const [id,v]=value.split(':');const m=story.mechanics.find(x=>x.id===id);const current=state.puzzles[id]||'';state.puzzles[id]=(current.length>=m.solution.length?'':current)+v;break;}
 case 'clear':state.puzzles[value]='';break;
 case 'attempt':{const mechanic=story.mechanics.find(m=>m.id===value);const answer=mechanic.type==='assembly'?(state.assemblySelections[value]||[]).join('|'):(state.puzzles[value]||'');const outcome=attempt(story,state,value,answer);notice=outcome.ok?`Prueba guardada: ${evidence(outcome.revealed).title}.`:outcome.reason;break;}
 case 'compare-select':{const pair=state.compareSelection;state.compareSelection=pair.includes(value)?pair.filter(id=>id!==value):[...pair.slice(-1),value];break;}
 case 'interpret':{const [comparisonId,relationId]=value.split(':');notice=interpret(story,state,comparisonId,relationId).reason;break;}
 case 'claim':state.selectedClaim=value;break;
 case 'claim-reuse':{const c=story.comparisons?.find(x=>x.id===value);const id=state.selectedClaim||story.claims?.[0]?.id;if(c&&id&&state.interpreted.includes(c.id)&&[c.left,c.right].every(x=>state.seen.includes(x))){state.claimSelections[id]=[c.left,c.right];notice='Fuentes copiadas. Comprueba si respaldan la afirmación.';}break;}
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
 if(event.state?.mt && event.state.caseId==='catalog'){showCatalog(false);return;}
 if(event.state?.mt && event.state.caseId!==story.id){loadAdventure(event.state.caseId,'none',event.state).catch(showError);return;}
 if(event.state?.mt && event.state.caseId===story.id){state.page=event.state.page;state.history=[...event.state.stack];const previous=event.state.snapshot||{};state.selectedEvidence=previous.selectedEvidence||null;state.selectedDialogue=previous.selectedDialogue||null;state.viewSnapshots=state.viewSnapshots.slice(0,state.history.length);notice='';commit(previous.focusKey||null);window.scrollTo(0,state.scrollByPage[state.page]||0);}
 else back();
});
window.addEventListener('pageshow',e=>{if(e.persisted&&story?.type==='classic')draw()});
document.addEventListener('visibilitychange',()=>{trackActive();if(document.hidden&&story?.type==='classic'&&(state?.mesa?.until||mini?.privateCard(state?.mesa)))pauseMini();if(story?.type==='classic'&&!document.hidden)draw();if(document.hidden&&(roulettePhase||optionPhase)){cancelRoulette();draw()}if(state&&store)store.save(state)});
window.addEventListener('storage',event=>{
 if(event.key==='mt:v37:discovery'){discovery=simplePreferences(event.newValue);cancelRoulette();if(state?.page==='catalog')draw()}
 else if(event.key&&store?.key===event.key&&state?.page!=='catalog'){checkpointConflict=true;notice='';draw()}
 else if(event.key?.startsWith(spinKey+':')&&(roulettePhase||optionPhase)){cancelRoulette();notice='Otra pestaña cambió el sorteo. Vuelve a elegir.';if(state?.page==='catalog'||story?.type==='social')draw()}
});
document.addEventListener('keydown',event=>{if(!pendingReset)return;if(event.key==='Escape'){event.preventDefault();pendingReset=null;drawAndFocus(null)}else if(event.key==='Tab'){const buttons=[...root.querySelectorAll('.reset-dialog button')];if(!buttons.length)return;const index=buttons.indexOf(document.activeElement);if(event.shiftKey&&index<=0){event.preventDefault();buttons.at(-1).focus()}else if(!event.shiftKey&&index===buttons.length-1){event.preventDefault();buttons[0].focus()}}});
window.addEventListener('pagehide',()=>{cancelRoulette();trackActive();if(state&&store)store.save(state)});
function showError(error){root.dataset.boot='error';root.innerHTML=`<main class="card"><h1>No pudimos abrir la aventura</h1><p>${escape(error?.message||'Comprueba la conexión y vuelve a intentarlo.')}</p><button data-action="reload">Reintentar</button></main>`;console.error(error);}
function blockRestore(item,saved,requested){
 const old=saved?.social?.options||saved?.trivia;
 const seats=saved?.mesa?.players??saved?.social?.options?.players;
 const age=Math.max(old?.age??item.ageMin,item.ageMin);
 const reason=age>requested.age?'Esta partida es para '+age+'+.':seats&&seats!==requested.players?'La partida guardada es para '+seats+(seats===1?' persona.':' personas.'):old?.trust>requested.trust?'Esta partida requiere más confianza.':'';
 const ok=mayStart(item,catalog,socialIndex,requested);
 if(ok&&!reason)return false;
 if(!state||story?.type!=='catalog')showCatalog();
 startPrompt={id:item.id,title:item.title,canContinue:false,canMix:false,canStart:ok,
 message:(reason||'Este juego no está disponible para esta mesa.')+' '+(ok?'Una partida nueva reemplazará el avance anterior.':'Conservamos tu avance. Puedes ajustar la mesa o elegir otro juego.')};
 draw();return true;
}
async function prepareOpen(id,selection='manual',route=null){
 const request=++openToken;++loadToken;startPrompt=null;
 openAmbience=filtersForRoute(route).ambience;
 const item=catalog.adventures.find(x=>x.id===id);if(!item)throw Error('Juego ausente');if(item.engine==='classic')return loadMini(item,'push','restore',++loadToken,selection);
 if(business){await loadAdventure(id,'push',null,'restore');return;}
 let saved;try{saved=JSON.parse(storage.getItem(`mt:v3:${id}`))}catch{}
 if(saved&&blockRestore(item,saved,filtersForRoute(route)))return;
 if(!saved&&!mayStart(item,catalog,socialIndex,filtersForRoute(route))){notice='Este juego no tiene contenido compatible. Ajusta la mesa; tu selección se conserva.';draw();return;}
 const [previous,currentSource]=await Promise.all([savedBank(item,saved),getJSON(`./content/${item.file}`),...(item.engine==='social'?[ensureTopics()]:[]),...(id==='S05'?[ensureDilemmas()]:[])]);const source=previous?.source||currentSource;if(request!==openToken)return;const game=item.engine==='social'?source.games.find(g=>g.id===id):source;
 const checkpoint=item.engine==='social'?saved?.social&&restoreSocial(tagged(game,previous?.tags||topicMap),JSON.stringify(saved.social)):item.engine==='trivia'?saved?.trivia&&restoreTrivia(source,id,JSON.stringify(saved.trivia)):saved&&saved.history?.length||saved?.completed;
 const canMix=item.engine==='social'&&!checkpoint&&saved?.social&&!!migrateSocialToMix(game,JSON.stringify(saved.social));
 const requested=filtersForRoute(route);
 const canStart=mayStart(item,catalog,socialIndex,requested);
 const comparable=item.engine==='trivia'&&id!=='Q01'?{...requested,cultureTopics:[]}:requested;
 const matches=sameTableCheckpoint(item.engine,checkpoint,comparable);
 const finished=item.engine==='social'||item.engine==='trivia'?checkpoint?.status==='finished':saved?.completed||saved?.page==='win';
 if(checkpoint&&(selection==='continue'||matches&&!finished)){await loadAdventure(id,'push',null,'restore');return;}
 if(checkpoint&&finished&&canStart){await loadAdventure(id,'push',null,'new');return;}
 if(saved&&(item.engine==='social'?saved.social:item.engine==='trivia'?saved.trivia:checkpoint)){
  const message=checkpoint?finished?'Ya terminaron esta partida. Pueden ver su resultado o volver al catálogo.':'La partida guardada tiene una configuración de mesa anterior. Pueden continuar sin cambiarla o empezar de nuevo.':'Conservamos la partida anterior. No se pudo abrir con esta versión; elijan recuperar si está disponible o empezar de nuevo.';
  startPrompt={canContinue:!!checkpoint,canMix,canStart:!business&&canStart,id,title:item.title,message};draw();return;
 }
 if(!mayStart(item,catalog,socialIndex,filtersForRoute(route))){notice='Este juego no tiene contenido compatible. Ajusta la mesa; tu selección se conserva.';draw();return;}
 await loadAdventure(id,'push',null,'new');
}
async function loadAdventure(id, historyMode='replace', snapshot=null, intent='restore') {
 const token=++loadToken;
 const item=catalog.adventures.find(x=>x.id===id);if(!item)throw Error('Caso no incluido en catálogo');if(item.engine==='classic')return loadMini(item,historyMode,intent,token);
 if(!business){
  let existing;try{existing=JSON.parse(storage.getItem('mt:v3:'+id))}catch{}
  if(blockRestore(item,intent==='new'?null:existing,filtersForRoute('all')))return;
 }
 if(item.engine!=='social'&&item.engine!=='trivia')await ensureAdventureRuntime();
 const [,currentSource]=await Promise.all([item.engine==='social'?ensureTopics():Promise.resolve(),getJSON(`./content/${item.file}`),...(id==='S05'?[ensureDilemmas()]:[])]);let source=currentSource;if(token!==loadToken)return;const social=item.engine==='social',trivia=item.engine==='trivia';let oldTags=null;if(!business&&intent==='restore'){let saved;try{saved=JSON.parse(storage.getItem(`mt:v3:${id}`))}catch{}const previous=await savedBank(item,saved);if(previous){source=previous.source;oldTags=previous.tags}}if(token!==loadToken)return;const next=social?tagged(source.games.find(g=>g.id===id),oldTags||topicMap):trivia?{id,type:'trivia',title:item.title,contentVersion:source.version}:source;
 if(!next)throw Error('Juego ausente del paquete');const errors=social||trivia?[]:validateAdventure(next);if(trivia)validateTrivia(source);if(errors.length)throw Error(errors.join('; '));
 if(next.id!==item.id)throw Error('ID de aventura diferente al catálogo');
 if(business&&(social?next.version:next.contentVersion)!==business.context.version)throw Error('Versión de juego distinta a la autorizada');
 const authorized=business?authorizedConfiguration(business.context):null;
 if(business&&!mayStart(item,{...catalog,adventures:[item]},socialIndex,authorized))throw Error('La configuración autorizada no es compatible con este contenido. Se conservó la partida.');
 if(business&&intent==='new')throw Error('Se necesita una nueva sesión autorizada por Business');
 if(intent==='new'&&!mayStart(item,catalog,socialIndex,{...filtersForDiscovery(),ambience:openAmbience||catalogFilters.ambience}))throw Error('Este juego ya no es compatible con los filtros de la mesa');
 if(store&&state)store.save(state);
 pendingReset=null;resumePrompt=false;dilemmaSelection=null;checkpointConflict=false;let newSocial=false;
 if(trivia){triviaBank=source;story=next;const key=`mt:v3:${scope?scope+':':''}${id}`;
  store={...localCheckpoint(key),load:()=>{let saved;try{saved=JSON.parse(storage.getItem(key))}catch{}const restored=intent==='new'?null:saved?.trivia&&restoreTrivia(source,id,JSON.stringify(saved.trivia));if(business&&restored&&(restored.age!==authorized.age||restored.difficulty!==authorized.difficulty))throw Error('El avance guardado no coincide con la autorización. Se conservó para su recuperación.');resumePrompt=!!restored&&restored.status!=='finished';return restored?{...saved,trivia:restored}:{page:'trivia',history:[],scrollByPage:{},viewSnapshots:[],focusKey:null,activeSeconds:0,mode:'normal',trivia:startTrackedTrivia(source,id,crypto.getRandomValues(new Uint32Array(1))[0],saved?.trivia,business?[]:id==='Q01'?[...discovery.cultureTopics]:[],{age:authorized?.age??catalogFilters.age,difficulty:authorized?.difficulty??catalogFilters.difficulty})}}};
 }else if(social){story={...next,type:'social',scenes:[],characters:[],mechanics:[]};const key=`mt:v3:${scope?scope+':':''}${id}`;
  store={...localCheckpoint(key),load:()=>{let saved;try{saved=JSON.parse(storage.getItem(key))}catch{};
   const selected=authorized||{...catalogFilters,ambience:openAmbience||catalogFilters.ambience,players:Math.max(next.minPlayers,Math.min(next.maxPlayers,catalogFilters.players))};
   const options={players:selected.players,age:selected.age,trust:selected.trust,rounds:roundsFor(item,selected.players,next,{...selected,topics:!business&&['S01','S02'].includes(id)?discovery.topics:[]}),ambience:selected.ambience,...(!business&&['S01','S02'].includes(id)&&discovery.topics.length?{topics:[...discovery.topics]}:{})};
   const restored=intent==='new'?null:saved&& (intent==='mix-consent'?migrateSocialToMix(next,JSON.stringify(saved.social)):restoreSocial(next,JSON.stringify(saved.social)));
   if(business&&saved?.social&&restored&&Object.entries(options).some(([key,value])=>restored.options[key]!==value))throw Error('El avance guardado no coincide con la autorización. Se conservó para su recuperación.');
   if(saved?.social&&intent!=='new'&&!restored)throw Error('La partida anterior requiere una decisión de recuperación');resumePrompt=!!restored&&restored.status!=='finished';newSocial=!restored;return restored?{...saved,social:restored}:{page:'social',history:[],scrollByPage:{},viewSnapshots:[],focusKey:null,activeSeconds:0,mode:'normal',social:startSocial(next,options,crypto.getRandomValues(new Uint32Array(1))[0],usedCards())}}};
 }else{story=next;store=createStore(storage,story,scope)}
 guardStore();
 let previousRaw=null;if(business&&!social)try{previousRaw=storage.getItem(store.key)}catch{}
 state=intent==='new'&&!social&&!trivia?fresh(story):store.load();
 // Trivia already initializes from its authorized bank; fresh() belongs only to adventures.
 if(business&&!social&&!trivia){
  if(previousRaw&&state.mode!==authorized.difficulty)throw Error('El avance guardado no coincide con la dificultad autorizada. Se conservó para su recuperación.');
  if(!previousRaw){state=fresh(story,authorized.difficulty);state.page='hub';state.businessStarted=true;recordBusiness('game_started')}
 }
 if(!snapshot)state.page=trivia?'trivia':entryPage(state,story);notice='';clock.reset(Date.now(),!document.hidden);
 if(social&&resumePrompt)store.save(state);
 if(social&&business&&!state.businessStarted){state.businessStarted=true;recordBusiness('game_started');store.save(state)}
 if(social&&!resumePrompt){if(newSocial)beginCycle();markCard();store.save(state)}
 if(trivia){state.mode=authorized?.difficulty??state.mode;if(business&&!state.businessStarted){state.businessStarted=true;recordBusiness('game_started')}store.save(state);}
 if(social&&intent==='mix-consent')store.save(state);
 const url=new URL(window.location.href);url.searchParams.set('case',id);url.hash='';
 if(snapshot){state.page=snapshot.page;state.history=[...snapshot.stack];state.selectedEvidence=snapshot.snapshot?.selectedEvidence||null;state.selectedDialogue=snapshot.snapshot?.selectedDialogue||null;}
 const historyData={mt:true,caseId:id,page:state.page,stack:[...state.history],depth:(window.history.state?.depth||0)+(historyMode==='push'?1:0)};
 if(historyMode==='push'){window.history.pushState(historyData,'',url);try{storage.setItem('mt:v3:last-game',id)}catch{}}
 else if(historyMode==='replace')window.history.replaceState(historyData,'',url);
 drawAndFocus(state.focusKey,!!state.focusKey);if(!snapshot)window.scrollTo(0,0);
}
function showCatalog(updateHistory=true){
 ++loadToken;++openToken;clearTimeout(miniTimer);
 checkpointConflict=false;wheelOpen=null;optionOpen=null;multiMode=false;story={id:'catalog',type:'catalog',scenes:[],characters:[],mechanics:[]};store={save(){},available:()=>true};state={page:'catalog',history:[],scrollByPage:{},viewSnapshots:[],focusKey:null,activeSeconds:0};notice='';
 if(updateHistory){const url=new URL(window.location.href);url.searchParams.delete('case');window.history.replaceState({mt:true,caseId:'catalog',page:'catalog',stack:[],depth:0},'',url)}
 draw();
}
async function boot(){try{
 performance.mark?.('mt-boot-start');scope=protectedSession(window.location.pathname)||'';
 business=scope?await deadline(connectBusiness()):null;if(scope&&!business)throw Error('No se pudo autorizar esta sesión');if(business)authorizedConfiguration(business.context);
 const [all,eligibility]=await Promise.all([getJSON('./content/catalog-140.json'),getJSON('./content/eligibility-140.json')]);validateCatalog(all);catalog=bindCatalog(all,business?.context);socialIndex=eligibility;
 const initial=new URL(window.location.href).searchParams.get('case');
 if(business){
  let slug;try{slug=restaurantSlug(storage,scope)}catch{}
  if(slug){
   const tablePath='/r/'+slug;
   const checkTable=()=>{
    let current;try{current=JSON.parse(sessionStorage.getItem('mt:v110:table:'+tablePath))}catch{}
    if(current&&(business.context.configuration.age>current.age||business.context.configuration.players!==current.players)){
     root.replaceChildren();location.replace(tablePath);return false
    }
    return true;
   };
   if(!checkTable())return;
   window.addEventListener('pageshow',checkTable);
  }
 }
 if(business||initial){try{await loadAdventure(business?.context.gameId||initial)}catch(error){if(!business&&initial&&String(error.message).includes('decisión de recuperación')){showCatalog();await prepareOpen(initial)}else throw error}}
 else showCatalog();
 root.dataset.boot='ready';performance.mark?.('mt-menu-ready');performance.measure?.('mt-boot','mt-boot-start','mt-menu-ready');
 const fragment=window.location.hash;if(/^#route-(connect|laugh|truth|culture|mystery|escape|board|short)$/.test(fragment))root.querySelector(fragment)?.scrollIntoView?.();
 }catch(error){root.dataset.boot='error';showError(error)}}
boot();
