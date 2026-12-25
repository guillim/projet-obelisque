// T282 : le mobilier et l'église de la rue Royale sont taillés en blocs (suffixes -nord, -no, -ne) pour sortir du champ quand la
// caméra leur tourne le dos. Les essais qui lisent « le mobilier » ou « l'église » les lisent réunis.
export const SUFFIXES = ['', '-nord', '-no', '-ne'];
/** Les blocs d'un maillage du paquet réunis en un seul (mêmes attributs, index décalés) ; `undefined` s'il n'y en a aucun. */
export function reunir(paquet, nom) {
  const ms = paquet.mailles.filter(m => SUFFIXES.some(s => m.nom === nom + s));
  if (ms.length < 2) return ms[0];
  const att = {}; let n = 0; const idx = [];
  for (const m of ms) { for (const i of m.idx) idx.push(i + n); n += m.att.position.a.length / 3; }
  for (const k in ms[0].att) { const t = ms[0].att[k].t, a = new Float32Array(n * t); let o = 0; for (const m of ms) { a.set(m.att[k].a, o); o += m.att[k].a.length; } att[k] = { a, t }; }
  return { ...ms[0], att, idx: Uint32Array.from(idx), tri: idx.length / 3 };
}
