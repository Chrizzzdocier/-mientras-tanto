// Estados separados para turnos privados, deducción, memoria y tablero.
export const fiesta=id=>/^P(?:1[0-9]|2[0-2])$/.test(id)||id==='B06';
const range=n=>Array.from({length:n},(_,i)=>i);
const shuffled=items=>{const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[j],a[i]]=[a[i],a[j]]}return a};
const int=(i,n)=>Number.isInteger(i)&&i>=0&&i<n;
const distinct=(a,n)=>Array.isArray(a)&&new Set(a).size===a.length&&a.every(i=>int(i,n));
export const privateCard=s=>['P08','P10','P11','P12'].includes(s?.id);
export function cover(s){
 if(!privateCard(s)||s.status==='finished')return;
 {s.phase=0;delete s.choice;delete s.guess;delete s.silent;delete s.twist}
}
export function freezeExtra(s){
 const copy={...s};cover(copy);delete copy.choice;delete copy.guess;
 
 return copy
}
// Keep a deck per game, independent from session checkpoints. Never store answers.
export function deal(mode,storage,prior){
 const key='mt:baraja:130:'+mode.id,all=mode.cardIds,n=mode.roundLength;
 let last,old=prior?.queue||[];
 try{last=JSON.parse(storage.getItem(key))}catch{}
 const clean=ids=>Array.isArray(ids)?[...new Set(ids.filter(id=>all.includes(id)))]:[];
 const history=clean(last?.history||old),recent=history.slice(-n);
 let bag=clean(last?.bag??all.filter(x=>!history.includes(x)));
 // New cards enter a partially used bag without discarding previously seen cards.
 if(last)bag=shuffled([...bag,...all.filter(x=>!history.includes(x)&&!bag.includes(x))]);
 if(!last)bag=shuffled(bag);
 if(mode.id==='P10'&&!history.length)bag=[all[0],...bag.filter(x=>x!==all[0])];
 const q=bag.splice(0,n);
 if(q.length<n){
  const pool=shuffled(all.filter(i=>!q.includes(i)));
  bag=[...pool.filter(i=>!recent.includes(i)),...pool.filter(i=>recent.includes(i))];
  q.push(...bag.splice(0,n-q.length))
 }
 try{storage.setItem(key,JSON.stringify({history:[...history.filter(x=>!q.includes(x)),...q],bag}))}catch{}
 return q
}
const nextTo=(a,b,w)=>Math.abs(a%w-b%w)+Math.abs(Math.floor(a/w)-Math.floor(b/w))===1;
const beside=(s,p)=>s.path.filter(n=>nextTo(n,p,s.w));
function route(s,level){
 const w=level+3,goal=[7,12,18][level];
 function search(path){
  if(path.length===goal)return path;
  for(const i of shuffled(range(w*w).filter(i=>nextTo(i,path.at(-1),w)&&!path.includes(i)))){
   const a=search([...path,i]);if(a)return a
  }
 }
 const path=search([Math.floor(Math.random()*w*w)]);
 return Object.assign(s,{level,w,path,walk:[path[0]],hint:-1,ready:false})
}
function possible(s,walk){
 if(walk.at(-1)===s.path.at(-1))return walk.length===s.path.length?walk:null;
 for(const i of beside(s,walk.at(-1)))if(!walk.includes(i)){
  const win=possible(s,[...walk,i]);if(win)return win
 }
}
export function hintRoute(s){
 for(let n=s.walk.length;n>0;n--){
  const win=possible(s,s.walk.slice(0,n));if(win)return {keep:n,cell:win[n]}
 }
}
function resetCard(s){
 Object.assign(s,{phase:0,order:[],hints:0,answer:-1,layout:shuffled([0,1,2])});
 delete s.choice;delete s.guess;delete s.silent;delete s.twist;
 if(s.id==='P17')s.layout=shuffled(range(6));
 if(s.id==='P18'){
  s.layout=shuffled(range(s.data[s.step][0].length));
  if(s.layout.map(i=>s.data[s.step][0][i]).join('')===s.data[s.step][0])s.layout.push(s.layout.shift())
 }
 return s
}
export function startExtra(s,mode,queue){
 if(s.id==='B06')return route({...s,guides:0},0);
 return resetCard({...s,queue,step:0,score:0,skipped:0,votes:[],pass:false,data:queue.map(k=>mode.cards[mode.cardIds.indexOf(k)])})
}
export function validateExtra(s,mode){
 if(s.id==='B06'){
  if(!int(s.level,3)||s.w!==s.level+3||!distinct(s.path,s.w*s.w)||s.path.length!==[7,12,18][s.level]||!distinct(s.walk,s.w*s.w)||s.walk[0]!==s.path[0]||s.walk.some(i=>!s.path.includes(i)))return false;
  return [s.path,s.walk].every(a=>a.every((i,k)=>!k||nextTo(a[k-1],i,s.w)))&&s.ready===(s.walk.length===s.path.length&&s.walk.at(-1)===s.path.at(-1))&&(s.status==='finished')===(s.ready&&s.level===2)
 }
 if(!mode||!int(s.step,10)||!Array.isArray(s.queue)||new Set(s.queue).size!==10||s.queue.length!==10||!s.queue.every(k=>mode.cardIds.includes(k))||!int(s.score,31)||!int(s.skipped,11)||!int(s.hints,3)||!int(s.phase,4)||!Array.isArray(s.data)||s.data.length!==10||s.queue.some((k,i)=>JSON.stringify(s.data[i])!==JSON.stringify(mode.cards[mode.cardIds.indexOf(k)])))return false;
 const n=s.id==='P17'?6:s.id==='P18'?s.data[s.step][0].length:3;
 return distinct(s.layout,n)&&s.layout.length===n&&distinct(s.order,n)&&(!privateCard(s)||s.phase===0||s.status==='finished')
}
function advance(s,points=0,skip=false){
 s.score+=points;if(skip)s.skipped++;
 if(s.step===9){s.status='finished';s.phase=0;delete s.choice;delete s.guess;delete s.silent;delete s.twist}
 else{s.step++;s.turn=(s.turn+1)%s.players;resetCard(s)}
 return true
}
function stepRoute(s,op,v){
 if(s.ready){if(op!=='level'||s.level>=2)return false;route(s,s.level+1);return true}
 if(op==='guide'){const h=hintRoute(s);if(!h)return false;s.walk.length=h.keep;s.hint=h.cell;s.guides++;return true}
 if(op==='back'&&s.walk.length>1){s.walk.pop();s.hint=-1;return true}
 if(op!=='walk'||!beside(s,s.walk.at(-1)).includes(v)||s.walk.includes(v)||(v===s.path.at(-1)&&s.walk.length!==s.path.length-1))return false;
 s.walk.push(v);s.moves++;s.hint=-1;
 if(s.walk.length===s.path.length){s.ready=true;if(s.level===2)s.status='finished'}
 return true
}
export function moveExtra(s,op,v){
 if(s.id==='B06')return stepRoute(s,op,v);
 const {id,phase:p}=s;
 if(op==='pass'&&p!==3)return advance(s,0,true);
 if(['P10','P11'].includes(id)){
  if(!p&&op==='secret'){s.phase=1;return true}
  if(p===1&&op==='silent'&&id==='P10'){s.silent=!s.silent;return true}
  if(p===1&&op==='twist'&&id==='P11'){s.twist=true;return true}
  if(p===1&&op==='hide'){s.phase=2;return true}
  if(p===2&&op==='secret'){s.phase=1;return true}
  if(p&&(op==='hit'||op==='miss'))return advance(s,Number(op==='hit'))
 }else if(id==='P12'){
  if(!p&&op==='pick'&&int(v,3)){s.choice=v;s.phase=1;return true}
  if(p===1&&op==='handoff'){s.phase=2;return true}
  if(p===2&&op==='guess'&&int(v,3)){s.guess=v;s.phase=3;return true}
  if(p===3&&op==='next')return advance(s,Number(s.choice===s.guess))
 }else if(id==='P13'){
  if(!p&&op==='side'&&int(v,2)){s.phase=v+1;return true}
  if(p&&op==='done')return advance(s)
 }else if(id==='P20'){
  if(p===3&&op==='next')return advance(s,Number(s.answer===0));
  if(p)return false;
  if(op==='undo'&&s.order.length){s.order.pop();return true}
  if(op==='order'&&int(v,3)&&!s.order.includes(v)){s.order.push(v);return true}
  if(op==='check'&&s.order.length===3){s.answer=s.order.every((i,j)=>i===j)?0:1;s.phase=3;return true}
 }else if(id==='P18'){
  if(p===3&&op==='next')return advance(s,Number(s.answer===0));
  if(p)return false;
  const word=s.data[s.step][0];
  if(op==='undo'&&s.order.length){s.order.pop();return true}
  if(op==='reveal'){s.phase=3;s.answer=1;return true}
  if(op!=='letter'||!int(v,word.length)||s.order.includes(v))return false;
  s.order.push(v);if(s.order.map(i=>word[i]).join('')===word){s.phase=3;s.answer=0}
  return true
 }else{
  if(id==='P14'&&op==='clue'&&!p&&s.hints<2){s.hints++;return true}
  if(id==='P17'&&!p&&op==='hide'){s.phase=1;return true}
  if(op==='answer'&&p===(id==='P17'?1:0)&&int(v,3)){s.answer=v;s.phase=3;return true}
  if(op==='next'&&p===3)return advance(s,s.answer===0?(id==='P14'?3-s.hints:1):0);
 }
 return false
}
const atlasSprite=(i,name,kind)=>'<span class="fx-pic fx-'+kind+' fx-'+kind+'-'+i+'" role="img" aria-label="'+name+'"></span>';
const travelAlt=['Torre alta de hierro con cuatro patas','Palacio blanco con cúpula y cuatro minaretes','Anfiteatro ovalado de piedra con arcos','Pirámides lisas de piedra en el desierto','Torre cilíndrica inclinada con columnas','Muralla de piedra con torres sobre montañas','Pirámide escalonada con escalinata central','Torre con un reloj de gran tamaño','Edificio junto al agua con cubiertas como velas','Mujer de cobre con antorcha y corona','Ruinas de piedra en montañas verdes','Estatua sobre un cerro con brazos extendidos','Tortillas dobladas con carne y cilantro','Bocados de arroz envueltos con pescado','Masa redonda con tomate, queso y hojas verdes','Bollo dorado laminado con forma de media luna','Sartén de arroz amarillo con mariscos','Brochetas de carne con pan y salsa','Empanaditas triangulares doradas','Arroz con verduras y un huevo encima','Sopa de fideos con hierbas y carne','Dulces cuadrados con capas de masa y nueces','Panecillos redondos dorados','Pescado con cebolla y cítricos en un tazón'];
const sprite=(i,name)=>`<span class="fx-pic fx-s${i}" role="img" aria-label="${name}"></span>`;
function walkView(s,b){
 const here=s.walk.at(-1),goal=s.path.at(-1),hint=s.hint;
 const enabled=beside(s,here).filter(i=>!s.walk.includes(i)&&(i!==goal||s.walk.length+1===s.path.length));
 const html=range(s.w*s.w).map(i=>{
  if(!s.path.includes(i))return '<i aria-hidden="true"></i>';
  const live=enabled.includes(i),j=s.walk.indexOf(i);
  const symbol=here===i?'<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M5 14h21v9a9 8 0 0 1-9 8h-3a9 8 0 0 1-9-8zM26 16c9-2 9 9 0 8M10 10Q6 7 10 3m6 7q-4-3 0-7m6 7q-4-3 0-7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>':i===goal?'Fin':j>=0?j+1:live?'✦':'';
  const name=here===i?'Café':i===goal?'Fin del recorrido':j>=0?'Visitada '+(j+1):'Mesa';
  return b('walk',symbol,i,'fx-cell'+(here===i?' here':i===goal?' goal':j>=0?' done':live?' live':'')+(i===hint?' hint':''),`aria-label="${name}, fila ${1+Math.floor(i/s.w)}, columna ${1+i%s.w}${i===hint?', pista':''}" ${live?'':'disabled'}`)
 }).join('');
 return `<section class="fx"><span class="fx-meta">Recorrido ${s.level+1} de 3 · ${s.walk.length}/${s.path.length}</span><h1>${s.ready?'¡Servicio completo!':hint>=0?'Sigue la mesa marcada':enabled.length?'De mesa en mesa':'Aquí se acaba el camino'}</h1><p>${s.ready?'La taza llegó sin dejar mesas pendientes.':hint>=0?'Si te habías atorado, ya regresaste al último cruce con salida.':enabled.length?'Avanza en línea recta una casilla por toque. Visita todas las mesas una vez y llega al fin.':'Retrocede o pide una pista para volver a una ruta posible.'}</p><div class="fx-walk w${s.w}">${html}</div>${s.ready?b('level','Siguiente recorrido','','primary full'):`<div class="fx-row">${b('back','Deshacer','','quiet',s.walk.length===1?'disabled':'')}${b('guide','Dame una pista')}</div>`}</section>`
}
export function viewExtra(s,mode,b,safe){
 const {id,phase:p}=s,main=(op,l,v='')=>b(op,l,v,'primary full'),pic=i=>id==='P10'&&i>=30?atlasSprite(i-30,safe(c),'sound-new'):sprite(i,safe(mode.names?.[i]||(id==='P10'?c:'Dibujo')));
 if(s.status==='finished'){
  const n=10-s.skipped,m=id==='P14'?3*n:n;
  const perfect=m>0&&s.score===m;
  const [title,detail]=id==='B06'?['¡Llegó el café!',`Tres recorridos completos · ${s.moves} movimientos · ${s.guides} ayudas`]:id==='P13'?[n?'¡Se animaron!':'Hasta la próxima',`${n} de 10 turnos completados.`]:[perfect?({P10:'¡Qué buenos imitadores!',P11:'¡Esa actuación merece aplausos!',P12:'¡Se leen la mente!',P14:'¡Vuelta al mundo sin ayuda!',P16:'¡Ni un detalle se les escapó!',P17:'¡Memoria de elefante!'}[id]||'¡Diez de diez!'):s.score?'¡Ronda completa!':'¿Otra oportunidad?',(m?s.score+' de '+m:'Sin cartas completadas')+(m?(id==='P14'?' puntos.':id==='P12'?' coincidencias.':['P10','P11'].includes(id)?' adivinadas.':' aciertos.'):'')];
  return `<section class="mesa-end fx"><img class="fx-icon" src="./assets/icons/illustrated-${id}.svg" alt=""><h1>${title}</h1><p>${detail}</p>${main('again','Otra partida')}</section>`
 }
 if(id==='B06')return walkView(s,b);
 const c=s.data[s.step],index=mode.cardIds.indexOf(s.queue[s.step]),turn=s.turn+1,other=turn%s.players+1;
 const next=main('next',s.step===9?'Ver resultado':'Siguiente'),pass=b('pass','Cambiar carta','','quiet fx-pass');
 let title='',body='',buttons='';
 if(['P10','P11'].includes(id)){
  const sound=id==='P10';
  title=!p?'Solo tú puedes mirar':p===2?'¿Lo adivinaron?':sound?safe(c):safe(c[0]);
  body=!p?`<div class="fx-cover"><img src="./assets/icons/illustrated-${id}.svg" alt=""></div><p>${sound?'Haz el sonido del dibujo sin decir su nombre.':'Haz la escena con gestos, sin hablar.'} El resto de la mesa adivina.</p>`:p===2?'<p>La carta está oculta. Ahora sí, mira a tu público.</p>':sound?`<div class="fx-drawing">${pic(index)}</div><p>${s.silent?'Imita con gestos sin hablar.':'Imita el sonido sin decir qué es.'}</p>`:`${s.twist?`<p class="twist">${safe(c[1])}</p>`:''}`;
  buttons=!p?main('secret','Ver mi carta'):`${p===1?(sound?b('silent',s.silent?'Usar sonidos':'Prefiero hacerlo en silencio'):s.twist?'':b('twist','Añadir un giro'))+b('hide','Ocultar carta'):b('secret','Volver a mirar')}<div class="fx-row">${main('hit','Sí, acertaron')}${b('miss','No salió')}</div>`;
 }else if(id==='P12'){
  title=p===1?'Pasa el celular':p===2?'¿Qué eligió la persona '+turn+'?':p===3?(s.choice===s.guess?'¡Le atinaste!':'La respuesta era…'):safe(c[0]);
  body=p===1?`<p>Le toca adivinar a la persona ${other}.</p>`:p===2?`<p>${safe(c[0])}</p>`:p===3?`<strong class="fx-clue">${safe(c[1+s.choice])}</strong>${s.choice===s.guess?'':`<p>Tu apuesta fue «${safe(c[1+s.guess])}».</p>`}`:'<p>Elige sin que te vean.</p>';
  buttons=p===1?main('handoff','Ya tengo el celular'):p===3?next:[0,1,2].map(j=>b(p?'guess':'pick',safe(c[1+j]),j)).join('')
 }else if(id==='P13'){
  title=p?safe(c[p-1]):'¿Verdad o reto?';
  body=p?'':`<p>Elige antes de ver qué te tocó.</p>`;
  buttons=(p?main('done','Listo'):`<div class="fx-row">${main('side','Verdad',0)}${b('side','Reto',1,'quiet full fx-dare')}</div>`)+pass
 }else if(id==='P20'){
  title=safe(c[0]);
  body='<div class="fx-sequence">'+s.order.map((i,j)=>'<p><b>'+(j+1)+'</b> '+safe(c[i+1])+'</p>').join('')+'</div>';
  if(p===3)body+='<div class="fx-feedback '+(s.answer===0?'ok':'')+'"><strong>'+(s.answer===0?'¡En el orden correcto!':'Este es el orden correcto')+'</strong><p>'+safe(c[4])+'</p></div>';
  buttons=p===3?next:s.layout.map(i=>b('order',safe(c[i+1]),i,'quiet',s.order.includes(i)?'disabled':'')).join('')+(s.order.length?b('undo','Deshacer','','quiet'):'')+(s.order.length===3?main('check','Comprobar orden'):'');
 }else if(id==='P18'){
  const word=c[0],letters=[...word];
  title=p?(s.answer===0?'¡Ahí está!':'La palabra era…'):safe(c[1]);
  body=`<div class="fx-word" aria-live="polite">${p?safe(word):letters.map((_,j)=>s.order[j]==null?'·':safe(word[s.order[j]])).join(' ')}</div>`;
  if(!p&&s.order.length===word.length)body+='<p>Prueba otro orden. Puedes deshacer la última letra.</p>';
  buttons=p?next:`<div class="fx-keys">${s.layout.map(i=>b('letter',safe(word[i]),i,'fx-letter',s.order.includes(i)?'disabled':'')).join('')}</div><div class="fx-row">${b('undo','Deshacer','','quiet',s.order.length?'':'disabled')}${b('reveal','Ver palabra')}</div>`;
 }else{
  const atlas=id==='P14',mem=id==='P17',result=p===3;
  let options=c.slice(1,4),layout=s.layout;
  if(atlas){title='¿Qué país es?';body=c.slice(3,4+s.hints).map(x=>`<div class="fx-clue">${safe(x)}</div>`).join('');options=c.slice(0,3)}
  else if(mem){
   const spot=s.layout[0]%4,items=c.slice(0,4),hole=items[spot];options=[hole,c[4],c[5]];layout=s.layout.filter(i=>i<3);
   title=p?'¿Qué dibujo falta?':'Fíjate en los cuatro dibujos';
   body=`<div class="fx-tray">${items.map(i=>p===1&&i===hole?'<span class="fx-empty">?</span>':pic(i)).join('')}</div>`
  }else {title=safe(c[0]);if(['P19','P21'].includes(id)&&Number.isInteger(c[5]))body='<div class="fx-visual">'+atlasSprite(c[5],safe(travelAlt[c[5]]),'travel')+'</div>';}
  if(mem&&!p)buttons=main('hide','Ya los vi');
  else{
   if(result)body+=`<div role="status" class="fx-feedback ${!s.answer?'ok':''}"><strong>${s.answer===0?(atlas?'¡Acertaste! +'+(3-s.hints):'¡Le atinaste!'):'Era '+safe(mem?mode.names[options[0]]:options[0])}</strong>${atlas?`<p>${safe(s.hints===2?c[4]:c[5])}</p>`:mem?'':`<p>${safe(c[4])}</p>`}</div>`;
   buttons=result?next:`<div class="${mem?'fx-row fx-images':'fx-options'}">${layout.map(i=>b('answer',mem?pic(options[i]):safe(options[i]),i,'quiet')).join('')}</div>`+(atlas&&s.hints<2?b('clue','Otra pista (vale un punto menos)','','quiet fx-pass'):'')
  }
 }
 return `<section class="fx fx-${id}"><span class="fx-meta">${s.players>1?'Persona '+(id==='P12'&&p===2?other:turn)+' · ':''}Carta ${s.step+1} de 10${id==='P14'?' · '+s.score+' pts':''}</span><h1>${title}</h1>${body}<div class="fx-btn">${buttons}${id!=='P13'&&p!==3?pass:''}</div></section>`
}
