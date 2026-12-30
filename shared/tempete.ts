// Le campement de la Playa et sa tempête de poussière (docs/domaines/decor.md, « Le campement et la tempête ») : un petit camp du
// désert à 26 m des cabines, vers la Seine, la nuit du festival. Qui y entre lève le vent, puis la poussière ; on ne voit plus qu'à une
// dizaine de mètres ; en ressortant, la nuit redevient claire en quelques pas. La tempête n'existe que là, et que sur mon téléphone.
// Ici, la partie pure : place et repère, emprise solide (posée et retirée avec la nuit, comme `poserFestival`), zone où la foule de
// nuit n'est pas tirée, et le déroulé de la tempête (vent, poussière, rafales, voix). Sans hasard.
// Hors de PIECES_FESTIVAL et de cerclesFestival() : shared/ambiance.ts les lit même de jour.

import * as det from './maths';
import { SOLIDS, STATICS, type SolidShape } from './world';

/** Le repère du camp, celui de la photo : a vers la droite de l'image, b en s'éloignant (m). O : l'entrée, d'où la photo est prise. */
export const CAMP = { ox: 84.95, oy: -120.4, cx: 88.15, cy: -130.41, h: -1.29 } as const;
const AX = -0.961, AY = -0.277, BX = 0.277, BY = -0.961;
/** Point (a ; b) du camp dans le monde (x, y). */
export const campX = (a: number, b: number): number => CAMP.ox + BX * b + AX * a;
export const campY = (a: number, b: number): number => CAMP.oy + BY * b + AY * a;

/** Cercles solides [a, b, rayon, hauteur pour le ballon] : tentes, table et chaises, mât, fourgon, vélos, bâche de droite. */
export const CERCLES_CAMP: readonly [number, number, number, number][] = [
  [-3.2, 7.6, 1.15, 2.0], [-4.3, 8.4, 1.3, 2.0],                          // tente sombre
  [-0.55, 11.7, 0.85, 1.4],                                               // tente beige
  [-1.55, 8.5, 0.55, 0.75], [-1.55, 7.1, 0.3, 0.75], [-0.75, 8.5, 0.3, 0.75],   // table, chaises
  [-0.32, 9.7, 0.08, 1.9],                                                // mât à moulinet
  [-3.4, 16.9, 1.15, 2.75], [-1.6, 16.6, 1.15, 2.75], [0.2, 16.3, 1.15, 2.75],  // fourgon
  [1.4, 13.2, 1.0, 1.3], [2.9, 15.2, 1.5, 2.0],                           // tente verte, dôme argenté
  [1.5, 11.7, 0.45, 1.0], [0.1, 13.6, 0.4, 1.0],                          // vélos
  [2.98, 7.47, 1.65, 2.2],                                                // tente à hublots
  [3.2, 5.45, 0.35, 2.3], [4.3, 5.6, 0.6, 2.3],                           // bâche de droite
];
/** Cercles solides en coordonnées du monde. */
export function cerclesCamp(): { x: number; y: number; r: number; z: number }[] {
  return CERCLES_CAMP.map(([a, b, r, z]) => ({ x: +campX(a, b).toFixed(3), y: +campY(a, b).toFixed(3), r, z }));
}
const CERCLES = cerclesCamp();
const SOLIDES: SolidShape[] = CERCLES.map(c => ({ kind: 'circle', x: c.x, y: c.y, r: c.r, tag: 'camp', z: c.z }));

/** Pose ou retire les solides du camp (marche, voitures, escalade : STATICS ; ballon : SOLIDS). Sans effet si c'est déjà fait. */
export function poserCamp(on: boolean): void {
  for (const c of SOLIDES) for (const liste of [STATICS, SOLIDS] as SolidShape[][]) { const i = liste.indexOf(c); if (on && i < 0) liste.push(c); else if (!on && i >= 0) liste.splice(i, 1); }
}
export const campPose = (): boolean => STATICS.includes(SOLIDES[0]);

/** Rayon autour du centre où la foule d'ambiance de nuit n'est pas tirée (m). */
export const CAMP_FOULE = 9;
/** La foule d'ambiance de nuit ne se tient pas là (prédicat de `ecarterFoule`, jeu/passage.ts). */
export const sousCamp = (x: number, y: number): boolean => det.hypot(x - CAMP.cx, y - CAMP.cy) < CAMP_FOULE;

/** Un corps de rayon r en (x, y) dans l'emprise ? Si oui, `out` reçoit le point le plus proche hors de tous les cercles. */
export function horsCamp(x: number, y: number, r: number, out: { x: number; y: number }): boolean {
  out.x = x; out.y = y;
  const dans = (px: number, py: number) => { for (const c of CERCLES) if (det.hypot(px - c.x, py - c.y) < c.r + r - 1e-6) return true; return false; };
  if (!dans(x, y)) return false;
  let mieux = Infinity;
  for (const c of CERCLES) for (let a = 0; a < 16; a++) {
    // la sortie radiale d'abord, puis seize directions : un point au fond d'un chevauchement trouve aussi son bord
    const d = det.hypot(x - c.x, y - c.y), ux = a === 0 && d > 1e-6 ? (x - c.x) / d : det.cos(a * Math.PI / 8), uy = a === 0 && d > 1e-6 ? (y - c.y) / d : det.sin(a * Math.PI / 8);
    const m = c.r + r + 0.01, px = c.x + ux * m, py = c.y + uy * m, l = det.hypot(px - x, py - y);
    if (l < mieux && !dans(px, py)) { mieux = l; out.x = px; out.y = py; }
  }
  return true;
}

