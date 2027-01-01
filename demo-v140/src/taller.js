const surfaces={
 A06:['Archivo de rieles','Une la tarjeta y el marcador para abrir la ruta.','Mover estantes'],
 ER05:['Taller de impresión','Combina las dos piezas del visor y estudia las placas.','Encender la mesa de luz'],
 ME01:['Oficina del puerto','Busca el croquis y el sello. Juntos revelan la ruta de las valijas.','Ir a las rampas'],
 ME02:['Teatro de papel','Monta el papel en el aro y coloca el difusor en la linterna.','Encender la linterna']
};
const designs={
 biblioteca:['map','ledger','ticket'],deposito:['door','key'],camarin:['blinds','calendar','roll'],ventana:['map','ledger','frame'],prensa:['film','chest'],
 caseta:['compass','map','roll'],embarque:['ledger','ticket','stamp'],bastidores:['mask','ticket','ring'],cabina:['film','calendar','roll']
};
const marks={
 map:'<path d="M10 22 36 12 65 22 90 12v65L65 87 36 77 10 87Z" fill="#f9e4ae"/><path d="M36 12v65M65 22v65" stroke="#ba8d58"/><path d="M20 62Q17 28 50 52T80 32" stroke="#9c4023" stroke-dasharray="4 6" stroke-width="4" fill="none"/><path d="m72 28 12 12m0-12L72 40" stroke="#a43724"/>',
 ledger:'<rect x="18" y="11" width="64" height="80" rx="5" fill="#e7c89c"/><rect x="18" y="6" width="64" height="78" rx="5" fill="#25605c"/><path d="M29 8V82" stroke="#c19959"/><path d="M35 20h39v28H35z" fill="#ffe6a8"/><path d="M42 30h25M46 38h16"/><path d="M56 63v28l6-6 6 6V63" fill="#bd523f"/>',
 door:'<path d="M20 89V30a30 26 0 0 1 60 0v59Z" fill="#9b5434"/><path d="M30 80V32a20 19 0 0 1 40 0v48Z" fill="#532f24"/><path d="M42 33h18M51 23v21" stroke="#efb654"/><path d="M6 89h88" stroke-width="7"/><circle cx="62" cy="56" r="5" fill="#ffdf6a"/>',
 ticket:'<path d="M7 24h86v17a9 9 0 0 0 0 18v17H7V59a9 9 0 0 0 0-18Z" fill="#f6b564"/><path d="M67 25v50" stroke-dasharray="3 5"/><path d="M17 37h38m-38 9h26" stroke="#ac4631"/><path d="M20 61h33" stroke-width="6"/>',
 key:'<g transform="rotate(35 50 50)"><path fill="#f9c25c" d="M43 40h13v29h14v13H56v10H43z"/><circle cx="50" cy="27" r="21" fill="#e4a543"/><circle cx="50" cy="27" r="10" fill="#6f3d24"/></g>',
 blinds:'<path d="M18 10h64v80H18z" fill="#674439"/>'+Array.from({length:6},(_,i)=>`<path d="M12 ${11+i*13}h76l-5 12H17Z" fill="#f4dfb3"/>`).join('')+'<path d="M76 15v66"/><circle cx="76" cy="82" r="6" fill="#ae4736"/>',
 calendar:'<rect x="14" y="17" width="72" height="68" rx="5" fill="#ffebc4"/><path d="M14 17h72v19H14z" fill="#ab4739"/><path d="M27 11v13m46-13v13" stroke-width="7"/><path d="M28 48h44M28 60h44M28 72h44" stroke-dasharray="4 8"/><circle cx="55" cy="61" r="10" fill="none" stroke="#a13225"/>',
 roll:'<path d="M12 23q-5-9 10-9h60q14 0 9 14l-17 55H12L27 25z" fill="#ffecbd"/><path d="M6 74h63q-2 11 7 12H14Q3 85 6 74Z" fill="#d69852"/><path d="M35 32h41M30 41h39M27 50h28" stroke="#98753d"/><circle cx="58" cy="61" r="10" fill="#bf4e35"/>',
 frame:'<path fill="#f1bc58" fill-rule="evenodd" d="M9 12H91V88H9ZM23 25V75H77V25Z"/><path d="M22 25h55v50H22z" fill="#91d3ca" opacity=".6"/><path d="M29 56l19-22m-12 32 25-29" stroke="#fff1ce"/>',
 film:'<path d="M17 9h66v82H17z" fill="#2e3639"/><path d="M28 18h44v26H28zm0 36h44v26H28z" fill="#f6c987"/><path d="M22 15v70m56-70v70" stroke="#faf1d6" stroke-width="4" stroke-dasharray="4 7"/><path d="M31 42 52 22 69 42M33 78l11-17 11 9 9-9 4 17" fill="#48554b"/>',
 chest:'<rect x="9" y="19" width="82" height="65" rx="9" fill="#a75033"/><path d="M9 47h82M22 20v63M77 20v63" stroke-width="6" stroke="#e3a340"/><rect x="40" y="39" width="20" height="20" rx="4" fill="#fee19c"/><circle cx="50" cy="48" r="3"/>',
 compass:'<circle cx="50" cy="50" r="41" fill="#e8b052"/><circle cx="50" cy="50" r="33" fill="#1c5355"/><path d="M50 21v58M21 50h58" stroke="#efd8a5"/><path d="m68 24-9 35-27 18 8-35z" fill="#fff0b6"/><path d="m68 24-9 35-19-17z" fill="#e56646"/>',
 stamp:'<ellipse cx="50" cy="78" rx="36" ry="13" fill="#b24534"/><ellipse cx="50" cy="69" rx="35" ry="15" fill="#f4ba57"/><path d="M34 68Q47 48 31 34C12 5 88 5 69 34Q53 48 66 68Z" fill="#3b574e"/><path d="M34 51h32" stroke="#ecb764" stroke-width="6"/>',
 mask:'<path d="M10 16Q50 37 90 16L84 54Q50 112 16 54Z" fill="#ffe7ae"/><path d="M24 36l20 7q-17 17-20-7m52 0-20 7q17 17 20-7M34 61q16 8 32 0Q50 87 34 61" fill="#813847"/>',
 ring:'<circle cx="50" cy="50" r="36" stroke="#572f21" fill="none" stroke-width="17"/><circle cx="50" cy="50" r="36" stroke="#e5a554" fill="none" stroke-width="12"/><path d="M29 22q19-14 40 0" stroke="#fff2bf" fill="none"/>'
};
function prop(key){
 return `<svg viewBox="0 0 100 100" aria-hidden="true" stroke="#522f22" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${marks[key]||marks.roll}</svg>`
}
const base=(a,extra='')=>`<div class="t-stage atelier-${a.id} ${extra}"><div aria-hidden="true" class="t-haze"></div>`;
export function prologue(a,b,e){
 return `<section class="t-intro">${base(a,'t-wide')}</div><div class="t-caption"><span class="eyebrow">${surfaces[a.id][0]}</span><h1>${e(a.title)}</h1><p>${e(a.tagline)}</p>${b('Entrar','mode','normal','primary full')}</div></section>`
}
const got=(s,o)=>s.inventory.acquired?.includes(o.id);
export function atelier(a,s,b,e){
 const recipe=a.recipes[0],parts=a.objects.filter(o=>recipe.inputs.includes(o.id));
 const count=parts.filter(o=>got(s,o)).length,ready=s.inventory.used.includes(recipe.id);
 const [label,hint,goal]=surfaces[a.id];
 return `<section class="t-hub">${base(a,'t-wide')}</div><span class="eyebrow">${label} · ${ready?'Piezas unidas':count+' de '+parts.length+' piezas'}</span><h1>${ready?goal:'¿Por dónde empezamos?'}</h1><p>${ready?'Ya puedes probar el mecanismo. Tu cuaderno guarda todas las pistas.':hint}</p>
 <div class="t-links">${a.scenes.map((r,i)=>{
  const seen=r.objects.filter(o=>s.seen.includes(o.evidenceId)).length,items=parts.filter(o=>o.sceneId===r.id);
  return b(`${prop(designs[r.id][0])}<span><strong>${e(r.title)}</strong><small>${seen}/${r.objects.length} pistas${items.length?got(s,items[0])?' · Pieza guardada':' · Hay una pieza':''}</small></span><span>›</span>`,'go',r.id,'t-place')
 }).join('')}</div>
 ${count===2&&!ready?b('Unir las piezas en la mochila','go','inventory','primary full'):''}${b(goal,'go','board',ready?'primary full':'quiet full')}</section>`
}
export function workshop(a,s,r,pins,objects,b,e,ev){
 const pieces=objects.filter(o=>o.collectible),selected=pins.find(p=>s.selectedEvidence===p.evidence),evidence=selected&&ev(selected.evidence),recipe=a.recipes[0];
 const actions=pins.map(p=>({...p,title:ev(p.evidence).title,seen:s.seen.includes(p.evidence)}));
 const inputs=pieces.map(o=>({title:o.title,action:'take',value:o.id,seen:got(s,o),requires:o.requires?.find(i=>!s.seen.includes(i))}));
 const all=actions.concat(inputs),left=all.filter(x=>!x.seen).length,ready=s.inventory.used.includes(recipe.id);
 const planRoom=a.id==='A06'&&r.id==='biblioteca',planOpen=s.inventory.states.plano==='abierto';
 const cabinet=planRoom?`<div class="mt-cabinet ${planOpen?'open':''}">${b(`<span class="cabinet-frame" aria-hidden="true"><span class="cabinet-inside"><span class="cabinet-map">${prop('roll')}</span><span class="cabinet-grid"></span></span><span class="cabinet-front"><span class="cabinet-handle"></span></span></span><span class="cabinet-name">${planOpen?'Plano desplegado':'Abrir el cajón'}</span>`,planOpen?'inspect':'object-state',planOpen?'plan-riel':'plano:abierto','cabinet-touch')}</div>`:'';
 const controls=all.map((x,k)=>{ 
  if(planRoom&&x.evidence==='plan-riel')return cabinet;
 
  const obj=designs[r.id][k],taken=x.action==='take'&&x.seen;
  if(taken)return `<span class="t-slot" aria-hidden="true">${prop(obj)}</span>`;
  const label=e(x.action==='take'?'Guardar '+x.title:x.title);
  const available=x.action==='take'&&!x.requires;
  return `<button type="button" class="t-prop ${x.seen?'t-seen':''} ${selected===pins[k]&&selected?'t-active':''} ${available?'t-ready':''}" data-action="${x.action}" data-value="${e(x.value)}" aria-label="${label}${x.seen?', revisado':''}" title="${label}">${prop(obj)}${!x.seen?'<i aria-hidden="true">✦</i>':''}</button>`
 }).join('');
 const pick=inputs.find(o=>!o.seen),next=a.scenes.find(room=>room.id!==r.id&&(room.objects.some(o=>!s.seen.includes(o.evidenceId))||a.objects.some(o=>room.id===o.sceneId&&o.collectible&&!got(s,o))));
 const route=ready?b(surfaces[a.id][2],'go','board','primary full'):recipe.inputs.every(k=>s.inventory.held.includes(k))?b('Unir en la mochila','go','inventory','primary full'):next?b('Ir a '+e(next.title)+' →','go',next.id,'quiet full'):'';
 return `<section class="t-room"><div class="t-chapter"><h1>${surfaces[a.id][0]}</h1><span>${actions.filter(x=>x.seen).length}/${actions.length} pistas</span></div>
 ${base(a)}<div class="t-desk ${planRoom?'t-desk-cabinet':''}">${controls}</div></div>
 <div class="t-reading" aria-live="polite">${evidence?`<strong>${e(evidence.title)}</strong><p>${e(evidence.summary)}</p><details><summary>Leer la pista completa</summary><p>${e(evidence.detail)}</p></details>`:`<strong>${left?'Toca los objetos sobre la mesa.':'Ya exploraste este lugar.'}</strong>`}
 ${pick?pick.requires?`<p>${pick.title===ev(pick.requires).title?'Revisa el croquis antes de guardarlo.':'Primero revisa «'+e(ev(pick.requires).title)+'».'}</p>`:b('Guardar en la mochila · '+e(pick.title),'take',pick.value,'primary full'):inputs.length?`<p>✓ ${e(inputs[0].title)} · ${ready?'Pieza utilizada':'En la mochila'}</p>`:''}</div>
 ${left&&!ready?'':route}
 <details class="t-index"><summary>Explorar por nombre</summary>${all.filter(x=>x.action!=='take'||!x.seen).map(x=>b(e(x.title)+(x.seen?' ✓':''),x.action,x.value,'quiet full')).join('')}</details>
 ${left&&!ready?route:''}${b('Mapa de salas','go','hub','quiet full')}</section>`
}
