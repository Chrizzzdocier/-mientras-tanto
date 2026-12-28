import { isDemonstrated } from './inference.js';
import { layersComplete } from './modes/layers.js';
export function evaluate(adventure, session) {
  const rule = adventure.modes[session.mode];
  if(adventure.type==='escape'){
    const missing=(rule.required||[]).filter(id=>!session.seen.includes(id));
    if(missing.length)return {ok:false,reason:'Falta consultar '+missing.length+' '+(missing.length===1?'fuente necesaria':'fuentes necesarias')+' de esta aventura. Revisa las escenas y el cuaderno.'};
    if((rule.requiredInterpretations||[]).some(id=>!session.interpreted.includes(id)))return {ok:false,reason:'Todavía falta interpretar una comparación necesaria. Contrasta los documentos de la aventura.'};
    const objects=(rule.requiredObjects||[]).filter(id=>!session.inventory?.held.includes(id));
    if(objects.length)return {ok:false,reason:'Falta preparar '+objects.map(id=>adventure.objects?.find(o=>o.id===id)?.title||'un objeto necesario').join(', ')+'. Revisa la mochila.'};
    if(adventure.escape.kind==='layers'){
      if(!session.layers?.installed)return {ok:false,reason:adventure.id==='ME02'?'Instala el difusor antes de registrar las placas.':'Instala el visor antes de registrar las capas.'};
      const remaining=adventure.escape.variants[session.mode].layers.filter(id=>!session.layers.layers[id]?.verified);
      return layersComplete(adventure.escape,session)?{ok:true}:{ok:false,reason:'Falta registrar: '+remaining.map(id=>adventure.escape.layers.find(l=>l.id===id).title).join(', ')+'. Comprueba sus marcas.'};
    }
    const pending=Object.entries(adventure.escape.goals).filter(([id,cell])=>session.escape?.positions[id]!==cell);
    if(pending.length)return {ok:false,reason:'Aún falta colocar: '+pending.map(([id])=>adventure.escape.pieces.find(p=>p.id===id).title).join(', ')+'. Consulta los destinos en el cuaderno.'};
    return {ok:true};
  }
  if (adventure.claims?.length) {
    if ((rule.required || []).some(id => !session.seen.includes(id)))
      return { ok: false, reason: 'Falta examinar un lugar necesario para cerrar el caso.' };
    if ((rule.objectives || []).some(id => !isDemonstrated(adventure, session, id)))
      return { ok:false, reason:'Aún faltan afirmaciones marcadas como necesarias en Hipótesis. Selecciónalas y demuestra su relación con las pruebas.' };
    if ((rule.dialogue || []).some(id => !session.talked.includes(id)))
      return { ok: false, reason: 'Falta revisar una declaración.' };
    if (adventure.conclusion.culprit && session.suspect !== adventure.conclusion.culprit)
      return { ok: false, reason: 'La persona elegida no explica todas las afirmaciones.' };
    if (adventure.conclusion.action && session.actionChoice !== adventure.conclusion.action)
      return { ok: false, reason: 'La acción final todavía no coincide con lo demostrado.' };
    if ((adventure.resolution?.prompts || []).some(p => session.answers[p.id] !== p.correct))
      return { ok: false, reason: 'Revisa la decisión final a partir de tus afirmaciones.' };
    return { ok: true };
  }
  const missingEvidence = rule.required.filter(id => !session.seen.includes(id));
  const missingDialogue = rule.dialogue.filter(id => !session.talked.includes(id));
  if (missingEvidence.length || missingDialogue.length) return { ok: false, reason: 'Faltan pruebas o declaraciones.', missingEvidence, missingDialogue };
  if (session.suspect !== adventure.conclusion.culprit) return { ok: false, reason: 'La persona elegida no explica los registros.' };
  const accepted = rule.acceptedEvidenceSets || [rule.required];
  if (!accepted.some(set => set.length === session.proof.length && set.every(id => session.proof.includes(id))))
    return { ok: false, reason: 'Selecciona solo las pruebas que respaldan la conclusión.' };
  return { ok: true };
}
export function attempt(adventure, session, mechanicId, answer) {
  const mechanic = adventure.mechanics.find(m => m.id === mechanicId);
  if (!mechanic) return { ok: false, reason: 'Mecánica desconocida.' };
  if (!(mechanic.requires || []).every(id => session.seen.includes(id))) return { ok: false, reason: 'Necesitas examinar otra pista primero.' };
  if (answer !== mechanic.solution) return { ok: false, reason: 'El mecanismo sigue cerrado.' };
  if (!session.seen.includes(mechanic.reveals)) session.seen.push(mechanic.reveals);
  return { ok: true, revealed: mechanic.reveals };
}
