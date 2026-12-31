import fs from 'node:fs';
import path from 'node:path';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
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
const ouvrir = async nom => { const cat = ZONES.find(z => z.nom === nom), t = fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(cat)), 'latin1'); return { cat, paquet: lirePaquet(await decompresser(deBase64(t)), cat, t.length) }; };
/** T556 : la rue Royale et la place de la Madeleine sont deux lieux ; les essais qui les ont vues naître d'un seul tenant les lisent réunies :
 *  { CAT, paquet, rue, place }. Sans les vues lointaines que chacune a de l'autre. L'atlas des façades est celui de la rue, d'ordonnée `v`. */
export async function rueEtPlace() {
  const rue = await ouvrir('royale'), place = await ouvrir('madeleine'), noms = new Map(), tour = m => ({ ...m, nom: m.nom.replace(/^madeleine-/, 'royale-') });
  const h = place.paquet.tex.find(t => t.nom === 'facade').h, H = 2048, A = 1064, B = 1784, large = v => { const r = v * h, s = A + (B - A) / 4; return (r <= A ? r : r >= s ? r + B - s : A + (r - A) * 4) / H; };
  for (const m of [...rue.paquet.mailles.filter(q => !q.nom.startsWith('loin-') && !q.nom.startsWith('porte')), ...place.paquet.mailles.filter(q => !q.modele && !/^(repli-|porte$)/.test(q.nom)).map(tour)]) {
    if (m.mat.startsWith('z-mur') && place.paquet.mailles.some(q => q.att === m.att)) { const a = m.att.uv.a.slice(); for (let i = 1; i < a.length; i += 2) a[i] = large(a[i]); m.att = { ...m.att, uv: { ...m.att.uv, a } }; }
    noms.set(m.nom, noms.has(m.nom) ? reunir({ mailles: [noms.get(m.nom), m] }, m.nom) : m);
  }
  const cle = s => JSON.stringify(s), union = (a, b) => [...new Map([...a, ...b].map(q => [cle(q), q])).values()], P = rue.paquet, Q = place.paquet, lot = P.inst[0], poses = new Map();
  for (const p of [lot.poses, Q.inst[0].poses]) for (let i = 0; i < p.length; i += 5) poses.set(cle([...p.slice(i, i + 5)]), [...p.slice(i, i + 5)]);
  const paquet = { ...P, mailles: [...noms.values()], inst: [{ ...lot, poses: Float32Array.from([...poses.values()].flat()) }], mats: union(P.mats, Q.mats), tex: P.tex.map(t => (t.nom === 'eglise' ? Q.tex.find(q => q.nom === t.nom) : t)),
    sim: { ...P.sim, aire: [...P.sim.aire, ...Q.sim.aire], solides: union(P.sim.solides, Q.sim.solides), trottoirs: [...P.sim.trottoirs, ...Q.sim.trottoirs] }, vie: { ...P.vie, mobilier: [...P.vie.mobilier, ...Q.vie.mobilier] } };
  return { CAT: { ...rue.cat, aire: [...rue.cat.aire, ...place.cat.aire] }, paquet, rue, place };
}
/** T559 : le boulevard et l'Opéra, un lieu coupé en deux ; les essais d'avant les lisent réunis : { paquet, ouest, est }, sans les vues lointaines que
 *  chacun a de l'autre. L'enfant a son propre rangement de l'atlas des grands magasins : ses UV ne se comparent pas à ceux du parent. */
export async function boulevard() {
  const ouest = await ouvrir('haussmann'), est = await ouvrir('opera'), noms = new Map(), P = ouest.paquet, Q = est.paquet, union = (a, b) => [...new Map([...a, ...b].map(q => [JSON.stringify(q), q])).values()];
  for (const m of [...P.mailles.filter(q => !/^(loin-|porte-)opera/.test(q.nom)), ...Q.mailles.filter(q => !q.modele && !/^(repli-|porte$)/.test(q.nom)).map(q => ({ ...q, nom: q.nom.replace(/^opera-/, 'haussmann-') }))]) noms.set(m.nom, noms.has(m.nom) ? reunir({ mailles: [noms.get(m.nom), m] }, m.nom) : m);
  const poses = new Map(); for (const p of [P.inst[0].poses, Q.inst[0].poses]) for (let i = 0; i < p.length; i += 5) poses.set(JSON.stringify([...p.slice(i, i + 5)]), [...p.slice(i, i + 5)]);
  const deux = k => [...P.vie[k], ...Q.vie[k]], paquet = { ...P, mailles: [...noms.values()], mats: [...new Map([...P.mats, ...Q.mats].map(m => [m.nom, m])).values()], inst: [{ ...P.inst[0], poses: Float32Array.from([...poses.values()].flat()) }],
    sim: { ...P.sim, aire: [...P.sim.aire, ...Q.sim.aire], solides: union(P.sim.solides, Q.sim.solides), trottoirs: [...P.sim.trottoirs, ...Q.sim.trottoirs] }, vie: { ...P.vie, garees: deux('garees'), mobilier: deux('mobilier'), velos: deux('velos') } };
  return { paquet, ouest, est };
}
