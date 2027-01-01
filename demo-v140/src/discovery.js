// Discovery choices never authorize a game. [] explicitly means every compatible option.
export const ROUTES=[
 {id:'connect',label:'Conocernos',tone:'sage',games:['S01','S02','P12']},
 {id:'laugh',label:'Reír',tone:'yellow',games:['S04','S05','S06','P10','P11']},
 {id:'truth',label:'Verdad o reto',tone:'pink',games:['S03','P13']},
 {id:'culture',label:'Cultura general',tone:'lavender',games:['Q01','Q02','P14','P15','P19','P20','P21','P22']},
 {id:'mystery',label:'Misterios',tone:'sage',games:['receta-secreta','C01','C07','P16']},
 {id:'escape',label:'Escape rooms',tone:'caramel',games:['A06','ER05','ME01','ME02']},
 {id:'board',label:'Juegos de mesa',tone:'mint',games:['B01','B02','B03','B04','B05','B06']},
 {id:'short',label:'En corto',tone:'peach',games:['P01','P02','P03','P04','P05','P06','P07','P08','P09','P17','P18']}
];
export const TOPICS=[
 ['dreams','Sueños y metas'],['hobbies','Gustos y pasatiempos'],['preferences','Preferencias'],
 ['memories','Recuerdos y experiencias'],['art','Arte y creatividad'],['values','Personalidad y valores'],
 ['life','Perspectivas de vida'],['relationships','Relaciones y amistad']
];
export const CULTURE_TOPICS=[['ciencia','Ciencia'],['arte','Arte'],['cine','Cine'],['musica','Música'],['historia','Historia'],['geografia','Geografía'],['curiosidades','Curiosidades']];
const ids=new Set(ROUTES.map(r=>r.id)),topics=new Set(TOPICS.map(t=>t[0]));
export function restorePreferences(raw){let data;try{data=JSON.parse(raw)}catch{}
 return {categories:Array.isArray(data?.categories)?[...new Set(data.categories.filter(x=>ids.has(x)))]:[],
  topics:Array.isArray(data?.topics)?[...new Set(data.topics.filter(x=>topics.has(x)))]:[],
  cultureTopics:Array.isArray(data?.cultureTopics)?[...new Set(data.cultureTopics.filter(x=>CULTURE_TOPICS.some(t=>t[0]===x)))]:[],
  votes:Array.isArray(data?.votes)?data.votes.slice(0,8).filter(v=>Array.isArray(v)).map(v=>[...new Set(v.filter(x=>ROUTES.some(r=>r.games.includes(x))))]):[],
  unionConsent:false};}
export function toggle(list,id){return list.includes(id)?list.filter(x=>x!==id):[...list,id]}
export function routeItems(items,selected=[]){const chosen=selected.length?ROUTES.filter(r=>selected.includes(r.id)):ROUTES;
 const allowed=new Set(chosen.flatMap(r=>r.games));return items.filter(x=>allowed.has(x.id));}
export function intersection(votes,valid){const allowed=new Set(valid);if(!votes.length)return [...valid];
 return [...allowed].filter(id=>votes.every(v=>v.includes(id)));}
