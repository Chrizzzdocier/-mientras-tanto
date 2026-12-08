// Each event has its own storage key. Concurrent tabs cannot overwrite a shared queue.
// Engine's narrative save remains separate and is never sent to Business.
export function browserStorage(){
  try{const storage=globalThis.localStorage;storage.getItem('__mt_probe__');return storage}
  catch{return {getItem:()=>null,setItem:()=>{throw Error('Storage unavailable')},removeItem:()=>{}}}
}
export function createSessionStore(storage,slug,request,makeId=()=>crypto.randomUUID(),clock=()=>Date.now()/1000){
  const base='mt-business-v3:'+slug+':', legacy='mt-business-v2:'+slug;
  const sessions=new Map(),events=new Map();let durable=true,active=null;
  function write(k,value){try{storage.setItem(base+k,JSON.stringify(value));return true}catch{durable=false;return false}}
  function remove(k){try{storage.removeItem(base+k);return true}catch{durable=false;return false}}
  function read(k){try{return JSON.parse(storage.getItem(base+k)||'null')}catch{return null}}
  function keys(){const found=[];try{for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(base))found.push(key.slice(base.length))}}catch{}return found}
  function load(){
    let enumerable=false;try{enumerable=typeof storage.length==='number'&&typeof storage.key==='function'}catch{durable=false}
    const found=keys();if(enumerable){sessions.clear();events.clear()}
    for(const k of found){const value=read(k);
      if(k.startsWith('s:')&&value?.sessionId)sessions.set(value.sessionId,value);
      if(k.startsWith('e:')&&value?.id&&value?.sessionId)events.set(k,value);
    }
    const pointer=read('current');if(pointer?.sessionId)active=pointer.sessionId;
  }
  // One-time migration. Event IDs preserve server idempotency across upgrades.
  if(!read('migrated')){
    try{const old=JSON.parse(storage.getItem(legacy)||'null');if(old?.sessions){
      for(const session of Object.values(old.sessions)){
        if(!session?.sessionId)continue;
        write('s:'+session.sessionId,{sessionId:session.sessionId,token:session.token,gameId:session.gameId,closed:!!session.closed});
        for(const e of session.queue||[])if(e?.id)write('e:'+session.sessionId+':'+e.id,{...e,sessionId:session.sessionId});
      }
      if(old.current)write('current',{sessionId:old.current});
    }}catch{}write('migrated',{at:clock()});
  }
  load();
  function snapshot(id){const s=sessions.get(id);if(!s)return null;return {...s,queue:[...events.values()].filter(e=>e.sessionId===id).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id)).map(({sessionId,...e})=>e)}}
  function add(session){const s={sessionId:session.sessionId,token:session.token,gameId:session.gameId,closed:false};
    sessions.set(s.sessionId,s);active=s.sessionId;write('s:'+s.sessionId,s);write('current',{sessionId:active});return snapshot(active)}
  function current(){return snapshot(active)}
  function enqueue(sessionId,type,extra={}){if(!sessions.has(sessionId))throw Error('Partida desconocida');
    const event={id:makeId(),type,at:clock(),...extra},item={...event,sessionId};
    events.set('e:'+sessionId+':'+event.id,item);write('e:'+sessionId+':'+event.id,item);return event}
  async function flush(sessionId){
    // Reload first: another tab may have added an event while this tab was open.
    load();const s=snapshot(sessionId);if(!s||s.closed||!s.queue.length)return 0;let sent=0;
    for(let i=0;i<s.queue.length;i+=50){const batch=s.queue.slice(i,i+50),result=await request(s,batch);
      if(!Array.isArray(result?.acknowledgedIds))throw Error('Confirmación incompleta');
      const ack=new Set(result.acknowledgedIds);if(!batch.every(e=>ack.has(e.id)))throw Error('Faltan confirmaciones de eventos');
      for(const e of batch){const k='e:'+sessionId+':'+e.id;remove(k);events.delete(k)}sent+=batch.length;
    }return sent
  }
  async function flushAll(){load();const outcomes=[];for(const s of sessions.values())if(snapshot(s.sessionId).queue.length&&!s.closed){
    try{outcomes.push({sessionId:s.sessionId,sent:await flush(s.sessionId)})}
    catch(error){outcomes.push({sessionId:s.sessionId,error:String(error)})}
  }return outcomes}
  function markClosed(sessionId){const s=sessions.get(sessionId);if(s){s.closed=true;write('s:'+sessionId,s)}}
  return {add,current,enqueue,flush,flushAll,markClosed,all:()=>{load();return [...sessions.keys()].map(snapshot)},persistent:()=>durable}
}
