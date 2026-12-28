import {activeLayers} from '../modes/layers.js';
const direction=['arriba','derecha','abajo','izquierda'];
function describe(layer,rotation,flipped){
 const side=layer.appearance?.initialSide;
 return 'Pico hacia '+direction[rotation]+(Number.isInteger(side)?'; '+layer.appearance.sideMark+' hacia '+direction[((flipped?(4-side)%4:side)+rotation)%4]:'');
}
function shadowPair(l,s,escape){
 if(!l.asset)return `<div class="layer-sheet" aria-hidden="true" data-turn="${s.rotation*90}" data-mirror="${s.flipped?-1:1}"><span>${escape(l.mark)}</span></div>`;
 const image=(rotation,flipped)=>`<img src="${escape(l.asset)}" alt="" class="shadow-shape turn-${rotation} ${flipped?'mirror':''}">`;
 return `<div class="shadow-pair"><figure><figcaption>Tu placa</figcaption><div class="shadow-window">${image(s.rotation,s.flipped)}</div><small>${escape(describe(l,s.rotation,s.flipped))}</small></figure><figure><figcaption>Contorno objetivo</figcaption><div class="shadow-window shadow-target">${image(l.target.rotation,l.target.flipped)}</div><small>${escape(describe(l,l.target.rotation,l.target.flipped))}</small></figure></div>`;
}
export function renderLayerView(story,state,button,escape){
 const config=story.escape,active=activeLayers(config,state.mode),ready=state.layers.installed;
 return `<div class="intro"><span class="eyebrow">${escape(story.presentation?.label||'Mesa de luz')}</span><h1>${escape(story.presentation?.goal||'Reconstruye la matriz')}</h1><p>${escape(story.presentation?.description||'Ajusta una capa por vez y comprueba su muesca. Consulta el cuaderno.')}</p></div><div class="light-table ${ready?'ready':''}" aria-label="Mecanismo de capas"><div class="table-glow" aria-hidden="true"></div>${active.map(id=>{const l=config.layers.find(x=>x.id===id),s=state.layers.layers[id];return `<section class="layer-card ${l.asset?'shadow-card':''}">${shadowPair(l,s,escape)}<div><h2>${escape(l.title)} ${s.verified?'✓':''}</h2><p>${s.rotation*90}° · ${s.flipped?'reflejada':'sin reflejo'} · ${s.verified?'registrada':'por comprobar'}</p><div class="layer-tools">${button('Girar 90°','layer-action',`${id}:rotate`,'quiet')}${button('Reflejar','layer-action',`${id}:flip`,'quiet')}${button('Restablecer','layer-action',`${id}:reset`,'quiet')}${button('Registrar','layer-action',`${id}:verify`,'primary')}</div></div></section>`}).join('')}</div><div class="board-tools">${button(ready?'Mecanismo instalado ✓':'Instalar mecanismo','install-table','','quiet')}${button('Deshacer ajuste','undo-layer','','quiet')}${button('Cuaderno','go','notes','quiet')}</div>${button('Comprobar mecanismo','solve','','primary full')}`;
}
