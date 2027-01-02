export function validateAdventure(a) {
  const errors = [];
  const add = (ok, message) => { if (!ok) errors.push(message); };
  add(a?.schemaVersion === 1, 'schemaVersion debe ser 1');
  add(typeof a?.id === 'string' && /^[a-z0-9-]+$/.test(a.id), 'id inválido');
  add(typeof a?.contentVersion === 'string', 'contentVersion obligatorio');
  for (const key of ['scenes', 'characters', 'evidence', 'mechanics']) add(Array.isArray(a?.[key]), `${key} debe ser una lista`);
  if (errors.length) return errors;
  const ids = (list, kind) => { const values = list.map(x => x.id); add(new Set(values).size === values.length, `${kind}: IDs duplicados`); return new Set(values); };
  const scenes = ids(a.scenes, 'scenes'), characters = ids(a.characters, 'characters'), evidence = ids(a.evidence, 'evidence'), mechanics = ids(a.mechanics, 'mechanics');
  for (const e of a.evidence) if (e.sceneId) add(scenes.has(e.sceneId), `escena desconocida: ${e.id}`);
  for (const scene of a.scenes) for (const o of scene.objects) { add(evidence.has(o.evidenceId), `objeto desconocido: ${o.evidenceId}`); add(o.x >= 0 && o.x <= 100 && o.y >= 0 && o.y <= 100, `posición inválida: ${o.evidenceId}`); }
  for (const m of a.mechanics) {
    add(evidence.has(m.evidenceId) && evidence.has(m.reveals), `evidencia de mecánica desconocida: ${m.id}`);
    for (const dep of m.requires || []) add(evidence.has(dep), `dependencia desconocida: ${dep}`);
    add(typeof m.solution === 'string' && m.solution.length > 0, `solución ausente: ${m.id}`);
  }
  const allDialogue = a.characters.flatMap(c => c.dialogue.map(d => d.id));
  const dialogue = new Set(allDialogue);
  add(dialogue.size === allDialogue.length, 'diálogos duplicados');
  for (const [name, rule] of Object.entries(a.modes || {})) {
    for (const id of rule.required || []) add(evidence.has(id), `${name}: evidencia desconocida ${id}`);
    for (const id of rule.dialogue || []) add(dialogue.has(id), `${name}: diálogo desconocido ${id}`);
  }
  add(characters.has(a.conclusion?.culprit), 'culpable desconocido');
  add(mechanics.size === a.mechanics.length, 'mecánicas duplicadas');
  return errors;
}
