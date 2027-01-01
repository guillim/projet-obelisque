// T1396 : le match PSG - Arsenal, simulation pure. Un pas : volontés, corps, ballon, règle. Même graine et mêmes ordres : même match au bit près.
// Contrat : match-types.ts. Ballon : match-balle.ts ; lecture des traits : match-trait.ts ; joueurs : match-ia.ts ; règle : match-regles.ts.
import { hypot } from './maths';
import { creerEtat } from './match-balle';
import { bouger, penser } from './match-ia';
import { arbitrer, engager, preparerEntree, scene } from './match-regles';
import { garder, jouerLu, lireTrait, tacler } from './match-trait';
import { ARSENAL, ORDRE, PHASE, PSG, campDe } from './match-types';
import type { Etat } from './match-balle';
import type { Manche, Match, Trait } from './match-types';

export { EFFECTIF } from './match-effectif';
export type { Joueur } from './match-effectif';

/** Un match prêt à entrer sur la pelouse. Seule fonction qui alloue. `niveau` : force d'Arsenal, 0 à 1. */
export function creerMatch(graine: number, niveau = 0.5): Match {
  // courbe de difficulté : 0,5 donne à un joueur moyen environ une victoire sur deux ; 0 et 1 gardent leurs bornes
  const n = Math.min(1, Math.max(0, niveau)), m = creerEtat(graine >>> 0, n * (0.2 + 0.8 * n)); preparerEntree(m); return m;
}
/** Un pas de PAS secondes. Aucune allocation. */
export function pasMatch(match: Match, j: Manche): void {
  const m = match as Etat, b = m.balle;
  m.px.set(m.x); m.py.set(m.y); m.ph.set(m.h); b.px = b.x; b.py = b.y; b.pz = b.z; m.nEv = 0; m.pas++;
  if (m.phase === PHASE.entree || m.phase === PHASE.but || m.phase === PHASE.miTemps || m.phase === PHASE.fin) scene(m); else penser(m, j);
  bouger(m); arbitrer(m);
}
/** Joue un trait du doigt, entre deux pas. Rend ce qui en a été compris (ORDRE). */
export function jouerTrait(match: Match, t: Trait): number {
  const m = match as Etat, b = m.balle, i = m.actif, n = Math.min(t.n, t.p.length >> 1);
  if (m.phase === PHASE.engagement || m.phase === PHASE.touche || m.phase === PHASE.corner || m.phase === PHASE.renvoi) {
    if (m.remise.camp !== PSG || m.coup || !lireTrait(m, m.prenante, b.x, b.y, t.p, n, t.force)) return ORDRE.rien;
    garder(m, t); m.ordreT = 0; return ORDRE.remise;
  }
  if (m.phase !== PHASE.jeu) return ORDRE.rien;
  const p = b.porteur, defense = p >= 0 ? campDe(p) === ARSENAL : m.recoit >= 0 ? campDe(m.recoit) === ARSENAL : m.possede === ARSENAL;
  if (defense) {
    const ex = t.p[2 * n - 2], ey = t.p[2 * n - 1], d = hypot(ex, ey);
    // un geste lancé d'avance vers un ballon pas encore touché n'empêche pas de tacler
    if (n < 2 || !(d > 0.5) || (m.geste[i] && !m.devance[i]) || m.mains) return ORDRE.rien;
    tacler(m, i, ex / d, ey / d); return ORDRE.tacle;
  }
  // une frappe armée part à son heure : un nouveau trait n'en relance pas l'élan (sinon on garde le ballon, intouchable)
  if (p === i && m.coup && m.coupJ === i && m.geste[i]) return ORDRE.rien;
  const ordre = lireTrait(m, i, p === i ? b.x : m.x[i], p === i ? b.y : m.y[i], t.p, n, t.force);
  if (!ordre) return ordre;
  if (p === i) { jouerLu(m, i); m.ordreT = 0; } else garder(m, t);
  return ordre;
}
/** Un toucher passe l'entrée des équipes, ou la mi-temps. */
export function passerEntree(match: Match): void {
  const m = match as Etat;
  if (m.phase === PHASE.entree) engager(m, PSG);
  else if (m.phase === PHASE.miTemps) { m.periode = 2; m.t = 0; engager(m, ARSENAL); }
}
/** Empreinte de tout ce qui fait la suite du match, 32 bits. */
export function empreinte(match: Match): number {
  const m = match as Etat, b = m.balle; let h = 0x811c9dc5;
  const mots = (u: Uint32Array) => { for (let k = 0; k < u.length; k++) h = Math.imul(h ^ u[k], 0x01000193); };
  for (const a of [m.x, m.y, m.h, m.gesteT, m.vx, m.vy, m.alea]) mots(new Uint32Array(a.buffer));
  mots(new Uint32Array(Uint8Array.from(m.geste)));
  mots(new Uint32Array(new Float64Array([b.x, b.y, b.z, b.vx, b.vy, b.vz, b.effet, b.porteur, m.phase, m.phaseT, m.t, m.score[0], m.score[1], m.actif, m.vise, m.recoit]).buffer));
  return h >>> 0;
}
