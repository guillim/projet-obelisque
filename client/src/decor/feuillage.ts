// Feuillage des arbres d'alignement (T80). Les marronniers taillés des jardins forment une voûte continue à dessous droit : la
// couronne est un coussin (dessous plat à 4,5 m, flancs presque droits, dessus bombé) dont les voisines se recouvrent. Trois
// matières : un cœur opaque bosselé (il masque ce qui est derrière lui sans rien coûter au remplissage), des touffes opaques en
// bosses tournées vers la caméra, qui cassent le contour des arbres lointains sans alpha, et, de près seulement, des cartes de
// feuilles à alpha testé posées sur la surface (contour troué de ciel, feuilles qui mordent sur le cœur).
import { GLSL_DOME } from './allure';
import { AIR } from './air';
import { GLSL_OUVRE, ouvrir, suivreCouronnes } from './ouvre';
import { NEIGE } from '../neige';
import * as THREE from 'three';
import { rapportDore, rapportT36, SH } from '../soleil';
import { VENT, ventBloc } from '../saison';
import { rng } from './outils';
import { WORLD } from '@shared/world';
import { unpackBlob } from '../blob';
import { ECORCE, ECORCE_BIN } from './ecorce-data';

type V3 = [number, number, number];
/** Position du joueur dans le monde (x, z), posée à chaque image : le fondu des cartes de feuilles se règle sur la distance
 *  joueur → arbre, celle qui décide aussi du niveau de détail (`arbres.ts`). */
export const JOUEUR = { value: new THREE.Vector2(1e6, 1e6) };
/** m : distances joueur → arbre entre lesquelles les cartes de feuilles rétrécissent et les touffes opaques poussent ; au-delà,
 *  le niveau détaillé et le niveau lointain dessinent exactement la même chose (le changement de niveau ne se voit pas). */
export const FONDU = [26, 34] as const;
/** Hauteur du dessous de la couronne dans le repère de l'arbre ; sommet ; profil (hauteur, rayon) du coussin. */
export const BAS = 4.5;
/** T141, T212, T233 — les images d'arbres (`arbres-loin.ts`). Au sol, tout arbre est son image à toute distance (T233 : en deçà
 *  de 30 m c'était le coussin de T80, une masse sombre à facettes et à pointe, d'un autre contour que l'image qui le relayait) ;
 *  la couronne pleine (cœur, touffes, cartes de feuilles) n'existe plus que vue de haut, arbre par arbre selon la pente du regard
 *  (hauteur de la caméra au-dessus du centre, sur la distance) : le cœur revient (`penteCoeur`), puis l'image, à plat, s'efface
 *  (`penteCarte`). `centre` : hauteur du centre (m, repère de l'arbre). `clair` : les images de T141 sont plus claires que le
 *  ton de près (choisi par le propriétaire sur les planches du 23 déc.) ; près du joueur l'image garde le ton des couronnes
 *  pleines, et tout (image, coque, cœur) rejoint la clarté de T141 entre les deux distances de `clair`. */
export const CARTE_LOIN = { penteCoeur: [0.14, 0.24], penteCarte: [0.24, 0.34], centre: 7.6, clair: [30, 50] } as const;
/** Givre du monde de Noël sur les arbres (T231), une seule source pour les trois matériaux d'arbres. `blanc`, `part` : la couleur
 *  vers laquelle va le sommet d'une couronne pleine (avant la lumière et la tuile de feuilles, qui n'a presque pas de bleu) et la
 *  part prise, dessous puis en plus sur le dessus. `image` : une image d'arbre n'a pas de tuile, son albédo givré est `blanc` ×
 *  `rapport`, mesuré pour que sa moyenne à l'écran soit celle des couronnes pleines tenues à la même place (`decor.md`) ; `bas` :
 *  ce qu'il en reste au pied de la couronne ; `contre` : part du contre-jour ; `ton` : part du ton propre de l'arbre effacée
 *  (sous leur givre les couronnes pleines n'en gardent presque rien) ; `ecran` : l'écran opaque, vu entre les feuilles, éclairci
 *  d'autant (le givre prend aussi à l'intérieur). */
export const GIVRE = { blanc: [4.3, 3.3, 8.0], part: [0.35, 0.5], image: { rapport: [0.574, 0.679, 0.299], bas: 0.6, contre: 0.3, ton: 0.8, ecran: 1.35 } } as const;
/** Albédo givré d'une image d'arbre (linéaire). */
export const givreImage = (): number[] => GIVRE.blanc.map((v, k) => v * GIVRE.image.rapport[k]);
/** Écart de clarté entre les couronnes pleines et les images de T141 (linéaire, ajouté à 1). Mesuré en T141 : cœurs pleins tenus
 *  au loin contre images, même vue ; il faudrait 0,53 à contre-jour, 0,65 soleil dans le dos, 0,70 soleil de côté (`decor.md`) :
 *  une seule valeur laisse moins de 3,5 % d'écart de luminance à l'écran. Zéro la nuit, où les deux se valent déjà. */
const GAIN_JOUR = 0.6;
export const GAIN_LOIN = { value: GAIN_JOUR };
/** GLSL : part de cet écart prise à la distance `d` du joueur (0 près, 1 au loin), pour les trois matériaux d'arbres. */
export const glslClair = (d: string): string => `smoothstep( ${CARTE_LOIN.clair[0].toFixed(4)}, ${CARTE_LOIN.clair[1].toFixed(4)}, ${d} )`;
/** Balancement des couronnes et du bois qui les porte (les deux matériaux doivent bouger ensemble). Étape 3 : la tuile de
 *  feuilles est fine et contrastée, chaque centimètre de mouvement change des pixels. Houle 0,42 → 0,36, rythme × 0,85,
 *  frémissement 0,07 → 0,045, glissement de la tuile 0,02 → 0,005 (c'était la première cause du scintillement : 10 texels
 *  d'amplitude ; à 0 les arbres proches semblaient figés). Mesures dans `t80.mjs`. */
export const VENT_ARBRES = { houle: 0.36, vite: 0.85 } as const;
/** Hauteur du monde où est posé le repère du feuillage d'un arbre d'échelle `sc` : le dessous des couronnes adultes est à la même
 *  hauteur (4,5 m) quelle que soit leur taille, comme une voûte taillée ; les jeunes arbres (échelle < 0,8) restent plus bas.
 *  Partagé avec les ombres cuites (`sol-texture.ts`, `sol-vie.ts`), qui placent la couronne à `piedFeuillage(sc) + 8 sc`. */
export const piedFeuillage = (sc: number): number => sc < 0.8 ? BAS * 0.25 * sc : BAS * (1 - sc);
export const HAUT = 11.5;
/** T233 : le sommet du cœur, plus bas que `HAUT`, sur un troisième anneau plus haut et plus large : un dôme taillé, presque
 *  plat, au lieu d'une pointe (le profil des images, qui ont encore 2 m de rayon à 11,3 m). */
