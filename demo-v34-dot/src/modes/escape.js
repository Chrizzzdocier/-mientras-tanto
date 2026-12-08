// Small grid engine: all geometry and constraints come from adventure.escape.
export function startBoard(config, mode) {
  const variant=config.variants[mode];
  return { positions: { ...variant.positions }, selected: null, moves: [], completed: false };
}
export function canOperateBoard(config,session){
 const missing=(config.boardRequires?.[session.mode]||[]).filter(id=>!session.seen.includes(id));
 return missing.length?{ok:false,reason:config.messages?.blockedBoard||'Prepara y consulta la guía de rieles antes de mover los muebles.'}:{ok:true};
}
const coord=cell=>({row:cell.charCodeAt(0)-65,col:Number(cell.slice(1))});
export function legalMoves(config, board, pieceId) {
  const piece=config.pieces.find(p=>p.id===pieceId), from=board.positions[pieceId];
  if(!piece||!from)return [];
  const a=coord(from), occupied=new Set(Object.entries(board.positions).filter(([id])=>id!==pieceId).map(([,pos])=>pos));
  return config.cells.filter(cell=>{
    const b=coord(cell);
    return Math.abs(a.row-b.row)+Math.abs(a.col-b.col)===1 && !occupied.has(cell) &&
      (!piece.allowedRows || piece.allowedRows.includes(cell[0])) &&
      (!piece.allowedCols || piece.allowedCols.includes(b.col)) &&
      (!piece.forbidEdges || !piece.forbidEdges.some(([one,two])=>one===from&&two===cell||one===cell&&two===from)) &&
      (!piece.edges || piece.edges.some(([one,two])=>one===from&&two===cell||one===cell&&two===from));
  });
}
export function movePiece(config, board, pieceId, destination) {
  const piece=config.pieces.find(p=>p.id===pieceId);
  if(!piece)return {ok:false,reason:'Ficha desconocida.'};
  if(!config.cells.includes(destination))return {ok:false,reason:'Ese cuadro queda fuera del mapa.'};
  if(!legalMoves(config,board,pieceId).includes(destination))return {ok:false,reason:'Solo puedes avanzar un cuadro libre siguiendo el riel de esa pieza.'};
  board.moves.push({...board.positions});board.positions[pieceId]=destination;
  board.completed=Object.entries(config.goals).every(([id,goal])=>board.positions[id]===goal);
  return {ok:true,completed:board.completed};
}
export function undoMove(config,board){
  if(!board.moves.length)return false;
  board.positions=board.moves.pop();board.completed=Object.entries(config.goals).every(([id,goal])=>board.positions[id]===goal);
  return true;
}
export function analyzeBoard(config, mode, limit=250000){
  const initial=startBoard(config,mode),key=p=>config.pieces.map(piece=>p[piece.id]||'-').join('|');
  const queue=[{positions:initial.positions,depth:0}],seen=new Set([key(initial.positions)]);
  for(let i=0;i<queue.length;i++){
    const {positions,depth}=queue[i];if(Object.entries(config.goals).every(([id,g])=>positions[id]===g))return {solvable:true,depth,states:seen.size};
    if(seen.size>=limit)return {solvable:false,limit:true,states:seen.size};
    for(const piece of config.pieces){if(!positions[piece.id])continue;for(const dest of legalMoves(config,{positions},piece.id)){
      const next={...positions,[piece.id]:dest},k=key(next);if(!seen.has(k)){seen.add(k);queue.push({positions:next,depth:depth+1});}
    }}
  }
  return {solvable:false,states:seen.size};
}
