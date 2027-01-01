export function validateTrivia(data){
 if(data?.schema!=='MT-TRIVIA/1'||!Array.isArray(data.questions)||!data.sources)throw Error('Banco inválido');
 const ids=new Set();for(const q of data.questions){if(ids.has(q.id)||!['Q01','Q02'].includes(q.game)||!Array.isArray(q.options)||q.options.length<2||q.options.some(x=>!x||typeof x!=='string')||new Set(q.options).size!==q.options.length||!Number.isInteger(q.answer)||q.answer<0||q.answer>=q.options.length||!data.sources[q.source]||!/^https:\/\//.test(data.sources[q.source])||!q.explanation||!q.prompt||!['casual','normal','expert'].includes(q.difficulty)||!Number.isInteger(q.minAge)||q.minAge<6||q.minAge>18||q.format&&!['estimate','intruder'].includes(q.format)||q.visual&&q.options.some(k=>!Number.isInteger(q.visual[k])||q.visual[k]<0||q.visual[k]>=30)||q.sourceIds&&(!Array.isArray(q.sourceIds)||!q.sourceIds.length||q.sourceIds.some(id=>!data.sources[id])))throw Error('Reactivo inválido: '+q.id);ids.add(q.id)}
 return true;
}
export function triviaCandidates(data,game,categories=[],settings={}){const age=settings.age??18,difficulty=settings.difficulty??'normal';if(!Number.isInteger(age)||!['casual','normal','expert'].includes(difficulty))throw Error('Configuración de trivia inválida');const level={casual:0,normal:1,expert:2}[difficulty];return data.questions.filter(q=>q.game===game&&q.minAge<=age&&{casual:0,normal:1,expert:2}[q.difficulty]<=level&&(game!=='Q01'||!categories.length||categories.includes(q.category)));}
export function startTrivia(data,game,seed=0,seen=[],categories=[],settings={}){validateTrivia(data);const age=settings.age??18,difficulty=settings.difficulty??'normal';const candidates=triviaCandidates(data,game,categories,settings),used=new Set(seen),unseen=candidates.filter(q=>!used.has(q.id)),cycle=unseen.length?unseen:candidates;
 if(!cycle.length)throw Error('No hay preguntas');let n=seed>>>0;const order=[...cycle];for(let i=order.length-1;i>0;i--){n=(Math.imul(n,1664525)+1013904223)>>>0;const j=n%(i+1);[order[i],order[j]]=[order[j],order[i]]}
 // Use every new question before repeating one. Balance subjects and keep the
 // last round out of the next when switching banks or crossing the boundary.
 const target=Math.min(10,candidates.length),chosen=[],recent=new Set(seen.slice(-target));
 const topic=q=>q.topic||q.category;
 const pool=unseen.length?order:order.filter(q=>!recent.has(q.id));
 function fill(items){
  while(chosen.length<target&&items.length){
   function cost(q){
    const count=chosen.filter(c=>topic(c)===topic(q)).length;
    const sameAnswer=game==='Q02'&&chosen.length>=2&&chosen.slice(-2).every(c=>c.answer===q.answer);
    const repeatedFormat=q.format&&chosen.some(c=>q.format===c.format);
    const picture=q.visual?chosen.filter(c=>c.visual).length:0;
    return (q.visual?(picture===0&&chosen.length>=1?-6:picture>1?10:0):0)+count*5+(chosen.length&&topic(chosen.at(-1))===topic(q)?15:0)+(sameAnswer?6:0)+(repeatedFormat?3:0)
   }
   let best=0,low=cost(items[0]);
   for(let i=1;i<items.length;i++){const score=cost(items[i]);if(score<low){low=score;best=i}}
   chosen.push(items.splice(best,1)[0])
  }
 }
 fill(pool);
 if(chosen.length<target){
  const rest=candidates.filter(q=>!chosen.includes(q)).sort((a,b)=>seen.lastIndexOf(a.id)-seen.lastIndexOf(b.id));
  fill(rest.slice(0,target-chosen.length))
 }
 const permutations={};for(const q of chosen){const indices=q.options.map((_,i)=>i);for(let i=indices.length-1;game!=='Q02'&&i>0;i--){n=(Math.imul(n,1664525)+1013904223)>>>0;const j=n%(i+1);[indices[i],indices[j]]=[indices[j],indices[i]]}permutations[q.id]=indices}
 return {version:1,game,contentVersion:data.version,seed,categories:[...categories],age,difficulty,queue:chosen.map(x=>x.id),permutations,step:0,answer:null,score:0,passed:0,status:'playing',seen:[...new Set([...seen,...chosen.map(x=>x.id)])]};
}
export function restoreTrivia(data,game,raw){let s;try{s=JSON.parse(raw)}catch{return null}const questions=data.questions.filter(q=>q.game===game),ids=new Set(questions.map(q=>q.id));if(s?.version!==1||s.game!==game||s.contentVersion!==data.version||!Array.isArray(s.queue)||!s.queue.length||s.queue.some(id=>!ids.has(id))||new Set(s.queue).size!==s.queue.length||!Number.isInteger(s.step)||s.step<0||s.step>s.queue.length||!Number.isInteger(s.score)||s.score<0||!['playing','paused','finished'].includes(s.status)||!Array.isArray(s.categories)||s.categories.some(c=>!questions.some(q=>q.category===c))||s.queue.some(id=>s.categories.length&&!s.categories.includes(questions.find(q=>q.id===id).category))||s.age!==undefined&&(!Number.isInteger(s.age)||s.queue.some(id=>questions.find(q=>q.id===id).minAge>s.age))||s.difficulty!==undefined&&(!['casual','normal','expert'].includes(s.difficulty)||s.queue.some(id=>({casual:0,normal:1,expert:2}[questions.find(q=>q.id===id).difficulty]>{casual:0,normal:1,expert:2}[s.difficulty]))))return null;for(const id of s.queue){const q=questions.find(x=>x.id===id),indices=s.permutations?.[id];if(!Array.isArray(indices)||indices.length!==q.options.length||new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<0||i>=q.options.length))return null}return s;}
export function currentQuestion(data,state){const q=data.questions.find(q=>q.id===state.queue[state.step]);if(!q)return null;const indices=state.permutations?.[q.id]||q.options.map((_,i)=>i);return {...q,options:indices.map(i=>q.options[i]),answer:indices.indexOf(q.answer)}}
export function answerTrivia(data,state,index){const q=currentQuestion(data,state);if(!q||state.status!=='playing'||state.answer!==null||!Number.isInteger(index)||index<0||index>=q.options.length)return false;state.answer=index;if(index===q.answer)state.score++;return true}
export function nextTrivia(state){if(state.status!=='playing'||state.answer===null)return false;state.step++;state.answer=null;if(state.step>=state.queue.length)state.status='finished';return true}
