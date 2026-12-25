// T326 : les trottinettes en libre-service rangées près des arceaux se prennent. Ici l'état de chacune, la monte, la conduite et la
// descente, sans rendu et sans savoir qui conduit ; le jeu les branche (client/src/jeu/trottinette.ts). Voir docs/domaines/jeu.md.
import * as det from './maths';
import { ecartV, enHauteur, rayonV, type CarState } from './car';
import { collideStatics, crosses, horsVoitures, WALKER_R, type WalkerState } from './walker';
import { boxU, boxV, deplacerRond, poserRonds, propNearest, pushFromProps, SCOOTER_R, SCOOTERS, STATICS, type Prop, type StaticShape } from './world';
import { borner, dansAire } from './zones';

/** Hauteur au-dessus du sol envoyée à la place de `fy` par qui roule : un vieux téléphone le dessine debout, 2 cm plus haut. */
export const FY_TROTT = 0.02;
/** 7,2 m/s : 26 km/h, plus vite qu'à la course (6,2), loin d'une voiture. Accélération, frein, roue libre (m/s²). */
export const V_TROTT = 7.2, ACC_TROTT = 4.5, FREIN_TROTT = 9, LIBRE_TROTT = 2.6;
/** Braquage (rad/s) à l'arrêt et à pleine vitesse. */
export const TOUR_LENT = 4.2, TOUR_VITE = 2;
export const PORTEE_TROTT = 1.6;
/** Monte et descente (s) ; la descente freine d'abord jusqu'à V_PIED. */
export const T_MONTE = 0.4, T_DESCEND = 0.4, V_PIED = 1.2;
/** Au-delà de cette vitesse perdue d'un coup contre un obstacle (m/s), le conducteur est jeté à terre. */
export const CHOC_TROTT = 4.2;
const FROTTE = 12;
/** Distance entre le conducteur et la trottinette qu'il pose : leurs deux ronds ne se touchent pas. */
const ECART = WALKER_R + SCOOTER_R + 0.06;

export interface Pose2 { x: number; y: number; h: number }
/** Une trottinette : sa place du chargement (x0…) et là où elle est ; `prise` : quelqu'un est dessus, elle n'est plus solide. */
export interface Trott extends Pose2 { x0: number; y0: number; h0: number; prise: boolean; rond: StaticShape }
export const M_RIEN = 0, M_MONTE = 1, M_ROULE = 2, M_DESCEND = 3;
/** Ce que fait un corps : k, sa trottinette ; u, avancement de la monte ou de la descente ; de, la pose d'où la trottinette part
 *  (monte) ou va (descente) ; v vitesse, roulis (positif à gauche). */
export interface Monture { e: number; k: number; u: number; v: number; roulis: number; de: Pose2 }
export const makeMonture = (): Monture => ({ e: M_RIEN, k: -1, u: 0, v: 0, roulis: 0, de: { x: 0, y: 0, h: 0 } });
export function makeTrotts(): Trott[] {
  return STATICS.filter(s => s.tag === 'scooter').map((rond, i) => {
    const h = TOURS[i] ?? Math.PI / 2;
    return { x: rond.x, y: rond.y, h, x0: rond.x, y0: rond.y, h0: h, prise: false, rond };
  });
}
const TOURS = SCOOTERS.map(s => s[2]);

/** Ce qui entoure : voitures, mobilier renversable, et les autres personnes (x, y à la suite, `n` nombres). */
export interface Autour { cars: readonly CarState[]; props: Prop[]; gens: readonly number[]; n: number }

/** Un obstacle fixe autre que `sauf` entre les deux points (lisses et solides des zones compris). */
function coupe(x0: number, y0: number, x1: number, y1: number, sauf: StaticShape): boolean {
  for (let i = 0; i < STATICS.length; i++) if (STATICS[i] !== sauf && crosses(STATICS[i], x0, y0, x1, y1)) return true;
  return false;
}
const tour = (a: number) => det.atan2(det.sin(a), det.cos(a));
const borne = (v: number, a: number) => Math.max(-a, Math.min(a, v));
/** Part de la pose debout sur la trottinette, 0 à 1. */
export function poidsTrott(m: Monture): number {
  const u = m.e === M_MONTE ? m.u : m.e === M_ROULE ? 1 : m.e === M_DESCEND ? 1 - m.u : 0;
  return u * u * (3 - 2 * u);
}
/** La trottinette libre la plus proche à portée, sans obstacle entre elle et (x, y) ; -1 : aucune. */
export function trottProche(l: readonly Trott[], x: number, y: number): number {
  let best = -1, bd = PORTEE_TROTT;
  for (let i = 0; i < l.length; i++) {
    const t = l[i], d = det.hypot(t.x - x, t.y - y);
    if (t.prise || d >= bd || coupe(x, y, t.x, t.y, t.rond)) continue;
    bd = d; best = i;
  }
  return best;
}
export function prendre(t: Trott): void { t.prise = true; poserRonds([t.rond], false); }
export function rendre(t: Trott, p: Pose2): void { t.prise = false; t.x = p.x; t.y = p.y; t.h = p.h; deplacerRond(t.rond, p.x, p.y); }
export const chezElle = (t: Trott): Pose2 => ({ x: t.x0, y: t.y0, h: t.h0 });
export function monter(m: Monture, l: readonly Trott[], k: number): void {
  const t = l[k]; prendre(t);
  m.e = M_MONTE; m.k = k; m.u = 0; m.v = 0; m.roulis = 0; m.de.x = t.x; m.de.y = t.y; m.de.h = t.h;
}
export function descendre(m: Monture): void { if (m.e === M_MONTE || m.e === M_ROULE) { m.e = M_DESCEND; m.u = 0; m.de.x = NaN; } }

