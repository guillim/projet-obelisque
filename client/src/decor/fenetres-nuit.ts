// Fenêtres éclairées la nuit (T255). Deux moyens, aucun appel de dessin, aucune texture, aucune lumière de plus :
//  - palais (loggias et pavillons) : le matériau vitré ajoute une lueur propre là où le canal rouge de son masque (libre
//    jusqu'ici, déjà lu pour le métal) dit « vitre » : carreaux, plis des voilages, petits-bois noirs. Chaque travée porte son
//    état dans un attribut de sommet (`aFen`) : force, part de blanc froid, et la bande de hauteur allumée (baie entière, bas de
//    la baie sous un store, mezzanine seule). Deux uniformes partagés, nuls le jour : la lueur ajoutée vaut alors
//    exactement zéro. Par pixel de façade vitrée : 9 opérations scalaires (un produit, un seuil, un produit, un produit et une
//    somme de vec3), aucune lecture de texture.
//  - immeubles lointains et rue Royale : un quad additif par fenêtre allumée, dans le maillage des flaques des réverbères
//    (`decor/nuit.ts`), construit avec la nuit : rien le jour. À Noël (T435), dans celui des lueurs (`decor/noel.ts`), avec la clarté
//    que quelques-unes laissent sur la neige de leur appui, des vitrines rue Royale et les lanternes des arcades des palais.
import * as THREE from 'three';
import { FACADES_LOIN, RDC_LOIN } from '../lointain';
import { arcX, ARC, LANTERNE } from '../facades';
import { FIGE } from '../zones/pres-lumiere';
import { OSM_REF } from '@shared/map-data';
import { groundAt } from '@shared/world';
import { ROYALE_MURS } from '@shared/zones';

type V3 = [number, number, number];
/** État d'une travée : [force, part de blanc froid (0 chaud, 1 froid), seuil, sens]. Allumé là où v × sens < seuil (v : hauteur
 *  dans la texture de la travée, 0 en bas). */
export type Fen = [number, number, number, number];
/** Bandes allumées : la grande baie, tout (baie et mezzanine), le bas de la baie (store ou rideau tiré jusqu'au deuxième
 *  petit-bois : v = 1 − 355 / 512), la mezzanine seule. */
export const BANDE = { baie: [0.58, 1], tout: [2, 1], bas: [0.3066, 1], mezz: [-0.6, -1] } as const;
const f = (force: number, froid: number, bande: keyof typeof BANDE): Fen => [force, froid, BANDE[bande][0], BANDE[bande][1]];
export const NOIRE: Fen = [0, 0, 0, 1];
/** Les travées allumées, choisies à la main : environ une sur quatre, jamais un motif, jamais la même suite sur les deux
 *  palais ; de temps en temps deux ou trois voisines dans le même état (une même pièce). Le palais de l'ouest (un hôtel) veille
 *  plus que celui de l'est. `loggia` : par rang de travée (0 à 12, d'ouest en est) ; `pavillons` : pour chacun des deux pavillons
 *  d'about (ouest, est), [face (ses trois travées : un salon), puis les trois travées du flanc est, puis du flanc ouest, de la
 *  façade vers le fond]. */
