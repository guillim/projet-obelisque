// Les dix lévriers de la course (docs/domaines/jeu/levriers.md), en un seul maillage récrit à chaque image : pour chacun, des tubes (corps,
// cou et tête, oreilles, queue, pattes) autour d'une ligne de points calculée selon l'allure, une casaque numérotée et une ombre peinte de la
// couleur du sable. Repère d'un chien : x vers l'avant, y vers le haut, z vers sa droite. Rien n'est alloué par image.
import * as THREE from 'three';
import type { Robe } from '@shared/levriers';
import { vcSmooth } from './outils';

/** Les casaques, dans l'ordre des numéros : fond, chiffre. */
export const CASAQUES: readonly (readonly [number, number])[] = [[0xd8202c, 0xffffff], [0x1f5fd0, 0xffffff], [0xf4f4f0, 0x16171c], [0x17181d, 0xffffff], [0xf5871f, 0x16171c], [0x1f9d55, 0xffffff], [0xf6cf1c, 0x16171c], [0xe95fa6, 0xffffff], [0x7a3fc4, 0xffffff], [0x35c3d6, 0x16171c]];
export const SABLE = 0xcfae7c;
const N = 10;
/** Tubes : [nom, nombre d'anneaux, côtés]. */
const CORPS = 0, TETE = 1, QUEUE = 2, OREILLE = 3, PATTE = 5, TUBES: readonly (readonly [number, number])[] = [[15, 10], [11, 8], [7, 5], [3, 4], [3, 4], [8, 6], [8, 6], [8, 6], [8, 6]];
/** Chiffres : segments [x0, y0, x1, y1] dans un carré unité (largeur 0,6). */
const SEG: Record<string, readonly [number, number, number, number]> = { a: [0, 0.88, 0.6, 1], b: [0.47, 0.5, 0.6, 1], c: [0.47, 0, 0.6, 0.5], d: [0, 0, 0.6, 0.12], e: [0, 0, 0.13, 0.5], f: [0, 0.5, 0.13, 1], g: [0, 0.44, 0.6, 0.56] };
const CHIFFRES = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
interface Trait { x0: number; y0: number; x1: number; y1: number }
const numero = (n: number): Trait[] => {
  const c = String(n).split(''), l: Trait[] = [], w = c.length === 1 ? 0.6 : 1.34, H = 0.19;
  c.forEach((k, i) => { for (const s of CHIFFRES[+k]) { const [a, b, d, e] = SEG[s], o = i * 0.74 - w / 2; l.push({ x0: (o + a) * H, y0: (b - 0.5) * H, x1: (o + d) * H, y1: (e - 0.5) * H }); } });
  return l;
};
const TRAITS = Array.from({ length: N }, (_, i) => numero(i + 1)), MAXT = Math.max(...TRAITS.map(t => t.length));
const OMBRE = 12;
/** Sommets d'un chien : tubes (et leurs deux bouts), yeux, chiffres des deux flancs, ombre. */
const DEBUTS: number[] = []; let nv = 0; for (const [a, c] of TUBES) { DEBUTS.push(nv); nv += a * c + 2; }
const YEUX = nv; nv += 8; const NUM = nv; nv += MAXT * 2 * 6; const OMB = nv; nv += OMBRE * 2 + 1;
export const SOMMETS = nv;
/** Le leurre : un saucisson sur son chariot, un tube de plus. */
const LEURRE = [9, 8] as const, NL = LEURRE[0] * LEURRE[1] + 2 + 8;

