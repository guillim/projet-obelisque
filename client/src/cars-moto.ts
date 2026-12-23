// Moto de course (modèle 3) et son pilote, façon grand prix : bleu vif et noir, numéro 20 (Paul, 23 déc., d'après la moto de Fabio
// Quartararo). Formes et livrée dessinées ici par code : aucun logo, aucun nom, aucune reprise exacte d'une moto réelle. Deux roues dans
// l'axe : la flotte (cars.ts) n'en dessine que deux et les penche avec le reste. Le pilote est un maillage à part, montré seulement quand
// quelqu'un conduit ; il a quatre attitudes (couché, relevé au freinage, déhanché à gauche ou à droite) que `Pilote` mélange.
import * as THREE from 'three';
import { Buf, CAR_MODELS, PAINT, TAIL, type ModelGeo, type Out, type Spec, type V3 } from './cars';
import { barre, ring4, ring8, skin, tour } from './cars-hd';

const NOIR = 0x101115, CARBONE = 0x17181b, METAL = 0x8b9098, ALU = 0xb9bdc4, BLANC = 0xf2f3f1, BLEU = 0x0b3fd0, CYAN = 0x18b4e8, SOMBRE = 0x0a0a0c, OR = 0xc99a3c, ROUGE = 0xd8232a, TITANE = 0x7d6f66;
const Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1];
type Sect = [number, number, number, number, number];          // x, hauteur du centre, demi-largeur, demi-hauteur, coin
const anneaux = (l: Sect[]) => l.map(([x, y, a, b, c]) => ring8([x, y, 0], Z, Y, a, b, c));
const AV = 0.72, AR = -0.73, R = 0.31;

// Carénage : sections en superellipse [x, bas, haut, demi-largeur, hauteur du plus large, carrure], de l'avant vers l'arrière
type Gal = [number, number, number, number, number, number];
const FLANCS: Gal[] = [[1.0, 0.795, 0.835, 0.035, 0.815, 2], [0.955, 0.75, 0.875, 0.095, 0.815, 2.2], [0.87, 0.71, 0.92, 0.15, 0.81, 2.4], [0.76, 0.675, 0.96, 0.19, 0.8, 2.6], [0.64, 0.655, 0.98, 0.215, 0.79, 2.8], [0.52, 0.56, 0.975, 0.23, 0.77, 3],
  [0.41, 0.36, 0.95, 0.235, 0.72, 3], [0.3, 0.23, 0.92, 0.23, 0.63, 3], [0.14, 0.185, 0.86, 0.215, 0.55, 3], [-0.04, 0.18, 0.76, 0.19, 0.48, 3], [-0.2, 0.19, 0.62, 0.15, 0.4, 2.8], [-0.32, 0.22, 0.46, 0.09, 0.34, 2.4]];
const DOSSERET: Gal[] = [[-0.34, 0.75, 0.83, 0.13, 0.79, 2.6], [-0.48, 0.79, 0.9, 0.15, 0.84, 2.6], [-0.62, 0.85, 0.99, 0.14, 0.91, 2.5], [-0.78, 0.92, 1.05, 0.11, 0.98, 2.3], [-0.92, 0.985, 1.07, 0.07, 1.025, 2.2], [-1.0, 1.03, 1.065, 0.03, 1.048, 2]];
const RESERVOIR: Gal[] = [[0.5, 0.84, 0.95, 0.11, 0.9, 2.4], [0.38, 0.84, 1.01, 0.15, 0.92, 2.6], [0.22, 0.83, 1.03, 0.165, 0.92, 2.6], [0.06, 0.8, 1.0, 0.155, 0.9, 2.5], [-0.1, 0.76, 0.92, 0.12, 0.85, 2.4], [-0.2, 0.74, 0.84, 0.09, 0.8, 2.2]];
const lire = (G: Gal[], x: number): Gal => { let i = 0; while (i < G.length - 2 && x < G[i + 1][0]) i++; const a = G[i], b = G[i + 1], k = Math.max(0, Math.min(1, (a[0] - x) / (a[0] - b[0]))); return a.map((v, q) => v + (b[q] - v) * k) as Gal; };
const peau = (G: Gal[], N: number): V3[][] => G.map(([x, yb, yt, w, yw, p]) => Array.from({ length: N }, (_, k): V3 => { const t = (k + 0.5) / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), f = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 2 / p); return [x, yw + f(s) * (s > 0 ? yt - yw : yw - yb), f(c) * w]; }));
/** Demi-largeur du volume à (x, y) ; hauteur du dessus à (x, z) : pour y poser la livrée. */
const large = (G: Gal[], x: number, y: number) => { const [, yb, yt, w, yw, p] = lire(G, x), t = Math.min(1, Math.abs((y - yw) / (y > yw ? yt - yw : yw - yb))); return w * Math.pow(1 - Math.pow(t, p), 1 / p); };
const dessus = (G: Gal[], x: number, z: number) => { const [, , yt, w, yw, p] = lire(G, x); return yw + (yt - yw) * Math.pow(1 - Math.pow(Math.min(1, Math.abs(z) / w), p), 1 / p); };