const CIME = HAUT - 0.35;
const ANN: [number, number][] = [[BAS, 3.3], [6.2, 4.3], [10.1, 3.3], [CIME, 0]];
const h3 = (x: number, y: number, z: number) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return v - Math.floor(v); };
function rayon(y: number): number {
  let k = 0; while (k < 2 && ANN[k + 1][0] < y) k++;
  const [y0, r0] = ANN[k], [y1, r1] = ANN[k + 1]; return r0 + (r1 - r0) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
}
/** Normale de la couronne entière (ellipsoïde) en un point : un seul côté au soleil et un seul à l'ombre par arbre. */
function nrm(x: number, y: number, z: number): V3 { const a = x / 18.5, b = (y - 7.2) / 13, c = z / 18.5, l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }
/** Teinte d'un point du feuillage (linéaire) : le dessous et le bas des flancs sombres et froids (les couronnes voisines s'y
 *  font de l'ombre), le dessus clair, plus jaune : c'est ce dégradé qui détache une couronne de sa voisine, vue du sol ou du ballon. */
function teinte(y: number, ton: number): V3 {
  const t = Math.min(1, Math.max(0, (y - 4.6) / 6.6)), u = Math.min(1, Math.max(0, (t - 0.55) / 0.45)), k = (0.68 + 0.3 * t * t * (3 - 2 * t) + 0.25 * u * u * (3 - 2 * u)) * ton;
  return [(0.215 + 0.05 * t) * k, (0.345 + 0.02 * t) * k, (0.09 + 0.012 * t) * k];
}
/** Touffes opaques : des bosses à cinq sommets (base enfouie dans le cœur, dessus irrégulier) posées sur le contour de la
 *  couronne telle que la caméra la voit : le vertex shader les place dans le plan vertical qui passe par l'axe de l'arbre, face
 *  à la caméra. Neuf bosses qui se recouvrent font tout le contour, d'où qu'on regarde, sans alpha. `position` : (écart à
 *  l'axe, hauteur, 0) ; `normal` : (vers l'extérieur, vers le haut, 0) ; tailles ci-dessous, du flanc droit au flanc gauche. */
const TOUFFES = [1.5, 1.8, 1.4, 1.9, 1.6, 1.8, 1.5, 1.9, 1.3];
const BOSSE = [[-0.9, -0.4], [0.9, -0.4], [1.05, 0.4], [0.2, 0.95], [-0.72, 0.68]];
const NC = 20, RENTRE = 0.84;

/** Cœur opaque et touffes d'une couronne. Loin : 28 triangles (trois anneaux de 5 sommets et un sommet) et 9 touffes de 3 triangles
 *  (27). Près : chaque triangle du cœur coupé en quatre (112), les milieux d'arête poussés en bosses ; `aB.xyz` garde leur place
 *  sur le cœur lointain et le vertex shader y ramène le sommet avec la distance. `aB` : cœur → (place lointaine, ton des
 *  bosses) ; touffe → (écart à droite, écart en haut, hauteur dans la bosse, −1). */
export function couronne(pres: boolean): THREE.BufferGeometry {
  const P: V3[] = [], T: number[][] = [[0, 1, 2], [0, 2, 3], [0, 3, 4]];
  ANN.slice(0, 3).forEach(([y, r], k) => { for (let i = 0; i < 5; i++) { const a = (i + (k === 1 ? 0.5 : 0)) / 5 * 6.2832 + 0.3, q = 1 + (k ? 0.2 : 0.08) * (h3(k, i, 3) - 0.5);
    P.push([Math.cos(a) * r * q, y + (k ? 0.7 * (h3(i, k, 7) - 0.5) : 0), Math.sin(a) * r * q]); } });
  P.push([0.25, CIME, -0.15]);
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; T.push([i, j, 5 + i], [j, 5 + j, 5 + i], [5 + i, 5 + j, 10 + j], [5 + i, 10 + j, 10 + i], [10 + i, 10 + j, 15]); }
  const far = P.map(p => [...p] as V3), ton = P.map(() => 1), col = P.map((p, i) => teinte(p[1], 0.88 + 0.24 * h3(i, 2, 5)));
  let tris = T;
  if (pres) {
    // de près le cœur est rentré de 16 % vers l'axe (dessous à la même hauteur) : ce sont les cartes de feuilles qui font le contour
    P.forEach(p => { p[0] *= RENTRE; p[2] *= RENTRE; p[1] = BAS + (p[1] - BAS) * 0.93; });
    const mid = new Map<number, number>(); tris = [];
    const m = (a: number, b: number) => { const key = Math.min(a, b) * 64 + Math.max(a, b); let i = mid.get(key);
      if (i === undefined) { const A = far[a], B = far[b], f: V3 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], n = nrm(...f), bas = a < 5 && b < 5, u = h3(key, 4, 1), e = bas ? 0 : 0.7 * u - 0.2;
        i = P.length; P.push([f[0] * RENTRE + n[0] * e, BAS + (f[1] - BAS) * 0.93 + n[1] * e * 0.6, f[2] * RENTRE + n[2] * e]); far.push(f); ton.push(bas ? 1 : 0.76 + 0.46 * u);
        col.push([0, 1, 2].map(c => (col[a][c] + col[b][c]) / 2) as V3); mid.set(key, i); }
      return i; };
    for (const [a, b, c] of T) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); tris.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]); }
  }
  const pos: number[] = [], nor: number[] = [], cl: number[] = [], uv: number[] = [], aB: number[] = [], idx: number[] = [];
  // Sommets non partagés : chaque face lit la tuile de feuilles (6 m) à plat sur son axe dominant, sans étirement ni couture
  // (les normales, elles, sont celles de la couronne : l'éclairage reste lisse). Faces tournées vers l'extérieur : le volume
  // est presque convexe, le sens se lit sur le centre. Les quatre morceaux d'une face du cœur lointain gardent son plan.
  for (const [a, b, c] of tris) { const A = far[a], B = far[b], C = far[c], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, dehors = nx * (A[0] + B[0] + C[0]) + ny * (A[1] + B[1] + C[1] - 22.5) + nz * (A[2] + B[2] + C[2]) > 0;
    const axe = Math.abs(ny) >= Math.abs(nx) && Math.abs(ny) >= Math.abs(nz) ? 1 : Math.abs(nx) >= Math.abs(nz) ? 0 : 2;
    for (const i of dehors ? [a, b, c] : [a, c, b]) { const f = far[i]; idx.push(pos.length / 3); pos.push(...P[i]); nor.push(...nrm(...P[i])); cl.push(...col[i]); aB.push(...f, ton[i]);
      uv.push((axe === 0 ? f[2] : f[0]) / 6, (axe === 1 ? f[2] : f[1]) / 6); } }
  // le long du profil (flanc droit, dôme, flanc gauche), à pas presque égaux, 0,35 m sous le contour
  const cote = ANN.slice(1).map(([y, r], k) => Math.hypot(y - ANN[k][0], r - ANN[k][1])), demi = cote[0] + cote[1] + cote[2];
  TOUFFES.forEach((s, i) => { let d = (i + 0.5 + 0.5 * (h3(i, 3, 9) - 0.5)) / TOUFFES.length * 2 * demi; const g = d > demi ? -1 : 1; if (g < 0) d = 2 * demi - d;
    let k = 0; while (k < 2 && d > cote[k]) d -= cote[k++];
    const t = d / cote[k], [y0, r0] = ANN[k], [y1, r1] = ANN[k + 1], nl = (y1 - y0) / cote[k], ny = (r0 - r1) / cote[k], y = y0 + (y1 - y0) * t - ny * 0.35, l = g * Math.max(0, r0 + (r1 - r0) * t - nl * 0.35);
    const c: V3 = [l, y, 0], n: V3 = [g * nl, ny, 0], tn = 0.85 + 0.3 * h3(i, 6, 2), u0 = l / 6, v0 = y / 6;
    const b = pos.length / 3, mir = i % 2 ? -1 : 1; idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 3, b + 4);
    // une touffe sur deux en miroir (ordre des sommets inversé, pour garder la face du bon côté)
    for (const [ex, ey] of mir < 0 ? [...BOSSE].reverse() : BOSSE) { pos.push(...c); nor.push(...n); cl.push(...teinte(y, tn * (ey > 0 ? 1.12 : 0.92)));
      uv.push(u0 + ex * mir * s / 6, v0 + ey * s / 6); aB.push((ex * mir * ny + ey * g * nl) * s, (ey * ny - ex * mir * g * nl) * s, ey, -1); } });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(aB, 4)); g.setIndex(idx); return g;
}

