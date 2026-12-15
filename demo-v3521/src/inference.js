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
  if (!routes(claim).some(route => sameSet(route.evidence, selected) && route.interpretations.every(id => session.interpreted.includes(id))))
    return { ok: false, reason: 'Estas pruebas no sustentan exactamente la afirmación. Retira las que no aportan y revisa si falta alguna.' };
  session.demonstrated[claimId] = [...selected];
  return { ok: true, reason: claim.feedback || 'Afirmación respaldada.' };
}

export function isDemonstrated(adventure, session, claimId) {
  const claim = adventure.claims?.find(x => x.id === claimId);
  return !!claim && routes(claim).some(route => sameSet(route.evidence, session.demonstrated[claimId] || []) && route.interpretations.every(id => session.interpreted.includes(id))) &&
    (session.demonstrated[claimId] || []).every(id => session.seen.includes(id));
}
