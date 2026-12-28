import {list,soloBot,connected} from './mesa-rules.js';export * from './mesa-rules.js';
const people=['Canela','Menta','Mora','Miel','Cacao','Lima','Fresa','Anís'];
const label=(s,i)=>s.players===1?(i?'Cafetera':'Tú'):people[i];
const tokens=['','●','◆','▲','★','■','◈','✚','✦'];
const safe=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(a,t,value='',cls='quiet full',attrs='')=>`<button type="button" data-action="mesa-${a}" data-value="${value}" class="${cls}" ${attrs}>${t}</button>`;
const next=(s,t)=>btn('next',t|| (s.step+1===s.queue.length?'Ver cierre':'Siguiente carta'),'','primary full');
const chip=(s,i)=>`<span class="seat seat-${i+1} ${s.turn===i&&s.status!=='finished'?'on':''}">${tokens[i+1]} ${label(s,i)}${s.id==='B01'?'':' · '+s.scores[i]}</span>`;
function board(s,ended){
 const {id}=s;
 const locked=ended||soloBot(s)?'disabled':'';
 const hint={B01:'Toca una columna. Gana quien junte cuatro en horizontal, vertical o diagonal.',B02:'Toca una línea. Si cierras un cuadro, te lo quedas y juegas de nuevo.',B03:'Destapa dos cartas. Si hacen par, sigues jugando.',B04:'Toca las piezas para girarlas. Une la entrada de arriba a la izquierda con la salida de abajo a la derecha.'}[id];
 let html='',title=s.players===1&&id==='B03'?s.moves+(s.moves===1?' intento':' intentos'):soloBot(s)?'Juega la Cafetera':'Turno de '+label(s,s.turn);
 if(id==='B01'){
  html=`<div class="drop-board">${list(6).map(c=>btn('place',list(5).map(y=>{
    const j=y*6+c,n=s.cells[j];return `<span class="bean seat-${n} ${s.won.includes(j)?'made':''}">${tokens[n]}</span>`
   }).join(''),c,'drop-col',`aria-label="Columna ${c+1}, ${list(5).filter(y=>!s.cells[y*6+c]).length} lugares libres" ${locked} ${s.cells[c]?'disabled':''}`)).join('')}</div>`;
 }else if(id==='B02'){
  html='<div class="boxes-board">'+list(49).map(j=>{
   const x=j%7,y=Math.floor(j/7);
   if(!(x%2)&&!(y%2))return '<i></i>';
   if(x%2&&y%2){const n=s.owners[(y-1)/2*3+(x-1)/2];return `<span class="box-owner seat-${n}">${tokens[n]}</span>`}
   const vert=y%2,idx=vert?12+(y-1)*2+x/2:y/2*3+(x-1)/2;
   return btn('edge','',idx,'edge '+(vert?'vertical':'horizontal')+' seat-'+s.edges[idx],`aria-label="Línea ${vert?'vertical':'horizontal'}, fila ${Math.floor(y/2)+1}, columna ${Math.floor(x/2)+1}" ${locked} ${s.edges[idx]?'disabled':''}`)
  }).join('')+'</div>';
 }else if(id==='B03'){
  const art=['S01','P03','B04','P04','P06','P02','P05','B03'], names=['Tazas','Plática','Café','Podio','Reloj','Balanza','Lupa','Naipes'];
  html=`<div class="pairs-board">${s.tiles.map((t,i)=>{
   const found=s.pairs.includes(i),up=found||s.flipped.includes(i);
   return btn('flip',up?`<img src="./assets/icons/illustrated-${art[t]}.svg" alt="">`:'<span>✦</span>',i,'memory '+(up?'up ':'')+(found?'paired':''),`aria-label="Carta ${i+1}${up?', '+names[t]:', boca abajo'}" ${locked} ${up||s.flipped.length===2?'disabled':''}`)
  }).join('')}</div>`;
  if(s.flipped.length===2)title='Esta vez no coinciden';
 }else{
  title=`${s.moves} ${s.moves===1?'giro':'giros'}`;
  const flow=connected(s.tiles),hintIndex=s.hint?s.path.find(i=>s.tiles[i]!==s.solution[i]):-1;
  html=`<div class="brew-entry">Grano →</div><div class="route-board">${s.tiles.map((m,i)=>{
   const paths={3:'M32 0Q32 32 64 32',5:'M32 0V64',6:'M64 32Q32 32 32 64',9:'M0 32Q32 32 32 0',10:'M0 32H64',12:'M0 32Q32 32 32 64'};
   const dirs=['arriba','derecha','abajo','izquierda'].filter((_,k)=>m&(1<<k));
   return btn('rotate',`<svg aria-hidden="true" viewBox="0 0 64 64"><path d="${paths[m]}"/><path d="${paths[m]}"/></svg>`,i,'pipe '+(flow.includes(i)?'flow ':'')+(hintIndex===i?'guide':''),`aria-label="Girar pieza ${i+1}, ${dirs.join(' y ')}" ${locked}`)
  }).join('')}</div><div class="brew-exit">→ Taza</div>${ended?'':btn('hint',s.hint?'Gira la pieza señalada':'Dame una pista','','quiet hint-btn')}`;
 }
 return `<div class="mesa-board">${ended?'':`<p class="mesa-rule">${hint}</p>`}${id==='B04'||s.players===1&&id==='B03'?'':`<div class="seats">${s.scores.map((_,i)=>chip(s,i)).join('')}</div>`}${ended?'':`<h1 class="mini-turn" role="status">${title}</h1>`}${html}</div>`
}
function party(s,mode){
 const {id,phase,players}=s,card=mode.cards[mode.cardIds.indexOf(s.queue[s.step])];
 const h=t=>`<h1>${safe(t)}</h1>`,p=t=>`<p>${safe(t)}</p>`;
 const total=`Carta ${s.step+1} de ${s.queue.length}`;
 const info=players===1?'':id==='P02'||id==='P04'?s.votes.length<players?`Persona ${s.votes.length+1} de ${players}`:'Resultados':id==='P03'||id==='P05'?'En equipo':`Turno ${s.turn+1} de ${players}`;
 const ab=(action,locked=false)=>[0,1].map(i=>btn(action,`<strong>${'AB'[i]}</strong><span>${safe(card[i+1])}</span>`,i,'mini-choice '+(phase===i+1?'picked':''),locked?'disabled':'')).join('');
 let body='',actions='';
 if(s.pass)return `<section class="card short-card pass-phone">${h('Pasa el celular')}${p('Le toca a la persona '+(s.votes.length+1)+'.') }${btn('pass','Ya lo tengo','','primary full')}</section>`;
 switch(id){
 case 'P01':
  body=p(`Adivina qué va a decir la persona ${(s.turn+1)%players+1}.`)+h(card);
  if(phase)body+=p('Que responda en voz alta. ¿Le atinaste?');
  actions=phase?btn('hit','Sí, le atiné','','primary full')+next(s,'No, me sorprendió'):btn('reveal','Ya hice mi predicción','','primary full');break;
 case 'P02':
  body=h(card[0]);
  if(s.votes.length<players)body+=p('Elige sin enseñar la pantalla.')+ab('vote');
  else{
   body+=[0,1].map(i=>`<div class="tally"><strong>${s.votes.filter(v=>v===i).length}</strong> ${safe(card[i+1])}</div>`).join('')+p(new Set(s.votes).size===1?'¡Coincidieron! ¿Por la misma razón?':'¿Qué inclinó la balanza para cada quien?');actions=next(s)
  }break;
 case 'P03':
  body=h(card[0])+p('Inventen qué pasó después.');
  if(phase)body+=`<div class="twist"><strong>Pero resulta que…</strong>${p(card[1])}</div>`+p('¿Cómo termina el chisme?');
  actions=phase?next(s):btn('reveal','Destapar el giro','','primary full');break;
 case 'P04':
  body=h(card[0]);
  if(s.votes.length<players){
   body+=p('Toca primero la que va en primer lugar.')+card.slice(1).map((v,i)=>btn('order',`<strong>${s.order.includes(i)?s.order.indexOf(i)+1:'·'}</strong><span>${safe(v)}</span>`,i,'mini-choice',s.order.includes(i)?'disabled':'')).join('');
   actions=(s.order.length===3?btn('confirm','Listo','','primary full'):'')+(s.order.length?btn('undo','Deshacer última elección'):'')
  }else{
   body+=s.votes.map((vote,i)=>`<div class="rank-line"><strong>Persona ${i+1}</strong>${p(vote.map(j=>card[j+1]).join(' → '))}</div>`).join('');actions=next(s)
  }break;
 case 'P05':
  body=h('¿Qué soy?')+card.slice(0,phase===3?s.revealed:phase+1).map((x,i)=>`<p class="clue"><b>${i+1}</b> ${safe(x)}</p>`).join('');
  if(phase===3){body+=`<div class="twist">${safe(card[3])}</div>`;actions=btn('hit',`Acerté · +${4-s.revealed}`,'','primary full')+next(s,'Se me fue')}
  else actions=(phase<2?btn('reveal','Otra pista','','quiet full'):'')+btn('solve','Ver respuesta','','primary full');break;
 case 'P06':
  body=h(card)+p('Puedes hacerlo en voz baja o por escrito.');
  body+=s.ran?'<div class="mini-clock" role="timer"></div>':btn('timer','Usar reloj de 15 s');
  actions=next(s,'Listo');break;
 case 'P07':
  body=h(card[0])+ab('pick');if(phase){body+=p('¿Qué te hizo elegir esa opción?');actions=next(s)}break
 }
 return `<div class="short-progress"><strong>${total}</strong><span>${info}</span></div><section class="card short-card">${body}</section><div class="short-actions">${actions}${btn('skip','Saltar carta','','quiet soft-skip')}</div>`
}
export function viewMesa(s,mode){
 if(s.status==='paused')return `<section class="card short-card"> <h1>Pausa</h1>${btn('resume','Seguir jugando','','primary full')}</section>`;
 if(s.status==='playing')return s.queue?party(s,mode):board(s,false);
 let head='¡Hasta la próxima ronda!',detail='';
 if(!s.queue){
  const best=Math.max(...s.scores),winners=s.scores.map((n,i)=>n===best?label(s,i):null).filter(Boolean);
  head=s.id==='B04'?'¡Café servido!':s.id==='B03'&&s.players===1?'¡Ocho pares!':winners.length>1?'¡Empate!':s.players===1?(s.turn===0?'¡Ganaste!':'Ganó la Cafetera'):'¡Gana '+winners[0]+'!';
  if(s.players===1&&s.id==='B02')head=s.scores[0]>s.scores[1]?'¡Ganaste!':'Ganó la Cafetera';
  detail=s.id==='B04'?`Conectaron el recorrido en ${s.moves} ${s.moves===1?'giro':'giros'}.`:s.id==='B03'?`Ocho parejas en ${s.moves} intentos.`:s.id==='B02'?'La última cuenta está cerrada.':s.won.length?'Cuatro fichas en línea.':'Se llenó el tablero.';
 }else{
  const count=s.queue.length-s.skipped;
  head=({P01:'¿Se conocían tanto?',P02:'Así votó la mesa',P03:'¡Qué buen chisme!',P04:'¿Quién cambió de opinión?',P05:'Misterio resuelto',P06:'¡Se acabó el reto!',P07:'Decisiones de sobremesa'})[s.id];
  detail=({P01:`${s.score} de ${count} predicciones acertadas.`,P02:`Coincidieron en ${s.score} de ${count} decisiones.`,P05:`${s.score} puntos de ${count*3} posibles.`})[s.id]||`${count} ${count===1?'carta jugada':'cartas jugadas'}.`;
  if(idBonus(s,count))head=idBonus(s,count);
  if(!count){head='Hasta la próxima';detail='Pueden probar otro juego en el catálogo.'}
 }
 return `<section class="mesa-end"><h1>${head}</h1><p>${detail}</p>${btn('again','Otra partida','','primary full')}${s.queue?'':board(s,true)}</section>`
}

function idBonus(s,n){
 if(!n)return '';
 if(s.id==='P01')return s.score===n?'¡Ni una sorpresa!':s.score===0?'¡Cuánto por descubrir!':'¡Todavía hay sorpresas!';
 if(s.id==='P02')return s.score===0?'¡Cada quien por su lado!':s.score===n?'¡En la misma sintonía!':'Una mesa, varios puntos de vista';
 if(s.id==='P05')return s.score===3*n?'¡A la primera pista!':s.score===0?'Había truco en esas pistas':'¡Buen ojo!';
 return ''
}
