// Durable client-side delivery. An event leaves storage only after its ID is acknowledged.
export function createSessionStore(storage,slug,request,makeId=()=>crypto.randomUUID(),clock=()=>Date.now()/1000){
  const key='mt-business-v2:'+slug;
  let state;
  let durable=true;
  try{state=JSON.parse(storage.getItem(key)||'null')}catch{}
  if(!state||typeof state!=='object'||!state.sessions||typeof state.sessions!=='object')state={current:null,sessions:{}};
  function save(){try{storage.setItem(key,JSON.stringify(state));durable=true;return true}catch{durable=false;return false}}
  function add(session){
    state.sessions[session.sessionId]={sessionId:session.sessionId,token:session.token,gameId:session.gameId,queue:[],closed:false};
    state.current=session.sessionId;save();return state.sessions[session.sessionId]
  }
  function current(){return state.sessions[state.current]||null}
  function enqueue(sessionId,type,extra={}){
    const session=state.sessions[sessionId];if(!session)throw Error('Partida desconocida');
    const event={id:makeId(),type,at:clock(),...extra};session.queue.push(event);save();return event
  }
  async function flush(sessionId){
    const session=state.sessions[sessionId];if(!session||session.closed||!session.queue.length)return 0;
    let sent=0;
    while(session.queue.length){
      const batch=session.queue.slice(0,50),result=await request(session,batch);
      if(!Array.isArray(result?.acknowledgedIds))throw Error('Confirmación incompleta');
      const ack=new Set(result.acknowledgedIds);
      if(!batch.every(item=>ack.has(item.id)))throw Error('Faltan confirmaciones de eventos');
      session.queue=session.queue.filter(item=>!ack.has(item.id));save();sent+=batch.length;
    }
    return sent
  }
  async function flushAll(){
    const outcomes=[];
    for(const session of Object.values(state.sessions))if(session.queue.length&&!session.closed){
      try{outcomes.push({sessionId:session.sessionId,sent:await flush(session.sessionId)})}
      catch(error){outcomes.push({sessionId:session.sessionId,error:String(error)})}
    }
    return outcomes
  }
  function markClosed(sessionId){if(state.sessions[sessionId]){state.sessions[sessionId].closed=true;save()}}
  return {add,current,enqueue,flush,flushAll,markClosed,all:()=>Object.values(state.sessions),persistent:()=>durable}
}
