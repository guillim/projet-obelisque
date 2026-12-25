// Les ciels de nuit (T430) : la nuit du festival sur la ville, l'heure bleue de Noël et son aurore. Avant, des étoiles en disques de
// deux à trois points de toile, presque toutes de la même force : à la caméra du jeu, de la neige qui tombe. Ici tout se compte au
// lieu de se peindre : un champ de lumière en flottants (fond, halo de la ville, nuages éclairés par-dessous, aurore), agrandi avec
// un grain d'un niveau (aucune marche de couleur dans le noir), puis les étoiles, chacune d'UN point de toile (1,6 pixel à l'écran
// d'un téléphone), des milliers de faibles pour une poignée de vives, noyées vers l'horizon et derrière les nuages.
// Coût : rien par image de plus qu'avant (une toile de 2048 × 512, le même programme, le même appel de dessin) ; construit par morceaux
// dans le noir du passage. Repère : u = azimut (0,75 : nord, rue Royale ; croissant vers l'ouest), e = hauteur en degrés.
import * as THREE from 'three';
import { fbmTuile } from './ciel';
import { rng } from './outils';

type RVB = readonly [number, number, number];
interface Aurore { u0: number; u1: number; bas: number; onde: number; h: number; f: number; s: number }
export interface Ciel {
  graine: number;
  /** fond, couleurs d'écran : [hauteur (°), r, v, b] de l'horizon au zénith */
  fond: readonly (readonly [number, number, number, number])[];
  /** lueurs posées sur l'horizon : [azimut u, demi-largeur (u), hauteur (°) où il en reste un tiers, r, v, b linéaires] */
  lueurs: readonly (readonly [number, number, number, number, number, number])[];
  /** nuages : seuil (plus haut : plus rares), opacité, couleur éclairée par la ville (écran), hauteur (°) où cette lumière tombe au tiers */
  nuages: { seuil: number; a: number; c: RVB; h: number; reste: number };
  aurores: readonly Aurore[];
  /** étoiles : nombre sur la voûte, éclat de la plus faible (0 à 1), hauteurs (°) où elles naissent puis sont entières */
  etoiles: { n: number; a: number; nait: number; plein: number };
  /** figures connues, au sens du ciel vu d'ici : [u, e, éclat, r, v, b] */
  figures: readonly (readonly [number, number, number, number, number, number])[];
  halo: number;
}
const B: RVB = [205, 222, 255], W: RVB = [255, 250, 240], O: RVB = [255, 196, 140];
/** Une figure centrée en (u, e) : points [droite (°), haut (°), éclat, teinte]. u croît vers la gauche de qui regarde. */
const figure = (u: number, e: number, p: readonly (readonly [number, number, number, RVB])[]) => p.map(([x, y, a, c]) => [u - x / 360 / Math.cos((e + y) * Math.PI / 180), e + y, a, ...c] as const);

/** Hauteur de la lune peinte (°). Les ombres cuites viennent de 30° ; à cette hauteur elle sort par le haut de l'image à la caméra du jeu. */
export const LUNE = { u: 0.064, e: 15, r: 1.15 };
export const CIEL_NUIT: Ciel = {
  graine: 64,
  fond: [[0, 62, 46, 62], [4, 50, 40, 60], [10, 31, 30, 54], [18, 18, 21, 45], [30, 10, 14, 34], [50, 7, 9, 23], [90, 4, 6, 16]],
  // la scène et le cube au sud-est, en rose ; Paris, en sodium, un peu partout, plus fort vers l'est et le nord
  lueurs: [[0.4, 0.12, 6, 0.13, 0.02, 0.085], [0.93, 0.12, 5, 0.06, 0.02, 0.055], [0.68, 0.16, 5, 0.085, 0.042, 0.022], [0.17, 0.12, 5, 0.075, 0.034, 0.02]],
  nuages: { seuil: 0.47, a: 0.8, c: [140, 106, 100], h: 13, reste: 0.16 },
  aurores: [],
  etoiles: { n: 6000, a: 0.085, nait: 4, plein: 26 },
  // au nord-ouest, la Grande Ourse des soirs d'août
  figures: figure(0.85, 17, [[-13, 4.5, 0.85, W], [-7.5, 5.5, 0.9, B], [-3.5, 3.5, 0.95, W], [0.5, 1.5, 0.5, W], [2, -3.2, 0.8, W], [9.5, -2.4, 0.85, B], [9.8, 3, 1, O]]),
  halo: 1,
};
export const CIEL_NOEL: Ciel = {
  graine: 25,
  fond: [[0, 226, 176, 168], [2.2, 203, 157, 182], [5.5, 142, 132, 188], [10, 86, 100, 168], [16, 46, 70, 138], [25, 24, 46, 104], [42, 13, 30, 76], [90, 5, 13, 36]],
  lueurs: [[0.05, 0.16, 7, 0.24, 0.07, 0.03]],
  nuages: { seuil: 0.53, a: 0.62, c: [232, 164, 176], h: 12, reste: 0.2 },
  aurores: [{ u0: 0.36, u1: 0.8, bas: 13.5, onde: 3.2, h: 9, f: 0.62, s: 0.4 }, { u0: 0.55, u1: 0.98, bas: 19, onde: 3.6, h: 11, f: 0.42, s: 2.1 }],
  etoiles: { n: 4200, a: 0.075, nait: 9, plein: 27 },
  // au sud-est, Orion des soirs de décembre
  figures: figure(0.3, 19, [[-4.2, 6.5, 1, O], [3.6, 6, 0.8, B], [-1.3, 0.2, 0.8, B], [0, 0.6, 0.85, B], [1.3, 1, 0.8, B], [-3.4, -6.4, 0.7, B], [4.2, -6, 1.1, B], [-0.4, -3.4, 0.45, B]]),
  halo: 0.8,
};

