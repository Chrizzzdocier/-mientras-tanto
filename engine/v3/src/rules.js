import { isDemonstrated } from './inference.js';
import { layersComplete } from './modes/layers.js';
export function evaluate(adventure, session) {
  const rule = adventure.modes[session.mode];
  if(adventure.type==='escape'){
    if((rule.required||[]).some(id=>!session.seen.includes(id)))return {ok:false,reason:'Consulta el plano y los destinos para comprobar ambos trayectos.'};
    if((rule.requiredInterpretations||[]).some(id=>!session.interpreted.includes(id)))return {ok:false,reason:'Contrasta la guía con la fecha de la matriz antes de imprimir.'};
    if((rule.requiredObjects||[]).some(id=>!session.inventory?.held.includes(id)))return {ok:false,reason:'Prepara la guía de la ruta con los objetos encontrados.'};
    if(adventure.escape.kind==='layers')return layersComplete(adventure.escape,session)?{ok:true}:{ok:false,reason:'Protege la ventana y registra todas las capas vigentes.'};
    if(!session.escape || !Object.entries(adventure.escape.goals).every(([id,cell])=>session.escape.positions[id]===cell))
      return {ok:false,reason:'La persona y el carro deben llegar a sus dos destinos.'};
    return {ok:true};
  }
  if (adventure.claims?.length) {
    if ((rule.required || []).some(id => !session.seen.includes(id)))
      return { ok: false, reason: 'Falta examinar un lugar necesario para cerrar el caso.' };
    if ((rule.objectives || []).some(id => !isDemonstrated(adventure, session, id)))
      return { ok: false, reason: 'Falta demostrar una afirmación de este caso.' };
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
