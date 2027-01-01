// Moto de course (modèle 3) et son pilote, façon grand prix : noire à écusson et ailerons bleus, numéro 20 orange (Paul, 23 déc.). Formes et livrée dessinées ici par code : aucun logo, aucun nom, aucune reprise exacte d'une moto réelle. Deux roues dans
// l'axe : la flotte (cars.ts) n'en dessine que deux et les penche avec le reste. Le pilote est un maillage à part, montré seulement quand
// quelqu'un conduit ; il a quatre attitudes (couché, relevé au freinage, déhanché à gauche ou à droite) que `Pilote` mélange.
import * as THREE from 'three';
import { PIECE_DIRECTION } from './braquage';
import { Buf, CAR_MODELS, PAINT, TAIL, type ModelGeo, type Out, type Spec, type V3 } from './cars';
import { barre, ring4, ring8, skin, tour } from './cars-hd';

const NOIR = 0x101115, CARBONE = 0x17181b, METAL = 0x8b9098, ALU = 0x5d6168, BLANC = 0xf2f3f1, BLEU = 0x0b3fd0, CITRON = 0xb4f01a, ORANGE = 0xff9222, SOMBRE = 0x0a0a0c, OR = 0xc99a3c, TITANE = 0x7d6f66;
/** Rouge vif du pilote (casque, épaules, gants, genoux, jambières, bottes : Paul, 23 déc., photo à l'appui) et reflets de sa visière miroir. */
const VIF = 0xff3012, VIF2 = 0xa81a0c, MIROIR = 0x9a7f45, MIROIR2 = 0x70757c;
const Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1];
const AV = 0.72, AR = -0.73, R = 0.31;
const cyl = (b: Buf, l: [V3, number][], col: number | ((i: number) => number), seg = 10, bouts = true) => {   // tube courbe : [centre, rayon]
  const P = l.map(q => new THREE.Vector3(...q[0])), t = P.map((_, i) => P[Math.min(P.length - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize());
  skin(b, P.map((o, i) => { const u = new THREE.Vector3(0, 0, 1).addScaledVector(t[i], -t[i].z); if (u.lengthSq() < 0.01) u.set(0, 1, 0).addScaledVector(t[i], -t[i].y); u.normalize(); const v = t[i].clone().cross(u);
    return Array.from({ length: seg }, (_, k): V3 => { const a = k / seg * Math.PI * 2, c = Math.cos(a) * l[i][1], s = Math.sin(a) * l[i][1]; return [o.x + u.x * c + v.x * s, o.y + u.y * c + v.y * s, o.z + u.z * c + v.z * s]; }); }), typeof col === 'number' ? col : i => col(i), { cap0: bouts, cap1: bouts });
};
const deux = (l: [V3, number][]): [V3, number][] => l.map(([p, r]) => [[p[0], p[1], -p[2]], r]);

/** Panneau de carrosserie : surface lisse tendue sur une grille de points [le long][en travers], bords francs. `axe` : la rangée 0 est dans
 *  le plan de symétrie, la surface s'y raccorde à son reflet. Dessiné côté +z et reflété. */
class Nappe {
  private sg = 1; private c: V3[][]; private g: V3[][];       // g : la grille entourée d'une rangée prolongée (ou reflétée)
  constructor(c: V3[][], vers: V3, private axe = true) {
    this.c = c; this.g = Array.from({ length: c.length + 2 }, (_, i) => Array.from({ length: c[0].length + 2 }, (_, j): V3 => [this.pt(i - 1, j - 1, 0), this.pt(i - 1, j - 1, 1), this.pt(i - 1, j - 1, 2)]));
    const n = this.n(0.5, 0.5); if (n[0] * vers[0] + n[1] * vers[1] + n[2] * vers[2] < 0) this.sg = -1; }
  private pt(i: number, j: number, k: number): number {
    const c = this.c, I = c.length - 1, J = c[0].length - 1;
    if (i < 0) return 2 * this.pt(0, j, k) - this.pt(1, j, k); if (i > I) return 2 * this.pt(I, j, k) - this.pt(I - 1, j, k);
    if (j < 0) return this.axe ? c[i][1][k] * (k === 2 ? -1 : 1) : 2 * c[i][0][k] - c[i][1][k]; if (j > J) return 2 * c[i][J][k] - c[i][J - 1][k];
    return c[i][j][k];
  }
  p(u: number, v: number, s = 1): V3 {
    const I = this.c.length - 1, J = this.c[0].length - 1, i = Math.min(I - 1, Math.max(0, Math.floor(u * I))), j = Math.min(J - 1, Math.max(0, Math.floor(v * J))), a = u * I - i, b = v * J - j;
    const G = this.g, w = (t: number) => [((2 - t) * t - 1) * t / 2, ((3 * t - 5) * t * t + 2) / 2, ((4 - 3 * t) * t + 1) * t / 2, (t - 1) * t * t / 2], A = w(a), B = w(b), o: V3 = [0, 0, 0];
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { const f = A[x] * B[y], q = G[i + x][j + y]; o[0] += f * q[0]; o[1] += f * q[1]; o[2] += f * q[2]; }
    o[2] *= s; return o;
  }
  n(u: number, v: number, s = 1): V3 {
    const e = 0.01, U = Math.max(e, Math.min(1 - e, u)), W = Math.max(this.axe ? 0 : e, Math.min(1 - e, v)), a = this.p(U - e, W), b = this.p(U + e, W), c = this.p(U, Math.max(0, W - e)), d = this.p(U, W + e);
    const x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], r: V3 = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = (Math.hypot(...r) || 1) * this.sg;
    if (this.axe && v < 1e-6) r[2] = 0; return [r[0] / l, r[1] / l, r[2] / l * s];
  }
  /** Point décollé de la peau de `e` mètres. */
  sur(u: number, v: number, e: number, s = 1): V3 { const p = this.p(u, v, s), n = this.n(u, v, s); return [p[0] + n[0] * e, p[1] + n[1] * e, p[2] + n[2] * e]; }
  /** (u, v) du point de la peau vu en (x, a) : a = hauteur de côté (axe 1), largeur vu de dessus (axe 2). */
  uv(x: number, a: number, k: 1 | 2): [number, number] {
    let u = 0.5, v = 0.5; const h = 0.01;
    for (let q = 0; q < 14; q++) { const p = this.p(u, v), pu = this.p(u + h, v), pv = this.p(u, v + h), A = (pu[0] - p[0]) / h, B = (pv[0] - p[0]) / h, C = (pu[k] - p[k]) / h, D = (pv[k] - p[k]) / h, d = A * D - B * C; if (Math.abs(d) < 1e-6) break;
      const ex = x - p[0], ey = a - p[k]; u = Math.max(0, Math.min(1, u + (D * ex - B * ey) / d)); v = Math.max(k === 2 ? -1 : 0, Math.min(1, v + (A * ey - C * ex) / d)); }
    return [u, v];
  }
  trace(b: Buf, col: number, nu: number, nv: number, [u0, u1, v0, v1] = [0, 1, 0, 1], e = 0): void {
    const g = (i: number, j: number): [V3, V3] => { const u = u0 + (u1 - u0) * i / nu, v = v0 + (v1 - v0) * j / nv; return [e ? this.sur(u, v, e) : this.p(u, v), this.n(u, v)]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const A = g(i, j), B = g(i + 1, j), C = g(i + 1, j + 1), D = g(i, j + 1); b.quad(A[0], B[0], C[0], D[0], A[1], B[1], C[1], D[1], col, true); }
  }
}
type Pose = (x: number, y: number) => [V3, V3];               // point du dessin plat → point et normale sur la peau
/** Quadrilatère du dessin, découpé finement pour épouser la peau. */
function decal(b: Buf, P: Pose, [A, B, C, D]: [number, number][], col: number, nu = 4, nv = 2, miroir = false): void {
  const g = (s: number, t: number) => { const f = (k: 0 | 1) => (A[k] * (1 - s) + B[k] * s) * (1 - t) + (D[k] * (1 - s) + C[k] * s) * t; return P(f(0), f(1)); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = g(i / nu, j / nv), c = g((i + 1) / nu, j / nv), d = g((i + 1) / nu, (j + 1) / nv), e = g(i / nu, (j + 1) / nv); b.quad(a[0], c[0], d[0], e[0], a[1], c[1], d[1], e[1], col, miroir); }
}
// Le numéro : traits à coins arrondis, penchés ; hauteur 1. Chaque chiffre est une ligne que l'on épaissit en onglet.
const rond = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number) => Array.from({ length: n + 1 }, (_, k): [number, number] => { const a = (a0 + (a1 - a0) * k / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const DEUX: [number, number][] = [...rond(0.3, 0.69, 0.23, 0.21, 172, -28, 7), [0.06, 0.1], [0.57, 0.1]];
const ZERO: [number, number][] = [...rond(0.3, 0.69, 0.22, 0.21, 0, 180, 6), ...rond(0.3, 0.31, 0.22, 0.21, 180, 360, 6)];
function numero(b: Buf, P: Pose, h: number, col: number, gras = 0.19): void {
  for (const [ch, du, ferme] of [[DEUX, -0.66, false], [ZERO, 0.06, true]] as const) {
    const n = ch.length, dir = (i: number): [number, number] => { const a = ch[(i + n) % n], c = ch[(i + 1 + n) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; };
    const bord = (i: number, s: number): [number, number] => { const d0 = !ferme && i === 0 ? dir(0) : dir(i - 1), d1 = !ferme && i === n - 1 ? dir(n - 2) : dir(i), mx = -(d0[1] + d1[1]), my = d0[0] + d1[0], l = Math.hypot(mx, my) || 1, k = Math.min(1.9, 1 / Math.max(0.3, (mx * -d1[1] + my * d1[0]) / l)) * gras / 2 * s, y = ch[i][1] + my / l * k; return [(ch[i][0] + mx / l * k + du + (y - 0.5) * 0.2) * h, (y - 0.5) * h]; };
    for (let i = 0; i < (ferme ? n : n - 1); i++) { const j = (i + 1) % n; decal(b, P, [bord(i, 1), bord(j, 1), bord(j, -1), bord(i, -1)], col, 1, 1); }
  }
}

// Panneaux : le long (de l'avant vers l'arrière) × en travers (de l'axe ou du haut vers le bord)
const CAPOT = new Nappe([[[1.0, 0.845, 0], [0.992, 0.843, 0.042], [0.965, 0.828, 0.082]], [[0.94, 0.888, 0], [0.92, 0.878, 0.07], [0.88, 0.832, 0.138]], [[0.84, 0.93, 0], [0.82, 0.912, 0.095], [0.78, 0.828, 0.186]], [[0.72, 0.955, 0], [0.7, 0.93, 0.125], [0.65, 0.82, 0.222]], [[0.58, 0.955, 0], [0.55, 0.925, 0.15], [0.5, 0.808, 0.244]], [[0.44, 0.94, 0], [0.42, 0.905, 0.165], [0.36, 0.796, 0.25]]], [0, 1, 0]);
const FLANC = new Nappe([[[0.965, 0.828, 0.082], [0.96, 0.808, 0.086], [0.948, 0.785, 0.074]], [[0.88, 0.832, 0.138], [0.875, 0.792, 0.142], [0.865, 0.748, 0.12]], [[0.78, 0.828, 0.186], [0.77, 0.775, 0.189], [0.755, 0.712, 0.158]], [[0.65, 0.82, 0.222], [0.64, 0.75, 0.227], [0.62, 0.675, 0.198]], [[0.5, 0.808, 0.244], [0.49, 0.73, 0.251], [0.47, 0.642, 0.228]], [[0.32, 0.795, 0.25], [0.31, 0.71, 0.259], [0.29, 0.615, 0.243]], [[0.13, 0.775, 0.242], [0.13, 0.69, 0.252], [0.11, 0.597, 0.24]], [[-0.05, 0.725, 0.222], [-0.045, 0.66, 0.23], [-0.05, 0.59, 0.222]], [[-0.21, 0.645, 0.198], [-0.2, 0.62, 0.202], [-0.19, 0.592, 0.2]]], [0, 0, 1], false);
const SABOT = new Nappe([[[0.5, 0.625, 0.208], [0.485, 0.52, 0.222], [0.425, 0.385, 0.205], [0.345, 0.255, 0.145], [0.29, 0.19, 0]], [[0.33, 0.6, 0.234], [0.315, 0.5, 0.242], [0.27, 0.36, 0.222], [0.215, 0.225, 0.155], [0.185, 0.158, 0]], [[0.1, 0.578, 0.23], [0.085, 0.47, 0.232], [0.055, 0.345, 0.208], [0.03, 0.215, 0.146], [0.02, 0.15, 0]], [[-0.1, 0.572, 0.21], [-0.125, 0.455, 0.206], [-0.165, 0.335, 0.182], [-0.215, 0.22, 0.128], [-0.23, 0.165, 0]], [[-0.2, 0.572, 0.192], [-0.25, 0.45, 0.184], [-0.33, 0.325, 0.158], [-0.43, 0.24, 0.105], [-0.47, 0.2, 0]]], [0, 0, 1], false);
const GORGE = new Nappe([[[0.985, 0.783, 0], [0.948, 0.785, 0.074]], [[0.89, 0.738, 0], [0.865, 0.748, 0.12]], [[0.77, 0.7, 0], [0.755, 0.712, 0.158]], [[0.63, 0.665, 0], [0.62, 0.675, 0.198]], [[0.47, 0.635, 0], [0.47, 0.642, 0.228]]], [0, -1, 0]);
const RESERVOIR = new Nappe([[[0.46, 0.925, 0], [0.45, 0.905, 0.1], [0.43, 0.83, 0.165]], [[0.34, 1.0, 0], [0.33, 0.965, 0.135], [0.32, 0.82, 0.205]], [[0.17, 1.03, 0], [0.17, 0.985, 0.14], [0.16, 0.79, 0.205]], [[0.0, 0.995, 0], [0.0, 0.945, 0.115], [-0.01, 0.775, 0.165]], [[-0.13, 0.91, 0], [-0.13, 0.875, 0.09], [-0.14, 0.765, 0.125]], [[-0.23, 0.83, 0], [-0.23, 0.815, 0.075], [-0.23, 0.76, 0.105]]], [0, 1, 0]);
const DOSSERET = new Nappe([[[-0.49, 0.865, 0], [-0.48, 0.86, 0.08], [-0.42, 0.818, 0.14], [-0.4, 0.79, 0.115]], [[-0.56, 0.955, 0], [-0.56, 0.94, 0.075], [-0.54, 0.875, 0.142], [-0.53, 0.835, 0.11]], [[-0.68, 1.03, 0], [-0.69, 1.012, 0.066], [-0.69, 0.948, 0.12], [-0.68, 0.905, 0.092]], [[-0.84, 1.082, 0], [-0.85, 1.066, 0.05], [-0.86, 1.02, 0.088], [-0.84, 0.985, 0.066]], [[-0.98, 1.115, 0], [-0.985, 1.106, 0.034], [-0.99, 1.082, 0.058], [-0.97, 1.058, 0.044]], [[-1.07, 1.128, 0], [-1.07, 1.124, 0.018], [-1.068, 1.112, 0.03], [-1.05, 1.1, 0.024]]], [0, 1, 0]);
const BULLE = new Nappe([[[0.845, 0.93, 0], [0.825, 0.915, 0.085], [0.77, 0.862, 0.158]], [[0.75, 1.01, 0], [0.73, 0.982, 0.104], [0.67, 0.878, 0.186]], [[0.63, 1.078, 0], [0.61, 1.04, 0.118], [0.56, 0.888, 0.2]], [[0.5, 1.115, 0], [0.485, 1.075, 0.122], [0.45, 0.898, 0.203]]], [0, 1, 0]);

function caisse(o: Out, lv: number): void {
  const T = o.trim, P = o.paint, q = (n: number) => Math.max(1, Math.round(n * (lv > 1 ? 1 : lv ? 0.34 : 0.2))), seg = lv > 1 ? 14 : lv ? 6 : 4;
  const cote = (F: Nappe, x: number, y: number, s: number, e: number, pente = 0): Pose => (a, b) => { const [u, v] = F.uv(x + s * a, y + b + pente * s * a, 1); return [F.sur(u, v, e, s), F.n(u, v, s)]; };
  const nu: (F: Nappe, e: number) => Pose = (F, e) => (u, v) => [F.sur(u, v, e), F.n(u, v)];
  // carrosserie : panneaux laqués, sabot et gorge noirs ; prise d'air dans le nez, fente d'air chaud entre flanc et sabot
  T.mat(0.22, 0.3, 0); P.mat(0.2, 0.3, 0);
  CAPOT.trace(P, PAINT, q(16), q(7)); RESERVOIR.trace(P, PAINT, q(14), q(8)); FLANC.trace(T, NOIR, q(22), q(5)); DOSSERET.trace(T, NOIR, q(14), q(9), [0, 1, 0, 0.67]);
  SABOT.trace(T, NOIR, q(14), q(12)); GORGE.trace(T, CARBONE, q(8), 1); DOSSERET.trace(T, NOIR, q(10), q(3), [0, 1, 0.67, 1]);
  T.mat(0.7, 0, 0);
  skin(T, [ring4([0.95, 0.812, 0], Z, Y, 0.078, 0.03), ring4([0.9, 0.81, 0], Z, Y, 0.075, 0.028)], SOMBRE, { cap0: true });   // fond de la prise d'air
  skin(T, [ring4([0.5, 0.74, 0], Z, Y, 0.215, 0.1), ring4([0.2, 0.66, 0], Z, Y, 0.215, 0.1), ring4([-0.17, 0.62, 0], Z, Y, 0.17, 0.05)], SOMBRE, { cap0: true, cap1: true });   // noir derrière la fente
  skin(T, [ring4([-0.4, 0.8, 0], Z, Y, 0.1, 0.012), ring4([-0.98, 1.078, 0], Z, Y, 0.035, 0.012)], CARBONE, { cap0: true, cap1: true });
  skin(T, [ring4([0.455, 0.63, 0], Z, [1, 0, 0], 0.2, 0.016), ring4([0.4, 0.44, 0], Z, [1, 0, 0], 0.19, 0.016), ring4([0.31, 0.26, 0], Z, [1, 0, 0], 0.12, 0.016), ring4([0.25, 0.185, 0], Z, [1, 0, 0], 0.05, 0.016)], 0x1c1e22, { cap0: true, cap1: true });   // radiateur
  if (lv) for (let k = 0; k < 8; k++) { const y = 0.44 + k * 0.024, x = 0.418 + (y - 0.44) * 0.29; barre(T, [x, y, -0.17], [x, y, 0.17], 0.003, 0.004, 0x3b3f46, Y); }
  // selle en mousse, moteur, cadre et bras oscillant en aluminium sombre
  skin(T, [ring8([-0.16, 0.795, 0], Z, Y, 0.085, 0.022, 0.012), ring8([-0.33, 0.8, 0], Z, Y, 0.125, 0.022, 0.012), ring8([-0.46, 0.838, 0], Z, Y, 0.125, 0.02, 0.012), ring8([-0.55, 0.925, 0], Z, Y, 0.085, 0.018, 0.012)], SOMBRE, { cap0: true, cap1: true });
  skin(T, [ring8([0.08, 0.42, 0], Z, Y, 0.15, 0.2, 0.05), ring8([-0.2, 0.44, 0], Z, Y, 0.15, 0.17, 0.05), ring8([-0.36, 0.42, 0], Z, Y, 0.11, 0.11, 0.04)], CARBONE, { cap0: true, cap1: true });
  // boîte à air sous le réservoir, boucle arrière en carbone qui porte la selle
  skin(T, [ring8([0.3, 0.78, 0], Z, Y, 0.16, 0.06, 0.03), ring8([-0.05, 0.72, 0], Z, Y, 0.14, 0.08, 0.03), ring8([-0.25, 0.7, 0], Z, Y, 0.1, 0.09, 0.03), ring8([-0.45, 0.8, 0], Z, Y, 0.085, 0.045, 0.02), ring8([-0.66, 0.91, 0], Z, Y, 0.06, 0.03, 0.015)], 0x1b1d21, { cap0: true, cap1: true });
  T.mat(0.35, 0.75, 0);
  for (const s of [1, -1]) {
    cyl(T, [[[-0.24, 0.56, s * 0.12], 0.011], [[-0.62, 0.86, s * 0.075], 0.01]], ALU, lv > 1 ? 8 : 4);
    skin(T, ([[0.44, 0.83, 0.12, 0.045], [0.2, 0.73, 0.17, 0.055], [-0.04, 0.66, 0.175, 0.06], [-0.2, 0.56, 0.162, 0.065], [-0.27, 0.42, 0.15, 0.06], [-0.27, 0.32, 0.14, 0.035]] as const).map(([x, y, z, h], i) => ring8([x, y, s * z], Z, i > 2 ? [0.75, 0.66, 0] : Y, 0.018, h, 0.012)), ALU, { cap0: true, cap1: true });
    skin(T, ([[-0.25, 0.42, 0.105, 0.05], [-0.38, 0.45, 0.125, 0.056], [-0.52, 0.42, 0.135, 0.045], [-0.66, 0.345, 0.135, 0.034], [AR - 0.05, R, 0.135, 0.03]] as const).map(([x, y, z, h]) => ring8([x, y, s * z], Z, Y, 0.017, h, 0.012)), ALU, { cap0: true, cap1: true });
  }
  cyl(T, [[[AR, R, -0.155], 0.022], [[AR, R, 0.155], 0.022]], METAL, seg);
  // échappements : un bas à droite, un sous le dosseret ; titane bleui près du moteur
  T.mat(0.28, 0.85, 0); const chauffe = [0x5a4a78, 0x7a5a50, TITANE, 0x9a8a7a, 0x9a8a7a];
  cyl(T, [[[0.0, 0.24, 0.1], 0.03], [[-0.18, 0.25, 0.17], 0.034], [[-0.34, 0.285, 0.198], 0.044], [[-0.46, 0.325, 0.208], 0.052], [[-0.58, 0.368, 0.214], 0.05]], i => chauffe[i], seg, false);
  cyl(T, [[[-0.42, 0.76, 0.03], 0.03], [[-0.6, 0.845, 0.02], 0.036], [[-0.78, 0.935, 0.01], 0.042], [[-0.95, 1.012, 0], 0.04]], i => chauffe[i + 1], seg, false);
  T.mat(0.8, 0, 0); cyl(T, [[[-0.5, 0.339, 0.21], 0.044], [[-0.565, 0.363, 0.2135], 0.044]], SOMBRE, seg); cyl(T, [[[-0.85, 0.968, 0.005], 0.034], [[-0.935, 1.005, 0], 0.034]], SOMBRE, seg);
  // T1316 : ce qui tourne avec le guidon est marqué, le shader le braque autour de l'axe de la fourche (braquage.ts)
  const direction = (on: boolean) => { T.piece = P.piece = on ? PIECE_DIRECTION : 0; T.bord = P.bord = on ? () => 1 : null; };
  // fourche : tubes dorés, plongeurs, pied et étrier à fixation radiale
  direction(true);
  for (const m of [(l: [V3, number][]) => l, deux]) {
    T.mat(0.25, 0.7, 0); cyl(T, m([[[0.475, 0.9, 0.103], 0.025], [[0.5, 0.84, 0.104], 0.027], [[0.6, 0.59, 0.107], 0.027], [[0.605, 0.58, 0.107], 0.02]]), OR, seg);
    T.mat(0.22, 0.3, 0); cyl(T, m([[[0.598, 0.6, 0.107], 0.024], [[0.61, 0.57, 0.108], 0.036], [[0.65, 0.47, 0.109], 0.038], [[0.692, 0.375, 0.11], 0.03]]), i => (i === 1 ? NOIR : BLEU), seg);
    T.mat(0.4, 0.6, 0); cyl(T, m([[[0.685, 0.39, 0.11], 0.024], [[0.712, 0.31, 0.112], 0.028], [[0.72, 0.285, 0.112], 0.02]]), CARBONE, seg);
  }
  P.mat(0.2, 0.3, 0);
  const bavette = new Nappe([-1.15, -0.7, -0.2, 0.3, 0.72].map((a, i) => { const r = R + [0.03, 0.026, 0.024, 0.024, 0.026][i], w = [0.052, 0.08, 0.09, 0.086, 0.05][i], pt = (rr: number, z: number): V3 => [AV + Math.sin(a) * rr, R + Math.cos(a) * rr, z]; return [pt(r + 0.008, 0), pt(r, w * 0.6), pt(r - 0.032, w)]; }), [0, 1, 0]);
  T.mat(0.22, 0.3, 0); bavette.trace(T, NOIR, q(12), q(5)); bavette.trace(P, PAINT, q(12), 2, [0, 1, 0.58, 0.96], 0.0015); bavette.trace(T, CITRON, q(12), 1, [0.1, 0.9, 0.5, 0.56], 0.0018);
  direction(false);
  // ailerons : une lame qui sort du nez, descend et revient au flanc ; une seconde plus bas, de fines cloisons
  T.mat(0.25, 0.2, 0);
  const lame = (l: [number, number, number, number][], col: number, ep = 1) => { for (const s of [1, -1]) skin(T, l.map(([x, y, z, c]) => [[x, y + 0.004, s * z], [x - c * 0.35, y + 0.009 * ep, s * z * (1 + 0.012 * (ep - 1))], [x - c, y - 0.006 + 0.012 * (ep - 1), s * z], [x - c * 0.35, y - 0.002 * ep, s * z * (1 - 0.012 * (ep - 1))]] as V3[]), col, { cap0: true, cap1: true }); };
  const arc = (l: [number, number, number, number][], n: number) => Array.from({ length: n + 1 }, (_, k): [number, number, number, number] => { const t = k / n * (l.length - 1), i = Math.min(l.length - 2, Math.floor(t)), a = t - i, g = (j: number, m: number) => l[Math.max(0, Math.min(l.length - 1, j))][m]; return [0, 1, 2, 3].map(m => { const [p0, p1, p2, p3] = [g(i - 1, m), g(i, m), g(i + 1, m), g(i + 2, m)]; return p1 + 0.5 * a * (p2 - p0 + a * (2 * p0 - 5 * p1 + 4 * p2 - p3 + a * (3 * (p1 - p2) + p3 - p0))); }) as [number, number, number, number]; });
  lame(arc([[0.93, 0.8, 0.1, 0.23], [0.89, 0.795, 0.2, 0.22], [0.845, 0.765, 0.285, 0.2], [0.81, 0.715, 0.315, 0.18], [0.785, 0.672, 0.27, 0.18], [0.775, 0.665, 0.15, 0.18]], q(12)), BLEU, 2.8);
  lame(arc([[0.885, 0.755, 0.12, 0.17], [0.855, 0.747, 0.21, 0.16], [0.825, 0.728, 0.3, 0.14]], q(5)), CARBONE);
  // feu arrière, dans la pointe du dosseret
  skin(o.lamps, [ring4([-1.045, 1.1, 0], Z, Y, 0.034, 0.011), ring4([-1.074, 1.114, 0], Z, Y, 0.026, 0.009)], TAIL, { cap1: true });
  // livrée : joues et flancs noirs, écusson bleu bordé de blanc qui s'ouvre du nez vers la bulle, éclairs bleus et filets citron
  T.mat(0.22, 0.3, 0);
  const F1 = nu(FLANC, 0.0022), F2 = nu(FLANC, 0.0034), S1 = nu(SABOT, 0.0022), S2 = nu(SABOT, 0.0034), C1 = nu(CAPOT, 0.0022), C2 = nu(CAPOT, 0.0034);
  decal(T, C1, [[0, 0.62], [1, 0.97], [1, 1], [0, 1]], NOIR, q(16), q(4), true); decal(T, C2, [[0, 0.52], [1, 0.9], [1, 0.98], [0, 0.66]], BLANC, q(16), 1, true);
  decal(T, F1, [[0.7, 0.98], [1, 0.16], [1, 0.62], [0.82, 0.98]], BLEU, q(8), q(4), true); decal(T, F2, [[0.66, 0.98], [1, 0.04], [1, 0.12], [0.69, 0.98]], CITRON, q(8), 1, true);
  decal(T, S1, [[0.62, 0.02], [0.92, 0.02], [0.54, 0.62], [0.4, 0.62]], BLEU, q(4), q(8), true); decal(T, S2, [[0.565, 0.02], [0.6, 0.02], [0.385, 0.62], [0.365, 0.62]], CITRON, 1, q(8), true);
  RESERVOIR.trace(T, NOIR, q(12), q(4), [0, 1, 0, 0.46], 0.0022); RESERVOIR.trace(T, BLANC, q(12), 1, [0, 1, 0.46, 0.5], 0.0024); RESERVOIR.trace(T, NOIR, q(9), q(3), [0.42, 1, 0.72, 1], 0.0022);
  decal(T, nu(DOSSERET, 0.0024), [[0.3, 0.6], [1, 0.3], [1, 0.66], [0.42, 0.66]], BLEU, q(12), 2, true); decal(T, nu(DOSSERET, 0.0032), [[0.24, 0.6], [1, 0.22], [1, 0.29], [0.29, 0.6]], CITRON, q(12), 1, true);
  if (lv === 0) return;
  for (const s of [1, -1]) for (const [g, c, e] of [[0.33, BLANC, 0.0042], [0.2, ORANGE, 0.0062]] as const) { numero(T, cote(FLANC, 0.33, 0.71, s, e, -0.03), 0.138, c, g); numero(T, cote(DOSSERET, -0.73, 0.988, s, e, -0.4), 0.066, c, g); }
  const nez: (e: number) => Pose = e => (a, b) => { const [u, v] = CAPOT.uv(0.845 - b * 1.05, Math.abs(a), 2), s = a > 0 ? -1 : 1; return [CAPOT.sur(u, Math.abs(v), e, s), CAPOT.n(u, Math.abs(v), s)]; };
  numero(T, nez(0.0042), 0.088, BLANC, 0.3); numero(T, nez(0.0062), 0.088, ORANGE, 0.21);
  // guidon-bracelets, leviers et leur protection, tableau de bord, repose-pieds, étriers, chaîne, amortisseur
  direction(true);
  for (const m of [(l: [V3, number][]) => l, deux]) {
    T.mat(0.5, 0.3, 0); cyl(T, m([[[0.485, 0.885, 0.1], 0.012], [[0.41, 0.868, 0.24], 0.012], [[0.385, 0.86, 0.35], 0.012]]), CARBONE, 8); cyl(T, m([[[0.418, 0.87, 0.225], 0.018], [[0.388, 0.861, 0.345], 0.018]]), SOMBRE, 8);
    cyl(T, m([[[0.46, 0.872, 0.2], 0.006], [[0.475, 0.86, 0.29], 0.005], [[0.44, 0.852, 0.365], 0.005], [[0.39, 0.858, 0.375], 0.006]]), METAL, 6);
  }
  direction(false); T.mat(0.5, 0.3, 0); for (const m of [(l: [V3, number][]) => l, deux]) cyl(T, m([[[-0.25, 0.4, 0.15], 0.011], [[-0.26, 0.4, 0.255], 0.01]]), METAL, 8);
  barre(T, [0.56, 0.955, 0], [0.52, 0.985, 0], 0.055, 0.004, 0x10243a, Z);
  T.mat(0.3, 0.6, 0); direction(true); for (const s of [1, -1]) skin(T, ([[0.665, 0.4], [0.625, 0.36], [0.6, 0.3], [0.605, 0.25]] as const).map(([x, y], i) => ring8([x, y, s * 0.095], Z, [0.9, -0.43 + i * 0.25, 0], 0.024, [0.016, 0.03, 0.03, 0.018][i], 0.008)), OR, { cap0: true, cap1: true });
  direction(false); skin(T, [ring8([-0.62, 0.23, -0.09], Z, Y, 0.018, 0.02, 0.006), ring8([-0.69, 0.18, -0.09], Z, Y, 0.018, 0.022, 0.006)], OR, { cap0: true, cap1: true });
  barre(T, [-0.3, 0.465, -0.105], [AR, R + 0.085, -0.105], 0.005, 0.009, OR); barre(T, [-0.3, 0.375, -0.105], [AR, R - 0.085, -0.105], 0.005, 0.009, OR);
  cyl(T, [[[-0.3, 0.72, 0], 0.022], [[-0.33, 0.6, 0], 0.024], [[-0.36, 0.48, 0], 0.018]], OR, 8);
  // rivets quart de tour
  if (lv > 1) { T.mat(0.3, 0.9, 0); for (const [F, u, v] of [[FLANC, 0.2, 0.18], [FLANC, 0.42, 0.12], [FLANC, 0.86, 0.3], [SABOT, 0.06, 0.08], [SABOT, 0.9, 0.12], [SABOT, 0.86, 0.6], [CAPOT, 0.9, 0.62], [DOSSERET, 0.12, 0.45]] as const) { const p = F.sur(u, v, 0.0035), n = F.n(u, v), g = new THREE.CircleGeometry(0.0075, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...n))).translate(...p); T.geo(g, METAL, true); } }
  // bulle fumée et son jonc
  const nb = 8; for (let i = 0; i < nb; i++) for (let j = 0; j < 6; j++) { const g = (a: number, b: number) => BULLE.p(a / nb, b / 6), n = (a: number, b: number) => BULLE.n(a / nb, b / 6); o.glass.quad(g(i, j), g(i + 1, j), g(i + 1, j + 1), g(i, j + 1), n(i, j), n(i + 1, j), n(i + 1, j + 1), n(i, j + 1), 0x1a2436, true, 0.62); }
  T.mat(0.4, 0.2, 0); BULLE.trace(T, NOIR, 8, 1, [0, 1, 0.93, 1], 0.002); BULLE.trace(T, NOIR, 1, 6, [0.965, 1, 0, 1], 0.002);
}

/** Béquille, dessinée seulement quand personne ne conduit (même matière que les garnitures). */
export function buildBequille(): THREE.BufferGeometry { const b = new Buf(); b.mat(0.4, 0.6, 0); cyl(b, [[[-0.1, 0.26, -0.13], 0.013], [[-0.14, 0.03, -0.245], 0.011]], METAL, 8); cyl(b, [[[-0.17, 0.02, -0.25], 0.012], [[-0.1, 0.02, -0.25], 0.012]], SOMBRE, 8); return b.build(true); }

/** Roue dans l'axe : pneu lisse et rond à liseré, jante fine à cinq branches en Y, disques ventilés sur leur étoile dorée. */
function roue(seg = 22): Buf {
  const b = new Buf(), rim = R * 0.72, fin = seg > 16, pneu = 0x141416;
  b.mat(0.62, 0); tour(b, [[rim, -0.062, pneu], [R - 0.055, -0.082, pneu], [R - 0.028, -0.077, pneu], [R - 0.009, -0.052, pneu], [R, -0.018, pneu], [R, 0.018, pneu], [R - 0.009, 0.052, pneu], [R - 0.028, 0.077, pneu], [R - 0.055, 0.082, pneu], [rim, 0.062, -1]], seg, (r, z) => [r - (rim + R) / 2, z]);
  if (fin) for (const s of [-1, 1]) tour(b, [[R - 0.066, s * 0.0795, BLANC], [R - 0.059, s * 0.0825, -1]], seg, () => [0, s], (_k, i, c) => (i % (seg / 2) < seg * 0.32 ? c : pneu));
  b.mat(0.22, 0.75); tour(b, [[rim + 0.004, -0.064, BLEU], [rim - 0.008, -0.062, BLEU], [rim - 0.016, -0.045, 0x1a1c20], [rim - 0.024, 0, 0x1a1c20], [rim - 0.016, 0.045, BLEU], [rim - 0.008, 0.062, BLEU], [rim + 0.004, 0.064, -1]], seg, () => [-1, 0]);
  const br = (a0: number, r0: number, a1: number, r1: number, w0: number, w1: number) => { const p = (a: number, r: number): V3 => [r * Math.cos(a), r * Math.sin(a), 0], A = p(a0, r0), B = p(a1, r1), d = new THREE.Vector3(B[0] - A[0], B[1] - A[1], 0).normalize(), t: V3 = [-d.y, d.x, 0]; skin(b, fin ? [ring8(A, Z, t, 0.02, w0, 0.006), ring8(B, Z, t, 0.026, w1, 0.006)] : [ring4(A, Z, t, 0.02, w0), ring4(B, Z, t, 0.026, w1)], 0x24272d); };
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; br(a, 0.04, a, 0.125, 0.017, 0.014); for (const e of [-0.2, 0.2]) br(a, 0.118, a + e, rim - 0.018, 0.0095, 0.0085); }
  tour(b, [[0.012, -0.07, 0x3a3d43], [0.03, -0.075, 0x3a3d43], [0.046, -0.05, 0x24272d], [0.046, 0.05, 0x24272d], [0.03, 0.075, 0x3a3d43], [0.012, 0.07, -1]], fin ? 14 : 8, (r, z) => [r, z * 2]);
  for (const s of [-1, 1]) {
    b.mat(0.32, 0.55); tour(b, [[0.112, s * 0.074, 0x74777d], [0.163, s * 0.074, 0x74777d], [0.163, s * 0.068, -1]], seg, () => [0.3, s], (_k, i, c) => (fin && i % 3 === 0 ? 0x66696f : c));
    if (!fin) continue;
    b.mat(0.3, 0.8); tour(b, [[0.1, s * 0.0745, OR], [0.112, s * 0.0745, -1]], seg, () => [0, s]);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.3; barre(b, [0.04 * Math.cos(a), 0.04 * Math.sin(a), s * 0.07], [0.104 * Math.cos(a + 0.22), 0.104 * Math.sin(a + 0.22), s * 0.073], 0.0065, 0.0035, OR, Z); }
  }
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
  const N = 12, anneau = (o: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, a: number, b: number, p = 2): V3[] => Array.from({ length: N }, (_, k) => { const t = (k + 0.5) / N * Math.PI * 2, f = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), 2 / p); return t3(o.clone().addScaledVector(u, f(Math.cos(t)) * a).addScaledVector(v, f(Math.sin(t)) * b)); });
  type C = number | ((i: number, j: number) => number);
  /** Membre galbé : [position le long, rayon], muscle poussé vers `dos` de `g`. */
  const membre = (a: THREE.Vector3, b: THREE.Vector3, prof: [number, number][], col: C, g = 0) => {
    const d = b.clone().sub(a).normalize(), u = V(0, 0, 1).cross(d).normalize(), v = u.clone().cross(d);
    skin(T, prof.map(([k, r]) => anneau(a.clone().lerp(b, k).addScaledVector(u, g * Math.sin(Math.min(1, Math.max(0, k)) * Math.PI)), u, v, r, r * 0.94)), col, { cap0: true, cap1: true });
  };
  const galet = (o: THREE.Vector3, n: THREE.Vector3, r: number, e: number, col: number) => T.geo(new THREE.SphereGeometry(1, 10, 6).scale(r, r, e).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n.clone().normalize())).translate(o.x, o.y, o.z), col);
  // buste dans son repère : x vers les épaules, y vers le dos
  const M = new THREE.Matrix4().makeTranslation(p.hx, p.hy, p.hz).multiply(new THREE.Matrix4().makeRotationX(p.roulis * 0.8)).multiply(new THREE.Matrix4().makeRotationZ(p.buste)).multiply(new THREE.Matrix4().makeRotationY(-p.hz * 0.5));
  const au = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(M), dir = (x: number, y: number, z: number) => V(x, y, z).transformDirection(M), uz = dir(0, 0, 1), uy = dir(0, 1, 0);
  const corps = (l: [number, number, number, number, number][], col: C) => skin(T, l.map(([x, y, a, b, pp]) => anneau(au(x, y, 0), uz, uy, a, b, pp)), col, { cap0: true, cap1: true });
  // j : 0 à 11 en partant du côté +z, par le dos (3) puis −z (6) et le ventre (9)
  corps([[-0.17, -0.035, 0.07, 0.05, 2], [-0.13, -0.02, 0.135, 0.095, 2.3], [-0.05, 0, 0.165, 0.122, 2.4], [0.06, 0.01, 0.155, 0.115, 2.4], [0.18, 0.018, 0.16, 0.12, 2.4], [0.32, 0.026, 0.185, 0.13, 2.4], [0.43, 0.028, 0.198, 0.125, 2.4], [0.51, 0.024, 0.178, 0.1, 2.3], [0.57, 0.02, 0.115, 0.075, 2.1], [0.6, 0.02, 0.07, 0.055, 2]],
    (i, j) => (j < 0 ? NOIR : j >= 6 && j <= 10 ? NOIR : i < 2 ? NOIR : j === 11 || j === 5 ? (i < 3 ? BLEU : i < 6 ? VIF : NOIR) : i >= 7 ? NOIR : BLEU));
  // bosse aérodynamique, numéro dans le dos
  corps([[0.27, 0.13, 0.02, 0.01, 2], [0.33, 0.145, 0.055, 0.025, 2.2], [0.42, 0.155, 0.075, 0.045, 2.2], [0.52, 0.15, 0.072, 0.052, 2.2], [0.6, 0.135, 0.05, 0.04, 2]], NOIR);
  const dos: (e: number) => Pose = e => (u, v) => [t3(au(0.12 + v, 0.135 + v * 0.06 + e - u * u * 0.9, u)), t3(uy)];
  numero(T, dos(0.002), 0.17, BLANC, 0.33); numero(T, dos(0.005), 0.17, ORANGE, 0.2);
  // casque intégral : coque ovoïde, mentonnière en avant, écran iridium dans son cadre, aileron et prises d'air
  const c = au(0.665, 0.085, 0), H = new THREE.Matrix4().makeTranslation(c.x + 0.02, c.y + 0.055, c.z).multiply(new THREE.Matrix4().makeRotationX(p.roulis * 0.35)).multiply(new THREE.Matrix4().makeRotationZ(p.tete - 0.1));
  const forme = (la: number, lo: number, e: number): THREE.Vector3 => {   // la : du bas (−90) au haut (90) ; lo : 0 devant, ± vers les côtés
    const a = la * Math.PI / 180, o = lo * Math.PI / 180, cx = Math.cos(a) * Math.cos(o), cy = Math.sin(a), cz = Math.cos(a) * Math.sin(o), av = Math.max(0, cx), ment = av * av * Math.max(0, Math.min(1, (0.15 - cy) * 1.6)) * Math.max(0, 1 + cy * 0.75);
    const r = 1 + e; return V((cx * (cx > 0 ? 0.148 : 0.158) + ment * 0.05) * r, (cy * (cy > 0 ? 0.142 : 0.13) + Math.max(0, -cx) * 0.004) * r, cz * (0.122 - 0.012 * Math.max(0, -cy)) * r).applyMatrix4(H);
  };
  const coque = (la0: number, la1: number, lo0: number, lo1: number, n: number, m: number, e: number, col: C) => {
    const nn = (la: number, lo: number): V3 => { const d = 2, L = Math.max(-86, Math.min(86, la)), a = forme(L, lo + d, e).sub(forme(L, lo - d, e)), q = forme(L + d, lo, e).sub(forme(L - d, lo, e)); return t3(q.cross(a).normalize()); };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = [la0 + (la1 - la0) * i / n, la0 + (la1 - la0) * (i + 1) / n], B = [lo0 + (lo1 - lo0) * j / m, lo0 + (lo1 - lo0) * (j + 1) / m], K = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => [A[x], B[y]]), Q = K.map(k => t3(forme(k[0], k[1], e))), W = K.map(k => nn(k[0], k[1])); T.quad(Q[0], Q[1], Q[2], Q[3], W[0], W[1], W[2], W[3], typeof col === 'number' ? col : col(i, j), false); }
  };
  membre(au(0.52, 0.04, 0), V(c.x - 0.005, c.y - 0.01, c.z), [[0, 0.075], [0.5, 0.07], [1, 0.07]], NOIR); T.mat(0.12, 0.1, 0);
  coque(-88, 88, -180, 180, 12, 20, 0, (i, j) => (i < 2 ? NOIR : i < 5 && (j < 6 || j > 13) && (j > 2 && j < 17) ? NOIR : i === 5 && (j === 3 || j === 16) ? NOIR : VIF));
  coque(-15, 27, -78, 78, 4, 10, 0.012, SOMBRE); T.mat(0.05, 0.6, 0); coque(-11, 23, -70, 70, 4, 12, 0.024, (i, j) => (i > 2 ? 0x3a3a3c : j === 6 ? 0xb9b4a4 : j < 6 ? MIROIR2 : MIROIR)); T.mat(0.12, 0.1, 0);
  // masque de fauve dessiné ici : sourcils, regard, moustaches et rayures, au trait noir ; filets blancs sur les tempes
  const trait = (K: [number, number][], l: number, col: number, e = 0.026) => { const P = K.flatMap((q, i): [number, number][] => i + 1 < K.length ? [0, 1, 2].map((m): [number, number] => [q[0] + (K[i + 1][0] - q[0]) * m / 3, q[1] + (K[i + 1][1] - q[1]) * m / 3]) : [q]); for (let k = 0; k + 1 < P.length; k++) {   // largeur l au départ, effilée à la fin
    const [a0, o0] = P[k], [a1, o1] = P[k + 1], q = Math.cos((a0 + a1) / 2 * Math.PI / 180), dx = (o1 - o0) * q, dy = a1 - a0, d = Math.hypot(dx, dy), w = (t: number) => l * (1 - 0.8 * t / (P.length - 1)) / 2, f = (la: number, lo: number, t: number) => forme(la + dx / d * w(t), lo - dy / d * w(t) / q, e);
    const A = f(a0, o0, k), B = forme(a0 - dx / d * w(k), o0 + dy / d * w(k) / q, e), C2 = forme(a1 - dx / d * w(k + 1), o1 + dy / d * w(k + 1) / q, e), D = f(a1, o1, k + 1), n = forme((a0 + a1) / 2, (o0 + o1) / 2, 0.1).sub(forme((a0 + a1) / 2, (o0 + o1) / 2, 0)).normalize(), m = t3(n);
    T.quad(t3(A), t3(B), t3(C2), t3(D), m, m, m, m, col, false); T.quad(t3(D), t3(C2), t3(B), t3(A), m, m, m, m, col, false); } };
  for (const g of [1, -1]) {
    trait([[40, g * 5], [50, g * 24], [61, g * 48], [62, g * 78]], 11, NOIR); trait([[35, g * 16], [40, g * 36], [44, g * 60]], 7, BLANC); trait([[33, g * 22], [36, g * 42]], 4, NOIR, 0.032);
    trait([[66, g * 14], [76, g * 40], [74, g * 95]], 8, NOIR); trait([[50, g * 72], [36, g * 98], [28, g * 128]], 9, NOIR); trait([[34, g * 86], [16, g * 108], [6, g * 138]], 9, NOIR);
    trait([[14, g * 98], [-4, g * 116], [-14, g * 142]], 8, NOIR); trait([[58, g * 100], [44, g * 132], [40, g * 168]], 8, NOIR); trait([[-6, g * 86], [-20, g * 100], [-24, g * 128]], 5, BLANC);
    trait([[-24, g * 30], [-30, g * 46], [-24, g * 62]], 6, NOIR); trait([[56, 0], [70, g * 4]], 9, NOIR);
  }
  coque(-42, -28, -26, 26, 1, 4, 0.012, NOIR);   // prise d'air de la mentonnière
  for (const s of [1, -1]) coque(48, 62, s * 24 - 8, s * 24 + 8, 1, 1, 0.03, NOIR);
  const pl = (x: number, y: number, z: number) => t3(V(x, y, z).applyMatrix4(H)); skin(T, [[[-0.085, 0.118, 0.085], [-0.21, 0.098, 0.062], [-0.21, 0.09, 0.062], [-0.09, 0.1, 0.09]], [[-0.075, 0.137, 0], [-0.235, 0.122, 0], [-0.235, 0.113, 0], [-0.08, 0.12, 0]], [[-0.085, 0.118, -0.085], [-0.21, 0.098, -0.062], [-0.21, 0.09, -0.062], [-0.09, 0.1, -0.09]]].map(r => r.map(q => pl(q[0], q[1], q[2]))), CARBONE, { cap0: true, cap1: true });
  T.mat(0.45, 0, 0);
  // bras : mains sur les bracelets, coudes dehors ; jambes : bottes sur les repose-pieds ; protections d'épaule, de coude et de genou
  for (const s of [1, -1]) {
    const ep = au(0.455, 0.015, s * 0.185), main = V(0.4, 0.885, s * 0.29), coude = plier(ep, main, 0.3, 0.3, V(-0.2, -0.45 + (s * p.roulis > 0 ? -0.3 : 0), s)), ext = coude.clone().sub(ep.clone().lerp(main, 0.5)).normalize();
    membre(ep, coude, [[-0.16, 0.04], [-0.08, 0.075], [0.08, 0.086], [0.35, 0.074], [0.7, 0.06], [0.95, 0.056], [1.06, 0.035]], (i, j) => (j < 0 ? NOIR : i < 2 ? VIF : j >= 8 && j <= 10 ? NOIR : i === 2 ? BLANC : BLEU), 0.004);
    // T1316 : l'avant-bras suit le guidon de plus en plus, du coude à la main ; la main le tient
    const ab = main.clone().sub(coude), suit = (q: V3) => THREE.MathUtils.clamp(((q[0] - coude.x) * ab.x + (q[1] - coude.y) * ab.y + (q[2] - coude.z) * ab.z) / ab.lengthSq(), 0, 1);
    T.piece = PIECE_DIRECTION; T.bord = suit; membre(coude, main, [[-0.07, 0.035], [0.02, 0.056], [0.25, 0.058], [0.6, 0.046], [0.72, 0.05], [0.8, 0.052], [1, 0.036]], (i, j) => (i > 3 ? VIF : i === 3 ? BLANC : j >= 7 && j <= 10 ? NOIR : BLEU), 0.004);
    T.bord = () => 1; membre(main.clone().add(V(-0.045, 0.012, 0)), main.clone().add(V(0.05, -0.022, 0)), [[-0.1, 0.02], [0.1, 0.042], [0.6, 0.044], [1, 0.03], [1.08, 0.015]], () => VIF); galet(main.clone().add(V(0.03, 0.022, 0)), V(0.35, 1, 0), 0.032, 0.012, BLANC); T.piece = 0; T.bord = null; galet(coude.clone().addScaledVector(ext, 0.046), ext, 0.042, 0.016, VIF); galet(ep.clone().add(uz.clone().multiplyScalar(s * 0.05)).addScaledVector(uy, 0.042), uz.clone().multiplyScalar(s * 0.8).add(uy), 0.062, 0.018, VIF); galet(ep.clone().add(uz.clone().multiplyScalar(s * 0.056)).addScaledVector(uy, 0.05), uz.clone().multiplyScalar(s * 0.8).add(uy), 0.04, 0.016, BLANC);
    const ha = au(-0.04, -0.03, s * 0.09), pied = V(-0.3, 0.465, s * 0.222), genou = plier(ha, pied, 0.46, 0.44, V(1, 0.15, s * (s > 0 ? p.dz : p.gz))), gx = V(0.35, -0.1, s).normalize();
    membre(ha, genou, [[-0.14, 0.05], [-0.05, 0.095], [0.12, 0.108], [0.45, 0.094], [0.8, 0.07], [0.98, 0.066], [1.08, 0.04]], (i, j) => (j < 0 || i < 1 ? NOIR : i === 5 ? NOIR : s > 0 ? (j >= 4 && j <= 7 ? NOIR : j === 3 || j === 8 ? BLANC : BLEU) : j >= 10 || j <= 1 ? NOIR : j === 9 || j === 2 ? BLANC : BLEU), 0.008);
    membre(genou, pied, [[-0.07, 0.04], [0.03, 0.066], [0.25, 0.07], [0.42, 0.062], [0.46, 0.066], [0.8, 0.048], [1, 0.046]], (i, j) => (i === 0 || i === 3 ? NOIR : i > 3 && (j === 2 || j === 9) ? NOIR : i === 2 && (j === 0 || j === 5) ? VIF2 : VIF), -0.008);
    { const m = genou.clone().lerp(pied, 0.27), d = pied.clone().sub(genou).normalize(), u = V(1, 0, 0).addScaledVector(d, -d.x).normalize(); galet(m.addScaledVector(u, 0.052), u, 0.046, 0.016, BLANC); }   // plaque de tibia
    galet(genou.clone().addScaledVector(gx, 0.056), gx, 0.066, 0.026, VIF); galet(genou.clone().addScaledVector(gx, 0.072), gx, 0.034, 0.016, NOIR); galet(pied.clone().add(V(-0.035, -0.01, 0)), V(-1, 0, 0), 0.044, 0.03, VIF);
    membre(pied.clone().add(V(-0.04, -0.012, 0)), V(-0.1, 0.39, s * 0.232), [[-0.12, 0.025], [0, 0.044], [0.35, 0.043], [0.7, 0.037], [0.95, 0.03], [1.05, 0.014]], (i) => (i === 2 ? NOIR : VIF));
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
  const seul = (lv: 0 | 1) => { const b = new Buf(); caisse({ paint: b, glass: b, trim: b, lamps: b, simple: b, hd: null }, lv); for (const x of [AV, AR]) { b.piece = x === AV ? PIECE_DIRECTION : 0; b.bord = x === AV ? () => 1 : null; b.geo(roue(lv ? 14 : 9).build().translate(x, R, 0), 0x1c1d20); } return b.build(); };
  return { trimHD: o.trim.build(true), wheelHD: roue(30).build(true), paint: o.paint.build(), glass: o.glass.build(), trim: o.trim.build(), lamps: o.lamps.build(), wheel: roue().build(true), mid: seul(1), far: seul(0), spec: s };
}
