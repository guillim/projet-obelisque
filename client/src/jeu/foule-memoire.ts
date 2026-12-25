// T315 : les gens des foules (concert, ambiance, passants d'une zone) ont le caractère et la mémoire des promeneurs (T314). La fiche est
// attachée à la place dans la foule : elle suit la personne quand elle en sort (promote) et l'attend quand elle y rentre. Ici : ce que
// la sortie et le retour y font, la réaction d'un groupe, qui cède sa place de réserve, et qui sort de la foule parce qu'il se souvient.
// Coût nul par pas tant que personne n'a de souvenir.
import { hypot } from '@shared/maths';
import { aCaractere, auteurDe, cleDe, type Vu, C_BAGARREUR, C_PEUREUX, M_FLEE, M_IDLE, makePersonne, PERSONNE_RIEN, rally, RALLY_RANGE, REPLI_IN, REPLI_OUT, retenirCoup, vieillir, VOIT_CD, VOIT_IN, VOIT_OUT, type Personne } from '@shared/npc';
import { caractereZone, fichesFoule } from '@shared/comportements/foule-fiches';
import { humeur, REGARD } from '@shared/foule-humeur';
import { specX, specY } from '@shared/concert';
import { concertView, crowd, minds, PED_AMB, PROMO_N, promo, shown, specPos } from './monde';
import { promote } from './foule';
import { nowMs } from './etat';

/** Où est une clé (pnj.ts) : reçu en argument, pour que la foule ne dépende pas des gestes. */
type Ou = (k: number) => Vu | null;
const G0 = 1000;                         // groupes de la foule parmi les esprits : au-delà de ceux des promeneurs
const FRAIS = 4;                         // s : qui vient de recevoir un geste (ou de sortir avec son groupe) garde sa place au moins ce temps
export const INVITE = -1;                 // tiré de la foule pour un câlin spontané (T311) : il cède sa place à tous les autres motifs
export const MENEURS = 2;                // bagarreurs d'un groupe qui viennent avec la victime : trois au plus agissent

interface Etat { fiches: Personne[]; suivis: Set<number>; motif: Int8Array; quand: Float64Array; t: number }
const etats = new WeakMap<object, Etat>();
function etat(): Etat {
  let e = etats.get(crowd);
  if (!e) etats.set(crowd, e = { fiches: fichesFoule(crowd), suivis: new Set(), motif: new Int8Array(PROMO_N), quand: new Float64Array(PROMO_N), t: nowMs });
  return e;
}

/** Il sort de la foule sur la place de réserve k : son esprit, neuf, reprend sa fiche et son groupe. */
export function habiller(i: number, k: number, motif: number): void {
  const e = etat(), m = minds[PED_AMB + k], g = crowd.amb.grp[i];
  m.pers = e.fiches[i]; m.g = g >= 0 ? G0 + g : -1; e.motif[k] = motif; e.quand[k] = nowMs;
}
export function rappeler(k: number, motif: number): void { const e = etat(); if (motif >= e.motif[k]) { e.motif[k] = motif; e.quand[k] = nowMs; } }
/** Il rentre dans la foule : sa fiche l'attend, l'esprit de la place de réserve ne la garde pas. */
export function quitter(k: number): void {
  const e = etat(), i = promo[k], m = minds[PED_AMB + k];
  if (e.fiches[i].souvenirs.length) e.suivis.add(i);
  m.pers = makePersonne(); m.g = -1; m.pours = 0;
}
/** La place de réserve à libérer pour un motif plus fort, -1 sinon. Ni un ami, ni qui est dans un geste ; d'abord qui ne fait plus rien,
 *  puis qui est le plus près de sa place. `ecart` : sa distance à sa place, Infinity si on le verrait la rejoindre. Un geste reçu (motif 2)
 *  ne reste jamais sans effet pour autant : faute d'un autre, il prend parmi ceux-là le plus loin de la caméra (`recul`). */
