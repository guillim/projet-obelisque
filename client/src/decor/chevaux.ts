// T210 — chevaux cabrés des bords de la place, sculptés.
// Les quatre groupes (chevaux de Marly à la tête de l'avenue, chevaux ailés à la grille du jardin) étaient une boule, des
// cylindres et une boîte : à la caméra du jeu, des lamas en tubes. Ils sont modelés par le code, de mémoire d'après les
// originaux du XVIIIe siècle (domaine public), dans le champ de distance de `sculpture.ts` : seuls comptent la silhouette et les
// grands volumes (cheval cabré, encolure arquée, crinière, antérieurs repliés, queue ; le palefrenier qui retient le cheval
// pour Marly ; les ailes et le cavalier à la trompette pour le jardin), pas les visages. Maillés une fois à la construction du
// décor, sur le piédestal de toujours (mêmes boîtes : collisions, escalade et ombre cuite ne changent pas).
// Repère d'une figure : z vers l'avant du cheval, y vers le haut depuis le dessus du piédestal, x en travers.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sculpt } from '../sculpture';

type V = [number, number, number];
/** Dessus du piédestal (m) ; maille du champ (m, avant l'échelle) ; échelle du groupe une fois maillé : plus grand que nature,
 *  comme l'ancienne figure (5 m), pour se lire à 25 m et plus sur un téléphone. */
export const SOCLE = 5.85, MAILLE = 0.2, ECHELLE = 1.25;
/** Pierre des groupes (marbre clair) et de leur terrasse, piédestal et sa tablette (teintes de toujours). */
export const TEINTES = { marbre: 0xe6e3da, roche: 0xd4d1c8, piedestal: 0xcccbc4, tablette: 0xc6c4ba } as const;
/** Repères de la silhouette, lus par le test : garrot, nuque, bout du nez, genou et sabot des antérieurs, sabots postérieurs,
 *  bout de la queue, tête du palefrenier, pointe des ailes, tête du cavalier. */
export const REPERES = { croupe: [0, 1.8, -0.72] as V, garrot: [0, 2.85, 0.42] as V, nuque: [0, 4.02, 1.16] as V, nez: [0.05, 3.42, 1.68] as V,
  genou: [0.28, 2.8, 1.28] as V, sabotAvant: [0.28, 2.2, 0.9] as V, sabotArriere: [0.3, 0.3, -0.66] as V, queue: [0, 0.45, -1.62] as V,
  palefrenier: [0.86, 2.12, 0.2] as V, aile: [0.8, 3.95, -0.4] as V, cavalier: [0, 3.66, -0.5] as V };

