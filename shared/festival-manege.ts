// Nuit du festival : le manège de l'obélisque, mû par ceux qui pédalent (décor : decor/festival.ts ; jeu : jeu/manege.ts).
// Règle : **il ne tourne jamais tout seul**. Huit vélos fixes sur une plateforme basse autour du socle, tournés vers la place ; chaque
// cycliste donne de l'effort, l'effort donne de la vitesse à la couronne (bras, chaises, lumières), un frottement la reprend. Il démarre
// lentement, plafonne à une vitesse bornée (plus haute à plusieurs), ralentit et s'arrête de lui-même quand plus personne ne pédale.
// Les chaises pendent droit au repos et s'écartent avec la vitesse. Pur : maths déterministes (shared/maths.ts).
import * as det from './maths';
import { SOLIDS, STATICS, type SolidShape } from './world';

/** La plateforme des cyclistes, autour du socle (son emprise carrée va jusqu'à 6,65 m en diagonale). */
export const PLATEFORME = { r1: 7.4, r2: 9.4, haut: 0.1 };
/** Les postes : un vélo fixe tous les huitièmes de tour, tourné vers l'extérieur. Origine du vélo = racine du corps du cycliste. */
export const N_POSTES = 8, R_POSTE = 8.25, PORTEE_POSTE = 1.6;   // venu de la place, la roue avant arrête à 1,3 m
export interface Poste { x: number; y: number; h: number }
export const POSTES: readonly Poste[] = Array.from({ length: N_POSTES }, (_, k) => {
  const h = (k + 0.5) / N_POSTES * 2 * Math.PI; return { x: R_POSTE * det.cos(h), y: R_POSTE * det.sin(h), h };
});
/** Le poste à portée de (x, y), sinon −1. */
export function presPoste(x: number, y: number): number {
  let k = -1, best = PORTEE_POSTE;
  POSTES.forEach((p, i) => { const d = det.hypot(x - p.x, y - p.y); if (d < best) { best = d; k = i; } });
  return k;
}

/** Solides de nuit : la roue avant de chaque vélo (le cycliste, à l'origine, reste libre). */
export const SOLIDES_MANEGE: SolidShape[] = POSTES.map(p => ({ kind: 'circle', x: p.x + 0.62 * det.cos(p.h), y: p.y + 0.62 * det.sin(p.h), r: 0.28, tag: 'manege', z: 1.2 }));
let poses = false;
/** Posés la nuit, retirés le jour (comme `poserFestival`). */
export function poserManege(on: boolean): void {
  if (on === poses) return; poses = on;
  for (const s of SOLIDES_MANEGE) {
    if (on) { STATICS.push(s); SOLIDS.push(s); }
    else for (const l of [STATICS, SOLIDS]) { const i = l.indexOf(s); if (i >= 0) l.splice(i, 1); }
  }
}

/** La mécanique : angle et vitesse de la couronne (rad, rad/s), effort lissé des cyclistes, pédalier de mon vélo, écart des chaises. */
export interface Manege { a: number; w: number; effort: number; phase: number; chaise: number }
export const manegeNeuf = (): Manege => ({ a: 0, w: 0, effort: 0, phase: 0, chaise: 0 });
/** Le manège de la nuit, le même pour le décor et pour le jeu (chaque téléphone a le sien). */
export const RIDE: Manege = manegeNeuf();
/** force : couple d'un cycliste (rad/s²) ; plafond : vitesse limite d'un cycliste, plus `parCycliste` par cycliste de plus, jusqu'à
 *  `max` ; frotte (1/s) et sec (rad/s²) : ce qui le ralentit ; montee : l'effort prend et se perd en ~1/montee s (jamais d'à-coup) ;
 *  cadence : tour du pédalier à plein effort (rad/s) ; ecart : écart des chaises à `wRef` (rad), borné à `ecartMax`, suivi en `retard` s. */
export const MECA = { force: 0.08, plafond: 0.4, parCycliste: 0.1, max: 0.7, frotte: 0.05, sec: 0.006, montee: 1.6, cadence: 9, ecart: 0.62, wRef: 0.35, ecartMax: 0.75, retard: 0.8 };

/** Un pas : `n` cyclistes pédalent. Sans personne, la couronne ralentit jusqu'à l'arrêt, et à l'arrêt elle y reste. */
export function pasManege(r: Manege, dt: number, n: number): void {
  const M = MECA, cible = Math.min(n, N_POSTES);
  r.effort += (cible - r.effort) * (1 - det.exp(-dt * M.montee)); if (r.effort < 1e-4 && cible === 0) r.effort = 0;
  const plafond = Math.min(M.max, M.plafond + M.parCycliste * Math.max(0, r.effort - 1));
  const acc = M.force * r.effort * (1 - r.w / plafond) - M.frotte * r.w - (r.w > 0 ? M.sec : 0);
  r.w = Math.max(0, r.w + acc * dt);
  r.a = (r.a + r.w * dt) % (2 * Math.PI);
  r.phase = (r.phase + M.cadence * Math.min(1, r.effort) * dt) % (2 * Math.PI);
  const but = Math.min(M.ecartMax, M.ecart * (r.w / M.wRef) ** 2);
  r.chaise += (but - r.chaise) * (1 - det.exp(-dt / M.retard));
}
/** 0 à l'arrêt, 1 lancé (vitesse limite d'un cycliste) : intensité et rythme des lumières. */
export const elanManege = (r: Manege): number => Math.min(1, r.w / (MECA.plafond * 0.7));
