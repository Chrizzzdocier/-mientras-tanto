// Optional hook for the official Engine build. Import this module; do not copy game state to Business.
import {createSessionStore,browserStorage} from './session-store.mjs';
const TYPES=new Set(['game_started','game_completed','game_paused','game_resumed','hint_used']);
export async function connectBusinessSession(){
  const parts=location.pathname.split('/');
  if(parts[1]!=='play'||!parts[2])throw Error('Protected Engine route required');
  const sid=parts[2],root='/play/'+encodeURIComponent(sid);
  const response=await fetch(root+'/context',{credentials:'same-origin'});
  if(!response.ok)throw Error('Business authorization unavailable');
  const context=await response.json();
  const store=createSessionStore(browserStorage(),'engine:'+sid,async(_session,events)=>{
    const reply=await fetch(root+'/events',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({events})});
    if(!reply.ok)throw Error('Event delivery pending');
    return reply.json();
  });
  if(!store.current())store.add({sessionId:sid,gameId:context.gameId,token:null});
  async function record(type,{difficulty,activeSeconds}={}){
    if(!TYPES.has(type)||difficulty!==undefined&&!['casual','normal','expert'].includes(difficulty)||activeSeconds!==undefined&&(!Number.isFinite(activeSeconds)||activeSeconds<0||activeSeconds>7200))throw Error('Invalid aggregate event');
    store.enqueue(sid,type,{...(difficulty?{difficulty}:{}),...(activeSeconds!==undefined?{activeSeconds}:{})});
    try{await store.flush(sid);return true}catch{return false}
  }
  async function flush(){try{return await store.flush(sid)}catch{return 0}}
  window.addEventListener('online',flush);
  await flush();
  return {context,record,flush,pending:()=>store.current()?.queue.length||0,persistent:()=>store.persistent()};
}
