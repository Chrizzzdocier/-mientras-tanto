// Declarative deck state. Never store answers or the text spoken at the table.
export const cardsFor=(game,age,trust,ambience='mix')=>game.cards.filter(card=>card.minAge<=age&&card.confidence<=trust&&(!card.ambience||ambience==='mix'||card.ambience.includes(ambience)));
export function eligibleSocial(game,{players=2,age=18,trust=1,rounds=6,ambience='mix'}={}){
 const cards=cardsFor(game,age,trust,ambience);
 return game.available&&players>=game.minPlayers&&players<=game.maxPlayers&&age>=game.minAge&&
  (game.category==='reto'?['verdad','reto'].every(kind=>cards.filter(c=>c.kind===kind).length>=rounds):cards.length>=rounds);
}
export function deck(game,options,seed){
 let n=seed>>>0;const random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
 const groups=new Map();for(const card of cardsFor(game,options.age,options.trust,options.ambience)){if(!groups.has(card.kind))groups.set(card.kind,[]);groups.get(card.kind).push(card.id)}
 const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const batches=shuffle([...groups.values()]);batches.forEach(shuffle);const result=[];
 while(result.length<options.rounds&&batches.some(a=>a.length))for(const batch of batches)if(batch.length&&result.length<options.rounds)result.push(batch.pop());
 return result;
}
export function freshDeck(game,options,seed,used=[]){
 const eligible=cardsFor(game,options.age,options.trust,options.ambience).map(c=>c.id),seen=new Set(used.filter(id=>eligible.includes(id)));
 const cycle=seen.size===eligible.length;
 const order=deck(game,{...options,rounds:eligible.length},seed);
 return {ids:[...order.filter(id=>cycle||!seen.has(id)),...order.filter(id=>!cycle&&seen.has(id))],cycle};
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
 const cards=cardsFor(game,state.options.age,state.options.trust,state.options.ambience).filter(c=>c.kind===kind);
 const ordered=state.deckIds?.filter(id=>cards.some(c=>c.id===id));
 const id=ordered?.find(id=>!state.drawn?.includes(id))||cards[(state.seed+state.step)%cards.length].id;
 state.choice=kind;state.cardId=id;state.drawn=[...(state.drawn||[]),id];return true;
}
export function advanceSocial(state){if(state.status!=='playing'||state.requiresChoice&&!state.cardId)return false;
 state.step++;state.choice=null;state.cardId=null;state.status=state.step===state.options.rounds?'finished':'playing';return true;
}
export function restoreSocial(game,raw){
 let s;try{s=JSON.parse(raw)}catch{return null}
 if(s?.version!==1||s.gameId!==game.id||![game.version,'1.5.0'].includes(s.contentVersion)||!['playing','paused','finished'].includes(s.status)||
 !Number.isInteger(s.seed)||s.seed<0||s.seed>0xffffffff||!Number.isInteger(s.step)||s.step<0||s.step>s.options?.rounds||
 !eligibleSocial(game,s.options)||s.requiresChoice!==(game.category==='reto')||s.status==='finished' !== (s.step===s.options.rounds)||
 (s.cardId&&!game.cards.some(c=>c.id===s.cardId&&c.kind===s.choice&&c.minAge<=s.options.age&&c.confidence<=s.options.trust)))return null;
 const eligible=cardsFor(game,s.options.age,s.options.trust,s.options.ambience).map(c=>c.id);
 if(s.deckIds&&(!Array.isArray(s.deckIds)||s.deckIds.length!==eligible.length||new Set(s.deckIds).size!==eligible.length||s.deckIds.some(id=>!eligible.includes(id))))return null;
 if(!s.deckIds)s.deckIds=deck(game,{...s.options,rounds:eligible.length},s.seed);
 s.contentVersion=game.version;
 return s;
}
