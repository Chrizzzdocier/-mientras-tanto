// Editorial routing metadata; no card text or answers live here.
const families={
 S01:{laugh:['escenas','miniplanes'],connect:['gustos','perspectivas'],deep:['matices','perspectivas']},
 S02:{laugh:['dupla','rituales'],connect:['adivina','aprecio'],deep:['cuidado','aprecio']},
 S03:{laugh:['reto'],connect:['verdad'],deep:['verdad']},
 S04:{laugh:['mision','reparto'],connect:['trayectorias'],deep:['prestigio','trayectorias']},
 S05:{laugh:['inventos','lugares','superpoderes'],connect:['convivencia'],deep:['negociacion','convivencia']},
 S06:{laugh:['cadena','encaje'],connect:['escucha','estrategia'],deep:['retoequipo','estrategia']}
};
export const AMBIENCES=['laugh','connect','deep','mix'];
export function matchingAmbience(game,card,ambience){
 if(ambience==='mix')return true;
 if(card.ambience)return card.ambience.includes(ambience);
 return (families[game.id]?.[ambience]||[]).includes(card.kind);
}
export function ambienceOrder(game,ids,ambience){
 if(!AMBIENCES.includes(ambience)||ambience==='mix')return ids;
 const byId=new Map(game.cards.map(c=>[c.id,c]));
 return [...ids.filter(id=>matchingAmbience(game,byId.get(id),ambience)),...ids.filter(id=>!matchingAmbience(game,byId.get(id),ambience))];
}
