export const SAVE_VERSION = 1;
export function fresh(adventure, mode = 'normal') {
  return { saveVersion: SAVE_VERSION, adventureId: adventure.id, contentVersion: adventure.contentVersion,
    mode, page: 'home', history: [], selectedEvidence: null, selectedDialogue: null,
    seen: [], talked: [], puzzles: {}, suspect: null, proof: [], hints: 0, completed: false };
}
export function restore(raw, adventure) {
  let s; try { s = JSON.parse(raw); } catch { return fresh(adventure); }
  if (!s || s.saveVersion !== SAVE_VERSION || s.adventureId !== adventure.id || s.contentVersion !== adventure.contentVersion ||
      !adventure.modes[s.mode] || !Array.isArray(s.history) || !Array.isArray(s.seen) || !Array.isArray(s.talked) ||
      !Array.isArray(s.proof) || typeof s.puzzles !== 'object' || s.puzzles === null) return fresh(adventure);
  const pages = new Set(['home', 'hub', 'notes', 'suspects', 'accuse', 'win',
    ...adventure.scenes.map(r => r.id), ...adventure.characters.map(c => `person:${c.id}`), ...adventure.mechanics.map(m => `puzzle:${m.id}`)]);
  const evid = new Set(adventure.evidence.map(e => e.id));
  const dialogue = new Set(adventure.characters.flatMap(c => c.dialogue.map(d => d.id)));
  if (!pages.has(s.page) || !s.history.every(x => pages.has(x)) || !s.seen.every(x => evid.has(x)) ||
      !s.talked.every(x => dialogue.has(x)) || !s.proof.every(x => evid.has(x)) ||
      (s.selectedEvidence !== null && !evid.has(s.selectedEvidence)) ||
      (s.selectedDialogue !== null && !dialogue.has(s.selectedDialogue))) return fresh(adventure);
  return { ...fresh(adventure, s.mode), ...s, seen: [...new Set(s.seen)], talked: [...new Set(s.talked)], proof: [...new Set(s.proof)] };
}
export function createStore(storage, adventure) {
  const key = `mt:v3:${adventure.id}`;
  let available = true;
  let raw = null;
  try { raw = storage.getItem(key); } catch { available = false; }
  return { key, available: () => available, load: () => restore(raw, adventure),
    save(session) { try { storage.setItem(key, JSON.stringify(session)); raw = JSON.stringify(session); } catch { available = false; } } };
}