/** T250 — la voûte : le dessous d'une couronne, fixe dans le monde (il ne tourne pas avec la caméra), toujours à sa taille et
 *  à sa place : rien ne s'ouvre, ne grandit ni ne se replie avec la distance (la première version s'ouvrait entre 11 et 5,5 m
 *  et se lisait comme un parasol qui pousse sur le tronc). Une coupe peu profonde, sous l'image de l'arbre (T233) et dans son
 *  contour vu de côté (`rayon` ≤ la demi-largeur des quatre images à cette hauteur) : de loin elle ne change pas la silhouette,
 *  elle donne à l'image un dessous sombre où la fourche du bois disparaît ; de près et de dessous c'est elle qu'on voit, et
 *  elle ne pivote pas. Opaque (aucun fragment tramé de plus). Ton : la lumière du dessous d'une couronne × `ombre`, feuilles
 *  de la tuile agrandies (`tuile` m par répétition : 2,7 cm par texel, près des 3,9 cm de l'image) ; à Noël à peine givrée
 *  (`givre` : part au fond, au bord) et assombrie de `givre[2]` : le givre est dessus, le dessous reste sombre. Listée pour
 *  les arbres à moins de `liste` m du joueur (entrée, sortie). L'image et sa coque ne rentrent dans leur centre que caméra
 *  sous la voûte, qui les cache (`image`, en mètres à l'échelle de l'arbre, `arbres-loin.ts`) ; caméra au sol seulement
 *  (`hauteur` : elle est rentrée avant de quitter la liste et quand elle y revient, `LISTES.sol`). */
export const VOUTE = { image: [1.2, 2.5], liste: [21, 25], hauteur: [3.5, 4], n: 12, fond: 4.62, bord: [5.2, 5.75], rayon: [2.7, 3.3], tuile: 14, ombre: 0.3, givre: [0.1, 0.2], /** T397 : soleil à travers les feuilles (part au plus, au bord) ; netteté de la tuile */ jour: 0.1, nettete: -1.5, /** sinus de la hauteur du regard sous lequel la voûte est vue par la tranche, et son givre alors (Noël) */ rasant: [0.2, 0.45], rasantBord: [0.6, 0.9], givreRasant: 1.3, /** et sinus de l'angle entre le regard et une facette, sous lequel celle-ci s'efface */ tranche: [0.25, 0.5] } as const;
/** Géométrie de la voûte, dans le repère des couronnes (dessous à `BAS`) : un fond presque plat au-dessus de la fourche, puis
 *  une pente jusqu'à un bord en dents (une sur deux haute et sortie, l'autre basse et rentrée, tirées au hasard) : 72 triangles.
 *  Tuile de feuilles posée à plat, vue de dessous. `aB.w` : part de lumière à travers les feuilles. */
export function voute(): THREE.BufferGeometry {
  const N = VOUTE.n, P: V3[] = [[0, VOUTE.fond, 0]], idx: number[] = [];
  const anneau = (k: number, n: number, r: (i: number) => number, y: (i: number) => number, dec: number) => { for (let i = 0; i < n; i++) { const a = (i + dec) / n * 6.2832, q = r(i);
    P.push([Math.cos(a) * q, y(i), Math.sin(a) * q]); } };
  anneau(1, N, i => 1.45 + 0.3 * h3(1, i, 11), i => VOUTE.fond + 0.04 + 0.1 * h3(i, 1, 13), 0.5);
  anneau(2, N, i => 2.25 + 0.35 * h3(2, i, 11), i => VOUTE.fond + 0.22 + 0.2 * h3(i, 2, 13), 0);
  anneau(3, 2 * N, i => VOUTE.rayon[i % 2] + 0.3 * (h3(3, i, 11) - 0.5), i => VOUTE.bord[i % 2] + 0.3 * (h3(i, 3, 13) - 0.5), 0);
  for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = 1 + i, a2 = 1 + j, b = 1 + N + i, b2 = 1 + N + j, c = 1 + 2 * N + 2 * i, c2 = 1 + 2 * N + 2 * j;
    // faces tournées vers le bas et le dehors : vue de dessus, la voûte ne se dessine pas
    idx.push(0, a2, a, a, a2, b2, a, b2, b, b, b2, c + 1, b, c + 1, c, b2, c2, c + 1); }
  const pos: number[] = [], nor: number[] = [], cl: number[] = [], uv: number[] = [], aB: number[] = [];
  P.forEach((p, i) => { const r = Math.hypot(p[0], p[2]) || 1, nr = i > 2 * N ? 0.9 : i > N ? 0.45 : 0.1, l = Math.hypot(nr, 1);
    pos.push(...p); nor.push(p[0] / r * nr / l, -1 / l, p[2] / r * nr / l);
    cl.push(...teinte(p[1], 0.8 + 0.4 * h3(i, 5, 17))); uv.push(p[0] / VOUTE.tuile, p[2] / VOUTE.tuile);
    aB.push(0, 0, 0, i > N ? VOUTE.jour * h3(i, 1, 6) : 0.02); });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(aB, 4)); g.setIndex(idx); return g;
}