export function aCeder(motif: number, enGeste: (p: number) => boolean, ecart: (p: number) => number, recul: (p: number) => number): number {
  const e = etat();
  // rang de la place k ; `motif` ou plus : elle ne se cède pas
  const rangDe = (k: number) => {
    const p = PED_AMB + k, m = minds[p]; if (promo[k] < 0 || m.fr > 0 || enGeste(p)) return motif;
    return nowMs - e.quand[k] < FRAIS * 1000 ? e.motif[k] : e.motif[k] === INVITE ? INVITE : m.mode !== M_IDLE || m.pours > 0 ? 1 : 0;
  };
  let best = -1, rang = motif, age = -1, pres = Infinity;
  for (let k = 0; k < PROMO_N; k++) {
    const r = rangDe(k); if (r >= motif || r > rang) continue;
    const a = nowMs - e.quand[k], d = Math.round(ecart(PED_AMB + k)); if (d === Infinity) continue;
    if (r < rang || d < pres || (d === pres && a > age)) { best = k; rang = r; age = a; pres = d; }
  }
  if (best >= 0 || motif < 2) return best;
  let loin = -1;
  for (let k = 0; k < PROMO_N; k++) {
    const r = rangDe(k); if (r >= motif || r > rang) continue;
    const d = recul(PED_AMB + k);
    if (r < rang || d > loin) { best = k; rang = r; loin = d; }
  }
  return best;
}
/** Un câlin spontané avec le spectateur s et la clé k (null : un autre spectateur) ? Pas avec qui garde rancune ni avec qui fuit ou
 *  poursuit. */
export function veutBien(s: number, k: number | null): boolean {
  if (etat().fiches[s].souvenirs.some(q => !q.bon)) return false;
  if (k === null || k < 0 || k >= PED_AMB) return true;
  const m = minds[k]; return m.mode !== M_FLEE && m.pours <= 0 && !m.pers.souvenirs.some(q => !q.bon && q.qui === etat().fiches[s]);
}
/** Zone fermée : ses places iront à d'autres gens, qui ne savent rien. */
export function oublierPassants(): void {
  const e = etat();
  for (let i = crowd.amb.fin; i < crowd.n; i++) { e.fiches[i] = makePersonne(caractereZone(crowd, i)); e.suivis.delete(i); }
}
/** Une zone vient de poser ses passants : qui discute ensemble a le même caractère. */
export function grouperPassants(): void {
  const e = etats.get(crowd); if (!e) return;                                     // fiches pas encore faites : elles liront les groupes
  for (let i = crowd.amb.fin; i < crowd.n; i++) e.fiches[i].caractere = caractereZone(crowd, i);
}

/** Les rangs i et j de la foule discutent ou marchent-ils ensemble ? */
export function memeGroupe(i: number, j: number): boolean { const g = crowd.amb.grp[i]; return g >= 0 && g === crowd.amb.grp[j]; }
/** Le rang i tient-il tête à qui a frappé ces personnes (identifiants base + rang) : un bagarreur dont le groupe est touché. */
export function tientTete(i: number, victimes: Iterable<number>, base: number): boolean {
  if (crowd.amb.grp[i] < 0 || etat().fiches[i].caractere !== C_BAGARREUR) return false;
  for (const v of victimes) if (v >= base && memeGroupe(i, v - base)) return true;
  return false;
}

const la = (i: number) => !crowd.out[i] && concertView.montre(i);
/** Ceux qui restent dans la foule se tournent vers (x, y) : debout par l'humeur, en marche par une halte. */
function regarder(i: number, x: number, y: number): void {
  const a = crowd.amb, cap = Math.atan2(y - specY(crowd, i), x - specX(crowd, i));
  if (a.kind[i]) { a.st[i] = 3; a.tm[i] = REGARD + 1; a.face[i] = cap; return; }
  const h = humeur(crowd); h.vu[i] = REGARD + 1; h.hb[i] = cap;
}
/** La personne sortie sur la place p vient d'être agressée par `from` : son groupe réagit (bagarreurs : deux viennent avec elle, les autres
 *  regardent ; peureux et ordinaires : tous sortent, s'il y a des places). */
