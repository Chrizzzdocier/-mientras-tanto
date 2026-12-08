import {CATEGORIES,compatible,spin} from '../catalog.js';
export const CATEGORY_LABELS={
 misterio:'Misterios',escape:'Escape rooms',microescape:'Microescapes',citas:'Primeras citas',
 parejas:'Parejas',camaraderia:'Camaradería',verdad_reto:'Verdad o reto',dilemas:'Dilemas',
 familia:'Familia',clasicos:'Clásicos'
};
const families=[
 ['misterio','Investiga','Interpreta pruebas y reconstruye lo ocurrido.',['misterio']],
 ['escape','Escapa','Manipula objetos, prueba rutas y explora a tu ritmo.',['escape','microescape']],
 ['social','Comparte','Una ronda y un solo teléfono alrededor de la mesa.',['citas','parejas','camaraderia','verdad_reto','dilemas','familia']],
 ['classic','Juega','Juegos clásicos de sobremesa.',['clasicos']]
];
const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const select=(filters,name,label,options)=>`<label class="catalog-field"><span>${h(label)}</span><select data-filter="${name}">${options.map(([v,t])=>`<option value="${h(v)}"${String(filters[name])===String(v)?' selected':''}>${h(t)}</option>`).join('')}</select></label>`;
const action=(type,label,value='',classNames='quiet')=>`<button type="button" class="${classNames}" data-action="${type}" data-value="${h(value)}">${label}</button>`;
export function defaultCatalogFilters(){return {categories:[],players:2,maxMinutes:30,age:10,confidence:1,difficulty:''};}
export function updateCatalogFilter(filters,target){
 const name=target?.dataset?.filter;if(!name||!Object.hasOwn(filters,name))return false;
 if(name==='categories'){
  const value=target.value;if(!CATEGORIES.includes(value))return false;
  const next=new Set(filters.categories);if(target.checked)next.add(value);else next.delete(value);
  filters.categories=CATEGORIES.filter(key=>next.has(key));return true;
 }
 const numberRanges={players:[1,8],maxMinutes:[1,30],age:[6,18],confidence:[1,3]};
 if(Object.hasOwn(numberRanges,name)){
  const v=Number(target.value),[min,max]=numberRanges[name];if(!Number.isInteger(v)||v<min||v>max)return false;
  filters[name]=v;return true;
 }
 if(name==='difficulty'&&['','casual','normal','expert'].includes(target.value)){filters.difficulty=target.value;return true;}
 return false;
}
export const rouletteProposal=(catalog,filters,previousId=null,random=Math.random)=>spin(catalog,filters,random,{previousId});
function categoriesView(catalog,filters){
 const categories=CATEGORIES.filter(k=>catalog.adventures.some(x=>x.category===k&&x.playable));
 return `<fieldset class="catalog-categories"><legend>Categorías</legend><p class="catalog-help">Puedes marcar varias. Sin marcas se muestran todas las categorías compatibles.</p><div class="catalog-chips">${categories.map(v=>`<label><input type="checkbox" data-filter="categories" value="${h(v)}"${filters.categories.includes(v)?' checked':''}><span>${h(CATEGORY_LABELS[v])}</span></label>`).join('')}</div></fieldset>`;
}
function filtersView(catalog,filters){
 return `<section class="card catalog-options" aria-labelledby="catalog-options-heading"><div class="eyebrow">Ajusta la mesa</div><h2 id="catalog-options-heading">¿Quién juega?</h2><div class="catalog-field-grid">
 ${select(filters,'players','Personas',Array.from({length:8},(_,i)=>[i+1,i+1]))}
 ${select(filters,'maxMinutes','Tiempo disponible',[[3,'3 minutos'],[5,'5 minutos'],[10,'10 minutos'],[12,'12 minutos'],[15,'15 minutos'],[30,'30 minutos']])}
 ${select(filters,'age','Edad de la persona menor',[[6,'6–9 años'],[10,'10–12 años'],[13,'13–17 años'],[18,'Solo personas adultas']])}
 ${select(filters,'confidence','Confianza en juegos sociales',[[1,'Ligera'],[2,'Con confianza'],[3,'Mucha confianza']])}
 ${select(filters,'difficulty','Dificultad de acertijos',[['','Cualquiera'],['casual','Casual'],['normal','Normal'],['expert','Experto']])}
 </div><p class="catalog-help">Si no conocen el grupo, elijan confianza ligera. El tiempo es orientativo. La dificultad no afecta a los juegos sociales.</p>${categoriesView(catalog,filters)}</section>`;
}
function entry(x,activeId){
 const badge=CATEGORY_LABELS[x.category]||x.category;
 return action('case',`<small class="catalog-pill">${h(badge)}</small><strong>${h(x.title)}</strong><span>${h(x.description||x.status)}</span><small class="catalog-meta">${h(x.players.min)}–${h(x.players.max)} personas · ${h(x.duration.min)}–${h(x.duration.max)} min</small>`,x.id,`catalog-tile${x.id===activeId?' catalog-selected':''}`);
}
function roulette(matches,proposal){
 const selected=matches.find(x=>x.id===proposal?.id);
 const prize=selected?`<div id="catalog-proposal" class="catalog-proposal" role="status" aria-atomic="true" tabindex="-1"><small>LA RULETA PROPONE</small><h3>${h(selected.title)}</h3><p>${h(CATEGORY_LABELS[selected.category])} · ${h(selected.duration.min)}–${h(selected.duration.max)} min</p><div class="catalog-actions">${action('roulette-accept','Abrir este juego',selected.id,'primary')}${action('roulette-cancel','Cancelar')}</div></div>`:'';
 const wheel=`<figure class="catalog-wheel-figure" aria-hidden="true"><span class="catalog-wheel-pointer"></span><span class="catalog-wheel${selected?' catalog-wheel-spins':''}"><b>✦</b></span></figure>`;
 return `<section class="catalog-roulette card" aria-labelledby="roulette-title">${wheel}<div><div class="eyebrow">Deja que la mesa decida</div><h2 id="roulette-title">Ruleta de sobremesa</h2><p class="catalog-help">Solo gira entre las opciones que cumplen tus filtros. Tú decides si abres el juego.</p>${matches.length?action('roulette',selected?'Girar otra vez':'Girar ruleta','','primary'):'<button type="button" disabled>Girar ruleta</button>'}</div>${prize}</section>`;
}
export function renderCatalog(catalog,filters=defaultCatalogFilters(),{protectedMode=false,proposal=null,activeId=null}={}){
 if(protectedMode){
  return `<section class="card"><h1>Partida autorizada</h1><p>Regresa al inicio de esta partida. Para elegir otro juego, vuelve al catálogo del restaurante mediante su QR.</p>${action('go','Volver a la partida','home','primary')}</section>`;
 }
 const matches=compatible(catalog,filters);
 return `<div class="catalog-v34"><header class="catalog-intro"><span class="eyebrow">Un momento para jugar</span><h1>Aventuras para la mesa</h1><p>Un misterio, una escapada breve o algo que ponga a hablar a toda la mesa. Elige tú o prueba con la ruleta.</p></header>
 ${filtersView(catalog,filters)}${roulette(matches,proposal)}
 <p class="catalog-count" role="status">${matches.length===1?'1 juego compatible':`${matches.length} juegos compatibles`}</p>
 ${matches.length?families.map(([id,title,desc,groups])=>{
  const entries=matches.filter(x=>groups.includes(x.category));if(!entries.length)return '';
  return `<section class="catalog-family catalog-family-${id}" aria-labelledby="family-${id}"><h2 id="family-${id}">${h(title)}</h2><p>${h(desc)}</p><div class="catalog-deck">${entries.map(x=>entry(x,activeId)).join('')}</div></section>`;
 }).join(''):'<p class="card">No hay juegos para esta combinación. Cambia, si quieres, la cantidad de personas, el tiempo o las categorías. Los filtros no se amplían automáticamente.</p>'}
 </div>`;
}
