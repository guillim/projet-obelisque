// T232 — verdure qui passe par-dessus le mur des Tuileries. Jusqu'ici un drapé de triangles dans la ville lointaine (T159, T164) :
// de grandes facettes vert sombre aux pointes en dents de scie, vert vif la nuit et turquoise à Noël (il portait les teintes des
// massifs lointains). Chaque touffe est maintenant faite d'images d'arbres de T141 (`arbres-loin.ts`), petites et posées sur le
// haut du mur : mêmes feuilles, même lumière, même nuit et même givre que les arbres qu'on voit derrière, sans rien régler ici.
// Elles sont des instances de plus du maillage des massifs lointains (`t210-massifs`) : ni draw call, ni texture, ni programme.
// L'ombre que la touffe porte sur la pierre est cuite dans les couleurs de sommet du mur (`bords.ts`), sur une plaque à 3 cm.
import * as THREE from 'three';
import { EDGE, WORLD } from '@shared/world';
import { CADRES_MASSIF, CARTE_N, cartesMassifs } from './arbres-loin';
import { BAS, sansFeuilles } from './feuillage';
import { SH } from '../soleil';

/** Touffes, sur chaque moitié du mur : [travée entre deux pilastres, comptée du portail ; décalage dans la travée (m) ; longueur (m)].
 *  Des travées sans lampadaire devant leur milieu : derrière un fût, une touffe se lisait comme la couronne d'un petit arbre dont il serait le tronc. */
export const VERDURE: readonly [number, number, number][] = [[2, -0.4, 6.5], [3, 1.0, 4], [5, 0, 7.8], [8, -0.9, 5], [11, 0.4, 6.5]];
/** Pas visé des pilastres : celui de `MUR_TUILERIES.pilastre.pas` (`bords.ts`, qui importe ce fichier ; `t232.test.ts` les compare). */
export const PAS_PILASTRES = 12;
/** Le mur vu d'ici (m) : arête du chaperon et face du mur devant et derrière le bord de la carte, dessus du chaperon et du parapet. */
export const MUR = { chaperon: 0.08, face: 0.3, dessus: 4.775, parapet: 5.65 } as const;
/** Image à l'échelle 1 (m) : le plus large des quatre cadres × `LARGEUR` du matériau de T141, la plus haute cime (dôme moyen) ;
 *  recul de la carte derrière son axe (`RECUL` du même matériau ; `t232.test.ts` relit les deux). */
export const IMAGE = { large: Math.max(...CADRES_MASSIF.map(c => c[2] - c[0])) * 1.17, haut: Math.max(...CADRES_MASSIF.map(c => c[5])), recul: 0.4 } as const;
/** Les trois rangs d'une touffe. `axe` : distance de l'axe devant le bord de la carte (la carte, face à la caméra, est `recul`
 *  derrière : le dos passe 14 cm devant l'arête du chaperon) ; `l`, `h` : largeur et hauteur visées (m) ; `pied` : hauteur du bas ;
 *  `ton` : clair-obscur du rang ; `pas` : une image tous les `pas` m de touffe. Le dos monte au-dessus du parapet, les retombées
 *  pendent devant le mur, les brins sont étroits, plus bas et inégaux. */
export const RANGS = {
  dos: { axe: 0.62, l: [3.2, 3.8], h: [1.9, 2.6], pied: [3.7, 4.1], ton: [0.9, 1.06], pas: 2.3 },
  retombee: { axe: 0.74, l: [1.7, 2.3], h: [1.5, 2.0], pied: [2.85, 3.4], ton: [0.95, 1.12], pas: 2.6 },
  brin: { axe: 0.84, l: [0.6, 0.95], h: [1.2, 1.8], pied: [2.65, 3.05], ton: [0.84, 1.0], pas: 3.2 },
} as const;
/** Part de la largeur d'une image comptée dans la longueur de la touffe : la couronne ne remplit pas son cadre, les bouts débordent de 0,1 largeur au plus. */
export const ETALE = 0.8;
/** Nombres par image de verdure : x, y (simulation), échelle verticale, échelle horizontale, ton, hauteur du pied (m). */
export const VERDURE_N = 6;

export interface Touffe { y: number; L: number }
/** Les touffes : centre le long du mur (y de simulation) et longueur ; chacune tient entre deux pilastres. */
export function touffes(): Touffe[] {
  const cote = WORLD.halfH - EDGE.gateHalf, pas = cote / Math.round(cote / PAS_PILASTRES);
  return [-1, 1].flatMap(c => VERDURE.map(([k, d, L]) => ({ y: c * (EDGE.gateHalf + (k + 0.5) * pas + d), L })));
}