const SALLE = f(0.9, 0.06, 'baie'), GALERIE = f(0.82, 0.12, 'baie');
export const FENETRES: Record<'ouest' | 'est', { loggia: Record<number, Fen>; pavillons: Record<number, Fen>[] }> = {
  ouest: { loggia: { 1: SALLE, 2: SALLE, 5: f(1, 0.2, 'tout'), 8: f(0.72, 0, 'bas'), 10: f(0.66, 1, 'baie') }, pavillons: [{ 0: f(0.85, 0.05, 'baie') }, { 1: f(0.78, 0.1, 'bas'), 4: f(0.7, 0.3, 'mezz') }] },
  est: { loggia: { 2: f(0.8, 0.15, 'mezz'), 7: GALERIE, 8: GALERIE, 9: GALERIE, 12: f(0.64, 0.1, 'bas') }, pavillons: [{ 1: f(0.75, 0, 'baie') }, { 5: f(0.95, 0.85, 'tout') }] },
};
/** Nombre de travées vitrées des deux palais : 13 par loggia, 3 de face et 6 de flanc par pavillon. */
export const TRAVEES = 2 * (13 + 2 * 9);
/** Travées allumées (une face de pavillon en compte trois). */
export function allumees(): number {
  let n = 0;
  for (const p of Object.values(FENETRES)) { n += Object.keys(p.loggia).length; for (const pav of p.pavillons) for (const k of Object.keys(pav)) n += k === '0' ? 3 : 1; }
  return n;
}
/** Pose l'état `e` sur tous les sommets d'une géométrie (une travée, ou un quad de pavillon). */
export function poserFen(g: THREE.BufferGeometry, e: Fen = NOIRE): THREE.BufferGeometry {
  const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(e, i * 4);
  g.setAttribute('aFen', new THREE.BufferAttribute(a, 4)); return g;
}
/** Mur d'un pavillon (7 quads de 6 sommets : la face, puis flanc est et flanc ouest en alternance) : un état par quad. */
export function poserFenPavillon(g: THREE.BufferGeometry, etats: Record<number, Fen>): THREE.BufferGeometry {
  const n = g.attributes.position.count, a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const q = Math.floor(i / 6); a.set(etats[q === 0 ? 0 : q % 2 ? 1 + (q - 1) / 2 : 4 + (q - 2) / 2] ?? NOIRE, i * 4); }
  g.setAttribute('aFen', new THREE.BufferAttribute(a, 4)); return g;
}

/** Couleurs de la lueur (linéaire, avant l'exposition de nuit) : tungstène derrière des voilages, et un blanc froid. */
export const FEN_REGLAGE = { chaud: [3.4, 1.75, 0.52], froid: [1.6, 2.0, 2.5] };
/** T435 : à Noël l'exposition est plus haute et les murs plus clairs : une lueur plus faible et plus orangée, sinon la vitre blanchit. */
export const FEN_NOEL = { chaud: [2.3, 1.02, 0.22], froid: [1.5, 1.45, 1.3] };
/** Tenue au loin : à 100 m une vitre fait un ou deux pixels et se moyenne avec le mur sombre. La lueur est donc multipliée, par
 *  sommet, par 1 + `gain` × la part de distance à la caméra entre `debut` et `debut` + `etendue` (m) : continu, sans seuil. */
export const FEN_LOIN = { debut: 40, etendue: 100, gain: 2.6 };
export const gainLoin = (d: number) => 1 + FEN_LOIN.gain * Math.min(1, Math.max(0, (d - FEN_LOIN.debut) / FEN_LOIN.etendue));
export const FEN = { chaud: { value: [0, 0, 0] }, froid: { value: [0, 0, 0] } };
/** Lueur des portes vitrées des palais (`portesAllumees`, portes.ts) : nulle de jour. */
export const LUEUR_PORTES = { value: 0 }, PORTES_FORCE = 1.5;
/** Allume (nuit du festival, Noël) ou éteint (jour) les fenêtres : seules trois valeurs d'uniformes changent. */
export function fenetresDeNuit(n: boolean, R = FEN_REGLAGE): void {
  LUEUR_PORTES.value = n ? PORTES_FORCE : 0;
  FEN.chaud.value = n ? [...R.chaud] : [0, 0, 0]; FEN.froid.value = n ? [...R.froid] : [0, 0, 0];
}
/** Jumeau TypeScript de la ligne du shader : lueur ajoutée pour un état, une valeur `r` du masque et une hauteur `v`. */
export function lueurFenetre(e: Fen, r: number, v: number): number[] {
  const k = e[0] * r * (v * e[3] < e[2] ? 1 : 0);
  return FEN.chaud.value.map((c, i) => (c + (FEN.froid.value[i] - c) * e[1]) * k);
}
// T767 : un pixel dont la lumière est cuite sort ici, avant l'éclairage ; rien dans `aFen.w` ailleurs que dans une devanture proche
const SORTIE_FIGEE = `#include <color_fragment>
	if ( vFenB.y < ${(FIGE / 2).toFixed(1)} ) { vec3 outgoingLight = diffuseColor.rgb * vFenC + uVoileFige;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	return; }`;
