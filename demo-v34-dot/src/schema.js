import { analyzeBoard } from './modes/escape.js';
export function validateAdventure(a) {
  const errors = [];
  const add = (ok, message) => { if (!ok) errors.push(message); };
  add(a?.schemaVersion === 1, 'schemaVersion debe ser 1');
  add(typeof a?.id === 'string' && /^[A-Za-z0-9-]+$/.test(a.id), 'id inválido');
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
    if(m.type==='assembly')add(Array.isArray(m.slots)&&m.slots.length===m.solution.split('|').length&&m.slots.every((s,i)=>s.options.some(o=>o.value===m.solution.split('|')[i])), `casillas inválidas: ${m.id}`);
  }
  const objectIds=ids(a.objects||[],'objects');
  for(const o of a.objects||[]){
    add(scenes.has(o.sceneId),`escena de objeto desconocida: ${o.id}`);
    for(const id of o.requires||[])add(evidence.has(id),`pista de objeto desconocida: ${o.id}`);
    for(const t of o.transitions||[])for(const id of [t.reveals,...(t.requires||[])].filter(Boolean))add(evidence.has(id),`transición inválida: ${o.id}`);
  }
  for(const r of a.recipes||[]){add(Array.isArray(r.inputs)&&r.inputs.length===2&&new Set(r.inputs).size===2&&r.inputs.every(id=>objectIds.has(id))&&objectIds.has(r.output),`receta de objetos inválida: ${r.id}`);if(r.reveals)add(evidence.has(r.reveals),`revelación de receta inválida: ${r.id}`);}
  const reveals=new Set([...a.mechanics.map(m=>m.reveals),...(a.recipes||[]).map(r=>r.reveals),...(a.objects||[]).flatMap(o=>(o.transitions||[]).map(t=>t.reveals))]);
  const placed=new Set(a.scenes.flatMap(scene=>scene.objects.map(o=>o.evidenceId)));
  for(const id of evidence)add(placed.has(id)||reveals.has(id),`evidencia inalcanzable: ${id}`);
  const edges=Object.fromEntries(a.mechanics.map(m=>[m.reveals,m.requires||[]]));
  const visiting=new Set(),visited=new Set();
  function walk(id){if(visiting.has(id)){add(false,`dependencia circular: ${id}`);return;}if(visited.has(id))return;visiting.add(id);for(const dep of edges[id]||[])walk(dep);visiting.delete(id);visited.add(id);}
  for(const id of Object.keys(edges))walk(id);
  const allDialogue = a.characters.flatMap(c => c.dialogue.map(d => d.id));
  const dialogue = new Set(allDialogue);
  add(dialogue.size === allDialogue.length, 'diálogos duplicados');
  const comparisons = ids(a.comparisons || [], 'comparisons');
  const claims = ids(a.claims || [], 'claims');
  for (const c of a.comparisons || []) {
    add(evidence.has(c.left) && evidence.has(c.right) && c.left !== c.right, `fuentes de comparación inválidas: ${c.id}`);
    add(Array.isArray(c.relations) && c.relations.some(r => r.id === c.correctRelation), `relación inválida: ${c.id}`);
  }
  for (const c of a.claims || []) {
    add(Array.isArray(c.acceptedSets) && c.acceptedSets.length > 0, `sin conjuntos: ${c.id}`);
    for (const set of c.acceptedSets || []) add(set.length && new Set(set).size === set.length && set.every(id => evidence.has(id)), `conjunto inválido: ${c.id}`);
    for (const id of c.requiresInterpretations || []) add(comparisons.has(id), `interpretación desconocida: ${id}`);
    for (const route of c.proofRoutes || []) {
      add(Array.isArray(route.evidence) && route.evidence.length && route.evidence.every(id => evidence.has(id)), `ruta inválida: ${c.id}`);
      add(Array.isArray(route.interpretations) && route.interpretations.every(id => comparisons.has(id)), `comparación de ruta inválida: ${c.id}`);
    }
  }
  for (const [name, rule] of Object.entries(a.modes || {})) {
    for (const id of rule.required || []) add(evidence.has(id), `${name}: evidencia desconocida ${id}`);
    for (const id of rule.dialogue || []) add(dialogue.has(id), `${name}: diálogo desconocido ${id}`);
    for (const id of rule.objectives || []) add(claims.has(id), `${name}: afirmación desconocida ${id}`);
    for (const id of rule.requiredObjects || []) add(objectIds.has(id), `${name}: objeto desconocido ${id}`);
    for (const id of rule.requiredInterpretations || []) add(comparisons.has(id), `${name}: comparación desconocida ${id}`);
  }
  add(!!a.conclusion && (!a.conclusion.culprit || characters.has(a.conclusion.culprit)), 'culpable desconocido');
  const prompts = a.resolution?.prompts || [];
  add(new Set(prompts.map(x => x.id)).size === prompts.length, 'prompts duplicados');
  for (const p of prompts) add(p.options?.some(o => o.id === p.correct), `opción final desconocida: ${p.id}`);
  if(a.type==='escape'){
    const b=a.escape;
    if(b?.kind==='layers'){
      const layers=ids(b.layers||[],'capas');
      add(objectIds.has(b.installObject),'objeto de instalación desconocido');
      for(const [mode,variant] of Object.entries(b.variants||{})){
        add(Array.isArray(variant.layers)&&variant.layers.length>0&&variant.layers.every(id=>layers.has(id)),`capas inválidas: ${mode}`);
      }
      for(const layer of b.layers||[])add([0,1,2,3].includes(layer.target?.rotation)&&typeof layer.target?.flipped==='boolean',`transformación inválida: ${layer.id}`);
    }else{
    add(!!b&&Array.isArray(b.cells)&&Array.isArray(b.pieces),'tablero inválido');
    if(b?.cells&&b?.pieces){
      const pieceIds=ids(b.pieces,'piezas');
      for(const [id,cell] of Object.entries(b.goals||{}))add(pieceIds.has(id)&&b.cells.includes(cell),`meta inválida: ${id}`);
      for(const [mode,variant] of Object.entries(b.variants||{})){
        add(Object.values(variant.positions).every(cell=>b.cells.includes(cell))&&new Set(Object.values(variant.positions)).size===Object.keys(variant.positions).length,`inicio de tablero inválido: ${mode}`);
        if(!errors.length)add(analyzeBoard(b,mode).solvable,`tablero sin solución: ${mode}`);
      }
    }
    }
  }
  add(mechanics.size === a.mechanics.length, 'mecánicas duplicadas');
  return errors;
}