// --- La tempête ---
/** Distances au centre (m) : entrée, sortie, fin de la tempête (rien au-delà) ; temps passé au loin pour réarmer la voix (s) ; la voix
 *  après l'entrée (s) ; variation de la poussière au plus (par s) ; silence de la musique (s) ; cycle plein régime / accalmie (s). */
export const TEMPETE = { entree: 10.5, sortie: 13, loin: 27, rearme: 20, voix: 0.6, pente: 0.35, silence: 0.5, plein: 40, calme: 15, debut: 8, fondu: 4 } as const;

/** Rafales, de 0 à 1, au temps t (s) depuis l'entrée. */
export const rafale = (t: number): number => 0.5 + 0.3 * det.sin(2 * Math.PI * t / 7.3) + 0.2 * det.sin(2 * Math.PI * t / 2.9 + 1.7);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lisse = (x: number) => { const u = sat(x); return u * u * (3 - 2 * u); };
/** Part de la tempête à la distance d du centre : 1 jusqu'à la sortie, 0 au loin. */
export const portee = (d: number): number => 1 - lisse((d - TEMPETE.sortie) / (TEMPETE.loin - TEMPETE.sortie));

/** Plein régime (1) ou accalmie (0) au temps t, passé le début : 40 s de plein, 15 s de calme, fondus de 4 s. */
function regime(t: number): number {
  const { debut, plein, calme, fondu } = TEMPETE, u = (t - debut) % (plein + calme);
  if (t < debut) return 1;
  return u < plein ? (u < fondu && t > debut + plein ? lisse(u / fondu) : 1) : 1 - lisse((u - plein) / fondu);
}
/** Vent visé (0 à 1) au temps t depuis l'entrée ; `t < 0` : on n'est pas entré. */
export function ventVise(t: number): number {
  if (t < TEMPETE.silence) return 0.12;
  if (t < TEMPETE.debut) return 0.12 + 0.88 * lisse((t - TEMPETE.silence) / 3);
  const g = regime(t); return 0.5 + 0.5 * g;
}
/** Poussière visée (0 à 1) au temps t depuis l'entrée. Le vent la précède toujours de 2 à 3 s. */
export function poussiereVisee(t: number): number {
  if (t < TEMPETE.silence) return 0;
  if (t < 2) return 0.15 * lisse((t - TEMPETE.silence) / 1.5);
  if (t < TEMPETE.debut) return 0.15 + 0.85 * lisse((t - 2) / 6);
  const g = regime(t), plein = 0.88 + 0.12 * rafale(t); return 0.45 + (plein - 0.45) * g;
}

/** État de la tempête d'un téléphone : temps depuis l'entrée (−1 : dehors), vent et poussière vus, la voix. */
export interface Tempete { t: number; dedans: boolean; w: number; k: number; voixPrete: boolean; loin: number; crie: boolean }
export const nouvelleTempete = (): Tempete => ({ t: -1, dedans: false, w: 0, k: 0, voixPrete: true, loin: 0, crie: false });

/** Avance la tempête de dt (s), le joueur à la distance d du centre. `crie` passe à vrai à l'image où la voix doit partir. */
export function stepTempete(e: Tempete, d: number, dt: number): Tempete {
  e.crie = false;
  if (!e.dedans && d < TEMPETE.entree) { e.dedans = true; if (e.t < 0) e.t = 0; }
  else if (e.dedans && d > TEMPETE.sortie) e.dedans = false;
  if (d >= TEMPETE.loin) { e.loin += dt; e.t = -1; } else e.loin = 0;
  if (e.loin >= TEMPETE.rearme) e.voixPrete = true;
  if (e.t >= 0) { const avant = e.t; e.t += dt; if (e.voixPrete && avant < TEMPETE.voix && e.t >= TEMPETE.voix) { e.crie = true; e.voixPrete = false; } }
  const p = portee(d), kv = e.t >= 0 ? poussiereVisee(e.t) * p : 0, wv = e.t >= 0 ? ventVise(e.t) * p : 0.12 * p;
  const m = TEMPETE.pente * dt; e.k = kv > e.k ? Math.min(kv, e.k + m) : Math.max(kv, e.k - m);
  e.w = wv;
  return e;
}
/** Niveau gardé de la musique (techno, concert, fontaines) : silence d'une demi-seconde à l'entrée, puis × (1 − 0,7 k). */
export const sourdineTempete = (e: Tempete): number => (e.t >= 0 && e.t < TEMPETE.silence ? 0.3 : 1) * (1 - 0.7 * e.k);
/** Amplitude des toiles : × (0,7 + 0,5 r) en plein régime. */
export const amplitudeToiles = (e: Tempete): number => e.t >= TEMPETE.debut ? 0.7 + 0.5 * rafale(e.t) : 1;

// --- Brouillard de la poussière ---
/** Courbe du loin du brouillard, déterministe (B150 : pas de `**` à exposant réel) : de loin0 à k = 0 jusqu'à 14 m à k = 1, vite d'abord. */
const E38 = det.exp(-3.8);
/** Brouillard de la nuit (decor/nuit.ts, `NUIT`) resserré par la poussière k : début et fin (m), part de l'ocre dans la couleur. */
export function brouillardPoussiere(k: number, pres0: number, loin0: number, out: { pres: number; loin: number; ocre: number }): typeof out {
  // début à 3,5 m et non 2,5 : le joueur, à 4,7 m de la caméra, garde moins de 12 % de voile
  out.pres = Math.max(0.5, pres0 + (3.5 - pres0) * k); out.loin = 14 + (loin0 - 14) * (det.exp(-3.8 * k) - E38) / (1 - E38); out.ocre = Math.min(1, 1.6 * k);
  if (k <= 0) { out.pres = pres0; out.loin = loin0; out.ocre = 0; }
  return out;
}