/** Crochet du matériau vitré des façades (standard, avec carte et masque de métal). */
export function fenetreShader(sh: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }): void {
  sh.uniforms.fenChaud = FEN.chaud; sh.uniforms.fenFroid = FEN.froid; sh.uniforms.uVoileFige = { value: [0, 0, 0] };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFen;\nuniform vec3 fenChaud;\nuniform vec3 fenFroid;\nvarying vec3 vFenC;\nvarying vec2 vFenB;')
    .replace('#include <project_vertex>', `#include <project_vertex>\n\tvFenC = aFen.x * mix( fenChaud, fenFroid, aFen.y ) * ( 1.0 + ${FEN_LOIN.gain.toFixed(2)} * clamp( ( - mvPosition.z - ${FEN_LOIN.debut.toFixed(1)} ) / ${FEN_LOIN.etendue.toFixed(1)}, 0.0, 1.0 ) ); vFenB = aFen.zw;\n\tif ( aFen.w < ${(FIGE / 2).toFixed(1)} ) vFenC = aFen.xyz;`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uVoileFige;\nvarying vec3 vFenC;\nvarying vec2 vFenB;')
    .replace('#include <color_fragment>', SORTIE_FIGEE)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vFenC * ( texelMetalness.r * step( vMapUv.y * vFenB.y, vFenB.x ) );');
}

/** Rectangle du masque : [x, y, largeur, hauteur] en pixels de la travée. */
type Rect = [number, number, number, number];
/** Ce que le canal rouge du masque laisse passer de la lueur (0 à 255) : par carreau (2 × 4 par fenêtre, les petits-bois de
 *  3 px restent à zéro, donc noirs devant la lumière), plus clair en haut (on voit le plafond d'en bas), avec le point clair
 *  d'une lampe dans les grandes baies ; les voilages
 *  diffusent davantage, en bandes de 5 px séparées par leurs plis. Liste de remplissages à additionner. */
export function lueurMasque(vitres: Rect[], mats: Rect[]): [number, number, number, number, number][] {
  const out: [number, number, number, number, number][] = [], RANGS = [150, 118, 96, 80], HALO = 9, R_HALO = 16;
  // la lumière déborde un peu sur la pierre du cadre (jamais sur la vitre : les petits-bois restent noirs)
  for (const [x, y, w, h] of vitres) out.push([x - HALO, y - HALO, w + 2 * HALO, HALO, R_HALO], [x - HALO, y + h, w + 2 * HALO, HALO, R_HALO], [x - HALO, y, HALO, h, R_HALO], [x + w, y, HALO, h, R_HALO]);
  for (const [x, y, w, h] of vitres) for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
    const x0 = x + c * w / 2 + (c ? 2 : 0), x1 = x + (c + 1) * w / 2 - (c ? 0 : 2), y0 = y + r * h / 4 + (r ? 2 : 0), y1 = y + (r + 1) * h / 4 - (r < 3 ? 2 : 0);
    // chaque carreau un peu différent du voisin ; dans une grande baie, un abat-jour vu à travers la vitre
    out.push([x0, y0, x1 - x0, y1 - y0, RANGS[r] + ((r * 7 + c * 13 + Math.floor(x / 64)) % 5) * 6]);
    if (h > 150 && r === 2 && c === 1) out.push([x + w * 0.62, y + h * 0.56, 9, 12, 100]);
    for (const [mx, my, mw, mh] of mats) {
      const a0 = Math.max(x0, mx), a1 = Math.min(x1, mx + mw), b0 = Math.max(y0, my), b1 = Math.min(y1, my + mh);
      if (b1 <= b0) continue;
      for (let px = mx + 1; px < mx + mw; px += 7) { const p0 = Math.max(a0, px), p1 = Math.min(a1, px + 5); if (p1 > p0) out.push([p0, b0, p1 - p0, b1 - b0, 96]); }
    }
  }
  return out;
}

// ------------------------------------------------------------------ immeubles lointains et rue Royale : quads additifs

/** Fenêtres des immeubles lointains (tuile de `villeTexture` : 4 travées par répétition, 5 étages, une lucarne par travée dans
 *  la mansarde) et de la rue Royale (tuile de `streetTexture` : 2 fenêtres par répétition, 4 étages au-dessus des boutiques) :
 *  part allumée (abaissée s'il le faut pour tenir sous `max` fenêtres d'immeubles), force, recul devant le mur. */