/** Peut-on poser une trottinette en (x, y) ? Hors de tout solide, voiture et personne, et sur la place ou une zone ouverte. */
export function posable(x: number, y: number, a: Autour): boolean {
  const r = SCOOTER_R;
  if (!dansAire(x, y, r)) return false;
  for (const s of STATICS) {
    if (s.kind === 'circle' ? det.hypot(x - s.x, y - s.y) < s.r + r : Math.abs(boxU(s, x, y)) < s.hw + r && Math.abs(boxV(s, x, y)) < s.hh + r) return false;
  }
  const q = { x: 0, y: 0 };
  for (const p of a.props) { if (p.down || Math.abs(p.x - x) > 4 || Math.abs(p.y - y) > 4) continue; propNearest(p, x, y, q); if (det.hypot(x - q.x, y - q.y) < p.r + r) return false; }
  for (const c of a.cars) {
    if (enHauteur(c) || Math.abs(c.x - x) > 6 || Math.abs(c.y - y) > 6) continue;
    for (const o of [-1, 0, 1]) if (det.hypot(x - c.x - det.cos(c.h) * ecartV(c) * o, y - c.y - det.sin(c.h) * ecartV(c) * o) < rayonV(c) + r) return false;
  }
  for (let i = 0; i < a.n; i += 2) if (det.hypot(x - a.gens[i], y - a.gens[i + 1]) < r + 0.45) return false;
  return true;
}
/** Où poser la trottinette `t` quand on en descend en `s` : à gauche, à droite, derrière, devant, puis de plus en plus loin, jamais de
 *  l'autre côté d'un mur ; sinon à sa place du chargement, ou au plus près d'elle. */
export function placeLibre(s: Pose2, t: Trott, a: Autour): Pose2 {
  const essai = (x: number, y: number) => posable(x, y, a) && !coupe(s.x, s.y, x, y, t.rond);
  for (const [ang, d] of [[Math.PI / 2, ECART], [-Math.PI / 2, ECART], [Math.PI, 0.9], [0, 0.95]]) {
    const x = s.x + det.cos(s.h + ang) * d, y = s.y + det.sin(s.h + ang) * d;
    if (essai(x, y)) return { x, y, h: s.h };
  }
  for (const d of [1.2, 1.6, 2.2, 3]) for (let k = 0; k < 16; k++) {
    const x = s.x + det.cos(s.h + k * Math.PI / 8) * d, y = s.y + det.sin(s.h + k * Math.PI / 8) * d;
    if (essai(x, y)) return { x, y, h: s.h };
  }
  for (let d = 0; d <= 6; d += 0.4) for (let k = 0, n = d ? 24 : 1; k < n; k++) {
    const x = t.x0 + det.cos(k * Math.PI / 12) * d, y = t.y0 + det.sin(k * Math.PI / 12) * d;
    if (posable(x, y, a) && det.hypot(x - s.x, y - s.y) >= ECART) return { x, y, h: t.h0 };
  }
  return chezElle(t);
}
/** Descente brusque (coup, chute, voiture, autre geste) : la trottinette reste là, sur sa béquille. */
export function lacher(m: Monture, l: readonly Trott[], s: Pose2, a: Autour): void {
  if (m.e === M_RIEN) return;
  const t = l[m.k];
  rendre(t, m.e === M_DESCEND && !Number.isNaN(m.de.x) ? m.de : placeLibre(s, t, a));
  m.e = M_RIEN; m.k = -1; m.v = 0; m.roulis = 0; m.u = 0;
}
const venu = { x0: 0, y0: 0 };
// Vitesse, collisions et cap d'un pas ; rend la vitesse perdue contre un obstacle (m/s).
function avance(m: Monture, s: WalkerState, a: Autour, dt: number): number {
  const x0 = s.x, y0 = s.y, v0 = m.v;
  s.vx = det.cos(s.h) * m.v; s.vy = det.sin(s.h) * m.v;
  s.x += s.vx * dt; s.y += s.vy * dt;
  const ix = s.x, iy = s.y;
  collideStatics(s); horsVoitures(s, a.cars); borner(s, WALKER_R); venu.x0 = x0; venu.y0 = y0; pushFromProps(a.props, s, WALKER_R, venu);
  const perdu = det.hypot(s.x - ix, s.y - iy) / dt;
  if (perdu <= 1e-6) return 0;
  // contre un obstacle : il reste ce qui le longe, et la trottinette s'aligne dessus
  const rx = (s.x - x0) / dt, ry = (s.y - y0) / dt, r = det.hypot(rx, ry), av = rx * det.cos(s.h) + ry * det.sin(s.h);
  // la vitesse perdue s'en va vite, pas d'un coup : sinon on ne glisse plus le long d'un mur
  if (r < m.v) m.v = Math.max(r, m.v - FROTTE * dt * (1 - r / m.v));
  if (r > 0.5 && av > 0) s.h = tour(s.h + tour(det.atan2(ry, rx) - s.h) * Math.min(1, 10 * dt));
  s.vx = det.cos(s.h) * m.v; s.vy = det.sin(s.h) * m.v;
  return Math.min(perdu, v0);
}
/** Un pas d'un corps sur sa trottinette : (mx, my) la direction voulue (norme ≤ 1). Rend la vitesse d'un choc qui jette à terre
 *  (la trottinette est alors à lâcher par l'appelant), 0 sinon. */
