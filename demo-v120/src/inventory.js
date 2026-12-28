// Generic local object states. Facts are unlocked only by declarative actions.
export function startInventory(adventure){return { held:[],acquired:[],states:Object.fromEntries((adventure.objects||[]).map(o=>[o.id,o.initialState])),used:[] };}
export function takeObject(adventure,session,id){
 const object=adventure.objects?.find(o=>o.id===id);
 if(!object)return {ok:false,reason:'Objeto desconocido.'};
 if(!object.collectible)return {ok:false,reason:'Este objeto permanece en la escena.'};
 if((object.requires||[]).some(e=>!session.seen.includes(e)))return {ok:false,reason:'Examínalo antes de recogerlo.'};
 if(session.inventory.acquired?.includes(id))return {ok:false,reason:'Este objeto ya se recogió o se utilizó.'};
 if(!session.inventory.held.includes(id))session.inventory.held.push(id);
 session.inventory.acquired??=[];session.inventory.acquired.push(id);
 session.inventory.states[id]=object.collectedState||'recogido';
 return {ok:true,reason:`${object.title} guardado en inventario.`};
}
export function combineObjects(adventure,session,a,b){
 if(!a||!b||a===b)return {ok:false,reason:'Elige dos objetos distintos.'};
 const recipe=(adventure.recipes||[]).find(r=>r.inputs.length===2&&r.inputs.includes(a)&&r.inputs.includes(b));
 if(!recipe || ![a,b].every(id=>session.inventory.held.includes(id)))return {ok:false,reason:'Estos objetos no forman una combinación útil todavía.'};
 session.inventory.held=session.inventory.held.filter(id=>![a,b].includes(id));
 if(!session.inventory.held.includes(recipe.output))session.inventory.held.push(recipe.output);
 session.inventory.states[recipe.output]='ensamblado';session.inventory.used.push(recipe.id);
 if(recipe.reveals&&!session.seen.includes(recipe.reveals))session.seen.push(recipe.reveals);
 return {ok:true,reason:recipe.feedback||'Objeto combinado.',revealed:recipe.reveals};
}
export function setObjectState(adventure,session,id,next){
 const object=adventure.objects?.find(o=>o.id===id);
 const transition=object?.transitions?.find(t=>t.from===session.inventory.states[id]&&t.to===next);
 if(!transition || (transition.requires||[]).some(e=>!session.seen.includes(e)))return {ok:false,reason:'Necesitas otra pista o una acción distinta.'};
 session.inventory.states[id]=next;
 if(transition.reveals&&!session.seen.includes(transition.reveals))session.seen.push(transition.reveals);
 return {ok:true,reason:transition.feedback||'Objeto modificado.',revealed:transition.reveals};
}
