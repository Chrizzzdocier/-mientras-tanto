import {compatible} from './catalog.js';
import {eligibleSocial,cardsFor} from './social.js';
export const roundsFor=(item,players,game=null,filters=null)=>{
 const desired=Math.ceil(10/Math.max(1,players))*Math.max(1,players);
 if(!game||!filters||!filters.topics?.length)return desired;
 const cards=cardsFor(game,filters.age,filters.trust,filters.ambience,['S01','S02'].includes(item.id)?filters.topics:[]);
 const available=game.category==='reto'?Math.min(cards.filter(c=>c.kind==='verdad').length,cards.filter(c=>c.kind==='reto').length):cards.length;
 return Math.min(desired,available);
};
export function eligibleGames(catalog,socialIndex,filters,{socialOnly=false}={}){
 const known=new Map((socialIndex?.games||[]).map(game=>[game.id,game]));
 return compatible(catalog,filters).filter(item=>{
  if(item.engine==='trivia'&&socialIndex?.questions){const level={casual:0,normal:1,expert:2};return !socialOnly&&socialIndex.trivia===item.contentVersion&&socialIndex.questions.some(q=>q.game===item.id&&q.minAge<=filters.age&&level[q.difficulty]<=level[filters.difficulty]&&(item.id!=='Q01'||!filters.cultureTopics?.length||filters.cultureTopics.includes(q.category)));}
  if(item.engine!=='social')return !socialOnly;
  const game=known.get(item.id);if(!game||game.version!==item.contentVersion)return false;
  return eligibleSocial(game,{players:filters.players,age:filters.age,trust:filters.trust,
   ambience:filters.ambience,topics:['S01','S02'].includes(item.id)?filters.topics:[],rounds:roundsFor(item,filters.players,game,filters)});
 });
}
export function mayStart(item,catalog,socialIndex,filters){return eligibleGames(catalog,socialIndex,filters).some(x=>x.id===item.id)}