export function pasTrott(m: Monture, l: readonly Trott[], s: WalkerState, mx: number, my: number, a: Autour, dt: number): number {
  if (m.e === M_RIEN) return 0;
  if (m.e === M_MONTE) {
    // le corps reste où il est : il tire la trottinette à lui et se tourne comme elle
    s.vx = s.vy = 0; s.h = tour(s.h + tour(m.de.h - s.h) * Math.min(1, 12 * dt));
    m.u = Math.min(1, m.u + dt / T_MONTE); if (m.u >= 1) { m.e = M_ROULE; m.u = 0; }
    return 0;
  }
  if (m.e === M_DESCEND) {
    if (Number.isNaN(m.de.x)) {
      m.roulis -= m.roulis * Math.min(1, 8 * dt);
      if (m.v > V_PIED) { m.v = Math.max(0, m.v - FREIN_TROTT * dt); return choc(avance(m, s, a, dt)); }
      m.v = 0; s.vx = s.vy = 0; Object.assign(m.de, placeLibre(s, l[m.k], a));
      return 0;
    }
    s.vx = s.vy = 0;
    m.u = Math.min(1, m.u + dt / T_DESCEND); if (m.u >= 1) { rendre(l[m.k], m.de); m.e = M_RIEN; m.k = -1; m.u = 0; }
    return 0;
  }
  const force = Math.min(1, det.hypot(mx, my));
  let vire = 0;
  if (force > 0.15) {
    const d = tour(det.atan2(my, mx) - s.h);
    // manche tiré en arrière : on freine ; arrêté, on tourne sur place
    if (Math.abs(d) > 2.1 && m.v > 0.6) m.v = Math.max(0, m.v - FREIN_TROTT * force * dt);
    else {
      const taux = TOUR_LENT + (TOUR_VITE - TOUR_LENT) * Math.min(1, m.v / V_TROTT);
      vire = borne(d, taux * dt); s.h = tour(s.h + vire);
      const but = V_TROTT * force * (Math.abs(d) > 1.2 ? 0.5 : 1);
      m.v = but > m.v ? Math.min(but, m.v + ACC_TROTT * dt) : Math.max(but, m.v - LIBRE_TROTT * dt);
    }
  } else m.v = Math.max(0, m.v - LIBRE_TROTT * dt);
  m.roulis += (borne(det.atan2(m.v * vire / dt, 9.8) * 0.8, 0.26) - m.roulis) * Math.min(1, 7 * dt);
  return choc(avance(m, s, a, dt));
}
const choc = (v: number) => (v > CHOC_TROTT ? v : 0);
/** Une voiture qui roule dans une trottinette posée la repousse sur le côté (elle n'est pas traversée). Rend vrai si elle a bougé. */
export function ecartee(t: Trott, c: CarState, a: Autour): boolean {
  if (t.prise || enHauteur(c) || Math.abs(c.x - t.x) > 4 || Math.abs(c.y - t.y) > 4 || c.vx * c.vx + c.vy * c.vy < 0.25) return false;
  const ux = det.cos(c.h), uy = det.sin(c.h), al = (t.x - c.x) * ux + (t.y - c.y) * uy, cote = (t.y - c.y) * ux - (t.x - c.x) * uy;
  const R = rayonV(c) + SCOOTER_R, e = ecartV(c);
  if (det.hypot(al - borne(al, e), cote) >= R + 0.05) return false;
  for (const sg of cote >= 0 ? [1, -1] : [-1, 1]) for (const plus of [0.15, 0.7, 1.4]) {
    const x = c.x + ux * al - uy * sg * (R + plus), y = c.y + uy * al + ux * sg * (R + plus);
    if (posable(x, y, a) && !coupe(t.x, t.y, x, y, t.rond)) { rendre(t, { x, y, h: t.h }); return true; }
  }
  rendre(t, chezElle(t)); return true;
}