type Pose2 = (u: number, v: number) => V3;                    // point du dessin plat → point posé sur la peau
/** Quadrilatère du dessin, découpé finement pour épouser la peau. */
function decal(b: Buf, P: Pose2, n: V3, q: [number, number][], col: number, nu = 4, nv = 2): void {
  const [A, B, C, D] = q, g = (s: number, t: number) => { const f = (k: 0 | 1) => (A[k] * (1 - s) + B[k] * s) * (1 - t) + (D[k] * (1 - s) + C[k] * s) * t; return P(f(0), f(1)); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) b.quad(g(i / nu, j / nv), g((i + 1) / nu, j / nv), g((i + 1) / nu, (j + 1) / nv), g(i / nu, (j + 1) / nv), n, n, n, n, col, false);
}
// Le numéro, en traits épais penchés : hauteur 1, chaque chiffre large de 0,62
const DEUX: [number, number][] = [[0.02, 0.8], [0.12, 0.93], [0.46, 0.93], [0.57, 0.8], [0.57, 0.6], [0.05, 0.2], [0.05, 0.08], [0.6, 0.08]], ZERO: [number, number][] = [[0.14, 0.08], [0.46, 0.08], [0.57, 0.22], [0.57, 0.78], [0.46, 0.92], [0.14, 0.92], [0.03, 0.78], [0.03, 0.22], [0.14, 0.08], [0.2, 0.08]];
function numero(b: Buf, P: Pose2, n: V3, h: number, col: number, gras = 0.17, fin = 1): void {
  for (const [ch, du] of [[DEUX, -0.72], [ZERO, 0.08]] as const) for (let i = 0; i < ch.length - 1; i++) {
    const [x0, y0] = ch[i], [x1, y1] = ch[i + 1], l = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / l, dy = (y1 - y0) / l, e = gras / 2, o = e * 0.55;
    const pt = (x: number, y: number): [number, number] => [(x + du + (y - 0.5) * 0.18) * h, (y - 0.5) * h];
    decal(b, P, n, [pt(x0 - dx * o + dy * e, y0 - dy * o - dx * e), pt(x1 + dx * o + dy * e, y1 + dy * o - dx * e), pt(x1 + dx * o - dy * e, y1 + dy * o + dx * e), pt(x0 - dx * o - dy * e, y0 - dy * o + dx * e)], col, fin * 2, 1);
  }
}

