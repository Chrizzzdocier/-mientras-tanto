// V3.4 standalone catalogue. Business binds exactly one release outside this module.
export const CATEGORIES=['escape','microescape','misterio','citas','parejas','camaraderia','verdad_reto','dilemas','familia','clasicos'];
export const DIFFICULTIES=['casual','normal','expert'];
const whole=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
const validRange=(o,min,max)=>whole(o?.min,min,max)&&whole(o?.max,o.min,max);
function nonEmpty(x){return typeof x==='string'&&x.trim().length>0;}
export function validateCatalog(catalog){
 if(catalog?.schemaVersion!==2||!Array.isArray(catalog.adventures))throw Error('Invalid catalog');
 const ids=new Set();
 for(const x of catalog.adventures){
  if(!x||typeof x.id!=='string'||!/^[A-Za-z0-9-]+$/.test(x.id)||ids.has(x.id)||!CATEGORIES.includes(x.category)||
   !nonEmpty(x.title)||!nonEmpty(x.contentVersion)||
   !['escape','mystery','social','classic'].includes(x.engine)||typeof x.playable!=='boolean'||
   !whole(x.ageMin,0,99)||!validRange(x.players,1,32)||!validRange(x.duration,1,120)||
   !Array.isArray(x.difficulties)||x.difficulties.some(d=>!DIFFICULTIES.includes(d))||new Set(x.difficulties).size!==x.difficulties.length||
   (x.engine==='social' ? (x.difficulties.length!==0||!validRange(x.confidence,1,3)) : !x.difficulties.length)||
   (x.playable&&(!['escape','mystery','social'].includes(x.engine)||typeof x.file!=='string'||!/^[a-zA-Z0-9_-]+\.json$/.test(x.file))))throw Error('Invalid catalog entry: '+x?.id);
  ids.add(x.id);
 }
 return true;
}
export function compatible(catalog,{category='',categories=[],players=1,maxMinutes=30,age=18,difficulty='normal',confidence=1}={}){
 // Historicals have their declared minimum age. Difficulty does not affect games
 // without puzzles; confidence never blocks an escape or investigation.
 if(!catalog?.adventures||!Array.isArray(categories)||categories.some(c=>!CATEGORIES.includes(c))||
   (category&&!CATEGORIES.includes(category))||!whole(players,1,32)||!whole(maxMinutes,1,120)||
   !whole(age,0,99)|| (difficulty!==''&&!DIFFICULTIES.includes(difficulty))||!whole(confidence,1,3))return [];
 const selected=categories.length?categories:category?[category]:[];
 return catalog.adventures.filter(x=>x.playable&&(!selected.length||selected.includes(x.category))&&
  x.players.min<=players&&x.players.max>=players&&x.duration.max<=maxMinutes&&x.ageMin<=age&&
  (x.engine==='social'
    ? x.confidence.min<=confidence&&x.confidence.max>=confidence
    : !difficulty||x.difficulties.includes(difficulty)));
}
export function spin(catalog,filters={},random=Math.random,{previousId}={}){
 const items=compatible(catalog,filters);if(!items.length)return null;
 const alternatives=items.filter(x=>x.id!==previousId),pool=alternatives.length?alternatives:items;
 const draw=Number(random()); if(!Number.isFinite(draw))return null;
 return pool[Math.min(pool.length-1,Math.max(0,Math.floor(draw*pool.length)))];
}
