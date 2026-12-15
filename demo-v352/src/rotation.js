// Only IDs survive between spins. Business-protected selection stays on Business.
export function rotatingPick(items,history=[],random=Math.random){
 if(!items.length)return null;
 const ids=new Set(items.map(x=>x.id)),recent=history.filter(id=>ids.has(id));
 const previous=recent.at(-1),other=items.filter(x=>x.id!==previous);
 const pool=other.length?other:items;
 const least=Math.min(...pool.map(x=>recent.lastIndexOf(x.id)));
 const choices=pool.filter(x=>recent.lastIndexOf(x.id)===least);
 const chosen=choices[Math.min(choices.length-1,Math.floor(Math.max(0,Math.min(.999999,random()))*choices.length))];
 return chosen;
}
export function recordSpin(history=[],id,limit=64){return [...history.filter(x=>typeof x==='string'),id].slice(-limit)}