export function reagirFoule(p: number, from: number, ouEst: Ou, npcReady: (k: number) => boolean): void {
  const e = etat(), i = promo[p - PED_AMB]; if (i < 0) return;
  rappeler(p - PED_AMB, 2);                                                       // frappé sur sa place de réserve : il la garde
  const g = crowd.amb.grp[i], v = minds[p]; if (g < 0 || (from >= 0 && minds[from].g === v.g)) return;
  const s = { x: specPos[i].x, y: specPos[i].y }, o = ouEst(from), ax = o ? o.x : s.x, ay = o ? o.y : s.y;
  if (crowd.out[i]) { const q = ouEst(p); if (q) { s.x = q.x; s.y = q.y; } }
  const d = (j: number) => { const k = promo.indexOf(j), q = k >= 0 ? ouEst(PED_AMB + k) : null; return q ? hypot(q.x - s.x, q.y - s.y) : hypot(specPos[j].x - s.x, specPos[j].y - s.y); };
  const membres: number[] = [];
  for (let j = crowd.n0; j < crowd.n; j++) if (j !== i && crowd.amb.grp[j] === g && (promo.includes(j) || la(j)) && d(j) < RALLY_RANGE) membres.push(j);
  membres.sort((a, b) => d(a) - d(b));
  const bagarre = v.pers.caractere === C_BAGARREUR && aCaractere(v);
  let libres = bagarre ? MENEURS - membres.filter(j => promo.includes(j)).length : membres.length;
  for (const j of membres) {
    if (promo.includes(j)) continue;
    if (libres > 0 && promote(j, 1) >= 0) { libres--; continue; }
    // sans place : il regarde, et s'en souviendra
    regarder(j, ax, ay); retenirCoup(e.fiches[j], auteurDe(minds, from)).vu = VOIT_CD; e.suivis.add(j);
  }
  let viennent = 0;
  rally(minds, p, from, q => shown(q) && npcReady(q) && d(promo[q - PED_AMB]) < RALLY_RANGE && (!bagarre || viennent++ < MENEURS), s.x - ax, s.y - ay);
}

/** Le peureux de la place de réserve p a-t-il qui l'a frappé près de lui, ou près de sa place (hx, hy) ? */
export function menace(p: number, hx: number, hy: number, ouEst: Ou): boolean {
  const m = minds[p]; if (m.pers.caractere !== C_PEUREUX || !aCaractere(m)) return false;
  return m.pers.souvenirs.some(s => {
    if (s.bon) return false;
    const k = cleDe(minds, s.qui), v = k === PERSONNE_RIEN ? null : ouEst(k), q = v && { x: v.x, y: v.y, parti: v.parti }, moi = ouEst(p);
    return !!q && !q.parti && (hypot(q.x - hx, q.y - hy) < REPLI_OUT || (!!moi && hypot(q.x - moi.x, q.y - moi.y) < REPLI_OUT));
  });
}

/** Un pas des souvenirs de ceux qui sont dans la foule : ils passent ; qui recroise la personne sort de la foule, s'il reste une place. */
export function vivreFoule(ouEst: Ou): void {
  const e = etats.get(crowd); if (!e) return;                                     // personne n'est encore sorti
  const dt = Math.max(0, nowMs - e.t) / 1000; e.t = nowMs;
  for (const i of e.suivis) {
    const k = promo.indexOf(i); if (k >= 0) continue;                              // sorti : stepCaractere s'en charge
    const f = e.fiches[i]; vieillir(f, dt);
    if (!f.souvenirs.length) { e.suivis.delete(i); continue; }
    if (!la(i)) continue;
    for (const s of f.souvenirs) {
      const c = cleDe(minds, s.qui), v = c === PERSONNE_RIEN ? null : ouEst(c);
      if (!v || v.parti) { s.loin = true; continue; }
      const d = hypot(v.x - specPos[i].x, v.y - specPos[i].y);
      if (d > VOIT_OUT) s.loin = true;
      else if ((d < VOIT_IN && s.loin && s.vu <= 0) || (f.caractere === C_PEUREUX && !s.bon && d < REPLI_IN)) { promote(i, 0); break; }
    }
  }
}
