import {activeLayers} from '../modes/layers.js';
const directions=['arriba','derecha','abajo','izquierda'];
export function layerOrientation(layer,state){
 const {rotation,flipped}=state;
 if(!layer.appearance)return `${rotation*90}° · ${flipped?'reflejada':'sin reflejo'}`;
 const {initialSide,sideMark}=layer.appearance;
 return `Pico: ${directions[rotation]}. ${sideMark}: ${directions[(rotation+(flipped?(4-initialSide)%4:initialSide))%4]}.`;
}
export function renderLayerView(story,state,button,escape){
 const config=story.escape,active=activeLayers(config,state.mode),ready=state.layers.installed,p=story.presentation||{};
 const installObject=story.objects.find(o=>o.id===config.installObject)?.title||'protección';
 const install=button(escape(ready?(p.installedLabel||'Pieza instalada ✓'):(p.installLabel||`Instalar ${installObject.toLowerCase()}`)),'install-table','','quiet');
 const panel=(layer,orientation,label)=>`<figure class="layer-example"><div class="layer-sheet layer-illustration" aria-hidden="true" data-turn="${orientation.rotation*90}" data-mirror="${orientation.flipped?-1:1}"><img src="${escape(layer.asset)}" alt=""></div><figcaption><b>${label}</b><small>${escape(layerOrientation(layer,orientation))}</small></figcaption></figure>`;
 const renderLayer=(id)=>{
  const l=config.layers.find(x=>x.id===id),s=state.layers.layers[id];
  const original=`<div class="layer-sheet" aria-hidden="true" data-turn="${s.rotation*90}" data-mirror="${s.flipped?-1:1}"><span>${escape(l.mark)}</span></div>`;
  const previews=l.asset?`<div class="layer-examples">${panel(l,s,'Placa actual')}${panel(l,l.target,'Contorno objetivo')}</div>`:'';
  const prefix=l.asset?'':original;
  return `<section class="layer-card${l.asset?' layer-art-card':''}">${prefix}<div><h2>${escape(l.title)} ${s.verified?'✓':''}</h2>${previews}<p>${l.asset?'':escape(layerOrientation(l,s))+' · '}${s.verified?'registrada':'por comprobar'}</p><div class="layer-tools">${button('Girar 90°','layer-action',`${id}:rotate`,'quiet')}${button('Reflejar','layer-action',`${id}:flip`,'quiet')}${button('Restablecer','layer-action',`${id}:reset`,'quiet')}${button('Registrar','layer-action',`${id}:verify`,'primary')}</div></div></section>`;
 };
 return `<div class="intro"><span class="eyebrow">${escape(p.eyebrow||'MECANISMO · MESA DE LUZ')}</span><h1>${escape(p.label||'Reconstruye la matriz')}</h1><p>${escape(p.goal||'Instala la protección, ajusta las capas y comprueba sus muescas. La guía sigue disponible en el cuaderno.')}</p>${p.description?`<p>${escape(p.description)}</p>`:''}</div>${ready?'':`<div class="board-tools">${install}</div>`}<div class="light-table ${ready?'ready':''}" aria-label="${escape(p.label||'Mesa de luz con capas de impresión')}"><div class="table-glow" aria-hidden="true"></div>${ready||!config.layers.some(l=>l.asset)?active.map(renderLayer).join(''):`<p class="prompt">${escape(config.messages?.installNeeded||'Prepara la pieza de instalación en la mochila.')}</p>`}</div><div class="board-tools">${ready?install:''}${button('Deshacer ajuste','undo-layer','','quiet')}${button('Cuaderno','go','notes','quiet')}</div>${button(escape(p.solveLabel||'Probar prensa'),'solve','','primary full')}`;
}