function caisse(o: Out, lv: number): void {
  const T = o.trim, P = o.paint, N = lv > 1 ? 24 : lv ? 14 : 10;
  T.mat(0.3, 0.3, 0); P.mat(0.2, 0.3, 0);
  // carénage : bleu en haut, ventre noir ; dosseret bleu, dessous noir ; réservoir bleu
  const bas = (_i: number, j: number) => Math.sin((j + 1) / N * Math.PI * 2) < -0.5, F = peau(FLANCS, N), D = peau(DOSSERET, N);
  skin(P, F, (i, j) => (j >= 0 && bas(i, j) ? -1 : PAINT), { cap0: true }); skin(T, F, (i, j) => (j < 0 || bas(i, j) ? NOIR : -1), { cap1: true });
  skin(P, D, (i, j) => (j >= 0 && bas(i, j) ? -1 : PAINT), { cap1: true }); skin(T, D, (i, j) => (j < 0 || bas(i, j) ? NOIR : -1), { cap0: true });
  skin(P, peau(RESERVOIR, N), PAINT, { cap0: true, cap1: true });
  // selle, mousse du dosseret
  skin(T, [ring4([-0.14, 0.8, 0], Z, Y, 0.09, 0.02), ring4([-0.34, 0.835, 0], Z, Y, 0.135, 0.018), ring4([-0.47, 0.905, 0], Z, Y, 0.13, 0.014), ring4([-0.52, 0.95, 0], Z, Y, 0.1, 0.01)], SOMBRE, { cap0: true, cap1: true });
  // radiateur, moteur, cadre et bras oscillant en aluminium, deux échappements courts
  skin(T, [ring4([0.43, 0.5, 0], Z, Y, 0.17, 0.12), ring4([0.4, 0.5, 0], Z, Y, 0.17, 0.12)], 0x25272c, { cap0: true, cap1: true });
  skin(T, [ring4([0.1, 0.42, 0], Z, Y, 0.13, 0.18), ring4([-0.34, 0.44, 0], Z, Y, 0.115, 0.14)], CARBONE, { cap0: true, cap1: true });
  barre(T, [0.42, 0.82, 0.14], [-0.26, 0.6, 0.16], 0.018, 0.055, ALU, Y, true); barre(T, [-0.24, 0.63, 0.155], [-0.3, 0.34, 0.14], 0.03, 0.02, ALU, [1, 0, 0], true);
  barre(T, [-0.26, 0.42, 0.125], [-0.5, 0.41, 0.135], 0.018, 0.05, ALU, Y, true); barre(T, [-0.5, 0.41, 0.135], [AR - 0.03, R, 0.135], 0.016, 0.032, ALU, Y, true);
  barre(T, [-0.12, 0.72, 0.08], [-0.7, 0.93, 0.06], 0.014, 0.022, CARBONE, Y, true);
  const pot = (a: V3, b: V3, ra: number, rb: number) => { const seg = lv > 1 ? 12 : 6, d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), g = new THREE.CylinderGeometry(rb, ra, l, seg, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).divideScalar(l))).translate(...a); T.geo(g, TITANE); const e = new THREE.CircleGeometry(rb * 0.86, seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...d).divideScalar(l))).translate(b[0], b[1], b[2]); T.geo(e, SOMBRE); };
  T.mat(0.35, 0.7, 0); pot([-0.02, 0.24, -0.1], [-0.36, 0.3, -0.18], 0.032, 0.04); pot([-0.36, 0.3, -0.18], [-0.6, 0.37, -0.205], 0.05, 0.056); pot([-0.5, 0.84, 0], [-0.93, 0.955, 0], 0.036, 0.042);
  T.mat(0.3, 0.3, 0);
  // fourche dorée, garde-boue bleu, étriers
  barre(T, [0.5, 0.84, 0.105], [0.645, 0.5, 0.112], 0.026, 0.026, OR, Y, true); barre(T, [0.645, 0.5, 0.112], [AV, R, 0.115], 0.019, 0.022, ALU, Y, true);
  skin(P, [[-0.95, 0.055], [-0.5, 0.082], [0, 0.088], [0.5, 0.062]].map(([a, w]) => { const r = R + 0.022, n: V3 = [Math.sin(a), Math.cos(a), 0]; return ring4([AV + n[0] * r, R + n[1] * r, 0], Z, n, w, 0.008); }), PAINT, { cap0: true, cap1: true });
  // appendices : deux paires d'ailerons sur le nez, un dessous de carénage
  for (const [x, y, z, w, c] of [[0.83, 0.855, 0.12, 0.13, 0.055], [0.77, 0.74, 0.16, 0.11, 0.05]] as const) for (const s of [1, -1]) {
    barre(T, [x, y, s * z], [x - 0.05, y - 0.035, s * (z + w)], c, 0.007, CARBONE, Y); barre(T, [x - 0.115, y - 0.025, s * (z + w)], [x + 0.015, y - 0.03, s * (z + w)], 0.004, 0.02, NOIR, Y);
  }
  // feu arrière
  skin(o.lamps, [ring4([-0.985, 1.045, 0], Z, Y, 0.035, 0.012), ring4([-1.008, 1.048, 0], Z, Y, 0.028, 0.009)], TAIL, { cap1: true });
  // livrée : vague noire et filet cyan sur les flancs, numéro blanc ; reprise sur le réservoir et le dosseret
  const f = lv > 1 ? 1 : 0.5, nu = (k: number) => Math.max(1, Math.round(k * f));
  for (const s of [1, -1]) {
    const n: V3 = [0, 0, s], sur = (G: Gal[], e: number): Pose2 => (x, y) => [x, y, s * (large(G, x, y) + e)];
    decal(T, sur(FLANCS, 0.0035), n, [[-0.24, 0.5], [0.4, 0.68], [0.4, 0.58], [-0.24, 0.32]], NOIR, nu(8), nu(3)); decal(T, sur(FLANCS, 0.0035), n, [[0.4, 0.68], [0.86, 0.79], [0.86, 0.765], [0.4, 0.6]], NOIR, nu(7), nu(2));
    decal(T, sur(FLANCS, 0.0045), n, [[-0.2, 0.545], [0.4, 0.71], [0.4, 0.685], [-0.2, 0.505]], CYAN, nu(8), 1); decal(T, sur(FLANCS, 0.0045), n, [[0.4, 0.71], [0.9, 0.815], [0.9, 0.805], [0.4, 0.685]], CYAN, nu(7), 1);
    decal(T, sur(DOSSERET, 0.003), n, [[-0.4, 0.785], [-0.95, 1.015], [-0.95, 1.03], [-0.4, 0.808]], CYAN, nu(6), 1);
    if (!lv) continue;
    const num = (G: Gal[], x: number, y: number, e: number): Pose2 => (u, v) => sur(G, e)(x + s * u, y + v);
    numero(T, num(FLANCS, 0.27, 0.8, 0.005), n, 0.17, BLANC, 0.2, lv > 1 ? 2 : 1);
    numero(T, num(DOSSERET, -0.6, 0.928, 0.006), n, 0.09, BLANC, 0.2);
  }
  if (lv === 0) return;
  // numéro de face, sur le nez, lu de devant
  numero(T, (u, v) => [0.85 - v * 1.25, dessus(FLANCS, 0.85 - v * 1.25, -u) + 0.009, -u], [0.45, 0.9, 0], 0.13, BLANC, 0.2);
  // guidon-bracelets, leviers, repose-pieds, étriers, chaîne, béquille
  barre(T, [0.49, 0.88, 0.1], [0.4, 0.855, 0.33], 0.013, 0.013, CARBONE, Y, true); barre(T, [0.42, 0.86, 0.23], [0.4, 0.855, 0.34], 0.02, 0.02, SOMBRE, Y, true); barre(T, [0.47, 0.87, 0.2], [0.49, 0.855, 0.35], 0.006, 0.01, METAL, Y, true);
  barre(T, [-0.27, 0.37, 0.14], [-0.27, 0.37, 0.26], 0.013, 0.01, METAL, Y, true); barre(T, [AV - 0.1, 0.37, 0.092], [AV - 0.135, 0.27, 0.092], 0.022, 0.026, OR, Y, true);
  barre(T, [-0.3, 0.47, -0.105], [AR, R + 0.085, -0.105], 0.005, 0.012, METAL); barre(T, [-0.3, 0.36, -0.105], [AR, R - 0.085, -0.105], 0.005, 0.012, METAL); barre(T, [-0.05, 0.2, -0.12], [-0.12, 0.02, -0.24], 0.011, 0.011, CARBONE);
  // bulle fumée, arrondie
  const B = 6, arc = (x: number, h: number, w: number, k: number): V3 => { const a = (k / B - 0.5) * Math.PI * 0.92; return [x - 0.08 * (1 - Math.cos(a)), dessus(FLANCS, x, Math.sin(a) * w * 0.98) * (1 - Math.cos(a)) + h * Math.cos(a), Math.sin(a) * w]; };
  const G = [0, 1, 2, 3].map(q => Array.from({ length: B + 1 }, (_, k) => arc(0.8 - q * 0.1, [0.95, 1.03, 1.08, 1.1][q], [0.12, 0.15, 0.165, 0.17][q], k)));
  const nn = (k: number): V3 => { const a = (k / B - 0.5) * Math.PI * 0.92; return [0.45, 0.8 * Math.cos(a), 0.8 * Math.sin(a)]; };
  for (let q = 0; q < 3; q++) for (let k = 0; k < B; k++) o.glass.quad(G[q][k], G[q][k + 1], G[q + 1][k + 1], G[q + 1][k], nn(k), nn(k + 1), nn(k + 1), nn(k), 0x2c3a52, false, 0.5);
}

