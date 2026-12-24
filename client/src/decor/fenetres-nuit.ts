// Fenêtres éclairées la nuit (T255). Deux moyens, aucun appel de dessin, aucune texture, aucune lumière de plus :
//  - palais (loggias et pavillons) : le matériau vitré ajoute une lueur propre là où le canal rouge de son masque (libre
//    jusqu'ici, déjà lu pour le métal) dit « vitre » : carreaux, plis des voilages, petits-bois noirs. Chaque travée porte son
//    état dans un attribut de sommet (`aFen`) : force, part de blanc froid, et la bande de hauteur allumée (baie entière, bas de
//    la baie sous un store, mezzanine seule). Deux uniformes partagés, nuls le jour et à Noël : la lueur ajoutée vaut alors
//    exactement zéro. Par pixel de façade vitrée : 9 opérations scalaires (un produit, un seuil, un produit, un produit et une
//    somme de vec3), aucune lecture de texture.
//  - immeubles lointains et rue Royale : un quad additif par fenêtre allumée, dans le maillage des flaques des réverbères
//    (`decor/nuit.ts`), construit avec la nuit : rien le jour.
import * as THREE from 'three';
import { FACADES_LOIN } from '../lointain';

type V3 = [number, number, number];
/** État d'une travée : [force, part de blanc froid (0 chaud, 1 froid), seuil, sens]. Allumé là où v × sens < seuil (v : hauteur
 *  dans la texture de la travée, 0 en bas). */
export type Fen = [number, number, number, number];
/** Bandes allumées : la grande baie, tout (baie et mezzanine), le bas de la baie (store ou rideau tiré jusqu'au deuxième
 *  petit-bois : v = 1 − 355 / 512), la mezzanine seule. */
export const BANDE = { baie: [0.58, 1], tout: [2, 1], bas: [0.3066, 1], mezz: [-0.6, -1] } as const;
const f = (force: number, froid: number, bande: keyof typeof BANDE): Fen => [force, froid, BANDE[bande][0], BANDE[bande][1]];
export const NOIRE: Fen = [0, 0, 0, 1];
/** Les travées allumées, choisies à la main : jamais un motif, jamais la même suite sur les deux palais. Le palais de l'ouest
 *  (un hôtel) veille plus que celui de l'est. `loggia` : par rang de travée (0 à 12, d'ouest en est) ; `pavillons` : pour chacun
 *  des deux pavillons d'about (ouest, est), [face (ses trois travées : un salon), puis les trois travées du flanc est, puis du
 *  flanc ouest, de la façade vers le fond]. */
export const FENETRES: Record<'ouest' | 'est', { loggia: Record<number, Fen>; pavillons: Record<number, Fen>[] }> = {
  ouest: { loggia: { 1: f(0.9, 0.08, 'baie'), 4: f(0.72, 0, 'bas'), 5: f(1, 0.2, 'tout'), 10: f(0.6, 1, 'baie') }, pavillons: [{ 0: f(0.85, 0.05, 'baie') }, { 4: f(0.7, 0.3, 'mezz') }] },
  est: { loggia: { 2: f(0.62, 0.1, 'bas'), 7: f(0.8, 0.15, 'mezz'), 11: f(0.95, 0, 'baie') }, pavillons: [{ 1: f(0.75, 0, 'baie') }, {}] },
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
export const FEN_REGLAGE = { chaud: [1.9, 0.95, 0.3], froid: [0.8, 1.0, 1.25] };
export const FEN = { chaud: { value: [0, 0, 0] }, froid: { value: [0, 0, 0] } };
/** Allume (nuit du festival) ou éteint (jour, Noël) les fenêtres : seules deux valeurs d'uniformes changent. */
export function fenetresDeNuit(n: boolean): void {
  FEN.chaud.value = n ? [...FEN_REGLAGE.chaud] : [0, 0, 0]; FEN.froid.value = n ? [...FEN_REGLAGE.froid] : [0, 0, 0];
}
/** Jumeau TypeScript de la ligne du shader : lueur ajoutée pour un état, une valeur `r` du masque et une hauteur `v`. */
export function lueurFenetre(e: Fen, r: number, v: number): number[] {
  const k = e[0] * r * (v * e[3] < e[2] ? 1 : 0);
  return FEN.chaud.value.map((c, i) => (c + (FEN.froid.value[i] - c) * e[1]) * k);
}
/** Crochet du matériau vitré des façades (standard, avec carte et masque de métal). */
export function fenetreShader(sh: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }): void {
  sh.uniforms.fenChaud = FEN.chaud; sh.uniforms.fenFroid = FEN.froid;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFen;\nuniform vec3 fenChaud;\nuniform vec3 fenFroid;\nvarying vec3 vFenC;\nvarying vec2 vFenB;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvFenC = aFen.x * mix( fenChaud, fenFroid, aFen.y ); vFenB = aFen.zw;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFenC;\nvarying vec2 vFenB;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vFenC * ( texelMetalness.r * step( vMapUv.y * vFenB.y, vFenB.x ) );');
}

