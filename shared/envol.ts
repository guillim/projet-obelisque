// L'Envol : la statue ailée de lumière de la nuit du festival (docs/domaines/decor.md, « L'Envol »). Une danseuse-oiseau de tôle
// sombre percée de fentes, éclairée de l'intérieur, au milieu de la place, dans l'axe est de l'obélisque. Dessin original : aucune
// œuvre, aucun artiste ni aucun nom réels (shared/festival.ts).
// Ici, la partie pure : place, cap, emprise solide (posée et retirée avec la nuit, comme `poserFestival`), et la zone où la foule
// d'ambiance de nuit n'est pas tirée. Hors de PIECES_FESTIVAL et de cerclesFestival() : shared/ambiance.ts les lit même de jour.

import * as det from './maths';
import { SOLIDS, STATICS, type SolidShape } from './world';
import type { Piece } from './festival';

/** Centre (m), cap de l'avant, cercles solides [u vers l'avant, v vers la gauche, rayon] : le pied, puis sous la traîne. Hauteur pour
 *  le vol en ballon (m) : celle de la traîne, sous les ailes. */
export const ENVOL: Piece = { nom: 'envol', x: 62, y: -2, h: -0.53, z: 3.3, cercles: [[0.5, 0, 0.6], [-0.8, 0, 0.9], [-2.4, 0, 1.35]] };
/** Rayon autour du centre où la foule d'ambiance de nuit n'est pas tirée (m). */
export const ENVOL_FOULE = 4.5;

/** Cercles solides de l'Envol, en coordonnées du monde. */
export function cerclesEnvol(): { x: number; y: number; r: number }[] {
  const c = det.cos(ENVOL.h), s = det.sin(ENVOL.h);
  return ENVOL.cercles.map(([u, v, r]) => ({ x: +(ENVOL.x + c * u - s * v).toFixed(3), y: +(ENVOL.y + s * u + c * v).toFixed(3), r }));
}
const CERCLES = cerclesEnvol();
const SOLIDES: SolidShape[] = CERCLES.map(c => ({ kind: 'circle', x: c.x, y: c.y, r: c.r, tag: 'envol', z: ENVOL.z }));

/** Pose ou retire les solides de l'Envol (marche, voitures, escalade : STATICS ; ballon : SOLIDS). Sans effet si c'est déjà fait. */
export function poserEnvol(on: boolean): void {
  for (const c of SOLIDES) for (const liste of [STATICS, SOLIDS] as SolidShape[][]) { const i = liste.indexOf(c); if (on && i < 0) liste.push(c); else if (!on && i >= 0) liste.splice(i, 1); }
}
export const envolPose = (): boolean => STATICS.includes(SOLIDES[0]);

/** La foule d'ambiance de nuit ne se tient pas là (prédicat de `ecarterFoule`, jeu/passage.ts). */
export const sousEnvol = (x: number, y: number): boolean => det.hypot(x - ENVOL.x, y - ENVOL.y) < ENVOL_FOULE;

/** Un corps de rayon r en (x, y) dans l'emprise ? Si oui, `out` reçoit le point le plus proche hors de tous les cercles : la sortie
 *  radiale de l'un d'eux qui ne tombe dans aucun autre (les cercles se chevauchent sous la traîne). */
export function horsEnvol(x: number, y: number, r: number, out: { x: number; y: number }): boolean {
  out.x = x; out.y = y;
  const dans = (px: number, py: number) => CERCLES.some(c => det.hypot(px - c.x, py - c.y) < c.r + r - 1e-6);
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
