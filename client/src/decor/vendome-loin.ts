// T692 : les quatre îlots peints de la ville lointaine (`lointain-ville`) qui tiennent la place Vendôme, la rue de Castiglione et le début de la rue
// de la Paix, que le lieu `vendome` remplace par les siens. Comme `rive-loin` (T503) : `vendome-loin` n'a aucun triangle, c'est l'interrupteur que
// zones.ts cache et montre ; tant que le lieu est fermé, la place et la rue de Rivoli gardent leur lointain tel quel, sans appel de dessin de plus.
import * as THREE from 'three';
import { BLANC, bloc, boite, repere, type Maille } from '../lointain';
import { PLIS, plierVille, trianglesDans } from './rive-loin';

/** La colonne d'îlots de x 340 à 530 (`fond`, lointain.ts), de la rue du Mont-Thabor (y 272) au nord de la rue de la Paix (y 640) : un îlot
 *  part s'il tient en entier dans ce rectangle (repère du jeu). Les rues de traverse du relevé sont dans le paquet. */
export const VENDOME_LOIN = { x: [339, 531], y: [271, 641] } as const;
export const trianglesVendome = (g: THREE.BufferGeometry): number[] => trianglesDans(g, VENDOME_LOIN);
PLIS['vendome-loin'] = trianglesVendome;

type V3 = [number, number, number];
/** B1072 : la même colonne d'îlots, ouverte au relevé (docs/details-vendome.md). Repère de la rue de Castiglione : `u` en travers (l'est positif),
 *  `v` le long de son axe, qui passe en (422 ; 242) au cap 82,1° ; la colonne est en (-0,9 ; 225), au milieu de la place (122 × 139 m). */
export const CASTIGLIONE = { x: 422, y: 242, rot: -7.87 * Math.PI / 180, colonne: [-0.9, 225] } as const;
/** Îlots [u0, u1, v0, v1, corniche] : deux de chaque côté de la rue (22,4 m de façade à façade), les deux grands côtés de la place, la rue de la Paix. */
const ILOTS = [[-84, -11.2, 28, 97, 18], [11.2, 90, 43, 97, 18], [-84, -11.2, 107, 156, 20.5], [11.2, 80, 107, 156, 20.5],
  [-100, -61, 158, 293, 20.5], [61, 69, 158, 293, 20.5], [-100, -11.3, 295, 387, 20.5], [11.3, 56, 295, 387, 20.5]] as const;
// teintes linéaires, avant la lumière cuite : bronze vert-de-gris et, pour ses reliefs, un ton plus clair ; pierre de la place
const BRONZE: V3 = [0.105, 0.2, 0.165], CLAIR: V3 = [0.16, 0.27, 0.225], PIERRE_VENDOME: V3 = [1, 0.97, 0.9];
/** Tronc à `n` pans, du rayon r0 (hauteur h0) au rayon r1 (h1). */
function tronc(m: Maille, x: number, y: number, r0: number, r1: number, h0: number, h1: number, t: V3, n = 8): void {
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, b = (k + 1) / n * Math.PI * 2, P = (q: number, r: number, h: number): V3 => [x + Math.cos(q) * r, h, -(y + Math.sin(q) * r)];
    m.quad(P(a, r0, h0), P(b, r0, h0), P(b, r1, h1), P(a, r1, h1), BLANC, t); }
}
/** Rue, place et colonne dans `lointain-ville`, tout entiers dans `VENDOME_LOIN` : les lieux qui les redessinent les replient avec le reste. */
export function castiglione(m: Maille): void {
  const { x, y, rot, colonne } = CASTIGLIONE, L = repere(x, y, rot), r = () => 0.5;
  for (const [u0, u1, v0, v1, h] of ILOTS) { const c = L((u0 + u1) / 2, (v0 + v1) / 2, 0); bloc(m, r, c[0], -c[2], u1 - u0, v1 - v0, rot, h, { souches: 2, pierre: PIERRE_VENDOME }); }
  // hauteurs du relevé : piédestal 6,9 m, tore, fût de 3,66 m, tailloir, lanternon et statue, 44,3 m en tout
  const c = L(colonne[0], colonne[1], 0), cx = c[0], cy = -c[2]; m.objet(cx, cy);
  boite(m, cx, cy, 5.9, 5.9, rot, 0, 6.2, BRONZE); boite(m, cx, cy, 6.9, 6.9, rot, 6.2, 6.9, CLAIR);
  tronc(m, cx, cy, 2.35, 1.95, 6.9, 7.7, CLAIR); tronc(m, cx, cy, 1.83, 1.6, 7.7, 34.6, BRONZE); tronc(m, cx, cy, 1.6, 2.3, 34.6, 35.6, CLAIR);
  boite(m, cx, cy, 5, 5, rot, 35.6, 36.6, CLAIR); tronc(m, cx, cy, 1.35, 1.35, 36.6, 39, BRONZE); tronc(m, cx, cy, 1.35, 0.5, 39, 40.6, CLAIR);
  tronc(m, cx, cy, 0.75, 0.6, 40.6, 43.2, BRONZE, 5); tronc(m, cx, cy, 0.4, 0.12, 43.2, 44.3, BRONZE, 5);
}

export function vendomeLoin(scene: THREE.Scene): void { const piece = plierVille(scene, trianglesVendome); if (piece) piece.name = 'vendome-loin'; }
