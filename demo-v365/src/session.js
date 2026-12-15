import { startBoard } from './modes/escape.js';
import { startInventory } from './inventory.js';
import { startLayers } from './modes/layers.js';
export const SAVE_VERSION = 1;
export function fresh(adventure, mode = 'normal') {
  return { saveVersion: SAVE_VERSION, adventureId: adventure.id, contentVersion: adventure.contentVersion,
    mode, page: 'home', history: [], selectedEvidence: null, selectedDialogue: null,
    seen: [], talked: [], puzzles: {}, suspect: null, proof: [], hints: 0, completed: false,
    interpreted: [], demonstrated: {}, claimSelections: {}, compareSelection: [], selectedClaim: null,
    actionChoice: null, answers: {}, focusKey: null, scrollByPage: {}, viewSnapshots: [],
    escape: adventure.escape?.kind !== 'layers' && adventure.escape ? startBoard(adventure.escape,mode) : null,
    layers: adventure.escape?.kind === 'layers' ? startLayers(adventure.escape) : null,
    inventory: startInventory(adventure), inventorySelection: [], assemblySelections: {}, hintStep: 0, restartArmed:false,
    activeSeconds:0, businessStarted:false, businessCompleted:false };
}
export function restore(raw, adventure) {
  let s; try { s = JSON.parse(raw); } catch { return fresh(adventure); }
  const compatiblePilot = s?.adventureId === 'receta-secreta' && s?.contentVersion === '3.0.0' && adventure.contentVersion === '3.0.1';
  const compatibleV31 = ['A06','C07'].includes(adventure.id) && s?.contentVersion === '3.1.0' && ['3.2.0','3.3.0'].includes(adventure.contentVersion);
  const compatibleV32 = ['A06','C07','ER05'].includes(adventure.id) && s?.contentVersion === '3.2.0' && adventure.contentVersion === '3.3.0';
  if (!s || s.saveVersion !== SAVE_VERSION || s.adventureId !== adventure.id || (!compatiblePilot && !compatibleV31 && !compatibleV32 && s.contentVersion !== adventure.contentVersion) ||
      !adventure.modes[s.mode] || !Array.isArray(s.history) || !Array.isArray(s.seen) || !Array.isArray(s.talked) ||
      !Array.isArray(s.proof) || typeof s.puzzles !== 'object' || s.puzzles === null) return fresh(adventure);
  const pages = new Set(['home', 'hub', 'notes', 'suspects', 'accuse', 'compare', 'catalog', 'win', 'board', 'inventory',
    ...adventure.scenes.map(r => r.id), ...adventure.characters.map(c => `person:${c.id}`), ...adventure.mechanics.map(m => `puzzle:${m.id}`)]);
  const evid = new Set(adventure.evidence.map(e => e.id));
  const dialogue = new Set(adventure.characters.flatMap(c => c.dialogue.map(d => d.id)));
  const comparisons = new Set((adventure.comparisons || []).map(c => c.id));
  const claims = new Set((adventure.claims || []).map(c => c.id));
  const objects = new Set((adventure.objects || []).map(o => o.id));
  if (!pages.has(s.page) || !s.history.every(x => pages.has(x)) || !s.seen.every(x => evid.has(x)) ||
      !s.talked.every(x => dialogue.has(x)) || !s.proof.every(x => evid.has(x)) ||
      (s.interpreted && (!Array.isArray(s.interpreted) || !s.interpreted.every(x => comparisons.has(x)))) ||
      (s.demonstrated && (typeof s.demonstrated !== 'object' || Object.keys(s.demonstrated).some(x => !claims.has(x)))) ||
      (s.selectedEvidence !== null && !evid.has(s.selectedEvidence)) ||
      (s.selectedDialogue !== null && !dialogue.has(s.selectedDialogue)) ||
      (s.inventory?.held && (!Array.isArray(s.inventory.held)||!s.inventory.held.every(id=>objects.has(id)))) ||
      (s.inventorySelection && (!Array.isArray(s.inventorySelection)||!s.inventorySelection.every(id=>objects.has(id)))) ||
      (s.inventory?.acquired && (!Array.isArray(s.inventory.acquired)||!s.inventory.acquired.every(id=>objects.has(id)))) ||
      (adventure.escape?.kind === 'layers' && (!s.layers || typeof s.layers.installed !== 'boolean' || !s.layers.layers || adventure.escape.layers.some(l=>{
        const state=s.layers.layers[l.id];return !state || ![0,1,2,3].includes(state.rotation) || typeof state.flipped !== 'boolean' || typeof state.verified !== 'boolean' || (state.verified && (state.rotation!==l.target.rotation || state.flipped!==l.target.flipped));
      }))) ||
      (adventure.escape && adventure.escape.kind !== 'layers' && (!s.escape || Object.entries(s.escape.positions||{}).some(([id,cell])=>!adventure.escape.pieces.some(p=>p.id===id)||!adventure.escape.cells.includes(cell)) ||
        Object.keys(adventure.escape.variants[s.mode].positions).some(id=>!s.escape.positions[id]) ||
        new Set(Object.values(s.escape.positions)).size!==Object.keys(s.escape.positions).length ||
        Object.entries(s.escape.positions).some(([id,cell])=>{const p=adventure.escape.pieces.find(x=>x.id===id);return (p.allowedRows&&!p.allowedRows.includes(cell[0]))||(p.allowedCols&&!p.allowedCols.includes(Number(cell.slice(1))));})))) return fresh(adventure);
  return { ...fresh(adventure, s.mode), ...s, contentVersion: adventure.contentVersion,
    seen: [...new Set(s.seen)], talked: [...new Set(s.talked)], proof: [...new Set(s.proof)], interpreted: [...new Set(s.interpreted || [])],
    inventory:{...startInventory(adventure),...s.inventory,acquired:s.inventory?.acquired||[...(s.inventory?.held||[]),...(s.inventory?.used||[]).flatMap(id=>(adventure.recipes||[]).find(r=>r.id===id)?.inputs||[])]} };
}
export function createStore(storage, adventure, scope = '') {
  const key = `mt:v3:${scope?scope+':':''}${adventure.id}`;
  let available = true;
  let raw = null;
  try { raw = storage.getItem(key); } catch { available = false; }
  return { key, available: () => available, load: () => restore(raw, adventure),
    save(session) { try { storage.setItem(key, JSON.stringify(session)); raw = JSON.stringify(session); } catch { available = false; } } };
}