/** Roue dans l'axe : pneu lisse et rond, jante à cinq branches doubles vue des deux côtés, deux disques de frein. */
function roue(seg = 22): Buf {
  const b = new Buf(), h = 0.085, rim = R * 0.7;
  b.mat(0.75, 0); tour(b, [[rim, -h * 0.75, 0x161617], [R - 0.05, -h, 0x19191b], [R - 0.012, -h * 0.55, 0x19191b], [R, 0, 0x19191b], [R - 0.012, h * 0.55, 0x19191b], [R - 0.05, h, 0x161617], [rim, h * 0.75, -1]], seg, (r, z) => [r - (rim + R) / 2, z]);
  b.mat(0.3, 0.8); tour(b, [[rim, -h * 0.75, BLEU], [rim - 0.012, -h * 0.55, 0x23252a], [rim - 0.012, h * 0.55, BLEU], [rim, h * 0.75, -1]], seg, () => [-1, 0]);
  for (let k = 0; k < 5; k++) for (const e of [-0.13, 0.13]) { const a = k / 5 * Math.PI * 2; barre(b, [0.04 * Math.cos(a), 0.04 * Math.sin(a), 0], [(rim - 0.006) * Math.cos(a + e), (rim - 0.006) * Math.sin(a + e), 0], 0.018, 0.009, 0x2a2d33, Z); }
  tour(b, [[0, -0.07, 0x3a3d43], [0.045, -0.07, 0x3a3d43], [0.045, 0.07, 0x3a3d43], [0, 0.07, -1]], 10, (r, z) => [r, z * 2]);
  for (const s of [-1, 1]) tour(b, [[0.095, s * 0.064, 0x55585e], [0.165, s * 0.064, -1]], seg, () => [0, s]);
  return b;
}

