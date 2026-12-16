// Optional Business V0.3 contract. The standalone Engine never requests a server for game actions.
export function protectedSession(pathname){
 const match=/^\/play\/([0-9a-f]{32})\/(?:index\.html)?$/.exec(pathname);
 return match?.[1]||null;
}
export function bindCatalog(catalog,context){
 if(!context)return catalog;
 if(!context.gameId||!context.version)throw Error('Incomplete Business context');
 const adventure=catalog.adventures.find(item=>item.id===context.gameId);
 if(!adventure)throw Error('Authorized game absent from build');
 if(adventure.engine==='trivia')throw Error('Este juego necesita un contrato Business actualizado; no se autorizó la partida.');
 if(adventure.contentVersion!==context.version)throw Error('Authorized release differs from catalog content version');
 return {...catalog,adventures:[adventure]};
}
export async function connectBusiness(pathname=window.location.pathname){
 if(!protectedSession(pathname))return null;
 const adapter=await import('/static/engine-adapter.js');
 return adapter.connectBusinessSession();
}
export const CONFIG_KEYS=['players','age','trust','ambience','maxMinutes','difficulty'];
export function validConfiguration(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join()!==[...CONFIG_KEYS].sort().join())return false;
 const integer=n=>Number.isInteger(n)&&typeof n==='number';
 return integer(value.players)&&value.players>=1&&value.players<=8&&
  integer(value.age)&&[6,13,18].includes(value.age)&&integer(value.trust)&&value.trust>=1&&value.trust<=3&&
  ['laugh','connect','deep','mix'].includes(value.ambience)&&integer(value.maxMinutes)&&[5,10,15,30].includes(value.maxMinutes)&&
  ['casual','normal','expert'].includes(value.difficulty);
}
export function authorizedConfiguration(context){
 if(context?.configVersion!==1||!validConfiguration(context.configuration))throw Error('Falta la configuración autorizada de esta partida. Vuelve al QR sin borrar tu progreso.');
 return context.configuration;
}
// A replay is a fresh Business session. Find the QR slug only in Business's own
// local session record for this exact protected session; the server remains authoritative.
export function restaurantSlug(storage,sessionId){
 try{for(let i=0;i<storage.length;i++){
  const key=storage.key(i),match=/^mt-business-v3:([a-z0-9-]+):s:([0-9a-f]{32})$/.exec(key||'');
  if(match?.[2]===sessionId&&JSON.parse(storage.getItem(key))?.sessionId===sessionId)return match[1];
 }}catch{}return null;
}
export async function authorizeReplay({storage=window.localStorage,sessionId,gameId,version,context,fetcher=fetch,remember}={}){
 const slug=restaurantSlug(storage,sessionId);if(!slug)throw Error('Vuelve a escanear el QR para autorizar otra partida.');
 const configuration=authorizedConfiguration(context);
 const requestKey='mt:v3:replay-request:'+sessionId;
 let key;try{key=storage.getItem(requestKey)}catch{}
 if(!key){key=globalThis.crypto?.randomUUID?.()||Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');try{storage.setItem(requestKey,key)}catch{}}
 const response=await fetcher('/api/public/'+slug+'/sessions',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({gameId,configVersion:1,configuration})});
 if(!response.ok)throw Error('Business no autorizó otra partida. Revisa el acceso o vuelve a escanear el QR.');
 const next=await response.json();
 if(next.gameId!==gameId||next.version!==version||next.configVersion!==1||!validConfiguration(next.configuration)||CONFIG_KEYS.some(key=>next.configuration[key]!==configuration[key])||!/^\/play\/[0-9a-f]{32}\/index\.html$/.test(next.contentUrl)||next.sessionId===sessionId||next.contentUrl!==`/play/${next.sessionId}/index.html`)throw Error('La nueva autorización no coincide con el juego o la configuración.');
 if(remember)remember(slug,next);
 else {const {createSessionStore,browserStorage}=await import('/static/session-store.mjs');
  createSessionStore(browserStorage(),slug,()=>{throw Error('La entrega de eventos pertenece al adaptador Business')}).add(next)}
 try{storage.removeItem(requestKey)}catch{}return next.contentUrl;
}
