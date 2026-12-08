// Reusable light-table mechanism. Every target and prerequisite comes from content.
export function startLayers(config){return {installed:false,layers:Object.fromEntries(config.layers.map(l=>[l.id,{rotation:0,flipped:false,verified:false}])),history:[]};}
export function activeLayers(config,mode){return config.variants[mode].layers;}
export function installTable(config,session){
 if(!session.inventory.held.includes(config.installObject))return {ok:false,reason:config.messages?.installNeeded||'Combina las piezas de la persiana y móntala en la ventana.'};
 session.layers.installed=true;return {ok:true,reason:config.messages?.installed||'Persiana instalada. La mesa de luz ya no deslumbra.'};
}
export function changeLayer(config,session,id,action){
 if(!session.layers?.installed)return {ok:false,reason:config.messages?.blockedLayer||'Primero protege la ventana con la persiana.'};
 if(!activeLayers(config,session.mode).includes(id))return {ok:false,reason:'Esta capa no corresponde a la versión elegida.'};
 const layer=session.layers.layers[id];if(!layer)return {ok:false,reason:'Capa desconocida.'};
 if(action==='verify'){
  const target=config.layers.find(l=>l.id===id).target;
  if(layer.rotation!==target.rotation||layer.flipped!==target.flipped)return {ok:false,reason:'Las muescas y el registro aún no coinciden. Puedes probar otra orientación.'};
  layer.verified=true;return {ok:true,reason:'Capa registrada. Su muesca queda alineada.'};
 }
 if(!['rotate','flip','reset'].includes(action))return {ok:false,reason:'Acción no válida.'};
 session.layers.history.push({id,previous:{...layer}});if(session.layers.history.length>30)session.layers.history.shift();
 if(action==='rotate')layer.rotation=(layer.rotation+1)%4;
 if(action==='flip')layer.flipped=!layer.flipped;
 if(action==='reset'){layer.rotation=0;layer.flipped=false;}
 layer.verified=false;return {ok:true,reason:'Capa ajustada. Comprueba sus marcas antes de registrarla.'};
}
export function undoLayer(session){const prior=session.layers?.history.pop();if(!prior)return {ok:false,reason:'No hay un ajuste anterior.'};session.layers.layers[prior.id]=prior.previous;return {ok:true,reason:'Último ajuste recuperado.'};}
export function layersComplete(config,session){return !!session.layers?.installed && activeLayers(config,session.mode).every(id=>session.layers.layers[id]?.verified);}