/** Cartes de feuilles (près seulement) : des hexagones (4 triangles) tournés vers la caméra par le vertex shader, centrés un peu
 *  sous la surface de la couronne, en spirale du sommet vers le dessous. Vue de face, une carte reste donc cachée derrière le
 *  cœur ; de biais elle mord sur lui ; sur le contour elle dépasse. `position` : le centre de la carte pour ses six sommets ;
 *  `normal` : la normale de la couronne là ; `aB.xy` : écart à droite et en haut, en mètres. */
export function cartes(): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], cl: number[] = [], uv: number[] = [], aB: number[] = [], idx: number[] = [];
  for (let i = 0; i < NC; i++) {
    const y = 11.0 - 6.0 * Math.pow((i + 0.5) / NC, 0.85), a = i * 2.39996, r = Math.max(0.3, rayon(y) * RENTRE - 0.15), c: V3 = [Math.cos(a) * r, BAS + (y - BAS) * 0.93, Math.sin(a) * r], n = nrm(...c);
    const R = 1.85 + 0.45 * h3(i, 5, 1), rot = h3(i, 5, 3) * 6.283, tr = h3(i, 9, 4) * 6.283, b = pos.length / 3, tn = 0.8 + 0.42 * h3(i, 1, 2);
    for (let k = 0; k < 6; k++) { const t = k / 6 * 6.2832, ox = Math.cos(t + rot) * R, oy = Math.sin(t + rot) * R;
      pos.push(...c); nor.push(...n); cl.push(...teinte(y, tn * (0.98 + 0.2 * oy / R))); uv.push(0.5 + 0.5 * Math.cos(t + tr), 0.5 + 0.5 * Math.sin(t + tr)); aB.push(ox, oy, 0, 0); }
    for (let k = 1; k < 5; k++) idx.push(b, b + k, b + k + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(aB, 4)); g.setIndex(idx); return g;
}

/** Texture du feuillage (512 px, RGBA). Couleur, répétable : petites feuilles claires, moyennes et sombres sur des creux d'ombre
 *  (grain fin : une feuille ≈ 12 px ≈ 18 cm sur un halo), multipliée par la couleur du sommet ; les cœurs ne lisent qu'elle.
 *  Alpha : la découpe d'un halo, pleine au centre, bord bosselé fait de feuilles pointues, troué de ciel près du bord. Les deux
 *  sont peintes à part puis réunies, pour que la couleur existe aussi sous l'alpha nul (sinon liseré noir au filtrage). */
/** Niveaux de détail d'une image carrée découpée (RGBA, sRGB), faits ici : couleur moyennée en linéaire ; alpha remis à l'échelle à
 *  chaque niveau pour que la découpe à 0,5 garde la couverture du niveau 0 (moyenné tel quel, le bord recule et les rameaux fins
 *  disparaissent d'un niveau au suivant : le contour des cartes sautait quand une carte changeait de niveau en bougeant au vent).
 *  Sert aux cartes de feuilles (T80) et aux rameaux du sapin de Noël (T296). */
export function mipsDecoupe(px: Uint8Array, S: number): { data: Uint8Array; width: number; height: number }[] {
  const lin = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2)), mips = [{ data: px, width: S, height: S }];
  const plein = (d: Float32Array | Uint8Array, seuil: number) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] >= seuil) n++; return n / (d.length / 4); }, couv = plein(px, 128);
  let src = new Float32Array(S * S * 4); for (let i = 0; i < src.length; i += 4) { src[i] = lin[px[i]]; src[i + 1] = lin[px[i + 1]]; src[i + 2] = lin[px[i + 2]]; src[i + 3] = px[i + 3]; }
  for (let w = S >> 1; w >= 1; w >>= 1) { const d = new Float32Array(w * w * 4), o = new Uint8Array(w * w * 4), W = w * 2;
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) for (let q = 0; q < 4; q++) { const i = (y * 2 * W + x * 2) * 4 + q;
      d[(y * w + x) * 4 + q] = (src[i] + src[i + 4] + src[i + W * 4] + src[i + W * 4 + 4]) / 4; }
    // seuil d'alpha qui redonne la couverture du niveau 0, par dichotomie
    let lo = 1, hi = 255; for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2; if (plein(d, m) > couv) lo = m; else hi = m; }
    const ech = 127.5 / ((lo + hi) / 2);
    for (let i = 0; i < d.length; i += 4) { for (let q = 0; q < 3; q++) o[i + q] = Math.round(255 * Math.pow(d[i + q], 1 / 2.2)); o[i + 3] = Math.min(255, Math.round(d[i + 3] * ech)); }
    mips.push({ data: o, width: w, height: w }); src = d; }
  return mips;
}
export function texFeuilles(): THREE.DataTexture {
  const S = 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true })!; };
  const feuille = (g: CanvasRenderingContext2D, x: number, y: number, a: number, L: number) => {
    g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -L * 0.62, L, 0); g.quadraticCurveTo(0, L * 0.62, -L, 0); g.fill(); g.restore(); };
  const c = mk(), r = rng(93); c.fillStyle = '#4c573d'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) { const x = r() * S, y = r() * S, a = r() * 6.283, L = 5 + r() * 4, k = r(), m = 0.5 + 0.5 * Math.sin(x * 0.0245 + 1.3) * Math.sin(y * 0.0368 + 0.4);
    // masses : des plages de ~1 m où les feuilles claires dominent, d'autres où l'ombre gagne
    c.fillStyle = k < 0.04 + 0.2 * m ? '#d2dab0' : k < 0.55 + 0.2 * m ? '#aab890' : '#6f7c58';
    for (const dx of x < 12 ? [0, S] : x > S - 12 ? [0, -S] : [0]) for (const dy of y < 12 ? [0, S] : y > S - 12 ? [0, -S] : [0]) feuille(c, x + dx, y + dy, a, L); }
  const m = mk(), q = rng(41), ph = [q() * 6.3, q() * 6.3, q() * 6.3];
  const bord = (a: number) => S / 2 * (0.66 + 0.07 * Math.sin(a * 2 + ph[0]) + 0.06 * Math.sin(a * 3 + ph[1]) + 0.04 * Math.sin(a * 5 + ph[2])) * 1.0615;
  m.fillStyle = '#000'; m.fillRect(0, 0, S, S); m.fillStyle = '#fff';
  m.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * 6.283, b = bord(a) * 0.93; m.lineTo(S / 2 + Math.cos(a) * b, S / 2 + Math.sin(a) * b); } m.fill();
  // feuilles du bord : serrées sur le contour, quelques rameaux qui s'en échappent
  for (let i = 0; i < 1500; i++) { const a = q() * 6.283, e = q(), d = Math.min(S / 2 * 0.955, bord(a) * (0.9 + 0.2 * e * e + (i % 9 ? 0 : 0.12 * q())));
    feuille(m, S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, a + (q() - 0.5) * 2.4, 6 + q() * 5); }
  // trous de ciel entre les rameaux, plus nombreux vers le bord
  m.fillStyle = '#000';
  for (let i = 0; i < 150; i++) { const a = q() * 6.283, d = bord(a) * (0.7 + 0.32 * Math.sqrt(q())); feuille(m, S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, q() * 6.283, 3 + q() * 5); }
  // T88 — masses : des cellules répétables de ~1,5 m, claires en haut (le ciel et le soleil), sombres dans les creux entre deux
  // masses. C'est ce qui reste de la tuile quand un arbre est loin (les feuilles n'y font plus un pixel) : une couronne à 60 m
  // garde un modelé de touffes au lieu d'un vert uni. Calculé à 128 px puis relu en bilinéaire ; moyenne ramenée à 1.
  const G = 128, pts = Array.from({ length: 16 }, (_, i) => [((i % 4) + 0.15 + 0.7 * r()) / 4, ((i >> 2) + 0.15 + 0.7 * r()) / 4]), champ = new Float32Array(G * G);
  let moy = 0;
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { let d1 = 9, d2 = 9, h = 0;
    for (const [px0, py0] of pts) { let dx = (x + 0.5) / G - px0, dy = (y + 0.5) / G - py0; dx -= Math.round(dx); dy -= Math.round(dy); const d = Math.hypot(dx, dy * 1.2);
      if (d < d1) { d2 = d1; d1 = d; h = dy; } else if (d < d2) d2 = d; }
    moy += champ[y * G + x] = (0.6 + 0.4 * Math.pow(Math.min(1, (d2 - d1) / 0.17), 0.8)) * (1 + 0.24 * Math.max(-1, Math.min(1, h / 0.1))); }
  moy /= G * G;
  const masse = (x: number, y: number) => { const fx = x / 4 - 0.5, fy = y / 4 - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), a = fx - x0, b = fy - y0, at = (i: number, j: number) => champ[((j + G) % G) * G + (i + G) % G];
    return ((at(x0, y0) * (1 - a) + at(x0 + 1, y0) * a) * (1 - b) + (at(x0, y0 + 1) * (1 - a) + at(x0 + 1, y0 + 1) * a) * b) / moy; };
  const C = c.getImageData(0, 0, S, S).data, M = m.getImageData(0, 0, S, S).data, px = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S * 4; i += 4) { const k = masse((i >> 2) % S, (i >> 2) / S | 0); px[i] = Math.min(255, C[i] * k); px[i + 1] = Math.min(255, C[i + 1] * k); px[i + 2] = Math.min(255, C[i + 2] * k); px[i + 3] = M[i]; }
  c.canvas.width = c.canvas.height = m.canvas.width = m.canvas.height = 0;
  const mips = mipsDecoupe(px, S);
  const t = new THREE.DataTexture(px, S, S, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.mipmaps = mips as unknown as THREE.DataTexture['mipmaps']; t.generateMipmaps = false;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapNearestFilter; t.needsUpdate = true; return t;
}

