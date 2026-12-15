import {compatible} from './catalog.js';
import {eligibleSocial} from './social.js';
export const roundsFor=(item,players)=>item.id==='S01'?Math.max(6,players):6;
export function eligibleGames(catalog,socialIndex,filters,{socialOnly=false}={}){
 const known=new Map((socialIndex?.games||[]).map(game=>[game.id,game]));
 return compatible(catalog,filters).filter(item=>{
  if(item.engine!=='social')return !socialOnly;
  const game=known.get(item.id);if(!game||game.version!==item.contentVersion)return false;
  return eligibleSocial(game,{players:filters.players,age:filters.age,trust:filters.trust,
   ambience:filters.ambience,rounds:roundsFor(item,filters.players)});
 });
}
export function mayStart(item,catalog,socialIndex,filters){return eligibleGames(catalog,socialIndex,filters).some(x=>x.id===item.id)}