export const TOILE = { l: 2048, h: 512 } as const;
const L = 1024, H = 256, RAD = Math.PI / 180;
const lin = (v: number) => Math.pow(v / 255, 2.2), lisse = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const ecart = (a: number, b: number) => { const d = Math.abs(a - b) % 1; return d > 0.5 ? 1 - d : d; };

/** Le ciel : sa texture (rangée 0 sur l'horizon) et sa copie en petite toile, pour le reflet de la Seine (rangée 0 au zénith). */
export function* peindreCiel(c: Ciel): Generator<void, { tex: THREE.DataTexture; petit: HTMLCanvasElement }> {
  const F = fbmTuile(128, c.graine + 3); yield;
  const r = rng(c.graine), champ = new Float32Array(L * H * 3), voile = new Float32Array(L * H), fond = c.fond.map(f => [f[0], lin(f[1]), lin(f[2]), lin(f[3])]), nu = c.nuages.c.map(lin);
  // codage en niveaux d'écran, par une table sur la racine
  const code = new Float32Array(4097); for (let i = 0; i <= 4096; i++) code[i] = 255 * Math.pow(i / 4096, 2 / 2.2);
  for (let y = 0; y < H; y++) {
    if (y % 2 === 1) yield;
    const e = (y + 0.5) / H * 90, se = Math.sin(e * RAD), ce = Math.cos(e * RAD);
    let k = 0; while (fond[k + 1][0] < e) k++;
    const t = (e - fond[k][0]) / (fond[k + 1][0] - fond[k][0]), base = [1, 2, 3].map(q => fond[k][q] + (fond[k + 1][q] - fond[k][q]) * t);
    // nappe de nuages en perspective sur une terre courbe ; rien sur l'horizon même, où la brume la mange
    const d = (Math.sqrt(1600 * se * se + 81) - 40 * se) * ce, voileE = lisse(1.5, 7, e) * (1 - 0.75 * lisse(35, 80, e)), ville = c.nuages.reste + (1 - c.nuages.reste) * Math.exp(-e / c.nuages.h);
    for (let x = 0; x < L; x++) {
      const u = (x + 0.5) / L, az = u * 2 * Math.PI, X = Math.cos(az) * d, Y = Math.sin(az) * d, o = (y * L + x) * 3;
      let R = base[0], V = base[1], Bl = base[2];
      // la lueur ne borde pas l'horizon d'un trait régulier : elle respire avec l'azimut (bruit périodique)
      const souffle = 0.55 + 0.9 * F(u * 2, 0.37);
      for (const g of c.lueurs) { const q = ecart(u, g[0]) / g[1], w = Math.exp(-q * q - e / g[2]) * souffle; R += g[3] * w; V += g[4] * w; Bl += g[5] * w; }
      const dm = ecart(u, LUNE.u) * 360 * ce, dl = Math.sqrt(dm * dm + (e - LUNE.e) * (e - LUNE.e)), pres = Math.exp(-dl * dl / 130);
      let a = 0;
      if (voileE > 0) {
        const pli = F(X * 0.13 + 0.11, Y * 0.13 + 0.47) - 0.5, p = X * 0.878 + Y * 0.479 + pli * 0.9, q = Y * 0.878 - X * 0.479 + pli * 0.5;
        const n = 0.62 * F(p * 0.2, q * 0.34) + 0.38 * F(p * 0.61 + 0.3, q * 1.1 + 0.7); a = lisse(c.nuages.seuil, c.nuages.seuil + 0.2, n) * voileE * c.nuages.a;
        // éclairés par-dessous : le ventre du nuage plus clair que son bord ; près de la lune, le bord s'argente
        const cl = ville * (0.65 + 0.7 * n), ar = c.halo * pres * 0.2 * a * (1.15 - a);
        R += (nu[0] * cl * souffle - R * 0.75) * a + ar * 0.85; V += (nu[1] * cl * souffle - V * 0.75) * a + ar * 0.95; Bl += (nu[2] * cl * souffle - Bl * 0.75) * a + ar * 1.2;
      }
      { const h = c.halo * (0.05 * Math.exp(-dl / 2.2) + 0.012 * Math.exp(-dl / 9)); R += h * 0.8; V += h * 0.92; Bl += h * 1.25; }
      for (const A of c.aurores) {
        if (u < A.u0 || u > A.u1) continue;
        // un rideau : pied net et ondulé, rayons irréguliers (bruit lu presque droit), qui se perdent vers le haut
        const pied = A.bas + A.onde * (Math.sin(az * 3 + A.s) + 0.55 * Math.sin(az * 7 + A.s * 2.3) + 0.3 * Math.sin(az * 17 + A.s * 4)), z = e - pied; if (z < -1.6) continue;
        const bord = Math.min(1, (u - A.u0) * 14, (A.u1 - u) * 14), souff = lisse(0.3, 0.72, F(u * 5 + A.s, 0.2)), rai = 0.45 + 1.1 * F(u * 23 + z * 0.004, A.s) * (0.6 + 0.8 * F(u * 71 + z * 0.006, A.s + 0.4));
        const h = A.h * (0.5 + F(u * 11, A.s + 0.7)), i = A.f * lisse(0, 1, bord) * (0.18 + 0.82 * souff) * rai * lisse(-1.6, 0.7, z) * Math.exp(-Math.max(0, z) / h) * (1 - 0.8 * a), m = lisse(0.1, 1.9, z / h), ro = Math.exp(-z * z * 0.9) * 0.2;
        R += i * (0.03 + 0.2 * m + ro); V += i * (0.52 * (1 - m) + 0.08 * m); Bl += i * (0.25 + 0.2 * m + ro * 0.4);
      }
      champ[o] = code[Math.min(4096, Math.sqrt(Math.max(0, R)) * 4096) | 0]; champ[o + 1] = code[Math.min(4096, Math.sqrt(Math.max(0, V)) * 4096) | 0]; champ[o + 2] = code[Math.min(4096, Math.sqrt(Math.max(0, Bl)) * 4096) | 0]; voile[y * L + x] = a;
    }
  }
  yield;
  // agrandissement × 2, avec un grain triangulaire d'un niveau : le dégradé du noir n'a pas de marches
  const { l, h } = TOILE, px = new Uint8Array(l * h * 4), grain = new Float32Array(8192); for (let i = 0; i < grain.length; i++) grain[i] = r() + r() - 0.5;
  for (let y = 0; y < h; y++) {
    if (y % 8 === 7) yield;
    const fy = Math.max(0, Math.min(H - 1.001, y / 2 - 0.25)), y0 = fy | 0, ty = fy - y0; let gi = (r() * 8000) | 0;
    for (let x = 0; x < l; x++) {
      const fx = x / 2 - 0.25, x0 = Math.floor(fx), tx = fx - x0, A = (y0 * L + (x0 + L) % L) * 3, C = (y0 * L + (x0 + 1) % L) * 3, o = (y * l + x) * 4;
      for (let q = 0; q < 3; q++) { const b = champ[A + q] * (1 - tx) + champ[C + q] * tx, t = champ[A + L * 3 + q] * (1 - tx) + champ[C + L * 3 + q] * tx; px[o + q] = Math.min(255, b + (t - b) * ty + (y ? grain[gi = (gi + 1) & 8191] : 0.5)); }
      px[o + 3] = 255;
    }
  }
  yield;
  // --- Étoiles : un point de toile chacune ; les vives débordent un peu sur leurs voisins. Vers le zénith la toile se resserre : le point s'élargit
  const pose = (u: number, e: number, a: number, cr: number, cv: number, cb: number) => {
    const x = Math.floor((u - Math.floor(u)) * l), y = Math.floor(e / 90 * h); if (y < 1 || y > h - 2) return;
    a *= lisse(c.etoiles.nait, c.etoiles.plein, e) * Math.pow(1 - voile[(y >> 1) * L + (x >> 1)], 2.5); if (a < 0.02) return;
    const large = Math.min(9, Math.round(1 / Math.cos(e * RAD))), add = (X: number, Y: number, k: number) => { const o = (Y * l + (X + l) % l) * 4; px[o] = Math.min(255, px[o] + cr * k); px[o + 1] = Math.min(255, px[o + 1] + cv * k); px[o + 2] = Math.min(255, px[o + 2] + cb * k); };
    for (let k = 0; k < large; k++) add(x + k, y, Math.min(1, a));
    const deb = Math.min(0.32, (a - 0.6) * 0.4); if (deb > 0) { for (let k = 0; k < large; k++) { add(x + k, y - 1, deb); add(x + k, y + 1, deb); } add(x - 1, y, deb); add(x + large, y, deb); }
  };
  for (let k = 0; k < c.etoiles.n; k++) {
    if (k % 600 === 599) yield;
    const e = Math.asin(r()) / RAD, u = r(), q = r(), a = Math.min(1.25, c.etoiles.a * Math.pow(q + 0.002, -0.62)), T = k % 9 === 0 ? O : k % 3 === 0 ? B : W;
    pose(u, e, a, T[0], T[1], T[2]);
  }
  for (const f of c.figures) pose(f[0], f[1], f[2] * 1.35, f[3], f[4], f[5]);
  // --- Lune : disque pâle à mers grises, assombri au bord, presque pleine
  { const ce = Math.cos(LUNE.e * RAD), R = LUNE.r, xc = LUNE.u * l, yc = LUNE.e / 90 * h, ry = Math.ceil(R / 90 * h) + 2, rx = Math.ceil(R / 360 * l / ce) + 2;
    for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) {
      const x = Math.floor(xc) + i, y = Math.floor(yc) + j, dx = (x + 0.5 - xc) * 360 / l * ce / R, dy = (y + 0.5 - yc) * 90 / h / R, d = Math.sqrt(dx * dx + dy * dy), a = Math.min(1, Math.max(0, (1 - d) * R / 90 * h + 0.5)); if (a <= 0) continue;
      const z = Math.sqrt(Math.max(0, 1 - d * d)), mer = lisse(0.5, 0.66, F(dx * 0.17 + 0.23, dy * 0.17 + 0.61)), jour = lisse(-0.12, 0.3, dx * 0.62 + dy * 0.2 + z * 0.76), v = (0.72 + 0.28 * Math.sqrt(z)) * (1 - 0.3 * mer) * (0.4 + 0.6 * jour) * a, o = (y * l + x) * 4;
      px[o] = Math.max(px[o] * (1 - a), 250 * v); px[o + 1] = Math.max(px[o + 1] * (1 - a), 246 * v); px[o + 2] = Math.max(px[o + 2] * (1 - a), 232 * v);
    } }
  yield;
  const petit = document.createElement('canvas'); petit.width = L / 2; petit.height = H / 2;
  { const g = petit.getContext('2d', { willReadFrequently: true })!, im = g.createImageData(petit.width, petit.height);
    for (let y = 0; y < petit.height; y++) for (let x = 0; x < petit.width; x++) { const s = ((H - 1 - 2 * y) * L + 2 * x) * 3, o = (y * petit.width + x) * 4; im.data[o] = champ[s]; im.data[o + 1] = champ[s + 1]; im.data[o + 2] = champ[s + 2]; im.data[o + 3] = 255; }
    g.putImageData(im, 0, 0); }
  const tex = new THREE.DataTexture(px, l, h, THREE.RGBAFormat); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.wrapS = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.repeat.set(1, 2); tex.offset.set(0, -1); tex.needsUpdate = true;
  return { tex, petit };
}
