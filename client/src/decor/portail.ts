// T192 : portail de la grille des Tuileries (temporaire.ts le bâtit, jeu/zones.ts l'anime) : rien que des nombres sur des tampons
// existants, pour que le pas de jeu ne tire pas le décor entier avec lui.
import { elargir } from './fenetre';
import type * as THREE from 'three';

// T192 : les vantaux restent dans le maillage fusionné (aucun appel de dessin de plus) ; on en retient les sommets, tournés autour
// de leurs gonds vers le jardin quand le portail s'ouvre. Fermé, les tableaux sont ceux d'origine, au bit près.
interface Vantail { geo: THREE.BufferGeometry; de: number; n: number; s: number; pos: Float32Array; nor: Float32Array }
export const VANTAUX: Vantail[] = [];
let ouverture = 0;
export const OUVERTURE_MAX = 95 * Math.PI / 180;
export function animerGrille(levee: number): void {
  if (levee === ouverture || !VANTAUX.length) return;
  ouverture = levee;
  const t = OUVERTURE_MAX * levee * levee * (3 - 2 * levee), c = Math.cos(t), si = Math.sin(t), X = 106.3, G = 3.1;
  for (const v of VANTAUX) {
    const p = v.geo.attributes.position as THREE.BufferAttribute, q = v.geo.attributes.normal as THREE.BufferAttribute, s = v.s, gz = -s * G;
    for (let i = 0; i < v.n; i++) {
      // u : le long du vantail depuis son gond ; w : à travers
      const k = i * 3, u = s * (v.pos[k + 2] - gz), w = v.pos[k] - X, nu = s * v.nor[k + 2], nw = v.nor[k];
      p.setXYZ(v.de + i, t ? X + u * si + w * c : v.pos[k], v.pos[k + 1], t ? gz + s * (u * c - w * si) : v.pos[k + 2]);
      q.setXYZ(v.de + i, t ? nu * si + nw * c : v.nor[k], v.nor[k + 1], t ? s * (nu * c - nw * si) : v.nor[k + 2]);
    }
    // T390 : ce morceau seul (les lisses écrivent aussi le leur dans ce maillage)
    elargir(v.geo, v.de, v.n); p.addUpdateRange(v.de * 3, v.n * 3); q.addUpdateRange(v.de * 3, v.n * 3); p.needsUpdate = q.needsUpdate = true;
  }
}