// ---------- Pilote ----------
/** Attitude : bassin (x, y, décalage de côté), buste (angle avec l'horizontale, bascule de côté), tête (cabré), genoux ouverts (gauche −z, droite +z). */
interface Attitude { hx: number; hy: number; hz: number; buste: number; roulis: number; tete: number; gz: number; dz: number }
const COUCHE: Attitude = { hx: -0.46, hy: 0.93, hz: 0, buste: 0.2, roulis: 0, tete: -0.05, gz: 0.25, dz: 0.25 }, NEUTRE: Attitude = { hx: -0.4, hy: 0.95, hz: 0, buste: 0.4, roulis: 0, tete: 0.02, gz: 0.4, dz: 0.4 };
const RELEVE: Attitude = { hx: -0.42, hy: 0.97, hz: 0, buste: 0.68, roulis: 0, tete: 0.12, gz: 0.7, dz: 0.7 }, DROITE: Attitude = { hx: -0.36, hy: 0.9, hz: 0.2, buste: 0.3, roulis: 0.42, tete: 0.02, gz: 0.1, dz: 1.5 };

/** Articulation (coude, genou) entre a et b, segments la et lb, tournée vers `pole`. */
function plier(a: THREE.Vector3, b: THREE.Vector3, la: number, lb: number, pole: THREE.Vector3): THREE.Vector3 {
  const d = b.clone().sub(a), l = Math.min(d.length(), (la + lb) * 0.999); d.normalize();
  const x = (la * la - lb * lb + l * l) / (2 * l), h = Math.sqrt(Math.max(0, la * la - x * x)), v = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return a.clone().addScaledVector(d, x).addScaledVector(v, h);
}

