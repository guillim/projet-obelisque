// Détails de la place réelle (T123, B25 ; relevés de docs/details-concorde.md §5, §6 et §11) : ce qui se voit le plus à hauteur
// d'œil et tient dans le maillage fusionné du mobilier fixe (`mobilierFixe`), donc sans draw call de plus.
//  - armoire électrique grise dans l'enclos de l'obélisque, angle nord-est de la plateforme (dans le solide de l'obélisque) ;
//  - mâts des projecteurs LED de 8,2 m aux trémies du tunnel sud (`MATS_LED`, solides) ;
//  - barrières Vauban rangées debout, serrées et enchaînées, contre la clôture des Tuileries (`VAUBAN_PILES`, solides).
// Positions et collisions : shared/world.ts.
import * as THREE from 'three';
import { MATS_LED, PILE, VAUBAN_HALF, VAUBAN_PILES } from '@shared/world';
import { box, cyl, type Part } from './outils';

/** Armoire électrique de l'enclos de l'obélisque [x, y] (simulation) : sur la plateforme haute (1 m), entre le piédestal et le bord. */
export const ARMOIRE: [number, number] = [3.3, 3.6];
/** Dessus de la plateforme de l'obélisque au-dessus du dallage du terre-plein (marches de 2 × 0,5 m sur une dalle à 0,1 m). */
const PLATEFORME = 0.9;

/** Armoire : socle, coffre à deux vantaux, chapeau débordant, ouïes. Portes vers +z. */
export function armoireParts(): Part[] {
  const b = PLATEFORME, GRIS = 0x9a9e9f, JOINT = 0x5d6163;
  return [[box(1.06, 0.1, 0.42, 0, b + 0.05, 0), 0x77797a], [box(1.0, 1.15, 0.38, 0, b + 0.675, 0), GRIS], [box(1.08, 0.05, 0.46, 0, b + 1.275, 0), 0x85898b],
    [box(0.012, 1.05, 0.01, 0, b + 0.67, 0.193), JOINT], [box(0.3, 0.07, 0.01, -0.25, b + 1.1, 0.193), JOINT], [box(0.3, 0.07, 0.01, 0.25, b + 1.1, 0.193), JOINT],
    [box(0.03, 0.1, 0.03, 0.06, b + 0.7, 0.2), 0x2c2f31]];
}

/** Mât de projecteurs : embase, fût conique galvanisé de 8 m, traverse et trois projecteurs inclinés vers +x. */
export function matLedParts(): Part[] {
  const ACIER = 0x80868a, CAISSON = 0x3d4144, P: Part[] = [[cyl(0.16, 0.2, 0.3, 8, 0, 0.15, 0), 0x5d6366], [cyl(0.055, 0.1, 7.9, 7, 0, 4.25, 0), ACIER], [box(0.08, 0.08, 1.3, 0, 8.16, 0), ACIER]];
  for (const z of [-0.5, 0, 0.5]) P.push([box(0.14, 0.3, 0.36).rotateZ(-0.6).translate(0.13, 8.02, z), CAISSON], [box(0.02, 0.24, 0.3).rotateZ(-0.6).translate(0.19, 7.98, z), 0xe4e8ea]);
  return P;
}

/** Paquet de `n` barrières Vauban debout, le long de x, serrées selon z (la première, côté −z, porte ses barreaux), chaîne et cadenas. */
export function pileVaubanParts(n: number): Part[] {
  const L = VAUBAN_HALF * 2, PAS = PILE.pas, PIED = PILE.pied, P: Part[] = [];
  for (let k = 0; k < n; k++) {
    // une barrière sur deux accrochée 3,5 cm plus haut et plus sombre : le paquet se lit en lames, pas en bloc ; zinc terni,
    // plus sombre et à peine plus chaud que la clôture pâle derrière lui (0xc2bda9 puis 0xb8b5aa essayés : beige au soleil)
    const z = (k - (n - 1) / 2) * PAS, sx = (k % 2 ? 0.07 : -0.05) + (k % 3) * 0.02, c = k % 2 ? 0x74746f : 0xa3a39e, dy = k % 2 ? 0.035 : 0;
    P.push([box(L, 0.045, 0.045, sx, 1.08 + dy, z), c]);
    for (const s of [-1, 1]) P.push([box(0.05, 1.08 + dy, 0.05, sx + s * L / 2, 0.54 + dy / 2, z), c], [box(0.05, 0.025, PIED, sx + s * L / 2, 0.0125, z), 0x80868a]);
    if (k === 0) { P.push([box(L, 0.04, 0.04, sx, 0.2, z), c]); for (let j = 1; j < 14; j++) P.push([box(0.022, 0.86, 0.022, sx - L / 2 + L * j / 14, 0.64, z), c]); }
  }
  const ep = n * PAS + 0.06;
  P.push([box(0.03, 0.03, ep, 0.55, 1.0, 0), 0x4a4d50], [box(0.03, 0.22, 0.03, 0.55, 0.9, -ep / 2), 0x4a4d50], [box(0.07, 0.09, 0.04, 0.55, 0.76, -ep / 2), 0xb08a2e]);
  return P;
}

/** Emprise d'un paquet de `n` barrières : [demi-longueur le long de x, demi-épaisseur selon z], pieds et décalages compris. */
export function pileEmprise(n: number): [number, number] {
  const g = new THREE.Box3();
  for (const [geo] of pileVaubanParts(n)) { geo.computeBoundingBox(); g.union(geo.boundingBox!); }
  return [Math.max(-g.min.x, g.max.x), Math.max(-g.min.z, g.max.z)];
}

/** Pose les détails dans le maillage du mobilier fixe : `pose(pièces, x, y, cap)` de `mobilierFixe`. */
export function detailsFixes(pose: (parts: Part[], x: number, y: number, h?: number) => void): void {
  // portes de l'armoire vers le nord (l'extérieur de l'enclos)
  pose(armoireParts(), ARMOIRE[0], ARMOIRE[1], Math.PI);
  // projecteurs tournés vers l'obélisque
  for (const f of MATS_LED) pose(matLedParts(), f.x, f.y, Math.atan2(-f.y, -f.x));
  // le long de y, barreaux vers la place (l'ouest) : avec un cap de π/2, +x local = nord et −z local = ouest
  for (const [x, y, n] of VAUBAN_PILES) pose(pileVaubanParts(n), x, y, Math.PI / 2);
}