function indices(): number[] {
  const o: number[] = [];
  const tube = (d: number, a: number, c: number): void => {
    for (let i = 0; i < a - 1; i++) for (let j = 0; j < c; j++) { const p = d + i * c + j, q = d + i * c + (j + 1) % c; o.push(p, p + c, q, q, p + c, q + c); }
    for (let j = 0; j < c; j++) { o.push(d + a * c, d + j, d + (j + 1) % c); const f = d + (a - 1) * c; o.push(d + a * c + 1, f + (j + 1) % c, f + j); }
  };
  for (let k = 0; k < N; k++) {
    const b = k * SOMMETS; TUBES.forEach(([a, c], i) => tube(b + DEBUTS[i], a, c));
    for (let e = 0; e < 2; e++) { const y = b + YEUX + e * 4; o.push(y, y + 1, y + 2, y, y + 2, y + 3); }
    // chaque trait : trois colonnes de deux sommets, pour suivre la rondeur du flanc
    TRAITS[k].forEach((_, i) => { for (let f = 0; f < 2; f++) { const n = b + NUM + (i * 2 + f) * 6; for (let j = 0; j < 2; j++) { const p = n + j * 2; o.push(p, p + 2, p + 1, p + 2, p + 3, p + 1); } } });
    const m = b + OMB; for (let j = 0; j < OMBRE; j++) { const q = (j + 1) % OMBRE; o.push(m, m + 1 + q, m + 1 + j, m + 1 + j, m + 1 + q, m + 1 + OMBRE + j, m + 1 + q, m + 1 + OMBRE + q, m + 1 + OMBRE + j); }
  }
  const b = N * SOMMETS; tube(b, LEURRE[0], LEURRE[1]); const c = b + LEURRE[0] * LEURRE[1] + 2; o.push(c, c + 1, c + 2, c, c + 2, c + 3, c + 4, c + 6, c + 5, c + 4, c + 7, c + 6);
  return o;
}

// ------------------------------------------------------------------ la pose d'un chien
export interface PoseChien {
  x: number; y: number; z: number; /** Cap du jeu (rad), roulis, assiette. */ h: number; roulis: number; assiette: number;
  /** Phase de la foulée (rad), et parts des allures (0 à 1). */ phase: number; galop: number; pas: number; assis: number; pipi: number; mou: number; /** Tête : gauche-droite, haut-bas ; queue : battement. */ tete: number; nez: number; queue: number; gueule: number; visible: boolean;
}
export const poseNeuve = (): PoseChien => ({ x: 0, y: 0, z: 0, h: 0, roulis: 0, assiette: 0, phase: 0, galop: 0, pas: 0, assis: 0, pipi: 0, mou: 0, tete: 0, nez: 0, queue: 0, gueule: 0, visible: false });

const TAILLE = 1.18;
// points d'un tube en cours : centres et demi-axes
const cx = new Float64Array(16), cy = new Float64Array(16), cz = new Float64Array(16), ra = new Float64Array(16), rb = new Float64Array(16);
/** Corps au repos, de la croupe au poitrail : x, y, demi-largeur, demi-hauteur. Le poitrail profond, le ventre levretté. */
const TORSE: readonly (readonly [number, number, number, number])[] = [[-0.47, 0.6, 0.03, 0.035], [-0.43, 0.605, 0.075, 0.085], [-0.34, 0.615, 0.098, 0.115], [-0.275, 0.627, 0.096, 0.108], [-0.274, 0.627, 0.101, 0.113], [-0.23, 0.632, 0.096, 0.104], [-0.12, 0.635, 0.086, 0.095], [0, 0.62, 0.098, 0.12], [0.12, 0.595, 0.114, 0.155], [0.23, 0.58, 0.118, 0.172], [0.279, 0.581, 0.115, 0.167], [0.28, 0.581, 0.111, 0.162], [0.32, 0.585, 0.104, 0.152], [0.39, 0.605, 0.075, 0.11], [0.43, 0.63, 0.04, 0.06]];
/** Cou et tête, le long de leur ligne : avance, demi-largeur, demi-hauteur. */
const CRANE: readonly (readonly [number, number, number])[] = [[0, 0.05, 0.07], [0.07, 0.068, 0.098], [0.14, 0.056, 0.076], [0.2, 0.046, 0.06], [0.28, 0.045, 0.056], [0.33, 0.056, 0.062], [0.38, 0.054, 0.058], [0.44, 0.038, 0.042], [0.52, 0.026, 0.03], [0.58, 0.021, 0.024], [0.605, 0.014, 0.015]];