/** Lumières du feuillage (linéaire, déjà divisées par π) : soleil, appoint du ciel, appoint du sol. Réglées en T80 et T88 sur le
 *  soleil #ffe9c8 × 2,7 et l'hémisphère de T36 (l'appoint compté double : le feuillage se renvoie la lumière d'une feuille à
 *  l'autre) ; depuis T91 elles suivent les lumières de la scène, par le rapport de chacune à sa valeur de T36. */
const T36_LUM = { soleil: [0.8594, 0.6996, 0.4968], ciel: [0.27, 0.30, 0.31], sol: [0.21, 0.19, 0.095] } as const;
const suivre = (k: 'soleil' | 'ciel' | 'sol'): number[] => { const r = rapportT36(k); return T36_LUM[k].map((v, i) => v * r[i]); };
const JOUR_LUM = { soleil: suivre('soleil'), ciel: suivre('ciel'), sol: suivre('sol') };
/** T295 : de jour, chaque lumière est multipliée par `AIR.feuillage` (olive et chaud au soleil, froid et sombre à l'ombre) ; la
 *  nuit et Noël partent des valeurs de T91, sans ce facteur. */
// T1090 : de jour, le feuillage suit le soleil doré de la scène (`rapportDore`). La nuit et Noël reçoivent leurs lumières en rapport
// à celles du jour de la scène, donc au jour doré : le même facteur les ramène aux valeurs qu'ils avaient avec le jour de T91.
const DORE = { soleil: rapportDore('soleil'), ciel: rapportDore('ciel'), sol: rapportDore('sol') };
const air = (k: 'soleil' | 'ciel' | 'sol'): [number, number, number] => [0, 1, 2].map(i => JOUR_LUM[k][i] * AIR.feuillage[k][i] * DORE[k][i]) as [number, number, number];
export const LUM = { soleil: { value: new THREE.Vector3(...air('soleil')) }, ciel: { value: new THREE.Vector3(...air('ciel')) }, sol: { value: new THREE.Vector3(...air('sol')) },
  lampes: { value: new THREE.Vector3(0, 0, 0) } };
/** T88 — la nuit sur les arbres. Le feuillage est au-dessus des lampadaires : la lumière chaude du festival, qui vient d'en bas,
 *  n'y monte presque pas (`sol`, part gardée) ; lune et ciel affaiblis, canal par canal : le vert des feuilles n'a presque pas de
 *  bleu (0,3 niveau sur 255 à l'écran, de jour comme de nuit), il en faut quatre fois plus pour une masse sombre et froide ;
 *  `lampes` : la lumière chaude des lampadaires de la place, que le shader ne pose que sur le bas des couronnes des premiers
 *  rangs, du côté de la place ; `bois` : teinte du bois (il est éclairé par la scène, dont le festival le rougissait). */
const NUIT_ARBRES = { soleil: [0.28, 0.36, 1.5], ciel: [0.42, 0.62, 4.2], sol: [0.035, 0.035, 0.035], lampes: [0.07, 0.038, 0.012], bois: [0.05, 0.15, 0.27] } as const;
/** T1160 : de jour les troncs sont sous leur couronne : plus sombres et un peu froids, ils font masse avec elle. */
export const BOIS_JOUR = [0.52, 0.52, 0.6] as const;
let boisArbres: THREE.MeshLambertMaterial | null = null;
/** Le feuillage n'est pas éclairé par les lumières de la scène (éclairage par sommet, matériau sans éclairage) : quand elles
 *  changent (nuit du passage), on lui donne le rapport de chacune à sa valeur du jour, canal par canal ; (1, 1, 1) : le jour. */
export function eclairerFeuillage(soleil: THREE.Color, ciel: THREE.Color, sol: THREE.Color, nuit = false, jour = false): void {
  ([['soleil', soleil], ['ciel', ciel], ['sol', sol]] as const).forEach(([k, c]) => { const q: readonly number[] = (nuit ? NUIT_ARBRES[k] : jour ? AIR.feuillage[k] : [1, 1, 1]).map((v, i) => v * DORE[k][i]); LUM[k].value.set(JOUR_LUM[k][0] * c.r * q[0], JOUR_LUM[k][1] * c.g * q[1], JOUR_LUM[k][2] * c.b * q[2]); });
  const l: readonly number[] = nuit ? NUIT_ARBRES.lampes : [0, 0, 0], b: readonly number[] = nuit ? NUIT_ARBRES.bois : jour ? BOIS_JOUR : [1, 1, 1];
  LUM.lampes.value.set(l[0], l[1], l[2]); boisArbres?.color.setRGB(b[0], b[1], b[2]);
  GAIN_LOIN.value = nuit ? 0 : GAIN_JOUR;
}