/** Rectangle du masque : [x, y, largeur, hauteur] en pixels de la travée. */
type Rect = [number, number, number, number];
/** Ce que le canal rouge du masque laisse passer de la lueur (0 à 255) : par carreau (2 × 4 par fenêtre, les petits-bois de
 *  3 px restent à zéro, donc noirs devant la lumière), plus clair en haut (on voit le plafond d'en bas), avec le point clair
 *  d'une lampe dans les grandes baies ; les voilages
 *  diffusent davantage, en bandes de 5 px séparées par leurs plis. Liste de remplissages à additionner. */
export function lueurMasque(vitres: Rect[], mats: Rect[]): [number, number, number, number, number][] {
  const out: [number, number, number, number, number][] = [], RANGS = [118, 84, 62, 48];
  for (const [x, y, w, h] of vitres) for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
    const x0 = x + c * w / 2 + (c ? 2 : 0), x1 = x + (c + 1) * w / 2 - (c ? 0 : 2), y0 = y + r * h / 4 + (r ? 2 : 0), y1 = y + (r + 1) * h / 4 - (r < 3 ? 2 : 0);
    // chaque carreau un peu différent du voisin ; dans une grande baie, un abat-jour vu à travers la vitre
    out.push([x0, y0, x1 - x0, y1 - y0, RANGS[r] + ((r * 7 + c * 13 + Math.floor(x / 64)) % 5) * 6]);
    if (h > 150 && r === 2 && c === 1) out.push([x + w * 0.62, y + h * 0.56, 9, 12, 100]);
    for (const [mx, my, mw, mh] of mats) {
      const a0 = Math.max(x0, mx), a1 = Math.min(x1, mx + mw), b0 = Math.max(y0, my), b1 = Math.min(y1, my + mh);
      if (b1 <= b0) continue;
      for (let px = mx + 1; px < mx + mw; px += 7) { const p0 = Math.max(a0, px), p1 = Math.min(a1, px + 5); if (p1 > p0) out.push([p0, b0, p1 - p0, b1 - b0, 115]); }
    }
  }
  return out;
}

// ------------------------------------------------------------------ immeubles lointains et rue Royale : quads additifs

/** Fenêtres des immeubles lointains (tuile de `villeTexture` : 4 travées par répétition, 5 étages) et de la rue Royale (tuile de
 *  `streetTexture` : 2 fenêtres par répétition, 4 étages au-dessus des boutiques) : part allumée, force, recul devant le mur. */
