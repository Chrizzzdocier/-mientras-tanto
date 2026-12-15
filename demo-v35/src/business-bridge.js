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
