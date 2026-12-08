import {matchesReleaseVersion} from './business-bridge.js';
const categoryNames={citas:'Primeras citas',parejas:'Parejas',reto:'Verdad o reto',grupo:'Camaradería',dilemas:'Dilemas',familia:'Familia'};
const ages=[6,13,18];
const bounded=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const truthKinds=['verdad','reto'];
const versions=/^\d+\.\d+\.\d+$/;
const validOptions=o=>o&&bounded(o.players,2,8)&&ages.includes(o.age)&&bounded(o.trust,1,3)&&bounded(o.rounds,Math.max(4,o.players),8);
export function socialOptions(game,raw={}){
  const players=bounded(raw.players,2,8)?raw.players:game.minPlayers;
  // A catalog profile such as 12+ may only lower to the supported 6+ tier, never raise to 13+.
  const age=Number.isInteger(raw.age)?(raw.age>=18?18:raw.age>=13?13:raw.age>=6?6:0):6;
  const trust=raw.trust??raw.confidence;
  return {players,age,trust:bounded(trust,1,3)?trust:1,rounds:Math.max(players,bounded(raw.rounds,4,8)?raw.rounds:6)};
}
export function socialEligibility(game,o){
  if(!game||!validOptions(o)||game.available===false||o.age<game.minAge||o.players<game.minPlayers||o.players>game.maxPlayers||o.trust<(game.minConfidence??1))return false;
  const pool=game.cards.filter(c=>c.minAge<=o.age&&c.confidence<=o.trust);
  return game.category==='reto'?truthKinds.every(k=>pool.filter(c=>c.kind===k).length>=o.rounds):pool.length>=o.rounds;
}
export function validateSocial(games){
  if(!Array.isArray(games))return ['Falta catálogo social'];
  const ids=new Set(), categories=new Set(), allCards=new Set(), allPrompts=new Set(), errors=[];
  for(const g of games){
    if(!g||!/^S\d{2,}$/.test(g.id)||ids.has(g.id)||!Object.hasOwn(categoryNames,g.category)||categories.has(g.category)||!versions.test(g.version)||typeof g.title!=='string'||!g.title||typeof g.closing!=='string'||!g.closing||!Array.isArray(g.rules)||!g.rules.length||!g.rules.every(x=>typeof x==='string'&&x.trim())||!bounded(g.minPlayers,2,8)||!bounded(g.maxPlayers,g.minPlayers,8)||!ages.includes(g.minAge)||!bounded(g.minutes,3,10)||!bounded(g.roundSeconds,30,90)||!Array.isArray(g.cards)||g.cards.length<30){errors.push('Mazo inválido: '+g?.id);continue;}
    ids.add(g.id);categories.add(g.category);
    for(const c of g.cards){
      const key=typeof c?.prompt==='string'?c.prompt.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim():'';
      if(!c||typeof c.id!=='string'||!new RegExp('^'+g.id+'-\\d{2,}$').test(c.id)||allCards.has(c.id)||key.length<12||allPrompts.has(key)||typeof c.kind!=='string'||!c.kind||(g.category==='reto'&&!truthKinds.includes(c.kind))||!ages.includes(c.minAge)||!bounded(c.confidence,1,3)||(Object.hasOwn(c,'alternative')&&(typeof c.alternative!=='string'||!c.alternative.trim())))errors.push('Tarjeta inválida: '+c?.id);
      allCards.add(c?.id);allPrompts.add(key);
    }
  }
  return errors;
}
function seedRng(seed){
  let n=seed>>>0;return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296;};
}
export function dealSocial(game,o,seed,kind=null){
  const r=seedRng(seed), groups=new Map();
  for(const c of game.cards){
    if(c.minAge>o.age||c.confidence>o.trust||(kind&&c.kind!==kind))continue;
    if(!groups.has(c.kind))groups.set(c.kind,[]);
    groups.get(c.kind).push(c.id);
  }
  function shuffle(a){
    for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  }
  const cycle=shuffle([...groups.values()]);cycle.forEach(shuffle);
  const ids=[];
  while(ids.length<o.rounds&&cycle.some(x=>x.length)){
    for(const batch of cycle)if(batch.length&&ids.length<o.rounds)ids.push(batch.pop());
  }
  return ids;
}
const cardFor=(game,o,seed,step,kind)=>dealSocial(game,o,seed,kind)[step]??null;
export const currentSocialCard=(game,state)=>state?.cardId?game.cards.find(c=>c.id===state.cardId)??null:null;
export function startSocial(game,o,seed){
  if(!socialEligibility(game,o)||!bounded(seed,0,4294967295))return null;
  const options={players:o.players,age:o.age,trust:o.trust,rounds:o.rounds};
  return {schema:1,gameId:game.id,edition:game.version,options,seed,step:0,status:'playing',cardId:game.category==='reto'?null:cardFor(game,options,seed,0,null),alternative:false,activeMs:0,revision:1};
}
export function restoreSocial(game,raw){
  if(!raw||raw.schema!==1||raw.gameId!==game.id||raw.edition!==game.version||!['playing','paused','finished'].includes(raw.status)||!bounded(raw.activeMs,0,7_200_000)||!bounded(raw.revision,1,Number.MAX_SAFE_INTEGER)||typeof raw.alternative!=='boolean')return null;
  const base=startSocial(game,raw.options,raw.seed);
  if(!base||!bounded(raw.step,0,base.options.rounds)||((raw.step===base.options.rounds)!==(raw.status==='finished')))return null;
  const {step,status,cardId,alternative,activeMs,revision}=raw;
  if(status==='finished'){
    if(cardId!==null||alternative)return null;
  }else if(game.category==='reto'&&cardId===null){
    if(alternative)return null;
  }else{
    const c=currentSocialCard(game,raw);
    if(!c||cardFor(game,base.options,base.seed,step,game.category==='reto'?c.kind:null)!==cardId||alternative&&!c.alternative)return null;
  }
  return {...base,step,status,cardId,alternative,activeMs,revision};
}
export function reduceSocial(game,s,action,value){
  if(!s||s.status==='finished')return s;
  const rev=changes=>({...s,...changes,revision:s.revision+1});
  if(action==='resume'&&s.status==='paused')return rev({status:'playing'});
  if(s.status!=='playing')return s;
  if(action==='pause')return rev({status:'paused'});
  if(action==='choose'&&game.category==='reto'&&s.cardId===null&&truthKinds.includes(value))return rev({cardId:cardFor(game,s.options,s.seed,s.step,value)});
  if(action==='alternative'&&currentSocialCard(game,s)?.alternative)return rev({alternative:!s.alternative});
  if(action!=='skip'&&(action!=='next'||!s.cardId))return s;
  const step=s.step+1,finished=step===s.options.rounds;
  return rev({step,status:finished?'finished':'playing',cardId:finished||game.category==='reto'?null:cardFor(game,s.options,s.seed,step,null),alternative:false});
}
export const socialTurn=s=>s.step%s.options.players+1;
const dataURL='./content/social.json';
let sharedData;
export async function loadSocialDecks(){
  if(!sharedData)sharedData=fetch(dataURL).then(r=>{if(!r.ok)throw Error('No se pudo cargar el catálogo social');return r.json();}).then(({games})=>{const errors=validateSocial(games);if(errors.length)throw Error(errors.join('; '));return games;}).catch(error=>{sharedData=null;throw error;});
  return sharedData;
}
export async function mountSocial({root,gameId,scope='',context=null,returnCatalog,recordBusiness,canMutate=()=>true,defaultFilters={},storage:providedStorage,window:givenWindow,data=null}){
  const win=givenWindow??root.ownerDocument.defaultView,doc=root.ownerDocument;
  const games=data??await loadSocialDecks(),game=games.find(g=>g.id===gameId);
  if(!game||context&&(context.gameId!==gameId||!matchesReleaseVersion(game.version,context.version)))throw Error('Juego social distinto a la versión autorizada');
  let storage=providedStorage,available=true;
  if(!storage)try{storage=win.localStorage;}catch{available=false;}
  const key='mt-v34-social:'+JSON.stringify([scope,game.id,game.version]);
  let s=null,lastSnapshot=null, warning='',interrupted=false,dead=false, pending=false;
  let o=socialOptions(game,defaultFilters), now=Date.now(), visible=!doc.hidden, accumulated=0;
  const seed=()=>win.crypto.getRandomValues(new Uint32Array(1))[0];
  const canStart=()=>context?.accessMode!=='completion_only';
  const isPlaying=()=>s?.status==='playing'&&!interrupted;
  function tick(){
    const time=Date.now();
    if(visible&&isPlaying())accumulated=Math.min(7_200_000,accumulated+Math.max(0,time-now));
    now=time;visible=!doc.hidden;
  }
  function read(){
    if(!available)return lastSnapshot;
    try{return storage.getItem(key);}catch{available=false;return lastSnapshot;}
  }
  function adopt(raw){
    let decoded=null;
    try{if(raw)decoded=restoreSocial(game,JSON.parse(raw));}catch{}
    s=decoded;lastSnapshot=raw;accumulated=0;now=Date.now();
    if(s)o=s.options;
    return !!decoded;
  }
  const saved=read();
  if(saved&&!adopt(saved))warning='No pudimos recuperar el progreso anterior. Los mazos siguen disponibles.';
  interrupted=s?.status==='playing';
  function save(next){
    s=next;
    // restoreSocial reconstructs only the allowlisted fields. DOM, texts, responses and choices are never serialized.
    const raw=JSON.stringify(s);lastSnapshot=raw;
    if(available)try{storage.setItem(key,raw);}catch{available=false;}
  }
  function transmit(event){
    if(typeof recordBusiness!=='function')return;
    const details=event==='game_completed'?{activeSeconds:Math.min(7200,Math.round(s.activeMs/1000))}:{};
    const id=[scope,'social',s.gameId,s.seed,s.revision,event].join(':');
    Promise.resolve().then(()=>recordBusiness(event,details,id)).catch(()=>{});
  }
  async function action(cmd,value){
    if(dead||pending)return;
    pending=true;
    const fn=async()=>{
      if(dead)return;
      if(context&&!await canMutate({starting:cmd==='start'||cmd==='again'})){
        warning='El acceso no se encuentra disponible. Conservamos tu progreso sin avanzar.';
        render(true);return;
      }
      if(dead)return;
      const observed=read();
      if(observed!==lastSnapshot){
        adopt(observed);
        interrupted=s?.status==='playing';
        warning='La partida cambió en otra pestaña. Cargamos la última ronda guardada.';
        render(true);return;
      }
      tick();
      const before=s;
      let event;
      if(cmd==='start'){
        if(s||!canStart()||!socialEligibility(game,o))return;
        s=startSocial(game,o,seed());event='game_started';
      }else if(cmd==='again'){
        if(s?.status!=='finished'||context)return;
        s={...startSocial(game,o,seed()),revision:s.revision+1};
      }else if(cmd==='resume'&&interrupted&&s?.status==='playing'){
        s={...s,revision:s.revision+1};interrupted=false;event='game_resumed';
      }else{
        if(interrupted)return;
        s=reduceSocial(game,s,cmd,value);
        if(before===s)return;
        if(cmd==='pause')event='game_paused';
        if(cmd==='resume')event='game_resumed';
        if(before?.status!=='finished'&&s?.status==='finished')event='game_completed';
      }
      s={...s,activeMs:Math.round(Math.min(7_200_000,s.activeMs+accumulated))};
      accumulated=0;now=Date.now();warning='';
      save(s);if(event)transmit(event);
      render(true);
    };
    try{
      if(win.navigator?.locks?.request&&available)await win.navigator.locks.request(key,fn);
      else await fn();
    }catch{
      warning='No se pudo comprobar el permiso. La partida se conserva sin cambios.';
      render(true);
    }finally{pending=false;}
  }
  const el=(tag,txt,attrs={})=>{
    const node=doc.createElement(tag);
    if(txt!=null)node.textContent=txt;
    for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
    return node;
  };
  function button(text,cmd,value='',primary=false){
    const b=el('button',text,{type:'button','data-social-action':cmd,'data-social-value':value,class:primary?'primary':''});
    b.addEventListener('click',()=>{if(cmd==='catalog')returnCatalog?.();else void action(cmd,value);});
    return b;
  }
  const group=(...items)=>{const div=el('div',null,{class:'social-actions'});div.append(...items);return div;};
  const note=(txt)=>el('p',txt,{class:'social-detail'});
  function render(focus=false){
    if(dead)return;
    const main=el('main',null,{id:'main',class:'social-shell',tabindex:'-1'});
    const heading=el('h1',game.title,{tabindex:'-1'});
    const hero=el('header',null,{class:'social-hero'});
    hero.append(el('p',categoryNames[game.category],{class:'eyebrow'}),heading,note(game.intro??'Jueguen juntos en un solo teléfono.'));
    main.append(hero);
    const panel=el('section',null,{class:'social-card','aria-label':'Partida social'});
    if(!s){
      const fields=el('fieldset',null,{class:'social-options'});
      fields.append(el('legend','Ajustes de la mesa'));
      function select(name,label,values){
        const row=el('label',label), input=el('select',null,{'data-social-field':name,id:'social-'+name});
        if(!values.some(([v])=>v===o[name])){
          const unavailable=el('option','Elige una opción compatible',{value:'',disabled:''});
          unavailable.selected=true;input.append(unavailable);
        }
        for(const [v,t] of values){const option=el('option',t,{value:v});option.selected=v===o[name];input.append(option);}
        input.addEventListener('change',()=>{o=socialOptions(game,{...o,[name]:Number(input.value)});render(false);root.querySelector('#social-'+name)?.focus({preventScroll:true});});
        row.append(input);fields.append(row);
      }
      select('players','Personas',Array.from({length:game.maxPlayers-game.minPlayers+1},(_,i)=>[i+game.minPlayers,String(i+game.minPlayers)]));
      select('age','Edad de la persona más joven',ages.map(v=>[v,v===6?'Familiar (6+)':v===13?'Adolescentes (13+)':'Personas adultas (18+)']));
      select('trust','Confianza de toda la mesa',[[1,'Ligera'],[2,'Con confianza'],[3,'Mucha confianza']]);
      const min=Math.max(o.players,4);
      select('rounds','Rondas',Array.from({length:9-min},(_,i)=>[i+min,String(i+min)]));
      panel.append(fields,note('Elijan el perfil de la persona más joven. Pueden saltar cualquier tarjeta. No se escriben ni guardan respuestas.'));
      const play=button('Comenzar partida','start','',true);
      play.disabled=!socialEligibility(game,o)||!canStart();
      panel.append(play);
      if(!canStart())panel.append(note('El acceso solo permite continuar una partida ya iniciada.'));
      else if(!socialEligibility(game,o))panel.append(note('Este juego no admite el perfil seleccionado. Ajusta los filtros sin superar la edad de la persona más joven.'));
    }else if(s.status==='finished'){
      panel.append(el('h2','Partida terminada',{tabindex:'-1'}),el('p',game.closing,{class:'social-prompt'}),note('No se guardaron respuestas.'));
      if(!context)panel.append(button('Otra partida','again','',true));
    }else{
      const desc='Ronda '+(s.step+1)+' de '+s.options.rounds+' · Turno '+socialTurn(s)+' de '+s.options.players;
      panel.append(el('p',desc,{class:'social-detail'}),el('progress',null,{value:s.step,max:s.options.rounds,'aria-label':'Rondas completadas'}));
      if(s.status==='paused'||interrupted){
        panel.append(el('h2','Partida en pausa',{tabindex:'-1'}),note('Se conserva la tarjeta presentada y el turno.'),button('Retomar partida','resume','',true));
      }else{
        const c=currentSocialCard(game,s);
        if(c){
          if(game.category==='reto')panel.append(el('p',c.kind==='verdad'?'Verdad':'Reto',{class:'eyebrow'}));
          panel.append(el('h2',s.alternative?c.alternative:c.prompt,{id:'social-card-text',class:'social-prompt',tabindex:'-1','data-card-id':c.id}),group(button('Siguiente','next','',true),button('Saltar sin penalización','skip')));
          if(c.alternative)panel.append(button(s.alternative?'Volver a la tarjeta':'Otra forma de jugarla','alternative'));
        }else{
          panel.append(el('h2','¿Verdad o reto?',{tabindex:'-1'}),group(button('Verdad','choose','verdad',true),button('Reto','choose','reto',true)),button('Saltar sin penalización','skip'));
        }
        panel.append(button('Pausar','pause'));
      }
    }
    const detail=el('details');
    detail.append(el('summary','Reglas de la mesa'));
    const list=el('ol');for(const rule of game.rules)list.append(el('li',rule));
    detail.append(list);panel.append(detail);main.append(panel);
    if(!context&&returnCatalog)main.append(button('Volver al catálogo','catalog'));
    if(warning||!available)main.append(el('p',[warning,!available?'No se puede guardar en este navegador. Mantén esta pestaña abierta.':''].filter(Boolean).join(' '),{role:'status',class:'social-detail'}));
    root.replaceChildren(main);
    if(focus)(panel.querySelector('h2')??heading).focus({preventScroll:true});
  }
  function flush(){
    if(dead)return;
    tick();
    if(!s||!accumulated||read()!==lastSnapshot)return;
    // The Business bridge returns a synchronous writer/authorization decision.
    if(context&&canMutate({starting:false})!==true)return;
    const next={...s,activeMs:Math.round(Math.min(7_200_000,s.activeMs+accumulated)),revision:s.revision+1};
    accumulated=0;save(next);
  }
  function sync(event){
    if(event.key!==key||event.newValue===lastSnapshot||dead)return;
    adopt(event.newValue);interrupted=s?.status==='playing';
    warning='Se actualizó la partida desde otra pestaña.';
    render(false);
  }
  doc.addEventListener('visibilitychange',flush);
  win.addEventListener('pagehide',flush);
  win.addEventListener('storage',sync);
  render();
  return ()=>{if(dead)return;flush();dead=true;doc.removeEventListener('visibilitychange',flush);win.removeEventListener('pagehide',flush);win.removeEventListener('storage',sync);};
}