let P: Float32Array, Q: Float32Array, C: Float32Array; let base = 0;
// repère du chien dans la scène : colonnes x (avant), y (haut), z (droite), et l'origine
let ax = 1, ay = 0, az = 0, bx = 0, by = 1, bz = 0, dx = 0, dy = 0, dz = 1, ox = 0, oy = 0, oz = 0, plancher = 0;
function sommet(i: number, x: number, y: number, z: number, nx: number, ny: number, nz: number): void {
  const k = 3 * (base + i); x *= TAILLE; y *= TAILLE; z *= TAILLE;
  P[k] = ox + ax * x + bx * y + dx * z; const h = oy + ay * x + by * y + dy * z; P[k + 1] = h < plancher ? plancher : h; P[k + 2] = oz + az * x + bz * y + dz * z;
  Q[k] = ax * nx + bx * ny + dx * nz; Q[k + 1] = ay * nx + by * ny + dy * nz; Q[k + 2] = az * nx + bz * ny + dz * nz;
}
const COSI: number[][] = [], SINU: number[][] = []; for (const c of [4, 5, 6, 8, 10]) { COSI[c] = []; SINU[c] = []; for (let j = 0; j < c; j++) { COSI[c].push(Math.cos(j / c * 2 * Math.PI)); SINU[c].push(Math.sin(j / c * 2 * Math.PI)); } }
/** Écrit un tube de `a` anneaux et `c` côtés autour des points (cx, cy, cz) : le côté de l'anneau est l'axe z, son haut est dans le plan du chien. */
function tube(d: number, a: number, c: number): void {
  const C1 = COSI[c], S1 = SINU[c];
  for (let i = 0; i < a; i++) {
    const p = i ? i - 1 : 0, q = i < a - 1 ? i + 1 : i; let tx = cx[q] - cx[p], ty = cy[q] - cy[p]; const l = Math.sqrt(tx * tx + ty * ty) || 1; tx /= l; ty /= l;
    for (let j = 0; j < c; j++) {
      const u = C1[j], v = S1[j]; let nz = u / ra[i], n = v / rb[i]; const m = Math.sqrt(nz * nz + n * n); nz /= m; n /= m;
      sommet(d + i * c + j, cx[i] - ty * v * rb[i], cy[i] + tx * v * rb[i], cz[i] + u * ra[i], -ty * n, tx * n, nz);
    }
  }
  sommet(d + a * c, cx[0], cy[0], cz[0], -1, 0, 0); sommet(d + a * c + 1, cx[a - 1], cy[a - 1], cz[a - 1], 1, 0, 0);
}
/** Une patte : attache, trois os [longueur, angle depuis la verticale, positif vers l'avant], écart en z. */
const os = new Float64Array(8);
function patte(d: number, x: number, y: number, z: number, large: number, dehors: number): void {
  const L0 = os[0], L1 = os[1], L2 = os[2], a0 = os[3], a1 = os[4], a2 = os[5];
  const kx = x + Math.sin(a0) * L0, ky = y - Math.cos(a0) * L0, hx = kx + Math.sin(a1) * L1, hy = ky - Math.cos(a1) * L1, px = hx + Math.sin(a2) * L2, py = hy - Math.cos(a2) * L2;
  const pose = (i: number, X: number, Y: number, k: number, a: number, b: number): void => { cx[i] = X; cy[i] = Y; cz[i] = z + dehors * k; ra[i] = a; rb[i] = b; };
  pose(0, x, y + 0.085, -0.6, large * 0.4, large * 0.8); pose(1, mel(x, kx, 0.25), mel(y, ky, 0.25), 0.1, large, large * 1.5); pose(2, kx, ky, 0.5, large * 0.62, large * 0.74);
  pose(3, (kx + hx) / 2, (ky + hy) / 2, 0.75, 0.026, 0.029); pose(4, hx, hy, 1, 0.021, 0.023); pose(5, (hx + px) / 2, (hy + py) / 2, 1, 0.017, 0.018); pose(6, px, py, 1, 0.021, 0.02); pose(7, px + 0.055 * Math.cos(a2 * 0.5), py - 0.004 + 0.05 * Math.sin(a2 * 0.5), 1, 0.017, 0.012);
  tube(d, 8, 6);
}
const mel = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Range un tube au même point que l'origine : invisible. */
function effacer(k: number): void { const a = 3 * k * SOMMETS; P.fill(0, a, a + 3 * SOMMETS); for (let i = a + 1; i < a + 3 * SOMMETS; i += 3) P[i] = -5; }

