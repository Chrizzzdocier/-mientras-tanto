import {canOperateBoard,legalMoves} from '../modes/escape.js';

export function escapeLabel(story){
  return story.presentation?.label || (story.escape?.kind==='layers'?'Mesa de luz':'Tablero espacial');
}
export function escapeModeDescription(story, mode){
  return story.presentation?.modeDescriptions?.[mode] || {
    casual:'Pistas esenciales y recorrido guiado',
    normal:'Interpretación y maniobras adicionales',
    expert:'Contrasta las fuentes y completa las variantes'
  }[mode] || '';
}

export function renderBoardView(story,state,button,escape){
 const config=story.escape,b=state.escape,p=story.presentation||{};
 const titles=new Map(config.pieces.map(x=>[x.id,x.title]));
 const occupant=cell=>Object.entries(b.positions).find(([,v])=>v===cell)?.[0];
 const goals=new Map(Object.entries(config.goals).map(([id,cell])=>[cell,config.pieces.find(x=>x.id===id)]));
 const gate=canOperateBoard(config,state);
 const available=gate.ok&&b.selected?legalMoves(config,b,b.selected):[];
 const rows=new Set(config.cells.map(c=>c[0])).size;
 const cols=new Set(config.cells.map(c=>c.slice(1))).size;
 const squares=config.cells.map(cell=>{
   const id=occupant(cell),piece=config.pieces.find(x=>x.id===id),goal=goals.get(cell),selected=id===b.selected,reachable=available.includes(cell);
   const annotation=[cell,piece?.title||'Casilla libre',goal&&'Meta de '+goal.title,reachable&&'movimiento posible'].filter(Boolean).join('. ');
   return button(`<small>${escape(cell)}</small><span aria-hidden="true">${piece?.asset?`<img src="${escape(piece.asset)}" alt="">`:escape(piece?.symbol||goal?.symbol||'·')}</span><em>${escape(piece?.title||(goal&&'Meta de '+goal.title)||'')}</em>`,id?'select-piece':'move-selected',id||cell,`board-cell ${id?'occupied':''} ${selected?'selected':''} ${reachable?'reachable':''}`).replace('<button ',`<button aria-label="${escape(annotation)}"${id?` aria-pressed="${selected}"`:''} `);
 }).join('');
 const title=p.label||'Despeja y asegura los rieles';
 const targets=Object.entries(config.goals).map(([id,cell])=>`<li>${escape(titles.get(id))} → <strong>${escape(cell)}</strong></li>`).join('');
 return `<div class="board-intro"><span class="eyebrow">${escape(p.eyebrow||'MECANISMO · TABLERO ESPACIAL')}</span><h1>${escape(title)}</h1><p>${escape(p.goal||'Coloca cada ficha en su destino.')}</p>${p.description?`<p>${escape(p.description)}</p>`:''}<ul class="board-goals" aria-label="Destinos del tablero">${targets}</ul><p>Toca una ficha y luego un cuadro contiguo.</p>${gate.ok?'':`<p class="prompt">${escape(gate.reason)}</p>`}</div><div class="library-set"><div class="board-grid" data-cols="${cols}" role="group" aria-label="Tablero espacial: ${rows} filas y ${cols} columnas">${squares}</div></div><p class="board-status" role="status">${b.completed?escape(p.boardComplete||'Posiciones aseguradas. Presenta la resolución.'):b.selected?`${escape(titles.get(b.selected))}: ${available.length} cuadros disponibles.`:'Toca una ficha para mostrar sus movimientos.'}</p><div class="board-tools">${button('Deshacer paso','undo','','quiet')}${button(state.restartArmed?'Confirmar reinicio':'Reiniciar tablero','restart-board','','quiet')}${button('Consultar plano','go','notes','quiet')}</div>${button(escape(p.solveLabel||'Comprobar salida'),'solve','','primary full')}`;
}
