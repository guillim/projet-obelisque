// Ce qui casse sur une voiture : règles communes au client et au serveur, sans rendu. Les chocs se comptent dans explosion.ts
// (trois, puis l'épave) ; ici, un entier dit où la voiture est touchée : tôle froissée par panneau, vitres, rétroviseurs, pneus,
// direction. Même règle pour toutes les voitures et pour toutes les causes : une autre voiture, un obstacle fixe, un objet du
// mobilier couché au passage, la batte de baseball. Tout est déterministe : le téléphone qui casse et le serveur trouvent le même
// entier, le serveur l'envoie aux autres.
import * as det from './maths';
import { F1_SLOT, MOTO_SLOT } from './proto';
import { abime, type Degats, estHS } from './explosion';
import type { CarConfig } from './car';

// Repère de la voiture : x vers l'avant, y vers la gauche.
// bits 0 à 11 : tôle de six panneaux, de 0 (intacte) à 3 (broyée) ; 12 à 19 : quatre vitres, 0 intacte, 1 fêlée, 2 brisée ;
// 20 et 21 : rétroviseurs arrachés ; 22 à 25 : pneus à plat ; 26 et 27 : direction faussée, tire à gauche ou à droite
export const AV_G = 0, AV_D = 1, FL_G = 2, FL_D = 3, AR_G = 4, AR_D = 5;
export const PARE_BRISE = 0, V_G = 1, V_D = 2, LUNETTE = 3;
export const tole = (m: number, p: number) => (m >> (p * 2)) & 3;
export const vitre = (m: number, v: number) => (m >> (12 + v * 2)) & 3;
/** Rétroviseur arraché : k = 0 à gauche, 1 à droite. */
export const retro = (m: number, k: number) => ((m >> (20 + k)) & 1) === 1;
/** Puissance à exposant entier (nombre de pneus à plat, 0 à 4) : produit répété, sans `**` (T85 : bits identiques partout). */
const puis = (b: number, n: number) => { let r = 1; for (let i = 0; i < n; i++) r *= b; return r; };
/** Pneu à plat : k = 0 avant gauche, 1 avant droit, 2 arrière gauche, 3 arrière droit. */
export const aPlat = (m: number, k: number) => ((m >> (22 + k)) & 1) === 1;
/** Direction faussée : 1 tire à gauche, −1 à droite, 0 droite. */
export const faussee = (m: number) => ((m >> 26) & 1) - ((m >> 27) & 1);

const froisse = (m: number, p: number, de: number) => { const n = Math.min(3, tole(m, p) + Math.max(0, de)); return (m & ~(3 << (p * 2))) | (n << (p * 2)); };
const brise = (m: number, v: number, a: number) => { const n = Math.max(a, vitre(m, v)); return (m & ~(3 << (12 + v * 2))) | (n << (12 + v * 2)); };
const arrache = (m: number, k: number) => m | (1 << (20 + k));
const creve = (m: number, k: number) => m | (1 << (22 + k));