function ecrire(k: number, p: PoseChien, sol: number): void {
  base = k * SOMMETS; if (!p.visible) { effacer(k); return; }
  const g = p.galop, f = p.phase, W = p.pas, S = p.assis, K = Math.cos(f), saut = g * (0.05 + 0.055 * Math.cos(2 * f)) + W * 0.012 * Math.cos(2 * f), tangue = g * 0.1 * Math.sin(f + 0.5) + 0.62 * S + p.assiette;
  // repère : cap, puis assiette, puis roulis ; l'assis pivote autour de la croupe
  const ch = Math.cos(p.h), sh = Math.sin(p.h), ca = Math.cos(tangue), sa = Math.sin(tangue), cr = Math.cos(p.roulis), sr = Math.sin(p.roulis);
  ax = ch * ca; ay = sa; az = -sh * ca; const ux = -ch * sa, uy = ca, uz = sh * sa, rx = sh, rz = ch;
  bx = ux * cr - rx * sr; by = uy * cr; bz = uz * cr - rz * sr; dx = rx * cr + ux * sr; dy = uy * sr; dz = rz * cr + uz * sr;
  ox = p.x; oz = p.z; oy = p.y + (saut - 0.24 * S - g * 0.03) * TAILLE; plancher = sol + 0.008;
  // le roulis tourne autour du milieu du corps, pas des pattes
  if (p.roulis) { const c = 0.6 * TAILLE, e = 0.16 * TAILLE; oy += c - by * c - (c - e) * p.mou; ox += -bx * c; oz += -bz * c; }
  // le dos : il s'arrondit pattes groupées, se creuse en extension ; les deux moitiés tournent en sens contraires
  const dos = g * -0.3 * K, long = 1 + g * 0.05 * K;
  const xs = (x: number): number => x * long, ys = (x: number, y: number): number => y - dos * (0.16 - x * x) * 0.75;
  for (let i = 0; i < 15; i++) { const t = TORSE[i]; cx[i] = xs(t[0]); cy[i] = ys(t[0], t[1]); cz[i] = 0; ra[i] = t[2]; rb[i] = t[3]; }
  const X5 = cx[7], Y5 = cy[7], Y6 = cy[8], Y4 = cy[6]; tube(DEBUTS[CORPS], 15, 10);
  // chiffres : posés sur le flanc, à la rondeur près
  const T = TRAITS[k];
  for (let i = 0; i < MAXT; i++) for (let s = 0; s < 2; s++) for (let j = 0; j < 3; j++) for (let e = 0; e < 2; e++) {
    const n = NUM + (i * 2 + s) * 6 + j * 2 + e, t = T[i]; if (!t) { sommet(n, X5, Y5, 0, 0, 1, 0); continue; }
    // vu de chaque côté, le nombre se lit de gauche à droite ; il tient entre les anneaux 4 et 8
    const c = s ? 1 : -1, u = (t.x0 + (t.x1 - t.x0) * j / 2) * c, h = e ? t.y1 : t.y0, x = X5 + 0.07 + u, q = (x - X5) / 0.12, A = q < 0 ? mel(0.098, 0.086, -q) : mel(0.098, 0.115, Math.min(1, q)), B = q < 0 ? mel(0.12, 0.095, -q) : mel(0.12, 0.158, Math.min(1, q)), y0 = q < 0 ? mel(Y5, Y4, -q) : mel(Y5, Y6, Math.min(1, q)), v = Math.max(-0.96, Math.min(0.96, h * 0.92 / B)), r = Math.sqrt(1 - v * v);
    sommet(n, x, y0 + v * (B + 0.007), c * (A * r + 0.009), 0, v, c * r);
  }
  // cou et tête : l'angle du cou suit l'allure, la tête reste presque à plat
  const cou = mel(mel(0.95, 0.28 + g * 0.1 * Math.sin(f + 1), g), 0.6, S * 0.4) + p.nez * 0.6 - p.pipi * 0.2, plat = mel(-0.12, -0.05, g) + p.nez - tangue * 0.75, x0 = xs(0.335), y0 = ys(0.335, 0.632);
  let X = x0, Y = y0, Z = 0, av = 0;
  for (let i = 0; i < 11; i++) {
    const t = CRANE[i], a = i < 5 ? cou * (1 - 0.1 * i) : plat, pas = t[0] - av; av = t[0]; const l = i < 6 ? p.tete * 0.35 * (i / 6) : p.tete;
    X += Math.cos(a) * Math.cos(l) * pas; Y += Math.sin(a) * pas; Z += Math.sin(l) * pas; cx[i] = X; cy[i] = Y; cz[i] = Z; ra[i] = t[1]; rb[i] = t[2];
  }
  const ex = cx[6], ey = cy[6], ez = cz[6], cp = Math.cos(plat), sp = Math.sin(plat), cl = Math.cos(p.tete), sl = Math.sin(p.tete); tube(DEBUTS[TETE], 11, 8);
  for (let e = 0; e < 2; e++) {
    const c = e ? 1 : -1;
    for (let j = 0; j < 4; j++) { const u = (j === 0 || j === 3 ? -1 : 1) * 0.013 + 0.022, v = (j < 2 ? -1 : 1) * 0.011 + 0.02; sommet(YEUX + e * 4 + (e ? j : 3 - j), ex + u * cp * cl - v * sp - c * 0.052 * sl, ey + u * sp + v * cp, ez + u * sl + c * 0.0525 * cl, 0, 0.2, c); }
    // oreilles couchées en course, dressées à l'arrêt
    const dr = mel(1.15 + 0.12 * Math.sin(f * 0.13 + e), 0.12, g), bat = g * 0.1 * Math.sin(2 * f + e), a = Math.PI - dr;
    for (let i = 0; i < 3; i++) { const q = i * 0.052; cx[i] = ex - 0.03 + Math.cos(a) * q; cy[i] = ey + 0.045 + Math.sin(a) * q + bat * q; cz[i] = ez + c * (0.036 + q * 0.28); ra[i] = 0.011 * (3 - i) / 2 + 0.004; rb[i] = i === 1 ? 0.026 : i ? 0.006 : 0.02; }
    tube(DEBUTS[OREILLE + e], 3, 4);
  }
  // queue : basse et recourbée, à l'horizontale en course
  let a = mel(mel(-1.15, -0.25 + 0.3 * Math.sin(f - 0.8), g), -0.3, S) + p.pipi * 0.9; X = xs(-0.455); Y = ys(-0.455, 0.63); Z = 0;
  for (let i = 0; i < 7; i++) { cx[i] = X; cy[i] = Y; cz[i] = Z; const r = 0.022 * (1 - i / 8); ra[i] = rb[i] = r; X -= Math.cos(a) * 0.082; Y += Math.sin(a) * 0.082; Z += p.queue * 0.05 * (i + 1) / 3; a += mel(0.17, 0.12, g); }
  tube(DEBUTS[QUEUE], 7, 5);
  // pattes : au galop, les antérieures vont ensemble (un peu décalées), les postérieures à l'opposé ; au pas, en diagonale
  for (let e = 0; e < 2; e++) {
    const c = e ? 1 : -1, d = c * 0.2, fa = f + d, wa = f + (e ? 0 : Math.PI), av1 = Math.max(0, -Math.sin(fa)), wv = Math.max(0, -Math.sin(wa));
    // antérieure : avant-bras replié quand elle revient vers l'avant
    const b = g * (0.12 + 1.12 * Math.cos(fa)) + W * 0.32 * Math.cos(wa) + p.mou * (0.5 + 0.5 * c); os[0] = 0.2; os[1] = 0.27; os[2] = 0.13;
    os[3] = mel(-0.18, 0, g) + b * 0.85 - S * 0.62; os[4] = mel(0.06, 0, g) + b - g * 1.35 * av1 - W * 0.5 * wv - S * 0.62 - p.mou * 0.6; os[5] = mel(0.12, 0, g) + b - g * 2.1 * av1 - W * 0.9 * wv - S * 0.5 - p.mou * 0.9;
    patte(DEBUTS[PATTE + e], xs(0.27), ys(0.27, 0.5), c * 0.07, 0.042, c * 0.012);
    const fh = f + Math.PI + 0.35 + d * 1.2, wh = f + (e ? Math.PI : 0), av2 = Math.max(0, -Math.sin(fh)), wu = Math.max(0, -Math.sin(wh)), leve = e ? p.pipi : 0;
    const h = g * (0.1 + 1.02 * Math.cos(fh)) + W * 0.28 * Math.cos(wh) + p.mou * 0.4 * c; os[0] = 0.23; os[1] = 0.27; os[2] = 0.19;
    os[3] = mel(0.42, 0.25, g) + h * 0.9 + S * 0.75 + p.mou * 0.4; os[4] = mel(-0.62, -0.35, g) + h - g * 0.95 * av2 - W * 0.35 * wu - S * 0.95 - p.mou * 0.5; os[5] = mel(0.1, 0.12, g) + h * 0.9 - g * 0.6 * av2 - W * 0.5 * wu + S * 0.62 + p.mou * 0.4;
    // la patte levée part de côté
    if (leve) { os[3] = mel(os[3], 1.1, leve); os[4] = mel(os[4], 0.1, leve); os[5] = mel(os[5], -0.5, leve); }
    patte(DEBUTS[PATTE + 2 + e], xs(-0.33), ys(-0.33, 0.57), c * 0.07, 0.06, c * (0.012 + leve * 0.34));
  }
  // ombre : un cœur sombre, un bord de la couleur du sable
  const m = 3 * (base + OMB), haut = Math.max(0, p.y - sol) + saut, gr = 1 - Math.min(0.5, haut * 0.6), y = sol + 0.006;
  P[m] = p.x; P[m + 1] = y; P[m + 2] = p.z; Q[m] = 0; Q[m + 1] = 1; Q[m + 2] = 0;
  for (let j = 0; j < OMBRE; j++) for (let r = 0; r < 2; r++) {
    const u = Math.cos(j / OMBRE * 2 * Math.PI) * (r ? 0.86 : 0.5) * gr, v = Math.sin(j / OMBRE * 2 * Math.PI) * (r ? 0.36 : 0.15) * gr, i = m + 3 * (1 + r * OMBRE + j);
    P[i] = p.x + ch * u + sh * v; P[i + 1] = y - r * 0.003; P[i + 2] = p.z - sh * u + ch * v; Q[i] = 0; Q[i + 1] = 1; Q[i + 2] = 0;
  }
}