/** Le bois sous une image d'arbre (T212, refait par T250). T233 repliait les charpentières sur l'axe à toute distance : chaque
 *  tronc finissait en aiguille et n'atteignait pas sa couronne. Maintenant rien ne se replie ni ne bouge avec la caméra : le
 *  haut du bois (`BOIS.cime`, dans son repère) est porté à `BOIS.entre` m (× l'échelle de l'arbre) au-dessus du dessous de la
 *  couronne. Près, c'est le bout des trois branches de la fourche, juste au-dessus du fond de la voûte de feuilles
 *  qui les cache ; loin, le tronc monte `BOIS.loin` m plus haut, sur l'axe, derrière la coque de l'image. Écorce (T302, B608) :
 *  le relief d'une photo d'écorce CC0 (`ecorce-data.ts`, 1 m × 1 m, 128 = neutre) multiplie la couleur par sommet, lu deux
 *  fois par pixel, sur les plans (x, y) et (z, y) du repère du tronc, pesés par sa normale : les sillons restent verticaux
 *  tout autour, sans coordonnées de texture. Ses réductions (mipmaps) tendent vers le neutre : loin, rien ne scintille et le
 *  tronc garde sa clarté. Avant T302 : deux sinus par pixel, des taches molles qui ne se lisaient que sous 9 cm par pixel. */
