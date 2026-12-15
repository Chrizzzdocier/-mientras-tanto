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
 if(adventure.contentVersion!==context.version)throw Error('Authorized release differs from catalog content version');
 return {...catalog,adventures:[adventure]};
}
export async function connectBusiness(pathname=window.location.pathname){
 if(!protectedSession(pathname))return null;
 const adapter=await import('/static/engine-adapter.js');
 return adapter.connectBusinessSession();
}
// A replay is a fresh Business session. Find the QR slug only in Business's own
// local session record for this exact protected session; the server remains authoritative.
export function restaurantSlug(storage,sessionId){
 try{for(let i=0;i<storage.length;i++){
  const key=storage.key(i),match=/^mt-business-v3:([a-z0-9-]+):s:([0-9a-f]{32})$/.exec(key||'');
  if(match?.[2]===sessionId&&JSON.parse(storage.getItem(key))?.sessionId===sessionId)return match[1];
 }}catch{}return null;
}
export async function authorizeReplay({storage=window.localStorage,sessionId,gameId,version,fetcher=fetch,remember}={}){
 const slug=restaurantSlug(storage,sessionId);if(!slug)throw Error('Vuelve a escanear el QR para autorizar otra partida.');
 const response=await fetcher('/api/public/'+slug+'/sessions',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({gameId})});
 if(!response.ok)throw Error('Business no autorizó otra partida. Revisa el acceso o vuelve a escanear el QR.');
 const next=await response.json();
 if(next.gameId!==gameId||next.version!==version||!/^\/play\/[0-9a-f]{32}\/index\.html$/.test(next.contentUrl)||next.sessionId===sessionId)throw Error('La nueva autorización no coincide con el juego.');
 if(remember)remember(slug,next);
 else {const {createSessionStore,browserStorage}=await import('/static/session-store.mjs');
  createSessionStore(browserStorage(),slug,()=>{throw Error('La entrega de eventos pertenece al adaptador Business')}).add(next)}
 return next.contentUrl;
}