export const LOIN = { part: 0.17, comble: 0.12, froid: 0.14, a: [0.6, 1], chaud: [1, 0.7, 0.36], blanc: [0.74, 0.88, 1], portee: 460, brume: 700, max: 900, devant: 0.3, rue: 'royale-murs', partRue: 0.14, devantRue: 0.12 };
/** T435 : réglages de Noël. Moins de fenêtres (`max` : budget de triangles), plus orangées. `bave` : clarté laissée sur l'appui et le mur
 *  sous une fenêtre à moins de `pres` m, une fois sur deux (hauteur en m, force) ; `vitrines` : part des arcades de la rue Royale où une
 *  boutique est encore ouverte, force ; `lanternes` : halo de la lanterne de chaque arcade des palais (rayon en m, force). */
export const FENETRES_NOEL = { ...LOIN, part: 0.15, comble: 0.1, froid: 0.08, a: [0.55, 0.95], chaud: [1, 0.36, 0.045], blanc: [0.95, 0.6, 0.27], brume: 450, max: 640, partRue: 0.16,
  bave: { pres: 220, h: 1.5, a: 0.34 }, vitrines: { part: 0.34, a: 0.8 }, lanternes: { r: 1.75, a: 0.62 } };
type Reglage = typeof LOIN & Partial<Pick<typeof FENETRES_NOEL, 'bave' | 'vitrines' | 'lanternes'>>;
/** Tirage stable de trois nombres (entiers mêlés : un sinus de petits entiers donnait des tirages liés entre eux). */
const hasard = (a: number, b: number, c: number) => {
  let h = Math.imul(Math.round(a * 16) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(Math.round(b * 16) + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(Math.round(c * 16) + 0x165667b1, 0x27d4eb2f);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};

/** Ajoute aux tableaux d'un maillage additif (positions, couleurs RGBA, index) un quad par fenêtre allumée. Rend leur nombre. */
export function fenetresLoin(scene: THREE.Object3D | null, pos: number[], col: number[], idx: number[], R: Reglage = LOIN): number {
  let n = 0;
  // quad dans le pan de mur de coins c00 (bas gauche), c10, c11, c01, entre les parts (u0, v0) et (u1, v1), `devant` m devant
  const quad = (c00: V3, c10: V3, c11: V3, c01: V3, nrm: V3, u0: number, u1: number, v0: number, v1: number, devant: number, cle: number) => {
    const P = (u: number, v: number, k: number) => (c00[k] * (1 - u) + c10[k] * u) * (1 - v) + (c01[k] * (1 - u) + c11[k] * u) * v + nrm[k] * devant;
    const h = hasard(cle, u0 * 13.7, v0 * 91.3), froid = hasard(cle, v0 * 7.1, u0 * 3.3) < R.froid, c = froid ? R.blanc : R.chaud;
    const a = (R.a[0] + (R.a[1] - R.a[0]) * h) * Math.exp(-Math.hypot(P(u0, v0, 0), P(u0, v0, 2)) / R.brume), k = pos.length / 3;
    for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) {
      pos.push(P(u, v, 0), P(u, v, 1), P(u, v, 2));
      // un peu plus sombre en bas de la fenêtre (meubles, allège), jamais un aplat
      col.push(c[0], c[1], c[2], a * (v === v0 ? 0.6 : 1));
    }
    // face avant du côté de la normale, quel que soit le sens des UV du mur
    const ax = c10[0] - c00[0], ay = c10[1] - c00[1], az = c10[2] - c00[2], bx = c01[0] - c00[0], by = c01[1] - c00[1], bz = c01[2] - c00[2];
    if ((ay * bz - az * by) * nrm[0] + (az * bx - ax * bz) * nrm[1] + (ax * by - ay * bx) * nrm[2] >= 0) idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    else idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
    n++;
    // T435 : la clarté sur la neige de l'appui et la pierre dessous, évasée, éteinte en bas (Noël)
    const B = R.bave, H = c01[1] - c00[1]; if (!B || !H || hasard(cle, u1 * 5.3, 4) < 0.5 || Math.hypot(P(u0, v0, 0), P(u0, v0, 2)) > B.pres) return;
    const e = (u1 - u0) * 0.35, bas = Math.max(0, v0 - B.h / H); lueur([P(u0, v0, 0), P(u0, v0, 1), P(u0, v0, 2)], [P(u1, v0, 0), P(u1, v0, 1), P(u1, v0, 2)], [P(u1 + e, bas, 0), P(u1 + e, bas, 1), P(u1 + e, bas, 2)], [P(u0 - e, bas, 0), P(u0 - e, bas, 1), P(u0 - e, bas, 2)], a * B.a, 0, nrm);
  };
  /** Quad libre a, b, c, d, d'opacité `k0` en a et b, `k1` en c et d, face avant du côté de `nrm`. */
  const lueur = (a: V3, b: V3, c: V3, d: V3, k0: number, k1: number, nrm: V3) => {
    const o = pos.length / 3, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    pos.push(...a, ...b, ...c, ...d); for (const k of [k0, k0, k1, k1]) col.push(R.chaud[0], R.chaud[1], R.chaud[2], k);
    if ((u[1] * v[2] - u[2] * v[1]) * nrm[0] + (u[2] * v[0] - u[0] * v[2]) * nrm[1] + (u[0] * v[1] - u[1] * v[0]) * nrm[2] >= 0) idx.push(o, o + 1, o + 2, o, o + 2, o + 3); else idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  };
  // immeubles lointains : façades tournées vers la place (leur normale regarde l'obélisque), à portée ; toutes servies à la même
  // part, abaissée s'il le faut pour tenir sous le plafond (les plus proches ne prennent pas tout)
  const normale = (a: V3, b: V3): V3 => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]); return [-(b[2] - a[2]) / L, 0, (b[0] - a[0]) / L]; };
  const faces = FACADES_LOIN.filter(([a, b]) => { const nrm = normale(a, b);
    if (nrm[0] * -(a[0] + b[0]) + nrm[2] * -(a[2] + b[2]) <= 0) return false;
    return Math.hypot((a[0] + b[0]) / 2, (a[2] + b[2]) / 2) < R.portee; });
  const k0 = Math.min(1, R.max / Math.max(1, faces.reduce((s, q) => s + q[3] * 4 * (5 * R.part + R.comble), 0)));
  for (const [k, [a, b, h, nb, ia, ib]] of faces.entries()) {
    const nrm = normale(a, b), ah: V3 = [a[0], h, a[2]], bh: V3 = [b[0], h, b[2]];
    for (let t = 0; t < nb * 4; t++) {
      // par groupes de trois travées : des pans d'immeuble sombres, d'autres habités
      const vie = k0 * (0.25 + 1.5 * hasard(k + 3, Math.floor(t / 3), 9));
      for (let e = 1; e <= 5; e++) if (hasard(k + 1, t, e) < R.part * vie) quad(a, b, bh, ah, nrm, (t + 0.3125) / (nb * 4), (t + 0.6875) / (nb * 4), (18 + 49 * e) / 317.5, (54 + 49 * e) / 317.5, R.devant, k * 31 + t);
      // la lucarne de la travée, dans la pente de la mansarde
      if (hasard(k + 1, t, 6) < R.comble * vie) quad(ah, bh, ib, ia, nrm, (t + 0.36) / (nb * 4), (t + 0.64) / (nb * 4), 0.06, 0.55, R.devant, k * 31 + t + 0.5);
    }
  }
  // rue Royale : les faces des immeubles tournées vers la rue, lues dans leur maillage (positions et UV), pour que chaque quad
  // tombe sur sa fenêtre peinte
  scene?.traverse(o => {
    // T191 : deux maillages de la place, `royale-murs` et `royale-murs-ombre` (le bas des façades de l'est, à l'ombre, est à part) ;
    // ceux du même nom qu'une zone pose à leur place n'ont pas `aFen` et ne comptent pas (aucune zone n'est ouverte la nuit)
    const m = o as THREE.Mesh; if (!m.name.startsWith(R.rue) || !m.geometry?.attributes.aFen) return;
    const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv, rep = ((m.material as THREE.MeshStandardMaterial).map?.repeat.x ?? 1);
    const P = (i: number): V3 => [p.getX(i), p.getY(i), p.getZ(i)];
    for (let q = 0; q + 3 < p.count; q += 4) {
      // face d'une boîte : quatre sommets, rangés par (u, v) croissants
      const iu = [q, q + 1, q + 2, q + 3].sort((i, j) => uv.getX(i) - uv.getX(j) || uv.getY(i) - uv.getY(j));
      const c00 = P(iu[0]), c01 = P(iu[1]), c10 = P(iu[2]), c11 = P(iu[3]), u0 = uv.getX(iu[0]) * rep, u1 = uv.getX(iu[2]) * rep;
      // mur le long de la rue seulement, et sa face côté rue (l'autre est à 30 m derrière)
      if (Math.abs(c10[2] - c00[2]) < 20 || Math.abs(c01[1] - c00[1]) < 1 || u1 - u0 < 1 || Math.abs(c00[0]) > 30) continue;
      // la face peut n'être qu'une tranche de la hauteur du mur (T191) : ses UV disent laquelle, et une fenêtre n'y est posée que si elle y tient
      const sx = Math.sign(c00[0]), nrm: V3 = [-sx, 0, 0], w0 = uv.getY(iu[0]), w1 = uv.getY(iu[1]);
      for (let t = Math.ceil(u0); t + 1 <= u1; t++) for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
        if (hasard(t * 2 + i, j, sx * 5) >= R.partRue * (0.25 + 1.5 * hasard(sx * 3, Math.floor(t / 2), 9))) continue;
        const va = (1 - (154 + 82 * j) / 512 - w0) / (w1 - w0), vb = (1 - (96 + 82 * j) / 512 - w0) / (w1 - w0); if (va < 0 || vb > 1) continue;
        quad(c00, c10, c11, c01, nrm, (t + (36 + 128 * i) / 256 - u0) / (u1 - u0), (t + (92 + 128 * i) / 256 - u0) / (u1 - u0), va, vb, R.devantRue, 7000 + t * 2 + i);
      }
    }
  });
  // T435, Noël : boutiques encore ouvertes sous les arcades peintes de la rue Royale (rez-de-chaussée de `relaisRoyale` : quatre baies
  // par 21 m) et leur clarté sur la neige du trottoir ; puis la lanterne de chaque arcade des palais, en halo sur la pierre
  const V = R.vitrines, N = R.lanternes;
  if (V) for (const sx of [-1, 1]) for (const [k, m] of ROYALE_MURS.entries()) {
    const x = sx * (m[sx < 0 ? 2 : 3] - 0.15 - 0.08), pas = 21 / 4, y1 = Math.min(1, RDC_LOIN / 21), nrm: V3 = [-sx, 0, 0];
    for (let b = 0; (b + 1) * pas <= m[1] - m[0]; b++) { if (hasard(b, sx * 7 + k, 435) >= V.part) continue;
      const ya = m[0] + (b + 9 / 64) * pas, yb = m[0] + (b + 55 / 64) * pas, h1 = y1 * 21 * 0.58, f = V.a * (0.7 + 0.3 * hasard(b, k, 2)), pied = groundAt(x - sx, ya) + 0.07;
      lueur([x, h1, -ya], [x, h1, -yb], [x, 0.4, -yb], [x, 0.4, -ya], f, f * 0.75, nrm);
      lueur([x, pied, -ya], [x, pied, -yb], [x - sx * 2.6, pied, -yb - 0.9], [x - sx * 2.6, pied, -ya + 0.9], f * 0.42, 0, [0, 1, 0]); }
  }
  if (N) for (const p of [OSM_REF.north.westPalace, OSM_REF.north.eastPalace]) for (let i = 0; i < ARC.n; i++) {
    const x = (p[0] + p[1]) / 2 + arcX(i), y = (LANTERNE.bas + LANTERNE.haut) / 2, z = -OSM_REF.north.facadeY + 0.25, o = pos.length / 3;
    pos.push(x, y, z); col.push(R.chaud[0], R.chaud[1], R.chaud[2], N.a);
    for (let s = 0; s < 6; s++) { const a = s * Math.PI / 3; pos.push(x + Math.cos(a) * N.r, y + Math.sin(a) * N.r, z); col.push(R.chaud[0], R.chaud[1], R.chaud[2], 0); idx.push(o, o + 1 + s, o + 1 + (s + 1) % 6); }
  }
  return n;
}
