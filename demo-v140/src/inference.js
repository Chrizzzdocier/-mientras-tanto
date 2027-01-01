const sameSet = (a, b) => a.length === b.length && new Set(a).size === a.length && a.every(id => b.includes(id));
const routes = claim => claim.proofRoutes || claim.acceptedSets.map(evidence => ({ evidence, interpretations: claim.requiresInterpretations || [] }));

export function interpret(adventure, session, comparisonId, relationId) {
  const comparison = adventure.comparisons?.find(x => x.id === comparisonId);
  if (!comparison) return { ok: false, reason: 'Comparación desconocida.' };
  if (![comparison.left, comparison.right].every(id => session.seen.includes(id)))
    return { ok: false, reason: 'Examina primero las dos fuentes.' };
  if (comparison.correctRelation !== relationId)
    return { ok: false, reason: 'Esa relación no explica las dos fuentes. Revisa sus detalles.' };
  if (!session.interpreted.includes(comparisonId)) session.interpreted.push(comparisonId);
  return { ok: true, reason: comparison.explanation };
}

export function demonstrate(adventure, session, claimId, selected) {
  const claim = adventure.claims?.find(x => x.id === claimId);
  if (!claim) return { ok: false, reason: 'Afirmación desconocida.' };
  if (!selected.length || !selected.every(id => session.seen.includes(id)))
    return { ok: false, reason: 'Examina las fuentes antes de usarlas.' };
  const options = routes(claim);
  const exact = options.filter(route => sameSet(route.evidence, selected));
  if (!exact.some(route => route.interpretations.every(id => session.interpreted.includes(id)))) {
    if (exact.length) return {ok:false,reason:'Las fuentes son pertinentes. Falta interpretar su relación en Comparar; después vuelve a demostrar la afirmación.'};
    // Describe the type of correction, never the IDs or the answer.
    const differences = options.map(route => ({missing:route.evidence.filter(id=>!selected.includes(id)).length,extra:selected.filter(id=>!route.evidence.includes(id)).length}));
    const best = Math.min(...differences.map(d=>d.missing+d.extra));
    const closest = differences.filter(d=>d.missing+d.extra===best);
    const reason = closest.every(d=>d.missing===0&&d.extra>0)?'Hay fuentes de más. Retira las que no respaldan esta afirmación.':
      closest.every(d=>d.extra===0&&d.missing>0)?'La selección está incompleta. Añade otra fuente del cuaderno o explora lo que falta.':
      'La selección necesita una combinación diferente. Revisa qué aporta cada fuente; puedes quitar o sustituir alguna.';
    return {ok:false,reason:'Estas pruebas no sustentan todavía la afirmación. '+reason};
  }
  session.demonstrated[claimId] = [...selected];
  return { ok: true, reason: claim.feedback || 'Afirmación respaldada.' };
}

export function isDemonstrated(adventure, session, claimId) {
  const claim = adventure.claims?.find(x => x.id === claimId);
  return !!claim && routes(claim).some(route => sameSet(route.evidence, session.demonstrated[claimId] || []) && route.interpretations.every(id => session.interpreted.includes(id))) &&
    (session.demonstrated[claimId] || []).every(id => session.seen.includes(id));
}
