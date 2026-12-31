// T192 : portail de la grille des Tuileries (temporaire.ts le bâtit, jeu/zones.ts l'anime) : rien que des nombres sur des tampons
// existants, pour que le pas de jeu ne tire pas le décor entier avec lui.
import { elargir } from './fenetre';
import { glissePont, PONT, reculPont } from '@shared/world';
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

// B1246 : les deux côtés de la clôture du pont, un bloc de sommets chacun dans le même maillage. Porte ouverte, ils glissent hors du pont
// et montent la bordure du quai (0,1 m) ; fermés, les tableaux sont ceux d'origine.
interface Cloture { geo: THREE.BufferGeometry; de: number; n: number; s: number; pos: Float32Array | null }
export const CLOTURES: Cloture[] = [];
const BORDURE = 18.9;
let ecart = 0;
export function animerPont(): void {
  if (PONT.levee === ecart || !CLOTURES.length) return;
  ecart = PONT.levee; const dx = glissePont(ecart), dz = reculPont(ecart);
  for (const c of CLOTURES) {
    const p = c.geo.attributes.position as THREE.BufferAttribute, o = c.pos ??= (p.array as Float32Array).slice(c.de * 3, (c.de + c.n) * 3);
    for (let i = 0; i < o.length; i += 3) { const x = o[i] + c.s * dx; p.setXYZ(c.de + i / 3, x, o[i + 1] + 0.1 * Math.min(1, Math.max(0, (c.s * x - BORDURE) / 0.6)), o[i + 2] + dz); }
    elargir(c.geo, c.de, c.n); p.addUpdateRange(c.de * 3, c.n * 3); p.needsUpdate = true;
  }
}
