// The catalogue is an overlay destination, not a playable checkpoint.
export function entryPage(save,story){
 if(save.page!=='catalog')return save.page;
 const valid=new Set(story.type==='social'?['social']:[
  'home','hub','notes','suspects','compare','accuse','win','board','inventory',
  ...story.scenes.map(x=>x.id),...story.characters.map(x=>'person:'+x.id),...story.mechanics.map(x=>'puzzle:'+x.id)]);
 const candidates=[save.returnPage,...[...(save.history||[])].reverse(),story.type==='social'?'social':'home'];
 return candidates.find(page=>valid.has(page));
}

// The checkpoint's settings, not their translated labels, determine whether the table changed.
// Older saves without optional fields remain valid and retain their original queue.
export function sameTableCheckpoint(engine, checkpoint, requested){
 if(!checkpoint)return false;
 const equalList=(a,b)=>JSON.stringify([...(a||[])].sort())===JSON.stringify([...(b||[])].sort());
 if(engine==='social'){const s=checkpoint.options||{};return s.players===requested.players&&s.age===requested.age&&s.trust===requested.trust&&(s.ambience||'mix')===(requested.ambience||'mix')&&equalList(s.topics,requested.topics);}
 if(engine==='trivia')return (checkpoint.age??requested.age)===requested.age&&(checkpoint.difficulty??requested.difficulty)===requested.difficulty&&equalList(checkpoint.categories,requested.cultureTopics);
 return true;
}