function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
/** Les images de toutes les touffes (`VERDURE_N` nombres chacune), rang par rang, du plus avancé au plus reculé. */
export function imagesVerdure(): number[] {
  const r = rng(232), out: number[] = [], e = (a: readonly number[], t = r()) => a[0] + (a[1] - a[0]) * t;
  for (const { y, L } of touffes()) for (const g of [RANGS.brin, RANGS.retombee, RANGS.dos]) {
    const n = Math.max(2, Math.round(L / g.pas)), l0 = Math.min(e(g.l, 1), L * 0.6);
    for (let i = 0; i < n; i++) {
      // gonflée au milieu, amincie aux bouts ; les brins, eux, pendent où ils veulent
      const t = (i + 0.5 + (r() - 0.5) * 0.5) / n, f = g === RANGS.brin ? 1 : 0.72 + 0.28 * Math.sin(Math.PI * t), l = Math.min(e(g.l), l0) * f, h = e(g.h) * f;
      out.push(WORLD.halfW - g.axe - 0.04 * r(), y + (t - 0.5) * (L - ETALE * l), h / ((IMAGE.haut - BAS) * 1.04), l / IMAGE.large, e(g.ton), e(g.pied) + (1 - f) * 0.5);
    }
  }
  return out;
}

/** Pose la verdure avec les massifs lointains : un seul maillage (`t210-massifs`), la verdure en tête (elle est la plus proche),
 *  chaque image levée pour que le bas de sa couronne soit à son `pied`. Rien sous `?feuilles=0`.
 *  T322 : les `platanes` de la rue Royale en queue ; la zone de la rue, qui a les siens, ne garde que les autres (`garde`, zones/zones.ts). */
export function verdureEtMassifs(scene: THREE.Scene, massifs: readonly number[], platanes: readonly number[] = []): THREE.InstancedMesh | null {
  const v = sansFeuilles() ? [] : imagesVerdure(), nv = v.length / VERDURE_N, liste: number[] = [];
  for (let k = 0; k < nv; k++) liste.push(...v.slice(k * VERDURE_N, k * VERDURE_N + CARTE_N));
  const w = cartesMassifs(scene, liste.concat(massifs, platanes)), m = new THREE.Matrix4();
  if (!w) return null;
  if (platanes.length) w.userData.garde = w.count - platanes.length / CARTE_N;
  for (let k = 0; k < nv; k++) { w.getMatrixAt(k, m); m.elements[13] = v[k * VERDURE_N + 5] - BAS * v[k * VERDURE_N + 2]; w.setMatrixAt(k, m); }
  return w;
}

/** Ombre portée sur le mur. `devant` : avancée moyenne du feuillage devant la face (m) ; le soleil de `SH` la décale de `nord`
 *  le long du mur et la fait tomber de `chute` ; `bas` : hauteur où elle s'éteint, `fondu` au-dessus ; `bout` : fondu des bouts ;
 *  `part` : ce qu'elle retire du soleil sous la touffe ; `marge`, `pied` : débord et bas de la plaque qui la porte, `pas` de ses sommets. */
export const OMBRE = { devant: 0.5, bas: 2.6, fondu: 1.0, bout: 1.0, part: 0.85, marge: 1.2, pied: 2.3, pas: 1.1, ecart: 0.03 } as const;
export const ombreDecalage = () => ({ nord: OMBRE.devant * SH.dy / SH.dx, chute: OMBRE.devant / (SH.k * SH.dx) });
const lisse = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
/** Part du soleil que la verdure retire à la face du mur au point (`y` le long du mur, `h` de haut) : 0 hors des touffes, lisse. */
export function ombreVerdure(y: number, h: number, T: readonly Touffe[] = touffes()): number {
  const { nord } = ombreDecalage();
  let a = 0;
  for (const t of T) { const s = y - nord - t.y, bas = OMBRE.bas + 0.25 * Math.sin(s * 1.9 + t.y);
    a = Math.max(a, lisse((t.L / 2 + 0.25 - Math.abs(s)) / OMBRE.bout) * lisse((h - bas) / OMBRE.fondu)); }
  return a * OMBRE.part;
}
/** Plaques d'ombre, une par touffe, dans le repère du mur (x = 0 : sa face ; z = −y) : à joindre au maillage du mur, puis `ombrerPlaques`. */
export function plaquesOmbre(haut: number): THREE.BufferGeometry[] {
  if (sansFeuilles()) return [];
  return touffes().map(t => { const l = t.L + 2 * OMBRE.marge, nord = ombreDecalage().nord;
    return new THREE.PlaneGeometry(l, haut - OMBRE.pied, Math.ceil(l / OMBRE.pas), 3).rotateY(-Math.PI / 2).translate(-OMBRE.ecart, (haut + OMBRE.pied) / 2, -(t.y + nord)); });
}
/** Couleurs des `n` derniers sommets de `g` (les plaques) : de la pierre au soleil à la pierre à l'ombre, selon `ombreVerdure`. */
export function ombrerPlaques(g: THREE.BufferGeometry, n: number, pierre: number, sombre: number): void {
  const p = g.attributes.position, c = g.attributes.color, a = new THREE.Color(pierre), b = new THREE.Color(sombre), T = touffes();
  for (let i = p.count - n; i < p.count; i++) { const k = ombreVerdure(-p.getZ(i), p.getY(i), T); c.setXYZ(i, a.r + (b.r - a.r) * k, a.g + (b.g - a.g) * k, a.b + (b.b - a.b) * k); }
}
