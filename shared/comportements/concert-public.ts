// But « aller au concert » (T311) : un promeneur seul gagne une place libre au bord du public, y regarde et danse comme les autres, puis
// revient d'où il est parti et reprend ses buts. Sans la foule (g.public absent), jamais tenté et rien n'est tiré : la simulation est la même.
// Il reste un promeneur ordinaire (mêmes gestes, mêmes effets) ; le client lit auPublic() pour le faire danser.
import * as det from '../maths';
import { type Crowd, SPEC_N, specX, specY, SINGER, STAGE, STAGE_FRONT } from '../concert';
import type { Ped } from '../peds';
import { sightBlocked } from '../walker';
import { staticGap, STATICS, surfaceAt, type Prop } from '../world';
import { type But, type Debut, type Goals, P_WAIT, P_WALK, type Pas, rnd } from './etat';
import { barreLaNuit } from './groupe';
import { drop } from './trottoir';
import { marcheLibre } from './voie';

export const K_CONCERT = 5;
export const AU_CONCERT_MAX = 3;          // en même temps (route comprise) : la place ne se vide pas
export const CONCERT_LOIN = 70;           // m : au-delà de cette distance de la scène, on n'y pense pas
const RAYON = 8.75, ANGLE = 1.2;          // arc des places : juste derrière le dernier rang (8,1 m), et un peu sur les côtés
const LIBRE = 0.75, FRANC = 0.6;          // m : autour d'une place libre ; entre le trajet et la place d'un spectateur
const MARCHE_MAX = 100;                   // s de trajet, après quoi il renonce

/** Le promeneur i est-il arrivé dans le public (il regarde et danse) ? */
export const auPublic = (g: Goals, i: number) => g.kind[i] === K_CONCERT && g.ph[i] === P_WAIT && g.t[i] > 0;

/** Personne à la place (x, y) ni en route vers elle ? (i : qui demande) */
function libre(g: Goals, peds: Ped[], i: number, x: number, y: number): boolean {
  const c = g.public!;
  for (const a of g.autres ?? []) if (det.hypot(a.x - x, a.y - y) < LIBRE) return false;
  for (let j = 0; j < c.n; j++) if (!c.out[j] && Math.abs(specX(c, j) - x) < LIBRE && Math.abs(specY(c, j) - y) < LIBRE && det.hypot(specX(c, j) - x, specY(c, j) - y) < LIBRE) return false;
  for (let j = 0; j < peds.length; j++) if (j !== i && det.hypot(peds[j].st.x - x, peds[j].st.y - y) < LIBRE) return false;
  for (let j = 0; j < g.n; j++) if (j !== i && g.kind[j] === K_CONCERT && g.t[j] > 0 && det.hypot(g.x[j] - x, g.y[j] - y) < LIBRE) return false;
  return true;
}
/** Le trajet droit passe-t-il à côté des places des spectateurs (et non à travers le public) ? */
function contourne(c: Crowd, x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1, n = Math.min(SPEC_N, c.n);
  for (let j = 0; j < n; j++) {
    const u = Math.max(0, Math.min(1, ((c.hx[j] - x0) * dx + (c.hy[j] - y0) * dy) / l2));
    if (det.hypot(x0 + dx * u - c.hx[j], y0 + dy * u - c.hy[j]) < FRANC) return false;
  }
  return true;
}
/** Choisit une place libre qu'on peut gagner à pied depuis là où il est, hors chaussée ; l'écrit dans g.x, g.y. */
function place(g: Goals, peds: Ped[], i: number, props?: Prop[]): boolean {
  const s = peds[i].st;
  for (let n = 0; n < 8; n++) {
    const a = (rnd(g) * 2 - 1) * ANGLE, r = RAYON + rnd(g) * 0.5, x = STAGE.x + det.sin(a) * r, y = STAGE_FRONT + det.cos(a) * r;
    if (!libre(g, peds, i, x, y) || STATICS.some(q => staticGap(q, x, y) < 0.45) || !contourne(g.public!, s.x, s.y, x, y)) continue;
    let route = !sightBlocked(s.x, s.y, x, y) && !barreLaNuit(s.x, s.y, x, y);
    for (let u = 0.05; route && u < 1; u += 0.05) if (surfaceAt(s.x + (x - s.x) * u, s.y + (y - s.y) * u) === 'road') route = false;
    if (!route || !marcheLibre(s.x, s.y, x, y, props, null)) continue;
    g.x[i] = x; g.y[i] = y; return true;
  }
  return false;
}
/** Repart vers l'endroit d'où il est venu (t = 0 : sur le retour). */
function repart(g: Goals, i: number): void { g.t[i] = 0; g.ph[i] = P_WALK; g.x[i] = g.ex[i]; g.y[i] = g.ey[i]; g.stuck[i] = 0; g.clear[i] = 0; }

function debut(c: Debut): boolean {
  const { g, peds, i } = c, s = peds[i].st;
  if (!g.public || det.hypot(s.x - STAGE.x, s.y - STAGE_FRONT) > CONCERT_LOIN) return false;
  let n = 0; for (let j = 0; j < g.n; j++) if (g.kind[j] === K_CONCERT) n++;
  if (n >= AU_CONCERT_MAX || !place(g, peds, i, c.props)) return false;
  g.kind[i] = K_CONCERT; g.ph[i] = P_WALK; g.ex[i] = s.x; g.ey[i] = s.y; g.fx[i] = SINGER.x; g.fy[i] = SINGER.y; g.t[i] = 25 + rnd(g) * 35; g.stuck[i] = 0; g.clear[i] = 0;
  return true;
}
/** En chemin : la place prise entre-temps, il en choisit une autre, sinon il repart ; un trajet sans fin est abandonné. */
function marche({ g, peds, i, p, d, dt, props }: Pas): boolean {
  if ((g.clear[i] += dt) > MARCHE_MAX) { drop(g, i, p, 30); return false; }
  if (g.t[i] > 0 && d < 3 && !libre(g, peds, i, g.x[i], g.y[i]) && !place(g, peds, i, props)) repart(g, i);
  return true;
}
/** À sa place, le temps passe ; puis le retour, et au bout un autre but. */
function attente({ g, i, p, dt }: Pas): boolean {
  if (g.t[i] <= 0) { drop(g, i, p, 40 + rnd(g) * 60); return false; }
  if ((g.t[i] -= dt) <= 0) repart(g, i);
  return true;
}

export const CONCERT: But = { kind: K_CONCERT, quand: u => u > 0.35, debut, marche, attente, garde: () => false };
