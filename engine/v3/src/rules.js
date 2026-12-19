export function evaluate(adventure, session) {
  const rule = adventure.modes[session.mode];
  const missingEvidence = rule.required.filter(id => !session.seen.includes(id));
  const missingDialogue = rule.dialogue.filter(id => !session.talked.includes(id));
  if (missingEvidence.length || missingDialogue.length) return { ok: false, reason: 'Faltan pruebas o declaraciones.', missingEvidence, missingDialogue };
  if (session.suspect !== adventure.conclusion.culprit) return { ok: false, reason: 'La persona elegida no explica los registros.' };
  const missingProof = rule.required.filter(id => !session.proof.includes(id));
  if (missingProof.length) return { ok: false, reason: 'Selecciona las pruebas que respaldan la conclusión.', missingProof };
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