function dessinePilote(p: Attitude): THREE.BufferGeometry {
  const T = new Buf(); T.mat(0.45, 0, 0);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), t3 = (v: THREE.Vector3): V3 => [v.x, v.y, v.z];
  // toujours le même nombre de faces dans le même ordre : les attitudes se mélangent sommet à sommet
  const membre = (a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, col: number | ((i: number, j: number) => number), gonfle = 1.04) => {
    const d = b.clone().sub(a).normalize(), u = V(0, 0, 1).cross(d).normalize(), v = u.clone().cross(d), rg = (k: number, r: number) => ring8(t3(a.clone().lerp(b, k)), t3(u), t3(v), r, r, r * 0.55);
    skin(T, [rg(-0.05, ra * 0.55), rg(0.03, ra * 0.95), rg(0.3, (ra * 0.7 + rb * 0.3) * gonfle), rg(0.7, (ra * 0.3 + rb * 0.7) * gonfle), rg(0.97, rb), rg(1.04, rb * 0.55)], col, { cap0: true, cap1: true });
  };
  // buste dans son repère : x vers les épaules, y vers le dos
  const M = new THREE.Matrix4().makeTranslation(p.hx, p.hy, p.hz).multiply(new THREE.Matrix4().makeRotationX(p.roulis * 0.8)).multiply(new THREE.Matrix4().makeRotationZ(p.buste)).multiply(new THREE.Matrix4().makeRotationY(-p.hz * 0.5));
  const au = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(M), ann = (l: Sect[]) => anneaux(l).map(r => r.map(q => t3(au(...q)))), nd = t3(V(0, 1, 0).transformDirection(M));
  skin(T, ann([[-0.13, -0.03, 0.09, 0.06, 0.04], [-0.07, 0, 0.165, 0.115, 0.07], [0.08, 0.01, 0.16, 0.12, 0.07], [0.24, 0.02, 0.165, 0.125, 0.07], [0.4, 0.03, 0.195, 0.125, 0.07], [0.5, 0.025, 0.185, 0.1, 0.06], [0.57, 0.02, 0.1, 0.065, 0.04]]), (i, j) => (j < 0 ? NOIR : i < 2 ? (j === 0 || j === 4 ? NOIR : BLEU) : j === 0 || j === 4 || j >= 5 ? NOIR : i === 5 ? CYAN : BLEU), { cap0: true, cap1: true });
  // bosse aérodynamique, numéro dans le dos
  skin(T, ann([[0.28, 0.135, 0.04, 0.012, 0.008], [0.38, 0.165, 0.075, 0.04, 0.025], [0.5, 0.17, 0.08, 0.05, 0.03], [0.56, 0.15, 0.06, 0.04, 0.025]]), NOIR, { cap0: true, cap1: true });
  numero(T, (u, v) => t3(au(0.12 + v, 0.148, u)), nd, 0.16, BLANC, 0.22);
  // tête : casque intégral bleu, calotte blanche, bande tricolore, écran sombre
  const c = au(0.66, 0.1, 0), H = new THREE.Matrix4().makeTranslation(c.x + 0.02, c.y + 0.05, c.z).multiply(new THREE.Matrix4().makeRotationX(p.roulis * 0.35)).multiply(new THREE.Matrix4().makeRotationZ(p.tete - 0.1));
  const E: V3 = [1.13, 1, 0.92], boule = (r: number, ps: number, pl: number, ts: number, tl: number, col: number, w = 18, h = 5) => T.geo(new THREE.SphereGeometry(r, w, h, ps, pl, ts, tl).scale(...E).applyMatrix4(H), col);
  membre(au(0.5, 0.04, 0), V(c.x - 0.02, c.y - 0.02, c.z), 0.07, 0.07, NOIR); T.mat(0.12, 0.1, 0);
  boule(0.145, 0, Math.PI * 2, 0, Math.PI, BLEU, 18, 12); boule(0.1466, Math.PI - 1.15, 2.3, 1.1, 0.62, 0x0d1016); boule(0.1464, Math.PI - 1.25, 2.5, 1.74, 0.42, NOIR);
  for (const [l, col] of [[-0.21, BLANC], [0, BLANC], [0.14, ROUGE]] as const) T.geo(new THREE.SphereGeometry(0.1468, 12, 2, 0.15, Math.PI - 0.8, Math.PI / 2 + l - 0.07, 0.14).rotateX(-Math.PI / 2).scale(...E).applyMatrix4(H), col);
  T.geo(new THREE.BoxGeometry(0.1, 0.02, 0.13).translate(-0.12, 0.09, 0).applyMatrix4(H), NOIR); T.mat(0.45, 0, 0);
  // bras : mains sur les bracelets, coudes dehors ; jambes : bottes sur les repose-pieds
  for (const s of [1, -1]) {
    const ep = au(0.47, 0.01, s * 0.2), main = V(0.4, 0.885, s * 0.29), coude = plier(ep, main, 0.3, 0.3, V(-0.2, -0.45 + (s * p.roulis > 0 ? -0.3 : 0), s));
    membre(ep, coude, 0.072, 0.054, (i, j) => (j < 0 || i === 0 ? CYAN : j % 4 === 1 ? NOIR : BLEU)); membre(coude, main, 0.054, 0.042, (i) => (i > 3 ? NOIR : i === 2 ? BLANC : BLEU)); membre(main.clone().add(V(-0.03, 0.005, 0)), main.clone().add(V(0.06, -0.02, 0)), 0.045, 0.036, NOIR);
    const ha = au(-0.03, -0.03, s * 0.095), pied = V(-0.3, 0.46, s * 0.215), genou = plier(ha, pied, 0.46, 0.44, V(1, 0.15, s * (s > 0 ? p.dz : p.gz)));
    membre(ha, genou, 0.098, 0.066, (_i, j) => (j < 0 ? NOIR : j === 6 || j === 5 || j === 7 ? NOIR : BLEU), 1.06); membre(genou, pied, 0.068, 0.05, (i) => (i > 1 ? NOIR : BLEU));
    membre(genou.clone().add(V(-0.02, -0.03, s * 0.03)), genou.clone().add(V(0.03, 0.02, s * 0.055)), 0.05, 0.042, CYAN); membre(pied, V(-0.11, 0.385, s * 0.225), 0.05, 0.036, (i) => (i > 2 ? BLANC : NOIR));
  }
  return T.build();
}

