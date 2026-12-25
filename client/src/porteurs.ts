// T390 : ce qui porte une ombre dynamique n'est dessiné dans la carte d'ombre que si l'un de ses exemplaires peut y laisser quelque chose.
// La boîte de la lumière suit le joueur (24 m de part et d'autre) ; les maillages instanciés (voitures, feux, barrières) et les boucles
// d'acier y passaient en entier dès que le joueur avait une voiture détaillée en vue ou les boucles à 60 m, pour rien.
import type * as THREE from 'three';
import { OMBRE_CENTRE, OMBRE_DEMI, SH } from './soleil';

const LONG = OMBRE_DEMI * Math.sqrt(1 + SH.k * SH.k);
/** Vrai si un objet haut de `h` et large de `r` (rayon), au pied en (x, y), peut jeter son ombre dans la carte : ±OMBRE_DEMI en travers du
 *  soleil, ±OMBRE_DEMI / sin(hauteur) le long de son azimut, un mètre de marge. */
export function ombrePossible(x: number, y: number, h: number, r: number): boolean {
  const dx = x - OMBRE_CENTRE.x, dy = y - OMBRE_CENTRE.y;
  return Math.abs(dx * SH.dy - dy * SH.dx) < OMBRE_DEMI + r + 1 && Math.abs(dx * SH.dx + dy * SH.dy) < LONG + h * SH.k + r + 1;
}
/** Hauteur et rayon (m) d'un exemplaire, ou les repères [x, y, hauteur] d'un maillage unique (tout à moins de 6 m de l'un d'eux). */
export type Portee = { h: number; r: number } | number[][];
/** Marque un maillage qui porte une ombre : `trierPorteurs` le suit, le préchauffage le dessine toujours. */
export function porteur<M extends THREE.Mesh>(m: M, p: Portee): M { m.castShadow = true; m.userData.porteur = p; return m; }
/** À appeler quand tout est dans la scène : avant chaque rendu, chaque porteur marqué entre dans la carte d'ombre ou en sort. */
export function trierPorteurs(scene: THREE.Scene): void {
  const l = scene.children.filter(o => o.userData.porteur) as THREE.InstancedMesh[], prev = scene.onBeforeRender;
  scene.onBeforeRender = (...a) => { prev.apply(scene, a);
    for (let k = 0; k < l.length; k++) { const m = l[k], p = m.userData.porteur as Portee; let on = false;
      if (Array.isArray(p)) for (let i = 0; i < p.length && !on; i++) on = ombrePossible(p[i][0], p[i][1], p[i][2], 6);
      else { const e = m.instanceMatrix.array; for (let i = 0; i < m.count && !on; i++) on = ombrePossible(e[i * 16 + 12], -e[i * 16 + 14], e[i * 16 + 13] + p.h, p.r); }
      m.castShadow = on; } };
}