/** Le cheval cabré, commun aux deux groupes, sur son rocher. */
function cheval(s: Sculpt): void {
  const R = REPERES, m = (v: V, sx: number): V => [v[0] * sx, v[1], v[2]];
  // rocher d'appui sous le ventre (comme les originaux, qui tiennent par lui), posé sur la tablette du piédestal
  s.ell([0, 0.75, -0.02], [0.46, 0.95, 0.62], undefined, 0.2, TEINTES.roche, undefined, 0.035).ell([0.08, 0.36, 0.42], [0.56, 0.36, 0.46], undefined, 0.2, TEINTES.roche, undefined, 0.035);
  // croupe, tronc, poitrail
  s.cap([0, 1.62, -0.92], [0, 1.9, -0.7], 0.46, 0.48, 0.12).cap(R.croupe, [0, 2.68, 0.28], 0.5, 0.5, 0.15).cap([0, 2.72, 0.32], [0, 2.5, 0.62], 0.45, 0.36, 0.14);
  // encolure arquée, tête ramenée, ganaches, oreilles
  s.chain([R.garrot, [0, 3.45, 0.6], [0, 3.9, 0.92], R.nuque], [0.4, 0.3, 0.23, 0.2], 0.12);
  s.cap(R.nuque, R.nez, 0.21, 0.135, 0.06).cap([0, 3.84, 1.18], [0.02, 3.62, 1.42], 0.17, 0.12, 0.06);
  for (const sx of [-1, 1]) s.cap([0.1 * sx, 4.1, 1.12], [0.13 * sx, 4.34, 1.04], 0.075, 0.05, 0.03);
  // crinière : crête le long de l'encolure et mèches au vent ; toupet
  s.chain([[0, 4.16, 1.0], [0, 3.86, 0.6], [0, 3.42, 0.28], [0, 2.98, 0.1]], [0.1, 0.15, 0.16, 0.1], 0.08);
  s.cap([0, 3.74, 0.5], [0, 3.82, 0.08], 0.13, 0.06, 0.08).cap([0, 3.32, 0.24], [0, 3.34, -0.16], 0.13, 0.06, 0.08).cap([0, 4.12, 1.14], [0.04, 3.94, 1.34], 0.09, 0.06, 0.05);
  // postérieurs : cuisse, jambe, canon, sabot ; le gauche plus en avant
  for (const sx of [-1, 1]) { const a = sx < 0 ? 0.2 : 0;
    s.cap([0.26 * sx, 1.62, -0.8], [0.3 * sx, 1.12, -0.38 + a], 0.33, 0.2, 0.1).cap([0.3 * sx, 1.12, -0.38 + a], [0.3 * sx, 0.8, -0.92 + a], 0.2, 0.14, 0.05)
      .cap([0.3 * sx, 0.8, -0.92 + a], [0.3 * sx, 0.36, -0.8 + a], 0.13, 0.12, 0.04).cap([0.3 * sx, 0.36, -0.8 + a], m([R.sabotArriere[0], R.sabotArriere[1], R.sabotArriere[2] + a], sx), 0.125, 0.15, 0.04); }
  // antérieurs repliés sous le poitrail (le canon revient vers le coude), battant l'air ; le gauche plus bas
  for (const sx of [-1, 1]) { const b = sx < 0 ? -0.3 : 0, g = m([R.genou[0], R.genou[1] + b, R.genou[2] - (sx < 0 ? 0.04 : 0)], sx), p = m([R.sabotAvant[0], R.sabotAvant[1] + b, R.sabotAvant[2]], sx);
    s.cap([0.26 * sx, 2.56, 0.6], g, 0.22, 0.14, 0.08).cap(g, [p[0], p[1] + 0.12, p[2] + 0.1], 0.125, 0.11, 0.04).cap([p[0], p[1] + 0.12, p[2] + 0.1], p, 0.115, 0.14, 0.04); }
  // queue en panache
  s.chain([[0, 1.98, -1.2], [0, 1.88, -1.62], [0, 1.32, -1.95], [0, 0.74, -1.86], R.queue], [0.13, 0.21, 0.21, 0.15, 0.07], 0.1);
}
/** Figure humaine debout ou assise : bassin, poitrine, tête, deux jambes (hanche, genou, pied), deux bras (épaule, coude, main). */
function figure(s: Sculpt, bassin: V, poitrine: V, tete: V, jambes: [V, V, V][], bras: [V, V, V][]): void {
  s.cap(bassin, poitrine, 0.2, 0.24, 0.08).cap(poitrine, tete, 0.11, 0.1, 0.05).cap(tete, [tete[0], tete[1] + 0.06, tete[2] + 0.02], 0.15, 0.14, 0.04);
  for (const [h, g, p] of jambes) s.cap(h, g, 0.15, 0.115, 0.06).cap(g, p, 0.11, 0.085, 0.04).cap(p, [p[0], p[1] - 0.03, p[2] + 0.16], 0.085, 0.075, 0.03);
  for (const [e, c, mn] of bras) s.cap(e, c, 0.1, 0.085, 0.05).cap(c, mn, 0.085, 0.075, 0.04);
}
/** Groupe de Marly : le cheval et, à son flanc, le palefrenier arc-bouté qui le retient par la bride, manteau au vent. */
export function marly(): Sculpt {
  const s = new Sculpt(TEINTES.marbre, 0); cheval(s);
  const t = REPERES.palefrenier;
  figure(s, [0.9, 1.3, 0.3], [0.86, 1.84, 0.2], t, [[[0.86, 1.26, 0.36], [0.9, 0.76, 0.62], [0.94, 0.26, 0.74]], [[0.94, 1.26, 0.26], [1.0, 0.74, 0.0], [1.02, 0.26, -0.3]]],
    [[[0.74, 1.9, 0.28], [0.58, 2.34, 0.62], [0.34, 2.82, 1.0]], [[1.0, 1.88, 0.12], [1.12, 1.5, -0.1], [1.04, 1.2, -0.32]]]);
  s.cap([0.34, 2.82, 1.0], [0.14, 3.3, 1.5], 0.055, 0.055, 0.03);   // la bride, jusqu'au mors
  s.cap([0.98, 1.72, 0.04], [1.1, 1.3, -0.5], 0.17, 0.08, 0.08).cap([1.1, 1.3, -0.5], [1.06, 0.9, -0.86], 0.1, 0.06, 0.06);
  return s;
}
/** Groupe du jardin : le cheval ailé, son cavalier assis qui embouche une trompette, un trophée sous le ventre. */
export function aile(): Sculpt {
  const s = new Sculpt(TEINTES.marbre, 0); cheval(s);
  const a = REPERES.aile;
  for (const sx of [-1, 1]) {   // aile : trois rémiges fondues en une nappe, de l'épaule vers le haut et l'arrière
    s.cap([0.36 * sx, 2.9, 0.22], [a[0] * sx, a[1], a[2]], 0.2, 0.1, 0.22).cap([0.38 * sx, 2.84, 0.1], [0.9 * sx, 3.56, -0.86], 0.19, 0.09, 0.22).cap([0.38 * sx, 2.7, 0.0], [0.84 * sx, 3.08, -1.12], 0.17, 0.08, 0.22);
    s.cap([0.62 * sx, 3.5, -0.2], [0.86 * sx, 3.3, -0.98], 0.13, 0.09, 0.25); }
  figure(s, [0, 2.78, -0.58], [0, 3.34, -0.52], REPERES.cavalier, [[[0.2, 2.74, -0.5], [0.5, 2.46, -0.16], [0.56, 1.98, -0.32]], [[-0.2, 2.74, -0.5], [-0.5, 2.46, -0.16], [-0.56, 1.98, -0.32]]],
    [[[0.24, 3.4, -0.46], [0.36, 3.52, -0.1], [0.34, 3.74, 0.16]], [[-0.24, 3.38, -0.46], [-0.3, 3.1, -0.06], [-0.12, 3.1, 0.3]]]);
  s.cap([0.34, 3.74, 0.16], [0.44, 4.2, 0.82], 0.06, 0.07, 0.03).cap([0.44, 4.2, 0.82], [0.46, 4.3, 0.98], 0.08, 0.15, 0.03);   // trompette et pavillon
  s.cap([0, 3.3, -0.66], [0, 2.9, -1.1], 0.17, 0.07, 0.08);   // manteau
  return s;
}
/** Piédestal et sa tablette (les boîtes de toujours), indexés, sans uv. */
function piedestal(): THREE.BufferGeometry[] {
  return ([[new THREE.BoxGeometry(3.4, 5.4, 5.6).translate(0, 2.7, 0), TEINTES.piedestal], [new THREE.BoxGeometry(3.8, 0.5, 6).translate(0, 5.6, 0), TEINTES.tablette]] as [THREE.BufferGeometry, number][]).map(([g, c]) => {
    const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; });
}
/** Maillage d'un groupe sur son piédestal : position, normale lissée, couleur à trois composantes (celle du matériau de
 *  pierre `vcSmoothP`, dont le programme ne change pas), indexé ; sans figure (`null`), le piédestal seul. */
export function groupe(s: Sculpt | null, cell = MAILLE): THREE.BufferGeometry {
  if (!s) return mergeGeometries(piedestal())!;
  const g = s.mesh(cell, 0.01, 0.02).scale(ECHELLE, ECHELLE, ECHELLE).translate(0, SOCLE, 0), c4 = g.attributes.color.array, n = g.attributes.position.count, c3 = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c3[i * 3] = c4[i * 4]; c3[i * 3 + 1] = c4[i * 4 + 1]; c3[i * 3 + 2] = c4[i * 4 + 2]; }
  g.setAttribute('color', new THREE.BufferAttribute(c3, 3));
  return mergeGeometries([g, ...piedestal()])!;
}