/** Tirage de 0 à 1, le même sur le téléphone et sur le serveur : dépend de la voiture, de son état et du choc. */
export function tirage(i: number, m: number, v: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(m + 7, 0x85ebca6b) ^ Math.imul(Math.round(v * 10) + 13, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// --- Chocs ---
export const VOITURE = 0, FIXE = 1, MOBILIER = 2, ROULE = 3; // ce que la voiture a heurté : une autre voiture, un obstacle fixe, un objet qui se couche ; ou le sol, en tonneau (drift.ts)
export const OBST_CD = 0.8;        // s : une voiture qui reste contre un obstacle ne compte pas un second choc avant
export const PNEU_V = 8;           // m/s (≈ 29 km/h) : contre un obstacle fixe, une roue ou la direction lâche à partir de là
export const PNEU_MOB_V = 12;      // m/s (≈ 43 km/h) : idem en couchant un objet du mobilier
/** Ce qui casse quand la voiture reçoit un choc à la vitesse v (m/s) du côté (lx, ly), unitaire (voir `cote`) ; r : tirage. */
export function casse(m: number, lx: number, ly: number, v: number, genre: number, r: number): number {
  if (genre === ROULE) {   // un tour complet : les deux flancs, les vitres de côté, le pare-brise, le rétroviseur du côté où elle bascule
    const bas = ly > 0 ? 1 : 0; m = froisse(froisse(m, FL_G + bas, 2), FL_D - bas, 1);
    return arrache(brise(brise(brise(m, V_G + bas, 2), V_D - bas, 1), PARE_BRISE, 1), bas);
  }
  const a = v >= 14 ? 2 : v >= 8 ? 1 + (r < 0.5 ? 1 : 0) : 1, g = ly > 0, bout = Math.abs(lx) > 0.6, axe = Math.abs(ly) < 0.18, dur = genre === MOBILIER ? 0 : v;
  if (bout) {
    const G = lx > 0 ? AV_G : AR_G, D = G + 1;
    m = froisse(m, G, axe || g ? a : a - 1); m = froisse(m, D, axe || !g ? a : a - 1);
    if (dur >= 8) m = lx > 0 ? brise(m, PARE_BRISE, v >= 14 ? 2 : 1) : brise(m, LUNETTE, 2);
  }
  if (!bout || Math.abs(ly) > 0.5) {
    m = froisse(m, g ? FL_G : FL_D, bout ? a - 1 : a);
    if (v >= 5 && lx > -0.2) m = arrache(m, g ? 0 : 1);
    if (dur >= 8 && !bout) m = brise(m, g ? V_G : V_D, 2);
  }
  // une roue qui tape dans un obstacle : le pneu éclate, ou la direction se fausse (à l'avant)
  if ((genre === FIXE && v >= PNEU_V) || (genre === MOBILIER && v >= PNEU_MOB_V && r < 0.45)) {
    const gauche = axe ? r * 97 % 1 < 0.5 : g, av = lx > -0.1;
    if (av && genre === FIXE && r > 0.62 && !faussee(m)) m |= 1 << (gauche ? 26 : 27);
    else m = creve(m, (av ? 0 : 2) + (gauche ? 0 : 1));
  }
  return m;
}
/** Combien de chocs compte un obstacle : effleuré, un quart ; à partir de 8 m/s, un vrai choc ; un objet couché, un quart puis la moitié. */
const poids = (v: number, genre: number) => (genre === ROULE ? 1 : genre === MOBILIER ? (v >= 14 ? 0.5 : 0.25) : v >= 8 ? 1 : 0.25);
/** La voiture i encaisse un choc : compté (`abime`), et ce qui casse est noté. Vrai si elle devient une épave. */
export function heurte(d: Degats, i: number, lx: number, ly: number, v: number, genre: number, t: number): boolean {
  if (estHS(d, i)) return false;
  // un petit objet du mobilier, ou un tonneau, ne fait jamais une épave d'un seul coup, si vite qu'on aille
  const m = d.get(i)?.m ?? 0, hs = abime(d, i, genre === MOBILIER || genre === ROULE ? 0 : v, t, genre === VOITURE ? 1 : poids(v, genre));
  d.get(i)!.m = casse(m, lx, ly, v, genre, tirage(i, m, v)); return hs;
}

// --- Conduite d'une voiture abîmée ---
/** Réglages de conduite selon ce qui est cassé, écrits dans `out` ; rend l'écart de volant (−1 à 1 : plus à gauche) que le conducteur
 *  doit corriger. Pneus à plat : moins vite, moins d'adhérence, la voiture tire de leur côté. Direction faussée : braquage réduit
 *  et mou. Moteur qui fume (deux chocs) : moins de reprises. Toujours de quoi rouler. */
export function bride(c: CarConfig, m: number, n: number, out: CarConfig): number {
  Object.assign(out, c);
  let av = 0, ar = 0, tire = 0;
  for (let k = 0; k < 4; k++) if (aPlat(m, k)) { if (k < 2) av++; else ar++; tire += (k % 2 ? -1 : 1) * (k < 2 ? 0.16 : 0.05); }
  const f = faussee(m), plat = av + ar, moteur = n >= 2 ? 1 : 0;
  out.maxSpeed *= Math.max(0.45, puis(0.8, plat) * (f ? 0.92 : 1) * (moteur ? 0.85 : 1));
  out.accel *= Math.max(0.5, puis(0.88, plat) * (moteur ? 0.7 : 1));
  out.grip *= puis(0.86, plat); out.slideGrip *= puis(0.8, plat); out.slideStart *= puis(0.8, ar); out.brake *= puis(0.9, plat);
  out.steerMax *= Math.max(0.6, puis(0.88, av) * (f ? 0.8 : 1)); if (f) out.steerResponse *= 0.55;
  return tire + f * 0.2;
}

// --- Batte de baseball : elle ne frappe que les voitures, jamais une personne ---
export const BATTE_CD = 0.7;       // s : un coup toutes les 0,7 s
export const BATTE_CD_NET = 0.55;  // s : idem au serveur (les messages n'arrivent pas à cadence fixe)
export const BATTE_IMPACT = 0.24;  // s : la batte touche
export const BATTE_LOCK = 0.5;     // s : appui sur les deux jambes, ni pas ni autre geste
export const BATTE_R = 1.4;        // m : de la personne à la carrosserie
export const BATTE_R_NET = 2.6;
export const BATTE_POIDS = 0.125;  // chocs comptés par coup : une voiture intacte fume au 16e coup, brûle au 21e, explose au 24e (Paul : 8 coups, c'était bien trop vite)
export const BRAISE = 2.5;         // chocs : au-delà, des flammes sortent du capot, l'explosion est proche
export const CAISSE_L = 2.15, CAISSE_l = 0.92;   // m : demi-longueur et demi-largeur de la carrosserie, tous modèles
export interface Pose { x: number; y: number; h: number }
/** Point de la carrosserie de p le plus proche de (x, y), dans son repère ; rend la distance (m). Le coup porte sur le flanc si |y| = CAISSE_l. */
export function carrosserie(p: Pose, x: number, y: number, out: { x: number; y: number }): number {
  const c = det.cos(p.h), s = det.sin(p.h), dx = x - p.x, dy = y - p.y, X = dx * c + dy * s, Y = -dx * s + dy * c;
  out.x = Math.max(-CAISSE_L, Math.min(CAISSE_L, X)); out.y = Math.max(-CAISSE_l, Math.min(CAISSE_l, Y));
  if (Math.abs(X) - CAISSE_L > Math.abs(Y) - CAISSE_l) out.y = Math.max(-CAISSE_l + 0.05, Math.min(CAISSE_l - 0.05, out.y));
  else if (Math.abs(Y) < CAISSE_l) out.y = Y < 0 ? -CAISSE_l : CAISSE_l;
  return det.hypot(X - out.x, Y - out.y);
}
/** Ce que casse un coup de batte au point (x, y) de la carrosserie : d'abord ce qui est fragile (vitre, rétroviseur), puis la tôle, un cran si `plie`. */
export function coup(m: number, x: number, y: number, vitres: boolean, plie = true): number {
  const g = y > 0, plus = (l: readonly number[]) => { if (plie) for (const p of l) if (tole(m, p) < 3) return froisse(m, p, 1); return m; };
  if (Math.abs(y) >= CAISSE_l - 0.01) {
    const v = g ? V_G : V_D, fl = g ? FL_G : FL_D, av = g ? AV_G : AV_D, ar = g ? AR_G : AR_D;
    if (x > 0.35 && x < 1.5 && !retro(m, g ? 0 : 1)) return froisse(arrache(m, g ? 0 : 1), x > 1 ? av : fl, tole(m, x > 1 ? av : fl) ? 0 : 1);
    if (vitres && x > -1.5 && x < 1.1 && vitre(m, v) < 2) return brise(m, v, 2);
    return plus(x > 1.05 ? [av, fl, ar] : x < -1.05 ? [ar, fl, av] : [fl, av, ar]);
  }
  const G = x > 0 ? AV_G : AR_G, p = g ? G : G + 1, autre = g ? G + 1 : G, v = x > 0 ? PARE_BRISE : LUNETTE;
  if (vitres && x > 0 && vitre(m, v) < Math.min(2, tole(m, p))) return brise(m, v, vitre(m, v) + 1);
  if (vitres && x < 0 && vitre(m, v) < 2) return brise(m, v, 2);
  return plus([p, autre]);
}
/** Un coup de batte sur la voiture i, en (x, y) de sa carrosserie. Vrai si elle devient une épave. */
export function batte(d: Degats, i: number, x: number, y: number, t: number): boolean {
  if (estHS(d, i)) return false;
  // la tôle ne plie que d'un coup sur deux : elle se froisse peu à peu, jusqu'à la fumée
  const m = d.get(i)?.m ?? 0, k = Math.round((d.get(i)?.n ?? 0) / BATTE_POIDS), hs = abime(d, i, 0, t, BATTE_POIDS); d.get(i)!.m = coup(m, x, y, i !== F1_SLOT && i !== MOTO_SLOT, k % 2 === 0); return hs;
}
/** Ce qui se voit : une épave a perdu toutes ses vitres et ses rétroviseurs, ses pneus ont brûlé, aucune tôle n'est restée droite. */
export function visible(m: number, hs: boolean): number {
  if (!hs) return m;
  for (let p = 0; p < 6; p++) if (tole(m, p) < 2) m = froisse(m, p, 2 - tole(m, p));
  for (let v = 0; v < 4; v++) m = brise(m, v, 2);
  return m | (0b111111 << 20);
}
/** La roue qu'une épave perd (B140), dans l'ordre de `APLAT_XY` (avant gauche, avant droite, arrière gauche, arrière droite) : celle
 *  du coin le plus abîmé avant l'épave (tôle du coin, puis pneu déjà à plat) ; à égalité, tirée de `m`. Fonction pure : le même `m`
 *  donne la même roue sur chaque téléphone. */
export function rouePerdue(m: number): number {
  const d = Math.imul(m ^ (m >>> 11), 0x9e3779b1) >>> 30;
  let k = d, pire = -1;
  for (let j = 0; j < 4; j++) { const q = (d + j) & 3, s = tole(m, q < 2 ? AV_G + q : AR_G + q - 2) * 2 + (aPlat(m, q) ? 1 : 0); if (s > pire) { pire = s; k = q; } }
  return k;
}

// --- Où se trouve chaque élément (repère de la voiture ; z : hauteur), pour y jouer son effet ---
export const APLAT_XY: readonly (readonly [number, number])[] = [[1.35, 0.8], [1.35, -0.8], [-1.4, 0.8], [-1.4, -0.8]];
export interface Casse { quoi: 'tole' | 'vitre' | 'retro' | 'pneu'; fort: boolean; x: number; y: number; z: number; nx: number; ny: number; l: number }   // (nx, ny) : vers l'extérieur ; l : largeur (m)
const lieu = (quoi: Casse['quoi'], x: number, y: number, z: number, nx: number, ny: number, l: number): Casse => ({ quoi, fort: false, x, y, z, nx, ny, l });
const TOLE = [lieu('tole', 2, 0.55, 0.7, 1, 0, 0.8), lieu('tole', 2, -0.55, 0.7, 1, 0, 0.8), lieu('tole', 0, 0.95, 0.65, 0, 1, 1.5), lieu('tole', 0, -0.95, 0.65, 0, -1, 1.5), lieu('tole', -2.05, 0.55, 0.75, -1, 0, 0.8), lieu('tole', -2.05, -0.55, 0.75, -1, 0, 0.8)];
const VITRE = [lieu('vitre', 0.95, 0, 1.15, 1, 0, 1.2), lieu('vitre', -0.2, 0.82, 1.12, 0, 1, 1.5), lieu('vitre', -0.2, -0.82, 1.12, 0, -1, 1.5), lieu('vitre', -1.8, 0, 1.15, -1, 0, 1.1)];
const RETRO = [lieu('retro', 0.85, 1.02, 1, 0.3, 0.95, 0.2), lieu('retro', 0.85, -1.02, 1, 0.3, -0.95, 0.2)];
const PNEU = APLAT_XY.map(([x, y]) => lieu('pneu', x, y * 1.1, 0.3, 0, Math.sign(y), 0.3));
/** Ce qui est cassé dans m1 et ne l'était pas (ou moins) dans m0. */
export function casseDe(m0: number, m1: number): Casse[] {
  const o: Casse[] = []; if (m0 === m1) return o;
  for (let p = 0; p < 6; p++) if (tole(m1, p) > tole(m0, p)) o.push({ ...TOLE[p], fort: tole(m1, p) - tole(m0, p) > 1 });
  for (let v = 0; v < 4; v++) if (vitre(m1, v) > vitre(m0, v)) o.push({ ...VITRE[v], fort: vitre(m1, v) > 1 });
  for (let k = 0; k < 2; k++) if (retro(m1, k) && !retro(m0, k)) o.push(RETRO[k]);
  for (let k = 0; k < 4; k++) if (aPlat(m1, k) && !aPlat(m0, k)) o.push(PNEU[k]);
  return o;
}
/** Le pire des deux, élément par élément. */
export function union(a: number, b: number): number {
  let m = (a | b) & ~0xfffff; for (let k = 0; k < 20; k += 2) m |= Math.max((a >> k) & 3, (b >> k) & 3) << k; return m;
}
