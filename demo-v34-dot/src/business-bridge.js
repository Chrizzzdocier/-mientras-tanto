// Business V0.3 is the only authority for subscriptions, releases and telemetry.
// The local Engine owns only the gameplay checkpoint and its writer lease.
const TYPES=new Set(['game_started','game_completed','game_paused','game_resumed','hint_used']);
const MODES=new Set(['normal','completion_only']);
const DIFFICULTIES=new Set(['casual','normal','expert']);
export function protectedSession(pathname){
 const match=/^\/play\/([0-9a-f]{32})\/(?:index\.html)?$/.exec(pathname);
 return match?.[1]||null;
}
export function matchesReleaseVersion(contentVersion,releaseVersion){
 return typeof contentVersion==='string'&&(contentVersion===releaseVersion||releaseVersion===contentVersion+'+engine.3.4.0');
}
export function bindCatalog(catalog,context){
 if(!context)return catalog;
 if(!context.gameId||!context.version)throw Error('Incomplete Business context');
 const adventure=catalog.adventures.find(item=>item.id===context.gameId);
 if(!adventure)throw Error('Authorized game absent from build');
 if(!matchesReleaseVersion(adventure.contentVersion,context.version))throw Error('Authorized release differs from catalog content version');
 return {...catalog,adventures:[adventure]};
}
export async function claimWriter(locks,sid){
 // Refuse concurrent local narrative writes on older browsers without Web Locks.
 // A follower can reload after the writer closes, restoring the latest checkpoint.
 if(!locks?.request)return {writer:false,release(){}};
 return new Promise(resolve=>{
  Promise.resolve().then(()=>locks.request('mt-engine-v34:'+sid,{mode:'exclusive',ifAvailable:true},lock=>{
   if(!lock){resolve({writer:false,release(){}});return;}
   return new Promise(release=>resolve({writer:true,release}));
  })).catch(()=>resolve({writer:false,release(){}}));
 });
}
function validateContext(value){
 if(!value||typeof value.gameId!=='string'||typeof value.version!=='string'
   ||!MODES.has(value.accessMode)||!Number.isFinite(value.expiresAt))throw Error('Invalid Business context');
 return value;
}
export function aggregate(type,{difficulty,activeSeconds}={}){
 if(!TYPES.has(type)||difficulty!==undefined&&!DIFFICULTIES.has(difficulty))return null;
 const fields=difficulty?{difficulty}:{};
 if(type==='game_completed'&&typeof activeSeconds==='number'&&Number.isFinite(activeSeconds))
  fields.activeSeconds=Math.max(0,Math.min(7200,Math.round(activeSeconds)));
 return fields;
}
export async function connectBusiness(pathname=window.location.pathname,dependencies={}){
 const sid=protectedSession(pathname);
 if(!sid)return null;
 const w=dependencies.window??window;
 const now=dependencies.now??(()=>Date.now());
 const read=dependencies.fetch??w.fetch.bind(w);
 const locks=dependencies.locks??w.navigator?.locks;
 const load=dependencies.loadAdapter??(()=>import('/static/engine-adapter.js'));
 const initial=await read('/play/'+sid+'/context',{credentials:'same-origin',cache:'no-store'});
 if(!initial.ok)throw Error('Business authorization unavailable');
 const context=validateContext(await initial.json());
 const lease=await claimWriter(locks,sid);
 let adapter=null;
 if(lease.writer){
  try{
   const m=await load();adapter=await m.connectBusinessSession();
   const authorized=validateContext(adapter.context);
   if(authorized.gameId!==context.gameId||authorized.version!==context.version)throw Error('Business authorization changed');
   Object.assign(context,authorized);
  }catch(error){lease.release();throw error;}
 }
 let disposed=false,authorization='online',checking=null,interval;
 const listeners=new Set();
 const snapshot=()=>({writer:lease.writer&&!disposed,accessMode:context.accessMode,authorization:
  context.expiresAt*1000<=now()?'expired':authorization,persistent:adapter?.persistent?.()??true,
  pending:adapter?.pending?.()??0});
 const publish=()=>{const value=snapshot(); for(const listener of listeners)listener(value);};
 function canMutate({starting=false}={}){
  const s=snapshot();
  return s.writer&&s.authorization!=='denied'&&s.authorization!=='expired'&&(!starting||s.accessMode==='normal');
 }
 function refresh(){
  if(disposed)return Promise.resolve(snapshot());
  if(checking)return checking;
  checking=(async()=>{
   const controller=new AbortController();
   const timer=w.setTimeout?.(()=>controller.abort(),8000);
   try{
    const response=await read('/play/'+sid+'/context',{credentials:'same-origin',cache:'no-store',signal:controller.signal});
    if([401,403,410].includes(response.status)){authorization='denied';return snapshot();}
    if(!response.ok)throw Error('Business context request failed');
    const next=validateContext(await response.json());
    if(next.gameId!==context.gameId||next.version!==context.version){authorization='denied';return snapshot();}
    Object.assign(context,next);authorization='online';return snapshot();
   }catch{if(authorization!=='denied')authorization='offline';return snapshot();}
   finally{w.clearTimeout?.(timer);}
  })().finally(()=>{checking=null;publish();});
  return checking;
 }
 const reconnect=async()=>{await refresh();if(canMutate()){await adapter?.flush?.();publish();}};
 const disconnect=()=>{if(authorization!=='denied')authorization='offline';publish();};
 const visible=()=>{if(w.document?.visibilityState!=='hidden')void reconnect();};
 const pageShow=event=>{if(event.persisted)w.location.reload();};
 function dispose(){
  if(disposed)return;
  disposed=true;lease.release();
  w.clearInterval?.(interval);w.removeEventListener?.('online',reconnect);w.removeEventListener?.('offline',disconnect);
  w.document?.removeEventListener?.('visibilitychange',visible);
  w.removeEventListener?.('pagehide',dispose);
  // Keep pageshow until next activation so BFCache never reuses a stale writer.
  publish();listeners.clear();
 }
 w.addEventListener?.('online',reconnect);
 w.addEventListener?.('offline',disconnect);
 w.document?.addEventListener?.('visibilitychange',visible);
 w.addEventListener?.('pageshow',pageShow);
 w.addEventListener?.('pagehide',dispose,{once:true});
 if(lease.writer)interval=w.setInterval?.(visible,45000);
 return {context,canMutate,refresh,dispose,status:snapshot,
  subscribe(listener){listeners.add(listener);listener(snapshot());return ()=>listeners.delete(listener);},
  async record(type,extra){
   const fields=aggregate(type,extra);
   if(fields===null||!canMutate({starting:type==='game_started'}))return false;
   try{return await adapter.record(type,fields);}
   catch{return false;}finally{publish();}
  },
  async flush(){if(!canMutate())return 0;try{return await adapter.flush();}finally{publish();}},
  persistent:()=>snapshot().persistent,pending:()=>snapshot().pending};
}
