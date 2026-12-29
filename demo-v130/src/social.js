import {routing as routing161} from './social-routing-v161.js';
import {routing as routing162} from './social-routing-v162.js';
import {routing as routing163} from './social-routing-v163.js';
const routeFor=game=>game.version==='1.6.3-candidate'?routing163:game.version==='1.6.2-candidate'?routing162:routing161;
import {ambienceOrder} from './social-ambience.js';
// Declarative deck state. Never store answers or the text spoken at the table.
export const cardsFor=(game,age,trust,ambience='mix',topics=[])=>game.cards.filter(card=>{
 if(card.minAge>age||card.confidence>trust||topics?.length&&!card.topics?.some(t=>topics.includes(t)))return false;
 if(ambience==='mix')return true;
 if(card.ambiences)return card.ambiences.includes(ambience);
 return game.version?.startsWith('1.6.')?routeFor(game)[card.id]===ambience:!card.ambience||card.ambience.includes(ambience);
});
export function eligibleSocial(game,{players=2,age=18,trust=1,rounds=6,ambience='mix',topics=[]}={}){
 const cards=cardsFor(game,age,trust,ambience,topics);
 return game.available&&rounds>=1&&players>=game.minPlayers&&players<=game.maxPlayers&&age>=game.minAge&&
  (game.category==='reto'?['verdad','reto'].every(kind=>cards.filter(c=>c.kind===kind).length>=rounds):cards.length>=rounds);
}
export function deck(game,options,seed){
 let n=seed>>>0;const random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
 const groups=new Map();for(const card of cardsFor(game,options.age,options.trust,options.ambience,options.topics)){if(!groups.has(card.kind))groups.set(card.kind,[]);groups.get(card.kind).push(card.id)}
 const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const batches=shuffle([...groups.values()]);batches.forEach(shuffle);const result=[];
 while(result.length<options.rounds&&batches.some(a=>a.length))for(const batch of batches)if(batch.length&&result.length<options.rounds)result.push(batch.pop());
 return ambienceOrder(game,result,options.ambience||'mix');
}
export function freshDeck(game,options,seed,used=[]){
 const eligible=cardsFor(game,options.age,options.trust,options.ambience,options.topics).map(c=>c.id),seen=new Set(used.filter(id=>eligible.includes(id)));
 const cycle=seen.size===eligible.length;
 const order=deck(game,{...options,rounds:eligible.length},seed);
 const recent=new Set([...seen].slice(-options.rounds));
 const older=order.filter(id=>seen.has(id)&&!recent.has(id));
 const fresh=order.filter(id=>!seen.has(id));
 return {ids:[...fresh,...older,...order.filter(id=>recent.has(id))],cycle};
}
export function startSocial(game,options,seed,used=[]){
 if(!eligibleSocial(game,options)||!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Filtros incompatibles');
 const selection=freshDeck(game,options,seed,used);
 return {version:1,gameId:game.id,contentVersion:game.version,options:{...options},seed,step:0,status:'playing',requiresChoice:game.category==='reto',choice:null,cardId:null,deckIds:selection.ids,cycle:selection.cycle};
}
export function socialCard(game,state){
 if(state.status==='finished')return null;
 if(state.cardId)return game.cards.find(c=>c.id===state.cardId)||null;
 const cards=state.deckIds||deck(game,state.options,state.seed);
 if(game.category==='reto')return null;
 return game.cards.find(c=>c.id===cards[state.step])||null;
}
export function chooseSocial(game,state,kind){
 if(state.status!=='playing'||game.category!=='reto'||!['verdad','reto'].includes(kind)||state.cardId)return false;
 const cards=cardsFor(game,state.options.age,state.options.trust,state.options.ambience,state.options.topics).filter(c=>c.kind===kind);
 const ordered=state.deckIds?.filter(id=>cards.some(c=>c.id===id));
 const id=ordered?.find(id=>!state.drawn?.includes(id))||cards[(state.seed+state.step)%cards.length].id;
 state.choice=kind;state.cardId=id;state.drawn=[...(state.drawn||[]),id];return true;
}
export function advanceSocial(state){if(state.status!=='playing'||state.requiresChoice&&!state.cardId)return false;
 state.step++;state.choice=null;state.cardId=null;state.status=state.step===state.options.rounds?'finished':'playing';return true;
}
export function restoreSocial(game,raw){
 let s;try{s=JSON.parse(raw)}catch{return null}
 if(s?.version!==1||s.gameId!==game.id||![game.version,'1.5.0','1.5.1','1.6.0-candidate','1.6.1-candidate','1.6.2-candidate'].includes(s.contentVersion)||!['playing','paused','finished'].includes(s.status)||
 !s.options||!Number.isInteger(s.options.players)||!Number.isInteger(s.options.age)||!Number.isInteger(s.options.trust)||!Number.isInteger(s.options.rounds)||s.options.rounds<1||!['laugh','connect','deep','mix'].includes(s.options.ambience||'mix')||
 (s.options.topics!==undefined&&(!Array.isArray(s.options.topics)||s.options.topics.some(t=>!['dreams','hobbies','preferences','memories','art','values','life','relationships'].includes(t))))||
 !Number.isInteger(s.seed)||s.seed<0||s.seed>0xffffffff||!Number.isInteger(s.step)||s.step<0||s.step>s.options?.rounds||
 s.requiresChoice!==(game.category==='reto')||s.status==='finished' !== (s.step===s.options.rounds)||
 (s.cardId&&!game.cards.some(c=>c.id===s.cardId&&c.kind===s.choice&&c.minAge<=s.options.age&&c.confidence<=s.options.trust)))return null;
 const previousCard=s.cardId||s.deckIds?.[s.step];
 if(s.contentVersion!==game.version&&s.options.ambience&&s.options.ambience!=='mix'){const valid=cardsFor(game,s.options.age,s.options.trust,s.options.ambience,s.options.topics);if(valid.length>=s.options.rounds){s.deckIds=deck(game,{...s.options,rounds:valid.length},s.seed);if(s.cardId&&!valid.some(c=>c.id===s.cardId)){s.cardId=null;s.choice=null}}else{return null}}
 if(!eligibleSocial(game,s.options))return null;
 if(s.contentVersion!==game.version)s.deckIds=null;
 const eligible=cardsFor(game,s.options.age,s.options.trust,s.options.ambience,s.options.topics).map(c=>c.id);
 if(s.cardId&&!eligible.includes(s.cardId)||s.drawn&&(!Array.isArray(s.drawn)||s.drawn.some(id=>!eligible.includes(id))))return null;
 if(s.deckIds&&(!Array.isArray(s.deckIds)||s.deckIds.length!==eligible.length||new Set(s.deckIds).size!==eligible.length||s.deckIds.some(id=>!eligible.includes(id))))return null;
 if(!s.deckIds)s.deckIds=deck(game,{...s.options,rounds:eligible.length},s.seed);
 if(s.contentVersion!==game.version&&previousCard&&eligible.includes(previousCard)&&!s.cardId){
  s.deckIds=s.deckIds.filter(id=>id!==previousCard);s.deckIds.splice(Math.min(s.step,s.deckIds.length),0,previousCard);
 }
 if(s.contentVersion!==game.version){delete s.markedStep;delete s.markedId}
 s.contentVersion=game.version;
 return s;
}

// Invoked only after the player explicitly opts into Mix. The caller keeps the original checkpoint until confirmation.
export function migrateSocialToMix(game,raw){
 let old;try{old=JSON.parse(raw)}catch{return null}
 if(!old?.options||old.options.ambience==='mix')return null;
 const previous=old.cardId||old.deckIds?.[old.step];
 const candidate=structuredClone(old);candidate.options.ambience='mix';candidate.deckIds=null;
 const restored=restoreSocial(game,JSON.stringify(candidate));
 if(restored){if(previous&&!restored.cardId&&restored.deckIds.includes(previous)){restored.deckIds=restored.deckIds.filter(id=>id!==previous);restored.deckIds.splice(Math.min(restored.step,restored.deckIds.length),0,previous)}restored.migrationNotice='Esta partida cambió a Mezcla porque lo elegiste.';}
 return restored;
}
