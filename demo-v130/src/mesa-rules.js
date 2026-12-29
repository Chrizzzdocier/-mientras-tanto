import {fiesta,validateExtra,startExtra,moveExtra,freezeExtra} from './fiesta.js';export {deal,privateCard,cover} from './fiesta.js';
export const list=n=>Array.from({length:n},(_,i)=>i);
const zeros=n=>Array(n).fill(0);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const mix=arr=>{const a=arr.slice();for(let j=a.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[a[k],a[j]]=[a[j],a[k]]}return a};
const rot=m=>((m<<1)&15)|(m>>3);
function puzzle(){
 const path=[0],solution=list(16).map(()=>pick([3,5,6,9,10,12]));
 for(const d of mix([1,1,1,4,4,4]))path.push(path.at(-1)+d);
 path.forEach((i,j)=>solution[i]=(j===0||i-path[j-1]===1?8:1)|(i===15||path[j+1]===i+1?2:4));
 const tiles=solution.map(t=>{for(let r=pick([0,1,2,3]);r-->0;)t=rot(t);return t});
 if(tiles[0]&8)while(tiles[0]&8)tiles[0]=rot(tiles[0]);
 return {path,tiles,solution,hint:false}
}
export function connected(a){
 const seen=[];let pos=0,from=8;
 while(a[pos]&from&&!seen.includes(pos)){
  seen.push(pos);const d=a[pos]^from,x=pos%4;
  if((d===2&&x===3)||(d===8&&x===0))break;
  pos+=({1:-4,2:1,4:4,8:-1})[d];from=({1:4,2:8,4:1,8:2})[d]
 }
 return seen
}
// Nine café lights. A move flips the lamp and orthogonal neighbours.
// Bit i flags a dark lamp. BFS finds a shortest path back to all lit.
export const lamps=list(9).map(i=>list(9).reduce((bits,k)=>bits|(Math.abs(i%3-k%3)+Math.abs(Math.floor(i/3)-Math.floor(k/3))<=1?1<<k:0),0));
const first=new Map([[0,[]]]);
for(const [pattern,path] of first){
 lamps.forEach((mask,i)=>{if(!first.has(pattern^mask))first.set(pattern^mask,[i,...path])});
}
export const solutionFor=mask=>first.get(mask)?.slice();
function startLights(s,level){
 const n=[2,3,4][level];
 const masks=[...first].filter(([,path])=>path.length===n).map(([mask])=>mask);
 return Object.assign(s,{level,dark:pick(masks),guide:false,ready:false})
}
function shuffledOrder(){
 const a=mix([0,1,2]);if(a.every((n,i)=>i===n))a.push(a.shift());return a
}
export function startMesa(id,players,mode=null,lot=0){
 const s={id,players,status:'playing',turn:0,moves:0,scores:zeros(['B01','B02'].includes(id)?Math.max(2,players):players)};
 if(fiesta(id))return startExtra(s,mode,Array.isArray(lot)?lot:mode?mix(mode.rotation[lot]):null);
 if(id==='B01')return {...s,cells:zeros(30),won:[]};
 if(id==='B02')return {...s,edges:zeros(24),owners:zeros(9)};
 if(id==='B03')return {...s,tiles:mix([...list(8),...list(8)]),flipped:[],pairs:[]};
 if(id==='B05')return startLights({...s,hints:0},0);
 if(id==='B04')return {...s,...puzzle()};
 return {...s,...(id==='P09'?{layout:shuffledOrder()}:{}),queue:Array.isArray(lot)?lot:mix(mode.rotation[lot]),step:0,phase:0,score:0,skipped:0,votes:[],order:[],pass:false}
}
export function frozenMesa(s){
 if(fiesta(s.id))return freezeExtra(s);
 if(s.id==='P08')return {...s,phase:0};
 if(!['P02','P04'].includes(s.id))return s;
 // Secret choices exist only in memory. Reload starts just this ballot again.
 return {...s,votes:[],order:[],pass:false,ballotInterrupted:s.votes.length>0||s.order.length>0||!!s.restartNotice}
}
const arr=(v,n,max)=>Array.isArray(v)&&v.length===n&&v.every(i=>Number.isInteger(i)&&i>=0&&i<=max);
export function validMesa(s,item,mode,p){
 if(!s||s.id!==item.id||s.players!==p||!['playing','paused','finished'].includes(s.status)||!arr(s.scores,['B01','B02'].includes(s.id)?Math.max(2,p):p,16)||!Number.isInteger(s.turn)||s.turn<0||s.turn>=s.scores.length)return false;
 if(fiesta(s.id))return validateExtra(s,mode);
 switch(s.id){
 case 'B05':return [0,1,2].includes(s.level)&&first.has(s.dark)&&Number.isInteger(s.hints)&&s.hints>=0&&Number.isInteger(s.moves)&&s.moves>=0
  &&(s.dark!==0?(!s.ready&&s.status!=='finished'):s.level===2?s.status==='finished':s.ready&&s.status!=='finished');
 case 'B01':return arr(s.cells,30,2)&&Array.isArray(s.won);
 case 'B02':return arr(s.edges,24,s.scores.length)&&arr(s.owners,9,s.scores.length);
 case 'B03':return arr(s.tiles,16,7)&&list(8).every(t=>s.tiles.filter(x=>x===t).length===2)&&Array.isArray(s.pairs)&&Array.isArray(s.flipped);
 case 'B04':return [s.tiles,s.solution].every(t=>arr(t,16,12)&&t.every(m=>[3,5,6,9,10,12].includes(m)))&&Array.isArray(s.path)&&connected(s.solution).includes(15);
 default:
  if(s.id==='P09'&&(!arr(s.layout,3,2)||new Set(s.layout).size!==3||!Array.isArray(s.order)||s.order.length>3||new Set(s.order).size!==s.order.length||s.order.some(i=>![0,1,2].includes(i))))return false;
  return Array.isArray(s.queue)&&Number.isInteger(s.step)&&s.step>=0&&s.step<s.queue.length&&s.queue.length===mode.roundLength&&new Set(s.queue).size===s.queue.length&&s.queue.every(x=>mode.cardIds.includes(x))&&Array.isArray(s.votes)&&Array.isArray(s.order)
 }
}
const boxes=list(9).map(i=>{const j=12+Math.floor(i/3)*4+i%3;return [i,i+3,j,j+1]});
function wins(cells,t){
 for(let i=0;i<30;i++)if(cells[i]===t)for(const d of [1,5,6,7]){
  if((d===1||d===7)&&i%6>2||d===5&&i%6<3)continue;
  const line=list(4).map(k=>i+k*d);
  if(line.every(j=>cells[j]===t))return line
 }
 return []
}
const slot=(s,col)=>[24,18,12,6,0].map(k=>k+col).find(i=>!s.cells[i]);
export const soloBot=s=>s.status==='playing'&&s.players===1&&s.turn===1&&['B01','B02'].includes(s.id);
export function botPlay(s){
 if(s.id==='B01'){
  const free=[2,3,1,4,0,5].filter(c=>!s.cells[c]);
  for(const t of [2,1])for(const c of free){const a=[...s.cells];a[slot(s,c)]=t;if(wins(a,t).length)return c}
  return pick(free.slice(0,3))
 }
 const free=list(24).filter(i=>!s.edges[i]);
 const score=i=>boxes.filter(b=>b.includes(i)).reduce((sum,b)=>sum+([0,0,-1,4][b.filter(j=>s.edges[j]).length]),0);
 return mix(free).sort((a,b)=>score(b)-score(a))[0]
}
function nextPlayer(s){s.turn=(s.turn+1)%s.scores.length}
export function moveMesa(s,op,v=0,now=Date.now()){
 if(s.status!=='playing'||!Number.isInteger(v)||v<0)return false;
 if(fiesta(s.id))return moveExtra(s,op,v);
 const t=s.turn+1;
 switch(s.id){
 case 'B05':{
  if(s.ready){if(op!=='level')return false;startLights(s,s.level+1);break}
  if(op==='guide'&&!s.guide){s.guide=true;s.hints++;break}
  if(op!=='light'||v>=9)return false;
  s.dark^=lamps[v];s.moves++;s.guide=false;
  if(!s.dark){if(s.level===2)s.status='finished';else s.ready=true}
  break;
 }
 case 'B01':{
  if(op!=='place'||v>=6||s.cells[v])return false;
  s.lastCol=v;s.cells[slot(s,v)]=t;s.won=wins(s.cells,t);s.moves++;
  if(s.won.length){s.scores[s.turn]=1;s.status='finished'}
  else if(s.moves===30)s.status='finished';else nextPlayer(s);break
 }
 case 'B02':{
  if(op!=='edge'||v>=24||s.edges[v])return false;
  s.edges[v]=t;s.moves++;let gain=0;
  boxes.forEach((b,i)=>{if(!s.owners[i]&&b.every(j=>s.edges[j])){s.owners[i]=t;gain++}});
  s.scores[s.turn]+=gain;if(s.moves===24)s.status='finished';else if(!gain)nextPlayer(s);break
 }
 case 'B03':{
  if(op==='cover'&&s.flipped.length===2&&now>=s.until){s.flipped=[];s.until=0;nextPlayer(s);break}
  if(op!=='flip'||v>=16||s.flipped.length>=2||s.pairs.includes(v)||s.flipped.includes(v))return false;
  s.flipped.push(v);
  if(s.flipped.length===2){
   s.moves++;
   if(s.tiles[s.flipped[0]]===s.tiles[v]){s.pairs.push(...s.flipped);s.flipped=[];s.scores[s.turn]++;if(s.pairs.length===16)s.status='finished'}
   else s.until=now+1100
  }break
 }
 case 'B04':
  if(op==='hint'){s.hint=true;break}
  if(op!=='rotate'||v>=16)return false;
  s.tiles[v]=rot(s.tiles[v]);s.moves++;
  if(connected(s.tiles).includes(15)&&(s.tiles[15]&2))s.status='finished';break;
 default:return partyMove(s,op,v,now)
 }
 return true
}
function partyMove(s,op,v,now){
 const {id,phase}=s;
 if((id==='P02'||id==='P04')&&s.restartNotice)s.restartNotice=false;
 if(id==='P09'){
  if(op==='place'&&!phase&&v<3&&!s.order.includes(v)){s.order.push(v);return true}
  if(op==='undo'&&!phase&&s.order.length){s.order.pop();return true}
  if(op==='check'&&!phase&&s.order.length===3){s.phase=s.order.every((x,i)=>s.layout[x]===i)?1:2;return true}
  if(op==='skip'&&phase)return false
 }
 if(id==='P08'&&op==='secret'&&!phase){s.phase=1;return true}
 if(s.pass){if(op!=='pass')return false;s.pass=false;return true}
 if(op==='reveal'&&(['P01','P03'].includes(id)&&!phase||id==='P05'&&phase<2)){s.phase++;return true}
 if(op==='solve'&&id==='P05'&&phase<3){s.revealed=phase+1;s.phase=3;return true}
 if(op==='pick'&&id==='P07'&&v<2){s.phase=v+1;return true}
 if(op==='timer'&&id==='P06'&&!s.ran){s.ran=true;s.until=now+15000;return true}
 if(s.votes.length<s.players){
  if(id==='P04'&&op==='order'&&v<3&&!s.order.includes(v)){s.order.push(v);return true}
  if(id==='P04'&&op==='undo'&&s.order.length){s.order.pop();return true}
  if(id==='P02'&&op==='vote'&&v<2||id==='P04'&&op==='confirm'&&s.order.length===3){
   s.votes.push(id==='P02'?v:s.order);s.order=[];s.pass=s.votes.length<s.players;return true
  }
 }
 if(op==='skip')s.skipped++;
 else{
  if(op!=='next'&&op!=='hit')return false;
  if(op==='hit'&&!['P01','P05','P08'].includes(id))return false;
  if(['P02','P04'].includes(id)?s.votes.length<s.players:id==='P05'?phase!==3:id!=='P06'&&!phase)return false;
  if(op==='hit')s.score+=id==='P05'?4-s.revealed:1;
  if(id==='P09'&&s.phase===1)s.score++;
  if(id==='P02'&&new Set(s.votes).size===1)s.score++
 }
 if(id==='P09')s.layout=shuffledOrder();
 s.votes=[];s.order=[];s.phase=0;s.ran=false;s.until=0;
 if(s.step+1===s.queue.length)s.status='finished';else{s.step++;nextPlayer(s)}
 return true
}