export const LOIN = { part: 0.12, froid: 0.14, a: [0.42, 0.8], chaud: [1, 0.66, 0.33], blanc: [0.72, 0.86, 1], portee: 460, brume: 420, max: 520, devant: 0.3, rue: 't255-murs-royale', devantRue: 0.12 };
/** Tirage stable de trois nombres (entiers mêlés : un sinus de petits entiers donnait des tirages liés entre eux). */
const hasard = (a: number, b: number, c: number) => {
  let h = Math.imul(Math.round(a * 16) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(Math.round(b * 16) + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(Math.round(c * 16) + 0x165667b1, 0x27d4eb2f);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};

/** Ajoute aux tableaux d'un maillage additif (positions, couleurs RGBA, index) un quad par fenêtre allumée. Rend leur nombre. */
export function fenetresLoin(scene: THREE.Object3D | null, pos: number[], col: number[], idx: number[]): number {
  let n = 0;
  const quad = (o: V3, du: V3, dv: V3, nrm: V3, u0: number, u1: number, v0: number, v1: number, devant: number, cle: number) => {
    const h = hasard(cle, u0 * 13.7, v0 * 91.3), froid = hasard(cle, v0 * 7.1, u0 * 3.3) < LOIN.froid, c = froid ? LOIN.blanc : LOIN.chaud;
    const cx = o[0] + du[0] * u0, cz = o[2] + du[2] * u0, a = (LOIN.a[0] + (LOIN.a[1] - LOIN.a[0]) * h) * Math.exp(-Math.hypot(cx, cz) / LOIN.brume), k = pos.length / 3;
    for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) {
      pos.push(o[0] + du[0] * u + dv[0] * v + nrm[0] * devant, o[1] + du[1] * u + dv[1] * v + nrm[1] * devant, o[2] + du[2] * u + dv[2] * v + nrm[2] * devant);
      // un peu plus sombre en bas de la fenêtre (meubles, allège), jamais un aplat
      col.push(c[0], c[1], c[2], a * (v === v0 ? 0.6 : 1));
    }
    // face avant du côté de la normale, quel que soit le sens des UV du mur
    if ((du[1] * dv[2] - du[2] * dv[1]) * nrm[0] + (du[2] * dv[0] - du[0] * dv[2]) * nrm[1] + (du[0] * dv[1] - du[1] * dv[0]) * nrm[2] >= 0) idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    else idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
    n++;
  };
  // immeubles lointains : façades tournées vers la place (leur normale regarde l'obélisque), à portée ; toutes servies à la même
  // part, abaissée s'il le faut pour tenir sous le plafond (les plus proches ne prennent pas tout)
  const normale = (a: V3, b: V3): V3 => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]); return [-(b[2] - a[2]) / L, 0, (b[0] - a[0]) / L]; };
  const faces = FACADES_LOIN.filter(([a, b]) => { const nrm = normale(a, b);
    if (nrm[0] * -(a[0] + b[0]) + nrm[2] * -(a[2] + b[2]) <= 0) return false;
    return Math.hypot((a[0] + b[0]) / 2, (a[2] + b[2]) / 2) < LOIN.portee; });
  const part = Math.min(LOIN.part, LOIN.max / Math.max(1, faces.reduce((s, q) => s + q[3] * 20, 0)));
  for (const [k, [a, b, h, nb]] of faces.entries()) {
    const du: V3 = [b[0] - a[0], 0, b[2] - a[2]], nrm = normale(a, b);
    for (let t = 0; t < nb * 4; t++) for (let e = 1; e <= 5; e++) {
      // par groupes de trois travées : des pans d'immeuble sombres, d'autres habités
      if (n >= LOIN.max * 1.3 || hasard(k + 1, t, e) >= part * (0.25 + 1.5 * hasard(k + 3, Math.floor(t / 3), 9))) continue;
      quad(a, du, [0, h, 0], nrm, (t + 0.3125) / (nb * 4), (t + 0.6875) / (nb * 4), (18 + 49 * e) / 317.5, (54 + 49 * e) / 317.5, LOIN.devant, k * 31 + t);
    }
  }
  // rue Royale : les faces des immeubles tournées vers la rue, lues dans leur maillage (positions et UV), pour que chaque quad
  // tombe sur sa fenêtre peinte
  scene?.traverse(o => {
    const m = o as THREE.Mesh; if (m.name !== LOIN.rue || !m.geometry) return;
    const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv, rep = ((m.material as THREE.MeshStandardMaterial).map?.repeat.x ?? 1);
    const P = (i: number): V3 => [p.getX(i), p.getY(i), p.getZ(i)];
    for (let q = 0; q + 3 < p.count; q += 4) {
      // face d'une boîte : quatre sommets ; on y cherche le coin (u, v) minimal et ses deux voisins le long de u et de v
      const is = [q, q + 1, q + 2, q + 3], iu = [...is].sort((i, j) => uv.getX(i) - uv.getX(j) || uv.getY(i) - uv.getY(j));
      const o0 = P(iu[0]), oV = P(iu[1]), oU = P(iu[2]), u0 = uv.getX(iu[0]) * rep, u1 = uv.getX(iu[2]) * rep;
      const du: V3 = [oU[0] - o0[0], oU[1] - o0[1], oU[2] - o0[2]], dv: V3 = [oV[0] - o0[0], oV[1] - o0[1], oV[2] - o0[2]];
      if (Math.abs(du[2]) < 20 || Math.abs(dv[1]) < 10 || u1 - u0 < 1) continue;   // mur le long de la rue seulement
      const sx = Math.sign(o0[0]), nrm: V3 = [-sx, 0, 0];
      if (Math.abs(o0[0]) > 30) continue;   // la face côté rue (l'autre est à 30 m derrière)
      for (let t = Math.ceil(u0); t + 1 <= u1; t++) for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
        if (n >= LOIN.max * 1.3 + 200 || hasard(t * 2 + i, j, sx * 5) >= LOIN.part * (0.25 + 1.5 * hasard(sx * 3, Math.floor(t / 2), 9))) continue;
        const a = (t + (36 + 128 * i) / 256 - u0) / (u1 - u0), b = (t + (92 + 128 * i) / 256 - u0) / (u1 - u0);
        quad(o0, du, dv, nrm, a, b, 1 - (154 + 82 * j) / 512, 1 - (96 + 82 * j) / 512, LOIN.devantRue, 7000 + t * 2 + i);
      }
    }
  });
  return n;
}
