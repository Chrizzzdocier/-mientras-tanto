export function comparisonForPair(adventure, pair) {
  return (adventure.comparisons || []).find(c => pair.length === 2 && pair.includes(c.left) && pair.includes(c.right));
}

export function renderComparison(adventure, session, button, escape, evidence) {
  const selected=session.compareSelection;
  const comparison=comparisonForPair(adventure,selected);
  const cards=selected.map(id=>{const e=evidence(id);return `<article class="compare-card"><small>${escape(e.source||'Registro')}</small><h2>${escape(e.title)}</h2><p>${escape(e.detail)}</p></article>`}).join('');
  return `<section class="intro"><span class="eyebrow">MESA DE COMPARACIÓN</span><h1>¿Qué dicen juntas?</h1><p>Selecciona dos fuentes del cuaderno y decide cuál relación sostienen. Encontrar una prueba todavía no demuestra una afirmación.</p></section><div class="compare-grid">${cards||'<p>Selecciona la primera fuente.</p>'}</div><h2>Fuentes disponibles</h2><div class="stack">${session.seen.map(id=>button(escape(evidence(id).title),'compare-select',id,'tile '+(selected.includes(id)?'selected':''))).join('')}</div>${selected.length===2?(comparison?`<h2>Interpreta la relación</h2><div class="stack">${comparison.relations.map(r=>button(escape(r.label),'interpret',`${comparison.id}:${r.id}`,'tile')).join('')}</div>${session.interpreted.includes(comparison.id)?'<p class="success">Relación interpretada ✓</p>':''}`:'<p class="prompt">Estas fuentes no comparten una comparación definida. Elige otra pareja.</p>'):''}`;
}