/** Le pilote et ses attitudes, mélangées sur place : positions et normales seulement, jamais de tampon nouveau en jeu. */
export interface Pilote { geo: THREE.BufferGeometry; pose(penche: number, couche: number, releve: number): void }
export function buildPilote(): Pilote {
  const geo = dessinePilote(NEUTRE), miroir = (a: Attitude): Attitude => ({ ...a, hz: -a.hz, roulis: -a.roulis, gz: a.dz, dz: a.gz });
  const A = [COUCHE, RELEVE, DROITE, miroir(DROITE)].map(dessinePilote), noms = ['position', 'normal'] as const, n = geo.attributes.position.count;
  if (A.some(g => g.attributes.position.count !== n)) throw new Error('pilote : attitudes de formes différentes');
  const base = noms.map(k => (geo.attributes[k].array as Float32Array).slice()), D = A.map(g => noms.map((k, q) => (g.attributes[k].array as Float32Array).map((v, i) => v - base[q][i]))); A.forEach(g => g.dispose());
  for (const k of noms) (geo.attributes[k] as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  const w = [0, 0, 0, 0], v = [9, 9, 9, 9];
  return { geo, pose(penche, couche, releve) {
    v[0] = couche; v[1] = releve; v[2] = Math.max(0, penche); v[3] = Math.max(0, -penche);
    if (w.every((x, k) => Math.abs(x - v[k]) < 0.004)) return;   // rien n'a bougé : rien à renvoyer
    for (let k = 0; k < 4; k++) w[k] = v[k];
    noms.forEach((nom, q) => { const a = geo.attributes[nom] as THREE.BufferAttribute, t = a.array as Float32Array, b = base[q], [d0, d1, d2, d3] = [D[0][q], D[1][q], D[2][q], D[3][q]];
      for (let i = 0; i < t.length; i++) t[i] = b[i] + d0[i] * w[0] + d1[i] * w[1] + d2[i] * w[2] + d3[i] * w[3]; a.needsUpdate = true; });
  } };
}

export function buildMoto(): ModelGeo {
  const s: Spec = { ...CAR_MODELS[1], xF: 1.0, xR: -1.0, axF: AV, axR: AR, wr: R, tw: 0.17, wz: 0, hw: [[1, 0.3], [-1, 0.3]] };
  const o: Out = { paint: new Buf(), glass: new Buf(true), trim: new Buf(), lamps: new Buf(), simple: new Buf(), hd: null };
  caisse(o, 2);
  const seul = (lv: 0 | 1) => { const b = new Buf(); caisse({ paint: b, glass: b, trim: b, lamps: b, simple: b, hd: null }, lv); for (const x of [AV, AR]) b.geo(roue(lv ? 14 : 9).build().translate(x, R, 0), 0x1c1d20); return b.build(); };
  return { trimHD: o.trim.build(true), wheelHD: roue(30).build(true), paint: o.paint.build(), glass: o.glass.build(), trim: o.trim.build(), lamps: o.lamps.build(), wheel: roue().build(true), mid: seul(1), far: seul(0), spec: s };
}