export const BOIS = { fourche: 3.0, cime: 5.9, entre: 0.45, loin: 1.2, ecorce: 0.62, /** B650 : hauteur sur laquelle la tuile d'écorce s'efface au-dessus de `uEcHaut` (m du modèle). */ fondu: 0.7 } as const;
let ecorceTex: THREE.DataTexture | null = null;
/** La tuile d'écorce, une seule pour la page : un canal, répétée, avec ses réductions. */
export function textureEcorce(): THREE.DataTexture {
  if (ecorceTex) return ecorceTex;
  const t = ecorceTex = new THREE.DataTexture(new Uint8Array(unpackBlob(ECORCE_BIN, ECORCE.segs, ECORCE.taille)), ECORCE.l, ECORCE.h, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.name = 'ecorce'; t.needsUpdate = true; return t;
}
export function boisSousImage(bois: THREE.Material): void {
  const vent = bois.onBeforeCompile, f = (v: number) => v.toFixed(4), tex = textureEcorce();
  bois.onBeforeCompile = (sh, r) => { vent.call(bois, sh, r);
    sh.uniforms.uEcorce = { value: tex };
    // B650 : hauteur du modèle où la tuile s'efface (les charpentières, trop fines pour elle, se rayaient en travers) ; un paquet la donne (`MatZone.uni`)
    sh.uniforms.uEcHaut = { value: 1e3 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vEc;').replace('#include <begin_vertex>', `#include <begin_vertex>
	vEc = vec4( position, normal.x * normal.x / max( 1e-4, normal.x * normal.x + normal.z * normal.z ) );
	#ifdef USE_INSTANCING
	  float bs = length( instanceMatrix[1].xyz ), bu = bs < 0.8 ? ${f(BAS * 1.25)} * bs : ${f(BAS)};
	  transformed.y += ( bu / bs + ${f(BOIS.entre - BOIS.cime)} ) * clamp( ( position.y - ${f(BOIS.fourche)} ) / ${f(BOIS.cime - BOIS.fourche)}, 0.0, 1.0 );
	#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vEc;\nuniform sampler2D uEcorce;\nuniform float uEcHaut;').replace('#include <color_fragment>', `#include <color_fragment>
	{ float be = mix( texture2D( uEcorce, vEc.xy * ${f(1 / ECORCE.metres)} ).r, texture2D( uEcorce, vEc.zy * ${f(1 / ECORCE.metres)} ).r, smoothstep( 0.25, 0.75, vEc.w ) );
	  diffuseColor.rgb *= 1.0 + ${f(BOIS.ecorce)} * ( 2.0 * be - ${f(2 * 128 / 255)} ) * ( 1.0 - smoothstep( uEcHaut, uEcHaut + ${f(BOIS.fondu)}, vEc.y ) ); }`); };
}

/** B171 : « ?feuilles=0 » retire les feuilles à alpha testé (cartes proches, images d'arbres), pour chronométrer leur coût sur un iPhone. */
export const sansFeuilles = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).get('feuilles') === '0';

/** Matériaux du feuillage : l'opaque (cœur et touffes) et celui des cartes de feuilles, tous deux éclairés par sommet (le soleil
 *  ne bouge pas : soleil et ciel de `ciel.ts` recalculés dans le vertex shader, puis un fragment réduit à texture × couleur).
 *  `hf` : 0 près du joueur, 1 au-delà de `FONDU`, par arbre. Opaque : le cœur détaillé rejoint le cœur lointain et les touffes
 *  poussent avec `hf`, sur le contour vu de la caméra. Cartes : même plan, rétrécies avec `hf`, repliées quand leur côté de la couronne
 *  tourne le dos à la caméra ou lui fait face (seuls le contour et les biais paient des fragments tramés ; de face, un
 *  petit disque de feuilles se lisait sur le cœur). Alpha testé avec « alpha to coverage » : le bord est lissé par
 *  le MSAA du contexte, sans tri ni mélange. */
export function matFeuillage(): { opaque: THREE.MeshBasicMaterial; carte: THREE.MeshBasicMaterial; voute: THREE.MeshBasicMaterial; bois: THREE.MeshLambertMaterial } {
  const map = texFeuilles(), f = (v: number) => v.toFixed(4);
  const n = Math.hypot(SH.dx * SH.k, 1, SH.dy * SH.k), sol = `vec3( ${f(-SH.dx * SH.k / n)}, ${f(1 / n)}, ${f(SH.dy * SH.k / n)} )`;
  // Éclairage d'un point de la couronne, par sommet (`hLum`). `hy` : hauteur dans la couronne (0 en bas, 1 au sommet) ; `hb` : 1
  // quand la caméra regarde vers le soleil ; `rim` : 1 sur le contour de la couronne vue de la caméra, 0 en son centre.
  // Les trois lumières sont des uniformes (`LUM`) : la nuit y met la lune et le festival.
  // - soleil direct, affaibli sous le dôme (les couronnes voisines se font de l'ombre : vu du ballon, chaque dôme se détache) ;
  // - côté à l'ombre : les feuilles laissent passer la lumière, jaunie, là où la couronne est mince pour qui regarde vers le
  //   soleil, donc sur son contour (étape 2 : cette part était la même partout, le côté à l'ombre valait 70 % du côté au
  //   soleil et la voûte se lisait comme une masse unie) ;
  // - ciel par le dessus, fort sur le dôme, faible sur les flancs ; par le dessous, le sol clair de la place.
  const lumFn = `
vec3 hLum( vec3 n, float hy, float hb, float rim, vec3 lampe ) {
	float d = dot( n, ${sol} ), s = smoothstep( 0.55, 0.98, hy );
	vec3 c = uLS * ( max( d, 0.0 ) * ( 0.8 + 0.8 * s ) + vec3( 0.582, 0.672, 0.302 ) * ( max( -d, 0.0 ) * ( 0.9 + 1.9 * hb * hb * rim ) * ( 0.35 + 1.1 * hy ) ) );
	return c + mix( uLG * 1.5, uLC * ( 1.3 + 2.0 * s ), 0.5 + 0.5 * n.y ) * ( 0.46 + 0.9 * hy ) + uLL * ( lampe.z * ( 0.25 + 0.75 * max( 0.0, n.x * lampe.x + n.z * lampe.y ) ) * ( 1.0 - 0.8 * hy ) );
}`;
  const tete = `
	vec2 hj = vec2( 0.0 ); float hs = 1.0, hx = 1.0; mat4 hm = modelMatrix;
	#ifdef USE_INSTANCING
	  hm = modelMatrix * instanceMatrix; hs = length( instanceMatrix[1].xyz ); hx = 0.5 * ( length( instanceMatrix[0].xyz ) + length( instanceMatrix[2].xyz ) ); hj = instanceMatrix[3].xz;
	#endif
	float hdj = distance( hj, uJoueur ), hf = smoothstep( ${f(FONDU[0])}, ${f(FONDU[1])}, hdj ), hbd = max( abs( hj.x ) - ${f(WORLD.halfW)}, abs( hj.y ) - ${f(WORLD.halfH)} );
	// propre à chaque arbre (tiré de sa place) : hauteur du dôme, de 0,84 à 1,24 fois le profil ; le dessous ne bouge pas
	${GLSL_DOME}
	// lampadaires de la place (la nuit) : direction de la place vue de l'arbre, et ce qu'il en reçoit selon sa distance au bord
	vec3 hl = vec3( -normalize( hj + 1e-4 ), exp( -max( 0.0, hbd ) / 9.0 ) );
	vec3 hn = normalize( mat3( hm ) * normal );
	float hy = clamp( ( position.y - ${f(BAS)} ) / ${f(HAUT - BAS)}, 0.0, 1.0 );
	// part du cœur que l'image de l'arbre a remplacée (T141, T212) : 0 près, 1 au-delà du retrait, sauf vu de haut
	float hre = 0.0, hto = 1.0;
	#ifdef T141_CARTES
	  vec3 hc = ( hm * vec4( 0.0, ${f(CARTE_LOIN.centre)}, 0.0, 1.0 ) ).xyz;
	  float hpe = 1.0 - smoothstep( ${f(CARTE_LOIN.penteCoeur[0])}, ${f(CARTE_LOIN.penteCoeur[1])}, ( cameraPosition.y - hc.y ) / max( distance( cameraPosition.xz, hc.xz ), 1.0 ) );
	  hre = hpe; hto = 1.0 - hpe;
	#endif`;
  // monde de Noël : le givre blanchit la couronne, plus sur le dessus (la couleur du sommet passe avant la lumière)
  const givre = `
#ifdef NEIGE
	if ( uNeige.x > 0.0 ) vColor.rgb = mix( vColor.rgb, vec3( ${GIVRE.blanc.map(f).join(', ')} ), uNeige.x * ( ${f(GIVRE.part[0])} + ${f(GIVRE.part[1])} * smoothstep( -0.2, 0.8, normal.y ) ) );
#endif
`;
  const pose = (m: THREE.MeshBasicMaterial, cle: string, corps: string) => {
    m.onBeforeCompile = sh => {
      sh.uniforms.uVent = VENT; sh.uniforms.uJoueur = JOUEUR; sh.uniforms.uLS = LUM.soleil; sh.uniforms.uLC = LUM.ciel; sh.uniforms.uLG = LUM.sol; sh.uniforms.uLL = LUM.lampes; sh.uniforms.uGainLoin = GAIN_LOIN; sh.uniforms.uNeige = NEIGE; ouvrir(sh.uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uVent; uniform vec2 uJoueur; uniform vec3 uLS; uniform vec3 uLC; uniform vec3 uLG; uniform vec3 uLL; uniform float uGainLoin;\n#ifdef NEIGE\nuniform vec4 uNeige;\n#endif\nattribute vec4 aB;' + GLSL_OUVRE + lumFn)
        .replace('#include <project_vertex>', tete + givre + corps + `
	#ifdef T141_CARTES
	  // T141 : vers l'image qui remplace la couronne. Clarté rejointe avec la distance ; le cœur rentre dans la carte, sauf vu
	  // de haut (pente du regard), où il reste
	  vColor.rgb *= 1.0 + ${glslClair('hdj')} * uGainLoin;
	  ${cle === 't80-opaque' ? 'hw = mix( hw, hc, hre );' : ''}
	#endif
	// B874, B1051 : entre la caméra et le joueur, la couronne rentre dans sa cime (ouvre.ts)
	hw = hOuvre( hw, hm, vec2( hx, hs ) );
	vec4 mvPosition = viewMatrix * vec4( hw, 1.0 ); mvPosition.xyz += PENTE_VUE( hw.xz ); gl_Position = projectionMatrix * mvPosition;
` + ventBloc(BAS + 0.1, 7, VENT_ARBRES.houle, 0.045, 0.1, VENT_ARBRES.vite, 0.005));
    };
    if (!sansFeuilles()) m.defines = { ...m.defines, T141_CARTES: '' };
    m.customProgramCacheKey = () => cle; m.userData.eclaire = m.userData.givre = true; m.userData.devant = false; suivreCouronnes(m); return m;
  };
  const opaque = pose(new THREE.MeshBasicMaterial({ map, vertexColors: true }), 't80-opaque', `
	vec3 hp = aB.w < 0.0 ? vec3( 0.0, position.y, 0.0 ) : mix( position, aB.xyz, hf );
	hp.y = ${f(BAS)} + ( hp.y - ${f(BAS)} ) * hh;
	vec3 hw = ( hm * vec4( hp, 1.0 ) ).xyz, hv = normalize( cameraPosition - hw );
	float ht = 0.0, hb = max( 0.0, dot( -hv, ${sol} ) );
	if ( aB.w < 0.0 ) {
	  vec3 hr = normalize( vec3( hv.z, 0.0, -hv.x ) ), hu = cross( hv, hr );
	  // touffes : au-delà du fondu des cartes proches, là où l'arbre n'a pas son image (vu de haut, ou sous « ?feuilles=0 »)
	  hw += hr * ( position.x * hx + aB.x * hf * hto * hs ) + hu * ( aB.y * hf * hto * hs );
	  hn = normalize( hr * normal.x + vec3( 0.0, normal.y * 0.7, 0.0 ) + hv * 0.9 );
	  ht = clamp( aB.z, 0.0, 1.0 ) * ( 0.05 + 0.9 * hb * hb );
	} else vColor.rgb *= mix( aB.w, 1.0, hf );
	float hi = 1.0 - max( dot( hn, hv ), 0.0 );
	vColor.rgb *= hLum( hn, hy, hb, hi * hi, hl ) + ht * uLS * vec3( 1.34, 1.50, 1.01 );`);
  const carte = pose(new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.5, alphaToCoverage: true }), 't80-cartes', `
	vec3 hp = position;
	hp.y = ${f(BAS)} + ( hp.y - ${f(BAS)} ) * hh;
	vec3 hw = ( hm * vec4( hp, 1.0 ) ).xyz, hv = normalize( cameraPosition - hw );
	vec3 hr = normalize( vec3( hv.z, 0.0, -hv.x ) ), hu = cross( hv, hr );
	float hq = dot( hn, hv ), hb = max( 0.0, dot( -hv, ${sol} ) );
	vec3 hd = hr * aB.x + hu * aB.y;
	{
	  // carte proche : rétrécie à rien à moins de 3 m de la caméra (vue du ballon, une carte de 4 m emplissait l'écran) ; à la
	  // largeur de la couronne (hx) : sur une couronne taillée autour d'un lampadaire, des cartes à l'échelle de la hauteur
	  // dépassaient de partout (0,35 couche tramée par pixel au bord des jardins au lieu de 0,16)
	  hw += hd * ( hto * ( 1.0 - hf ) * smoothstep( -0.4, -0.1, hq ) * ( 1.0 - smoothstep( 0.35, 0.85, hq ) ) * min( hs, hx ) * smoothstep( 3.0, 8.0, distance( cameraPosition, hw ) ) );
	  hn = normalize( hn + hd * 0.18 );
	  vColor.rgb *= hLum( hn, hy, hb, 0.0, hl ) + smoothstep( 0.2, 1.0, 1.0 - hq ) * smoothstep( -0.3, 0.6, hn.y ) * ( 0.05 + 0.7 * hb * hb ) * uLS * vec3( 1.34, 1.50, 1.01 );
	}`);
  // T250 — la voûte (`voute`) : fixe dans le monde, à sa taille à toute distance ; rentrée seulement quand la caméra quitte le
  // sol. Sa lumière : celle du dessous d'une couronne, assombrie (`VOUTE.ombre`), plus le jaune du soleil à travers les
  // feuilles par taches (`aB.w`) quand on regarde vers le soleil.
  const voute = pose(new THREE.MeshBasicMaterial({ map, vertexColors: true }), 't250-voute', `
	vec3 hp = position; hp.xz *= 1.0 - smoothstep( ${f(VOUTE.hauteur[0])}, ${f(VOUTE.hauteur[1])}, cameraPosition.y );
	hp.y = ${f(BAS)} + ( hp.y - ${f(BAS)} ) * hh;
	vec3 hw = ( hm * vec4( hp, 1.0 ) ).xyz, hv = normalize( cameraPosition - hw );
	float hb = max( 0.0, dot( -hv, ${sol} ) );
	#ifdef NEIGE
	  // T397 : vue par la tranche (de loin, sous la neige), la voûte faisait des plaques et des traits noirs sur les couronnes blanches :
	  // elle y prend le ton des feuilles givrées qui l'entourent ; vue de dessous, elle reste à l'ombre
	  // (les dents du bord, qui passent devant la coque de l'image, ne sont là que vues franchement de dessous : VOUTE.rasantBord)
	  float hDt = smoothstep( ${f(VOUTE.fond + 0.35)}, ${f(VOUTE.bord[0])}, position.y );
	  vRas = vec4( hw - cameraPosition, uNeige.x * ( 1.0 - smoothstep( mix( ${f(VOUTE.rasant[0])}, ${f(VOUTE.rasantBord[0])}, hDt ), mix( ${f(VOUTE.rasant[1])}, ${f(VOUTE.rasantBord[1])}, hDt ), - hv.y ) ) );
	  vColor.rgb = mix( vColor.rgb, vec3( ${givreImage().map(f).join(', ')} ) * mix( mix( ${f(VOUTE.givre[0])}, ${f(VOUTE.givre[1])}, smoothstep( ${f(VOUTE.fond)}, ${f(VOUTE.bord[1])}, position.y ) ), ${f(VOUTE.givreRasant)}, vRas.w ), uNeige.x );
	#endif
	vColor.rgb *= ${f(VOUTE.ombre)} * hLum( hn, hy, hb, 0.0, hl ) + aB.w * hb * hb * uLS * vec3( 1.34, 1.50, 1.01 );`);
  // T397 : vue en rasant, la tuile tombait à ses dernières réductions et la voûte se lisait en plaques unies ; lue plus nette, et
  // contrastée (le carré, ramené à la même moyenne) : des feuilles à l'ombre et des creux noirs
  { const place = voute.onBeforeCompile; voute.onBeforeCompile = (sh, r) => { place.call(voute, sh, r);
    const v = '#include <common>\n#ifdef NEIGE\nvarying vec4 vRas;\n#endif'; sh.vertexShader = sh.vertexShader.replace('#include <common>', v);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', v).replace('#include <map_fragment>', `vec3 hT = texture2D( map, vMapUv, ${f(VOUTE.nettete)} ).rgb;
#ifdef NEIGE
	// par la tranche, elle s'efface en trame : ses dents perçaient la coque de l'image, et derrière elle il y a d'autres couronnes blanches
	// (l'angle est celui de la facette elle-même, donc aussi pour une dent dressée vue de près)
	float hFa = abs( dot( normalize( cross( dFdx( vRas.xyz ), dFdy( vRas.xyz ) ) ), normalize( vRas.xyz ) ) ), hEf = max( vRas.w, 1.0 - smoothstep( ${f(VOUTE.tranche[0])}, ${f(VOUTE.tranche[1])}, hFa ) );
	if ( hEf > 0.2 + 0.5 * fract( 52.9829 * fract( dot( gl_FragCoord.xy, vec2( 0.06711, 0.00584 ) ) ) ) ) discard;
	diffuseColor.rgb *= mix( hT.g * hT.g * 2.6, texture2D( map, vMapUv ).g, vRas.w );
#else
	diffuseColor.rgb *= hT * hT * 2.6;
#endif`); }; }
  const bois = boisArbres = new THREE.MeshLambertMaterial({ vertexColors: true }); bois.color.setRGB(BOIS_JOUR[0], BOIS_JOUR[1], BOIS_JOUR[2]);
  return { opaque, carte, voute, bois };
}
