// The catalogue is an overlay destination, not a playable checkpoint.
export function entryPage(save,story){
 if(save.page!=='catalog')return save.page;
 const valid=new Set(story.type==='social'?['social']:[
  'home','hub','notes','suspects','compare','accuse','win','board','inventory',
  ...story.scenes.map(x=>x.id),...story.characters.map(x=>'person:'+x.id),...story.mechanics.map(x=>'puzzle:'+x.id)]);
 const candidates=[save.returnPage,...[...(save.history||[])].reverse(),story.type==='social'?'social':'home'];
 return candidates.find(page=>valid.has(page));
}