// ------------------------------------------------------------------ couleurs
const teinte = new THREE.Color(), autre = new THREE.Color();
function peindre(i: number, c: number, k = 1): void { teinte.setHex(c); const o = 3 * i; C[o] = teinte.r * k; C[o + 1] = teinte.g * k; C[o + 2] = teinte.b * k; }
function melange(i: number, a: number, b: number, k: number): void { teinte.setHex(a).lerp(autre.setHex(b), k); const o = 3 * i; C[o] = teinte.r; C[o + 1] = teinte.g; C[o + 2] = teinte.b; }
function robe(k: number, r: Robe): void {
  const b = k * SOMMETS, [fond, encre] = CASAQUES[k], T = (t: number, i: number, j: number): number => b + DEBUTS[t] + i * TUBES[t][1] + j;
  TUBES.forEach(([a, c], t) => {
    for (let i = 0; i < a; i++) for (let j = 0; j < c; j++) {
      const h = Math.sin(j / c * 2 * Math.PI), n = T(t, i, j); let x: number = r.dos;
      if (t === CORPS) {
        if (i >= 4 && i <= 10) { peindre(n, i === 4 || i === 10 ? encre : fond); continue; }
        x = h < -0.4 || (i > 11 && h < 0.3) ? r.ventre : r.dos;
      } else if (t === TETE) x = i >= 10 ? 0x141416 : i >= 7 ? r.museau : h < -0.5 ? r.ventre : r.dos;
      else if (t === OREILLE || t === OREILLE + 1) x = r.museau; else if (t === QUEUE) x = i > 4 && r.motif !== 'uni' ? r.ventre : r.dos;
      else x = i >= 5 && (r.motif === 'chaussettes' || r.motif === 'taches') ? r.ventre : r.dos;
      if (r.motif === 'bringe' && (t === CORPS || t >= PATTE) && i % 2 === 0 && h > -0.4) { peindre(n, x, 0.42); continue; }
      if (r.motif === 'taches' && t !== OREILLE && (i * 7 + j * 5 + k * 3 + t) % 9 < 2) { peindre(n, r.museau); continue; }
      if (t >= PATTE && i === 7) { melange(n, x, 0x1a1a1c, 0.5); continue; }
      peindre(n, x);
    }
    peindre(b + DEBUTS[t] + a * c, t === TETE ? r.dos : t === CORPS ? r.dos : t >= PATTE ? r.dos : r.museau); peindre(b + DEBUTS[t] + a * c + 1, t === TETE ? 0x101012 : t === CORPS ? r.ventre : 0x1a1a1c);
  });
  for (let i = 0; i < 8; i++) peindre(b + YEUX + i, 0x0c0a08);
  for (let i = 0; i < MAXT * 12; i++) peindre(b + NUM + i, encre);
  // l'ombre du dessin s'ajoute à celle de l'éclairage : son bord est exactement le sable
  peindre(b + OMB, SABLE, 0.42); for (let j = 0; j < OMBRE; j++) { peindre(b + OMB + 1 + j, SABLE, 0.5); peindre(b + OMB + 1 + OMBRE + j, SABLE); }
}

