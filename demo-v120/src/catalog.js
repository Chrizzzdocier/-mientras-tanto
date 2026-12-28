// Hub descriptor shared by current mysteries and future declarative categories.
export const CATEGORIES=['escape','microescape','misterio','citas','parejas','camaraderia','verdad_reto','dilemas','familia','clasicos','cultura'];
export function validateCatalog(catalog){
 if(catalog?.schemaVersion!==2||!Array.isArray(catalog.adventures))throw Error('Invalid catalog');
 const ids=new Set();for(const item of catalog.adventures){
  if(!/^[A-Za-z0-9-]+$/.test(item.id)||ids.has(item.id)||!CATEGORIES.includes(item.category)||
   typeof item.contentVersion!=='string'||!item.contentVersion||
   !['escape','mystery','social','classic','trivia'].includes(item.engine)||
   !Number.isInteger(item.ageMin)||item.ageMin<0||!Number.isInteger(item.players?.min)||!Number.isInteger(item.players?.max)||item.players.min<1||item.players.min>item.players.max||
   !Number.isInteger(item.duration?.min)||!Number.isInteger(item.duration?.max)||item.duration.min<1||item.duration.min>item.duration.max||
   !Array.isArray(item.difficulties)||(item.engine!=='social'&&!item.difficulties.length)||item.difficulties.some(d=>!['casual','normal','expert'].includes(d))||
   (item.playable&&(!item.file||!['escape','mystery','social','classic','trivia'].includes(item.engine))))throw Error('Invalid catalog entry: '+item.id);
  ids.add(item.id);
 }return true;
}
export function compatible(catalog,{category='',players=2,maxMinutes=30,age=18,trust=1,difficulty='normal'}={}){
 return catalog.adventures.filter(item=>item.playable&&(!category||item.category===category)&&
  item.players.min<=players&&item.players.max>=players&&item.duration.min<=maxMinutes&&item.ageMin<=age&&
  (item.engine==='social'?item.confidence?.min<=trust:item.difficulties.includes(difficulty)));
}
export function spin(catalog,filters={},random=Math.random){
 const items=compatible(catalog,filters);if(!items.length)return null;
 return items[Math.min(items.length-1,Math.max(0,Math.floor(random()*items.length)))];
}