export interface Meute { maille: THREE.Mesh; /** Les robes des partants. */ habiller(l: readonly Robe[]): void; /** Récrit tout ; `sol` : hauteur du sable. */ poser(l: readonly PoseChien[], sol: number): void; /** Le leurre, sur la lice. */ leurre(x: number, y: number, z: number, h: number, t: number): void; /** À appeler après l'image écrite. */ finir(): void }
export function creerMeute(): Meute {
  const n = N * SOMMETS + NL, g = new THREE.BufferGeometry(); const p = new Float32Array(3 * n), q = new Float32Array(3 * n), c = new Float32Array(3 * n);
  for (const [nom, t] of [['position', p], ['normal', q], ['color', c]] as const) { const a = new THREE.BufferAttribute(t, 3); if (nom !== 'color') a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(nom, a); }
  g.setIndex(indices()); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);
  const maille = new THREE.Mesh(g, vcSmooth); maille.name = 'zone-esplanade-levriers-meute'; maille.matrixAutoUpdate = false; maille.castShadow = false; maille.receiveShadow = false; maille.frustumCulled = false; maille.visible = false;
  P = p; Q = q; C = c; const L = N * SOMMETS;
  for (let i = 0; i < LEURRE[0] * LEURRE[1] + 2; i++) peindre(L + i, (i / LEURRE[1] | 0) % 3 === 1 ? 0x7c2a22 : 0x9c3a2c, (i % 3 ? 1 : 1.25)); for (let i = 0; i < 8; i++) peindre(L + LEURRE[0] * LEURRE[1] + 2 + i, 0xf3f0e8);
  return {
    maille,
    habiller(l) { P = p; Q = q; C = c; l.forEach((r, k) => robe(k, r)); g.getAttribute('color').needsUpdate = true; },
    poser(l, sol) { P = p; Q = q; C = c; for (let k = 0; k < N; k++) ecrire(k, l[k], sol); },
    leurre(x, y, z, h, t) {
      base = L; ox = x; oy = y; oz = z; ax = Math.cos(h); ay = 0; az = -Math.sin(h); bx = 0; by = 1; bz = 0; dx = Math.sin(h); dy = 0; dz = Math.cos(h); plancher = -9;
      for (let i = 0; i < LEURRE[0]; i++) { const u = i / (LEURRE[0] - 1) * 2 - 1, r = 0.115 * Math.sqrt(Math.max(0.04, 1 - u * u * u * u)); cx[i] = u * 0.42; cy[i] = 0.3 + 0.06 * u * u + 0.015 * Math.sin(t * 22 + u * 2); cz[i] = 0; ra[i] = rb[i] = r; }
      tube(0, LEURRE[0], LEURRE[1]);
      // l'étiquette nouée au bout, qui bat
      const e = LEURRE[0] * LEURRE[1] + 2, w = 0.1 * Math.sin(t * 17); for (let f = 0; f < 2; f++) { sommet(e + f * 4, -0.42, 0.38, 0, 0, 0, f ? -1 : 1); sommet(e + f * 4 + 1, -0.42, 0.33, 0, 0, 0, f ? -1 : 1); sommet(e + f * 4 + 2, -0.7, 0.3, w, 0, 0, f ? -1 : 1); sommet(e + f * 4 + 3, -0.7, 0.42, w, 0, 0, f ? -1 : 1); }
    },
    finir() { g.getAttribute('position').needsUpdate = true; g.getAttribute('normal').needsUpdate = true; },
  };
}
