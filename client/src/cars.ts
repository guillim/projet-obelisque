// Voitures : deux modèles originaux, sans marque ni insigne — un SUV compact électrique et une citadine des années 2000.
// Tout est fabriqué ici : la caisse est une peau tendue sur des sections transversales (normales lissées), et sa texture est peinte
// point par point dans l'espace 3D de la caisse (vitres, feux, joints de portes, plaques). Rendu : par modèle, une caisse instanciée
// (habitacle compris), ses vitres et ses roues ; une ombre de contact pour toutes. Les voitures hors champ ne sont pas dessinées.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Pts = [number, number][];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Courbe passant par les points, sans dépassement (interpolation cubique monotone) : profils de capot, de toit, de ceinture de caisse.
function curve(pts: Pts): (x: number) => number {
  const n = pts.length, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), d: number[] = [], m: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 3 * (xs[i + 1] - xs[i - 1]) / ((2 * (xs[i + 1] - xs[i]) + xs[i] - xs[i - 1]) / d[i - 1] + (xs[i + 1] - xs[i] + 2 * (xs[i] - xs[i - 1])) / d[i]);
  return x => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// ---------- Gabarits ----------
// Avant = +x, haut = +y, droite = +z. Longueurs ajustées à l'empreinte de collision de la simulation (4,5 × 2 m), pas l'inverse.
interface Spec {
  L0: number; L1: number;                 // arrière et avant de la caisse
  top: Pts; belt: Pts; width: Pts; floor: Pts;   // toit et capot dans l'axe, ceinture de caisse, demi-largeur, dessous de caisse
  crown: number; tumble: number; taper: Pts;     // bombé du toit, inclinaison des vitres latérales, resserrement du pavillon
  wheelX: [number, number]; wheelR: number; wheelW: number; track: number;
  cowl: number; header: number; rwTop: number; rwBase: number;   // pare-brise (bas, haut) et lunette (haut, bas)
  xB: number; xD1: number; xC: number; dloRear: number; dloSlant: number;   // montants et limites des vitres latérales
  suv: boolean;
}
const SUV: Spec = {
  L0: -2.28, L1: 2.28, suv: true,
  top: [[-2.28, 1.0], [-2.25, 1.06], [-2.17, 1.1], [-1.74, 1.4], [-1.62, 1.47], [-1.0, 1.575], [-0.35, 1.6], [0.05, 1.575], [0.22, 1.52], [1.1, 1.04], [1.2, 1.015], [1.75, 0.95], [2.05, 0.86], [2.2, 0.74], [2.28, 0.62]],
  belt: [[-2.28, 0.98], [-2.1, 1.07], [-1.5, 1.08], [-0.3, 1.03], [0.9, 0.985], [1.3, 0.96], [1.8, 0.9], [2.1, 0.8], [2.28, 0.62]],
  width: [[-2.28, 0.6], [-2.24, 0.74], [-2.12, 0.86], [-1.8, 0.925], [-1.0, 0.94], [0.8, 0.94], [1.5, 0.94], [1.9, 0.9], [2.12, 0.8], [2.24, 0.66], [2.28, 0.54]],
  floor: [[-2.28, 0.44], [-2.2, 0.34], [-1.95, 0.25], [-1.6, 0.2], [1.6, 0.2], [1.95, 0.21], [2.2, 0.27], [2.28, 0.36]],
  crown: 0.07, tumble: 0.3, taper: [[-2.28, 0.1], [-1.6, 0.07], [-0.6, 0.0], [2.28, 0.0]],
  wheelX: [1.37, -1.37], wheelR: 0.36, wheelW: 0.25, track: 0.785,
  cowl: 1.1, header: 0.22, rwTop: -1.62, rwBase: -2.15, xB: -0.12, xD1: 0.98, xC: -1.12, dloRear: -1.72, dloSlant: -0.75,
};
const MINI: Spec = {
  L0: -2.04, L1: 2.04, suv: false,
  top: [[-2.04, 0.93], [-2.02, 0.98], [-1.95, 1.02], [-1.42, 1.385], [-1.28, 1.44], [-0.8, 1.48], [-0.3, 1.49], [0.15, 1.465], [0.3, 1.42], [1.06, 0.97], [1.15, 0.945], [1.6, 0.875], [1.85, 0.79], [1.98, 0.68], [2.04, 0.57]],
  belt: [[-2.04, 0.92], [-1.9, 0.99], [-1.2, 0.99], [0, 0.95], [0.9, 0.915], [1.3, 0.875], [1.7, 0.8], [1.93, 0.7], [2.04, 0.57]],
  width: [[-2.04, 0.58], [-2.0, 0.7], [-1.88, 0.8], [-1.55, 0.855], [-0.8, 0.865], [0.8, 0.865], [1.4, 0.85], [1.72, 0.79], [1.92, 0.69], [2.01, 0.58], [2.04, 0.48]],
  floor: [[-2.04, 0.4], [-1.97, 0.31], [-1.75, 0.22], [-1.45, 0.17], [1.45, 0.17], [1.75, 0.19], [1.97, 0.25], [2.04, 0.33]],
  crown: 0.06, tumble: 0.33, taper: [[-2.04, 0.07], [-1.5, 0.05], [-0.6, 0.0], [2.04, 0.0]],
  wheelX: [1.29, -1.29], wheelR: 0.305, wheelW: 0.2, track: 0.735,
  cowl: 1.06, header: 0.3, rwTop: -1.3, rwBase: -1.94, xB: -0.1, xD1: 0.92, xC: -1.0, dloRear: -1.42, dloSlant: -0.6,
};
const SPECS = [SUV, MINI];

// ---------- Peau de la caisse ----------
const ROWS = 13;                                   // points d'une demi-section, du dessous de caisse à l'axe du toit
const SIDE_A = [0, 0.3, 0.58, 0.82, 1], TOP_F = [0.9, 0.68, 0.38, 0];
const R_BELT = 5, R_LEDGE = 6, R_RAIL = 8, R_MID = 7;         // rangs de la ceinture, du pied de vitre et du bord de toit
interface Sec { yt: number; belt: number; yr: number; zr: number; yb0: number; yb: number; w: number; ys: Float32Array; zs: Float32Array }
interface Shape { sec(x: number): Sec; archR: number }
function shape(sp: Spec): Shape {
  const top = curve(sp.top), belt = curve(sp.belt), width = curve(sp.width), floor = curve(sp.floor), taper = curve(sp.taper), archR = sp.wheelR + 0.058;
  const side = (x: number, y: number): number => {
    const yb0 = floor(x), b = belt(x), s = clamp((y - yb0) / (b - yb0));
    let z = width(x) * (1 - 0.075 * (1 - s) ** 2 - 0.022 * sstep(0.72, 1, s)) + 0.014 * Math.max(0, 1 - Math.abs(s - 0.58) / 0.24);   // nervure de flanc
    for (const xw of sp.wheelX) { const d = Math.hypot(x - xw, y - sp.wheelR) - archR; if (d > -0.03 && d < 0.25) z += 0.016 * Math.exp(-((d / 0.075) ** 2)); }   // lèvre de passage de roue
    return z;
  };
  const sec = (x: number): Sec => {
    const yt = top(x), b = belt(x), w = width(x), yb0 = floor(x); let yb = yb0;
    for (const xw of sp.wheelX) { const dx = x - xw; if (Math.abs(dx) < archR) yb = Math.max(yb, sp.wheelR + Math.sqrt(archR * archR - dx * dx)); }
    yb = Math.min(yb, b - 0.05);
    const yr = Math.max(b, yt - sp.crown), gh = yr - b, led = Math.min(0.03, gh * 0.4), zb = side(x, b);
    const zr = zb - led - sp.tumble * gh - taper(x) * sstep(0, 0.3, gh);
    const ys = new Float32Array(ROWS), zs = new Float32Array(ROWS);
    ys[0] = yb; zs[0] = Math.max(0, side(x, yb) - 0.07);
    SIDE_A.forEach((a, k) => { const y = yb + (b - yb) * a; ys[1 + k] = y; zs[1 + k] = side(x, y); });
    ys[R_LEDGE] = b + Math.min(0.012, gh * 0.3); zs[R_LEDGE] = zb - led;
    ys[R_MID] = b + gh * 0.5; zs[R_MID] = (zb - led + zr) / 2;
    ys[R_RAIL] = yr; zs[R_RAIL] = zr;
    TOP_F.forEach((f, k) => { ys[R_RAIL + 1 + k] = yt - (yt - yr) * f ** 2.4; zs[R_RAIL + 1 + k] = zr * f; });
    return { yt, belt: b, yr, zr, yb0, yb, w, ys, zs };
  };
  return { sec, archR };
}

// Abscisses des sections : serrées autour des passages de roue (l'arche est découpée dans le bas de caisse), aux extrémités et aux plis.
function stations(sp: Spec, archR: number): number[] {
  const must: number[] = [sp.L0, sp.L1];
  for (const d of [0.03, 0.09, 0.22]) must.push(sp.L0 + d, sp.L1 - d);
  for (const xw of sp.wheelX) { for (let k = 0; k <= 10; k++) must.push(xw + archR * Math.cos(k * Math.PI / 10)); must.push(xw - archR - 0.012, xw + archR + 0.012); }
  must.push(sp.cowl - 0.03, sp.cowl + 0.03, sp.header, sp.rwTop, sp.rwBase);
  const xs = must.slice();
  for (let x = sp.L0 + 0.3; x < sp.L1 - 0.3; x += 0.3) if (must.every(m => Math.abs(m - x) > 0.15)) xs.push(x);
  xs.sort((a, b) => a - b);
  return xs.filter((x, i) => i === 0 || x - xs[i - 1] > 0.008);
}

// `lim` : anneaux qui bornent les bandes vitrées (bas et haut de lunette, haut et bas de pare-brise).
interface Loft { us: number[]; vs: number[]; ringX: number[]; Y: Float32Array[]; Z: Float32Array[]; F: Sec[]; lim: { rb: number; rt: number; hd: number; cw: number } }
// Texture : la palette de l'habitacle occupe les PAL_H rangées du bas, la peau va de la rangée V0 au bord haut. L'axe de la voiture
// (milieu du toit, du capot, des vitres) tombe ainsi sur le bord de la texture, où le filtrage est borné : rien d'étranger ne peut
// baver sur la ligne médiane. Les rangées entre la palette et la peau répètent le dessous de caisse.
const TW = 768, TH = 384, PAL_H = 32, V0 = 40;
const vTex = (v: number) => (V0 + v * (TH - V0)) / TH;
function loft(sp: Spec, sh: Shape): Loft {
  const xs = stations(sp, sh.archR), secs = xs.map(sh.sec);
  // Anneaux : les sections, plus un anneau refermé sur l'axe à chaque bout (faces avant et arrière).
  const ringX = [sp.L0, ...xs, sp.L1], n = ringX.length, Y: Float32Array[] = [], Z: Float32Array[] = [], F: Sec[] = [];
  for (let i = 0; i < n; i++) { const s = secs[clamp(i - 1, 0, xs.length - 1)]; F.push(s); Y.push(s.ys); Z.push(i === 0 || i === n - 1 ? new Float32Array(ROWS) : s.zs); }
  // Coordonnées de texture proportionnelles aux longueurs réelles, pour une finesse de peinture à peu près constante.
  const us = [0], vs = [0];
  for (let i = 1; i < n; i++) { let d = 0; for (let j = 0; j < ROWS; j++) d += Math.hypot(ringX[i] - ringX[i - 1], Y[i][j] - Y[i - 1][j], Z[i][j] - Z[i - 1][j]); us.push(us[i - 1] + d / ROWS + 0.004); }
  for (let j = 1; j < ROWS; j++) { let d = 0; for (let i = 1; i < n - 1; i++) d += Math.hypot(Y[i][j] - Y[i][j - 1], Z[i][j] - Z[i][j - 1]); vs.push(vs[j - 1] + d / (n - 2) + 0.004); }
  for (let i = 0; i < n; i++) us[i] /= us[n - 1]; for (let j = 0; j < ROWS; j++) vs[j] /= vs[ROWS - 1];
  const snap = (x: number) => ringX.reduce((b, r) => Math.abs(r - x) < Math.abs(b - x) ? r : b, ringX[1]);
  return { us, vs, ringX, Y, Z, F, lim: { rb: snap(sp.rwBase), rt: snap(sp.rwTop), hd: snap(sp.header), cw: snap(sp.cowl - 0.03) } };
}
// Maillage de la peau à partir d'anneaux et de rangs choisis dans la grille (tous : version proche ; une partie : version lointaine).
// `band` : triangles des bandes vitrées (vitres latérales, pare-brise, lunette, montants compris), les seuls où la texture est percée ;
// `rest` : tous les autres (limités à l'intervalle `clip` en x s'il est donné). Les bornes sont des anneaux communs aux deux versions.
function skin(sp: Spec, lf: Loft, rings: number[], rows: number[], clip?: [number, number]): { geo: THREE.BufferGeometry; band: number[]; rest: number[] } {
  const R = rows.length, full = R * 2 - 1, pos: number[] = [], uv: number[] = [], band: number[] = [], rest: number[] = [], E = 1e-4, { rb, rt, hd, cw } = lf.lim;
  for (const i of rings) for (let k = 0; k < full; k++) { const j = rows[k < R ? k : full - 1 - k], sgn = k < R ? 1 : -1; pos.push(lf.ringX[i], lf.Y[i][j], lf.Z[i][j] * sgn); uv.push(lf.us[i], vTex(lf.vs[j])); }
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < full - 1; k++) {
    const a = i * full + k, b = a + 1, c = a + full, d = c + 1, j = rows[Math.min(k, full - 2 - k)], x0 = lf.ringX[rings[i]], x1 = lf.ringX[rings[i + 1]];
    const glazed = j >= R_RAIL ? (x0 > hd - E && x1 < cw + E) || (x0 > rb - E && x1 < rt + E) : j >= R_LEDGE && x0 > rb - E && x1 < cw + E;
    if (glazed) band.push(a, c, b, b, c, d); else if (!clip || (x1 > clip[0] && x0 < clip[1])) rest.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex([...rest, ...band]); geo.computeVertexNormals();
  return { geo, band, rest };
}
// Garniture : l'envers du bas de caisse et du toit autour de l'habitacle, en maillage allégé et retourné. La caisse reste ainsi à
// simple face (les faces arrière ne sont plus dessinées), et on ne voit pas le sol à travers la voiture en regardant par une vitre.
function liner(sp: Spec, lf: Loft, rings: number[]): THREE.BufferGeometry {
  const sk = skin(sp, lf, rings, [0, R_BELT, R_LEDGE, R_RAIL, ROWS - 1], [lf.lim.rb - 0.45, lf.lim.cw + 0.5]), idx = sk.rest, g = new THREE.BufferGeometry();
  for (let t = 0; t < idx.length; t += 3) { const v = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = v; }
  g.setAttribute('position', sk.geo.attributes.position); g.setAttribute('uv', sk.geo.attributes.uv); g.setIndex(idx); g.computeVertexNormals();
  return pal(g, PAL.dark);
}
const FAR_ROWS = [0, 1, 3, 5, 6, 8, 9, 10, 12];
// Anneaux gardés de loin : les bouts, quatre points par passage de roue, les plis du pavillon, et un anneau tous les 60 cm ailleurs.
function farRings(sp: Spec, lf: Loft, archR: number): number[] {
  const n = lf.ringX.length, keep = new Set<number>([0, 1, 2, n - 3, n - 2, n - 1]);
  const near = (x: number) => { let b = 1; for (let i = 1; i < n - 1; i++) if (Math.abs(lf.ringX[i] - x) < Math.abs(lf.ringX[b] - x)) b = i; keep.add(b); };
  for (const xw of sp.wheelX) for (const c of [-1.035, -1, -0.5, 0, 0.5, 1, 1.035]) near(xw + archR * c);
  for (const x of [sp.cowl + 0.03, lf.lim.cw, lf.lim.hd, lf.lim.rt, lf.lim.rb, 0, sp.xB - 0.6]) near(x);
  return [...keep].sort((a, b) => a - b);
}

// ---------- Peinture de la caisse, point par point ----------
const hyp = (a: number, b: number) => Math.sqrt(a * a + b * b);   // Math.hypot est lent, et cette peinture passe sur un million de points
const AA = 0.0075;           // un point de texture ≈ 7 mm sur la caisse
const cov = (d: number) => clamp(0.5 + d / AA);  // d > 0 à l'intérieur de la forme
const line = (d: number, w = 0.0045) => clamp(1.2 - Math.abs(d) / w);
// Rectangle arrondi : distance positive à l'intérieur.
function rbox(px: number, py: number, cx: number, cy: number, hx: number, hy: number, r: number, rot = 0): number {
  let x = px - cx, y = py - cy;
  if (rot) { const c = Math.cos(rot), s = Math.sin(rot), t = x * c + y * s; y = -x * s + y * c; x = t; }
  const qx = Math.abs(x) - hx + r, qy = Math.abs(y) - hy + r;
  return r - hyp(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
}
// Intersection de demi-plans à coins arrondis (distances positives à l'intérieur).
function inter(r: number, a: number, b: number, c: number, d = 9): number {
  const m = Math.min(a, b, c, d); if (m <= 0 || m >= r) return m;
  const pa = Math.max(r - a, 0), pb = Math.max(r - b, 0), pc = Math.max(r - c, 0), pd = Math.max(r - d, 0);
  return r - Math.sqrt(pa * pa + pb * pb + pc * pc + pd * pd);
}

// Matière courante d'un point : couleur (sRGB 0–1), part de peinture teintée, vitre, rugosité, métal, lumière émise.
// La couleur (r, g, b) est celle des parties non peintes, déjà pondérée par leur part : la texture se filtre alors sans liseré clair.
const M = { r: 0, g: 0, b: 0, paint: 1, glass: 0, rough: 0.3, metal: 0.3, emis: 0 };
function put(a: number, hex: number, rough: number, metal = 0, paint = 0, glass = 0, emis = 0): void {
  if (a <= 0) return; const k = Math.min(1, a), q = 1 - k, c = k * (1 - paint);
  M.r = M.r * q + ((hex >> 16) & 255) / 255 * c; M.g = M.g * q + ((hex >> 8) & 255) / 255 * c; M.b = M.b * q + (hex & 255) / 255 * c;
  M.paint = M.paint * q + paint * k; M.glass = M.glass * q + glass * k; M.rough = M.rough * q + rough * k; M.metal = M.metal * q + metal * k; M.emis = M.emis * q + emis * k;
}
const BLACK = 0x0b0c0e, PLASTIC = 0x1d1e21, RUBBER = 0x101113, GLASS = 0x060809, JOINT = 0x0d0d0f, RED = 0xa50f16;
const PAINT_R = 0.42, PAINT_M = 0.12, COS_D3 = Math.cos(0.9), SIN_D3 = Math.sin(0.9);   // D3 : angle où le joint de porte arrière quitte l'arche de roue

// Plaque d'immatriculation : fond blanc, bandes bleues aux deux bouts, caractères factices (symétriques, illisibles : aucune vraie immatriculation).
const GLYPHS = [0x77, 0x5d, 0x6b, 0x3e, 0x7a, 0x5f, 0x2f];
function plate(z: number, y: number, cy: number): void {
  const d = rbox(z, y, 0, cy, 0.262, 0.057, 0.012); if (d < -AA) return;
  put(cov(d), 0x16171a, 0.5); put(cov(d - 0.006), 0xeeeeea, 0.42);
  if (z > 0.216) put(cov(d - 0.006), 0x1c3f9c, 0.42);
  else if (z > 0.014 && z < 0.2) {
    const cell = Math.floor((z - 0.014) / 0.047), a = (z - 0.014) / 0.047 - cell - 0.5, b = (y - cy) / 0.036; if (cell === 1) { if (Math.abs(b) < 0.14 && Math.abs(a) < 0.2) put(1, 0x15161a, 0.5); return; }
    const g = GLYPHS[cell % GLYPHS.length], ax = Math.abs(a), ab = Math.abs(b); let on = false;
    if (ab < 1 && ax < 0.34) {
      if (ax > 0.2) on = !!(g & (b > 0 ? (a < 0 ? 1 : 2) : (a < 0 ? 4 : 8)));
      if (ab > 0.78) on ||= !!(g & (b > 0 ? 16 : 32)); if (ab < 0.13) on ||= !!(g & 64);
    }
    if (on) put(1, 0x15161a, 0.5);
  }
}

interface Field { yt: number; belt: number; yr: number; zr: number; yb0: number }
interface Texel { x: number; y: number; z: number; r: number; cap: number; s: Field }
function paint(sp: Spec, sh: Shape, t: Texel): void {
  const { x, y, z, r, s } = t, suv = sp.suv, front = sp.L1 - x, rear = x - sp.L0, R = sp.wheelR, Ra = sh.archR;
  // Peinture : un peu plus sombre vers le bas de caisse (salissure, occlusion)
  const shade = 0.8 + 0.2 * sstep(s.yb0, s.yb0 + 0.3, y);
  M.r = M.g = M.b = 0; M.paint = 1; M.glass = 0; M.rough = PAINT_R + 0.25 * (1 - sstep(s.yb0, s.yb0 + 0.2, y)); M.metal = PAINT_M; M.emis = 0;
  const top = r >= R_RAIL, gh = s.yr - s.belt;

  // --- Flancs ---
  if (r <= R_LEDGE + 0.5 && t.cap === 0) {
    // Les tests de proximité (G) évitent de calculer un trait là où il ne couvre rien : cette fonction passe sur chaque point de la texture.
    const xw0 = sp.wheelX[0], xw1 = sp.wheelX[1], rr = Ra + 0.045, xD3 = xw1 + rr * COS_D3, yk = R + rr * SIN_D3, G = 0.012;
    const nearArch = Math.min(Math.abs(x - xw0), Math.abs(x - xw1)) < Ra + 0.05, arch = nearArch ? Math.min(hyp(x - xw0, y - R), hyp(x - xw1, y - R)) - Ra : 9;
    if (y > s.yb0 + 0.1 && y < s.belt + 0.02) {
      const d1 = x - sp.xD1 + (y - 0.6) * 0.06, d2 = x - sp.xB;
      if (d1 > -G && d1 < G) put(line(d1), JOINT, 0.6); if (d2 > -G && d2 < G) put(line(d2), JOINT, 0.6);
      if (x > xw1 && x < xD3 + G) put(line(y >= yk ? x - xD3 + (y - yk) * 0.12 : hyp(x - xw1, y - R) - rr), JOINT, 0.6);
    }
    if (x < sp.xD1 && x > xD3 && Math.abs(y - s.yb0 - 0.1) < G) put(line(y - s.yb0 - 0.1), JOINT, 0.6);
    // Poignées
    if (Math.abs(y - s.belt + 0.105) < 0.05) for (let k = 0; k < 2; k++) {
      const hx = k ? xD3 + 0.2 : sp.xB + 0.17; if (Math.abs(x - hx) > 0.1) continue;
      const d = rbox(x, y, hx, s.belt - 0.1, 0.085, 0.017, 0.015);
      if (suv) { put(line(d, 0.004), JOINT, 0.5); } else { put(cov(rbox(x, y, hx, s.belt - 0.112, 0.08, 0.022, 0.02)), 0x08080a, 0.7); put(cov(d), 0, PAINT_R, PAINT_M, 1); }
    }
    if (suv) { if (y < s.yb0 + 0.1) put(cov(s.yb0 + 0.085 - y), PLASTIC, 0.72); if (nearArch) put(cov(0.034 - arch), PLASTIC, 0.72); }
    else {
      if (nearArch) put(cov(0.014 - arch), JOINT, 0.6);
      if (Math.abs(y - 0.52) < 0.03 && x < sp.wheelX[0] - Ra - 0.06 && x > xw1 + Ra + 0.06) put(cov(rbox(x, y, 0, 0.52, 3, 0.02, 0.012)), PLASTIC, 0.7);     // baguette de protection
      if (y < s.yb0 + 0.05) put(cov(s.yb0 + 0.03 - y), PLASTIC, 0.72);
    }
    // Clignotant latéral sur l'aile
    if (Math.abs(x - sp.wheelX[0] + 0.02) < 0.06) put(cov(rbox(x, y, sp.wheelX[0] - 0.02, s.belt - (suv ? 0.2 : 0.13), 0.045, 0.012, 0.01)), suv ? 0x2a2c30 : 0xd9882a, 0.25);
  }
  // Pied de vitre : joint noir
  if (r > R_BELT + 0.15 && r < R_RAIL && gh > 0.08) put(cov(s.belt + 0.036 - y), RUBBER, 0.9);   // borné en hauteur, pas en rang : bord droit

  // --- Vitres latérales ---
  if (r > R_BELT + 0.4 && r < R_RAIL + 0.4 && t.cap === 0 && gh > 0.05) {
    const d = inter(0.045, y - s.belt - 0.03, s.yr - 0.045 - y, x - (sp.dloRear + sp.dloSlant * (y - s.belt)), sp.cowl - 0.1 - x);
    if (d > -AA) {
      put(cov(d), BLACK, 0.9);
      const pil = Math.min(Math.abs(x - sp.xB) - 0.05, Math.abs(x - sp.xC - (y - s.belt) * 0.1) - 0.028);
      put(cov(Math.min(d - 0.02, pil)), GLASS, 0.05, 0, 0, 1);
    }
  }
  // --- Pare-brise, lunette, toit ---
  if (top && t.cap === 0) {
    const e = s.zr - z;
    if (x > sp.header - 0.1 && x < sp.cowl + 0.12) {
      const d = inter(0.06, e - 0.055, sp.cowl - 0.02 - x, x - sp.header - 0.035);
      put(cov(Math.min(e - 0.03, sp.cowl + 0.055 - x, x - sp.cowl + 0.03)), PLASTIC, 0.75);        // grille d'auvent au pied du pare-brise
      put(cov(d), BLACK, 0.9); put(cov(Math.min(d - 0.028, sp.cowl - 0.075 - x)), GLASS, 0.05, 0, 0, 1);
    }
    if (x < sp.rwTop + 0.1) {
      const d = inter(0.06, e - 0.06, sp.rwTop - 0.03 - x, x - sp.rwBase - 0.03);
      put(cov(d), BLACK, 0.9); put(cov(d - 0.028), GLASS, 0.05, 0, 0, 1);
      if (x > sp.rwTop - 0.04) put(cov(Math.min(0.3 - z, 0.012 - Math.abs(x - sp.rwTop + 0.012))), RED, 0.3, 0, 0, 0, 0.35);  // troisième feu stop
    }
    if (suv) { if (e > 0.09 && x < sp.header - 0.12 && x > sp.rwTop + 0.15) put(cov(inter(0.08, e - 0.1, sp.header - 0.13 - x, x - sp.rwTop - 0.16)), 0x07080a, 0.06); }   // toit vitré sombre
    else if (x < sp.header - 0.02 && x > sp.rwTop + 0.02) put(line(e - 0.05, 0.007), 0x18191c, 0.7);       // gouttières
    // Capot : joints
    if (x > sp.cowl + 0.07) { const xf = sp.L1 - (suv ? 0.2 : 0.17); if (x < xf && Math.abs(e - 0.045 - (x - sp.cowl) * 0.03) < 0.012) put(line(e - 0.045 - (x - sp.cowl) * 0.03), JOINT, 0.6); if (Math.abs(x - xf) < 0.012 && e > 0.045 + (xf - sp.cowl) * 0.03) put(line(x - xf), JOINT, 0.6); }
  }

  // --- Face avant ---
  if (front < 0.6) {
    if (suv) {
      if (front < 0.3) {
        const di = rbox(z, y, 0, 0.36, 0.52, 0.052, 0.03);
        put(cov(di), PLASTIC, 0.8); put(cov(di - 0.012) * (0.5 + 0.5 * Math.sin(y * 420)) * 0.8, 0x050506, 0.9);
        put(cov(rbox(z, y, 0.74, 0.4, 0.028, 0.085, 0.025, 0.25)), 0x08080a, 0.8);
        put(cov(s.yb0 + 0.05 - y + (front < 0.02 ? 0.02 : 0)), PLASTIC, 0.75);
      }
      // Projecteurs : fins, enveloppants, légèrement remontants
      const rot = 0.12, d = rbox(z, y, 0.635, 0.775, 0.215, 0.036, 0.03, rot);
      if (d > -AA && front < 0.46) {
        put(cov(d), 0x0a0b0d, 0.12);
        const lz = (z - 0.635) * Math.cos(rot) + (y - 0.775) * Math.sin(rot), ly = -(z - 0.635) * Math.sin(rot) + (y - 0.775) * Math.cos(rot);
        put(cov(Math.min(0.006 - Math.abs(ly - 0.016), 0.185 - Math.abs(lz))), 0xf4f6ff, 0.2, 0, 0, 0, 1);
        for (let k = 0; k < 2; k++) { const dc = 0.021 - hyp(lz + (k ? 0.09 : 0.015), ly + 0.008); put(cov(dc), 0x8d949c, 0.15, 0.4); put(cov(dc - 0.007), 0xeef2ff, 0.1, 0, 0, 0, 0.75); }
      }
      if (front < 0.1) plate(z, y, 0.52);
    } else {
      if (front < 0.3) {
        put(cov(rbox(z, y, 0, 0.705, 0.3, 0.022, 0.02)), 0x09090b, 0.5);
        const di = rbox(z, y, 0, 0.345, 0.44, 0.062, 0.045);
        put(cov(di), PLASTIC, 0.8); put(cov(di - 0.012) * (0.5 + 0.5 * Math.sin(y * 380)) * 0.8, 0x050506, 0.9);
        put(cov(rbox(z, y, 0.66, 0.365, 0.085, 0.048, 0.03)), PLASTIC, 0.8); const df = 0.032 - hyp(z - 0.66, y - 0.365); put(cov(df), 0xaeb4bb, 0.2, 0.3, 0, 0, 0.1);
        put(cov(s.yb0 + 0.035 - y), PLASTIC, 0.75);
        if (Math.abs(y - 0.5) < 0.022 && z > 0.3) put(cov(0.02 - Math.abs(y - 0.5)), PLASTIC, 0.7);      // jonc de pare-chocs
      }
      // Projecteurs : grands, clairs, étirés vers l'aile
      const rot = 0.2, d = rbox(z, y, 0.6, 0.705, 0.2, 0.064, 0.058, rot);
      if (d > -AA && front < 0.62) {
        put(cov(d), 0x18191c, 0.3); put(cov(d - 0.007), 0xc4c9d0, 0.25, 0.25, 0, 0, 0.1);
        const lz = (z - 0.6) * Math.cos(rot) + (y - 0.705) * Math.sin(rot), ly = -(z - 0.6) * Math.sin(rot) + (y - 0.705) * Math.cos(rot);
        const dm = 0.042 - hyp(lz + 0.06, ly); put(cov(dm), 0x6a6f77, 0.2, 0.4); put(cov(dm - 0.011), 0xf3f5ff, 0.1, 0, 0, 0, 0.8);
        const dn = 0.027 - hyp(lz - 0.04, ly - 0.004); put(cov(dn), 0x6a6f77, 0.2, 0.4); put(cov(dn - 0.008), 0xe9edf5, 0.1, 0, 0, 0, 0.3);
        put(cov(0.02 - hyp(lz - 0.115, ly - 0.01)), 0xd9801c, 0.2);
      }
      if (front < 0.1) plate(z, y, 0.5);
    }
  }
  // --- Face arrière ---
  if (rear < 0.6) {
    if (suv) {
      const d = rbox(z, y, 0.62, 0.945, 0.3, 0.04, 0.03, -0.06);
      if (rear < 0.44 && d > -0.08) {
        if (d < 0) M.emis = Math.max(M.emis, 0.2 * (1 + d / 0.08) ** 2);      // lueur du feu stop sur la peinture voisine (n'éclaire qu'au freinage)
        if (d > -AA) { put(cov(d), 0x5a090d, 0.15, 0, 0, 0, 0.55); put(cov(Math.min(d - 0.014, 0.012 - Math.abs(y - 0.945 + (z - 0.62) * 0.06))), 0xb4141a, 0.15, 0, 0, 0, 1); if (z < 0.4) put(cov(d - 0.012), 0xd9dadc, 0.15, 0, 0, 0, 0.06); }
      }
      if (rear < 0.2) {
        put(line(rbox(z, y, 0, 0.86, 0.5, 0.3, 0.07), 0.007), JOINT, 0.6);
        put(cov(Math.min(s.yb0 + 0.14 - y, 9)), PLASTIC, 0.75); put(cov(rbox(z, y, 0.66, 0.5, 0.075, 0.012, 0.008)), RED, 0.3);
        if (rear < 0.1) plate(z, y, 0.72);
      }
    } else {
      const d = rbox(z, y, 0.7, 0.9, 0.12, 0.125, 0.06, -0.1);
      if (d > -0.08 && d < 0 && rear < 0.42 && r < R_LEDGE) M.emis = Math.max(M.emis, 0.2 * (1 + d / 0.08) ** 2);
      if (d > -AA && rear < 0.42 && r < R_LEDGE) {
        put(cov(d), 0x4a080b, 0.2); put(cov(d - 0.012), 0x6a0d12, 0.15, 0, 0, 0, 0.6);
        put(cov(Math.min(d - 0.012, 0.045 - hyp(z - 0.69, y - 0.94))), 0xb8181c, 0.15, 0, 0, 0, 1);
        put(cov(Math.min(d - 0.012, 0.85 - y, y - 0.815)), 0xe8e4dc, 0.15, 0, 0, 0, 0.05);
      }
      if (rear < 0.2) {
        put(line(rbox(z, y, 0, 0.78, 0.46, 0.3, 0.06), 0.007), JOINT, 0.6);
        put(cov(rbox(z, y, 0, 0.83, 0.2, 0.016, 0.012)), 0x09090b, 0.5);
        put(cov(s.yb0 + 0.06 - y), PLASTIC, 0.75); put(cov(rbox(z, y, 0.6, 0.42, 0.06, 0.012, 0.008)), RED, 0.3);
        if (Math.abs(y - 0.5) < 0.022 && z > 0.3) put(cov(0.02 - Math.abs(y - 0.5)), PLASTIC, 0.7);
        if (rear < 0.1) plate(z, y, 0.7);
      }
    }
  }
  M.paint *= shade;
}

const to8 = (v: number) => v >= 1 ? 255 : (v * 255 + 0.5) | 0;
function dataTex(data: Uint8Array, color: boolean): THREE.DataTexture {
  const t = new THREE.DataTexture(data, TW, TH, THREE.RGBAFormat); if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// Cases de la palette (bande basse de la texture) : matières unies de l'habitacle et des pièces rapportées.
const PAL = { seat: 0, dash: 1, floor: 2, paint: 3, dark: 4, screen: 5, trim: 6, light: 7 }, PAL_N = 8;
function bake(sp: Spec, sh: Shape, lf: Loft): { col: THREE.DataTexture; aux: THREE.DataTexture } {
  const col = new Uint8Array(TW * TH * 4), aux = new Uint8Array(TW * TH * 4), n = lf.ringX.length;
  const rowJ = new Int32Array(TH), rowF = new Float32Array(TH);
  for (let py = PAL_H, j = 0; py < TH; py++) { const v = clamp((py + 0.5 - V0) / (TH - V0)); while (j < ROWS - 2 && v > lf.vs[j + 1]) j++; rowJ[py] = j; rowF[py] = clamp((v - lf.vs[j]) / (lf.vs[j + 1] - lf.vs[j])); }
  // Ceinture, bord de toit… : interpolés entre sections comme le maillage, pour que les contours peints suivent exactement la peau.
  const f: Field = { yt: 0, belt: 0, yr: 0, zr: 0, yb0: 0 }, t: Texel = { x: 0, y: 0, z: 0, r: 0, cap: 0, s: f };
  for (let px = 0, i = 0; px < TW; px++) {
    const u = (px + 0.5) / TW; while (i < n - 2 && u > lf.us[i + 1]) i++;
    const fu = clamp((u - lf.us[i]) / (lf.us[i + 1] - lf.us[i])), x = lf.ringX[i] + (lf.ringX[i + 1] - lf.ringX[i]) * fu;
    t.x = x; t.cap = i === 0 ? -1 : i === n - 2 ? 1 : 0; const A = lf.F[i], B = lf.F[i + 1];
    f.yt = A.yt + (B.yt - A.yt) * fu; f.belt = A.belt + (B.belt - A.belt) * fu; f.yr = A.yr + (B.yr - A.yr) * fu; f.zr = A.zr + (B.zr - A.zr) * fu; f.yb0 = A.yb0 + (B.yb0 - A.yb0) * fu;
    const Ya = lf.Y[i], Yb = lf.Y[i + 1], Za = lf.Z[i], Zb = lf.Z[i + 1];
    for (let py = PAL_H; py < TH; py++) {
      const j = rowJ[py], fv = rowF[py];
      t.y = (Ya[j] + (Yb[j] - Ya[j]) * fu) * (1 - fv) + (Ya[j + 1] + (Yb[j + 1] - Ya[j + 1]) * fu) * fv;
      t.z = (Za[j] + (Zb[j] - Za[j]) * fu) * (1 - fv) + (Za[j + 1] + (Zb[j + 1] - Za[j + 1]) * fu) * fv;
      t.r = j + fv; paint(sp, sh, t);
      const o = (py * TW + px) * 4;
      col[o] = to8(M.r); col[o + 1] = to8(M.g); col[o + 2] = to8(M.b); col[o + 3] = to8(M.paint);
      aux[o] = to8(M.glass); aux[o + 1] = to8(M.rough); aux[o + 2] = to8(M.metal); aux[o + 3] = to8(M.emis);
    }
  }
  const cells: [number, number, number, number][] = [[sp.suv ? 0x2b2c30 : 0x4a4b50, 0.85, 0, 0], [0x1a1b1e, 0.7, 0, 0], [0x0c0c0e, 0.9, 0, 0], [0xffffff, PAINT_R, PAINT_M, 1], [0x070708, 0.9, 0, 0], [0x05070a, 0.08, 0, 0], [0x121315, 0.5, 0, 0], [sp.suv ? 0x3a3b40 : 0x5c5d62, 0.85, 0, 0]];
  cells.forEach(([hex, rough, metal, pt], c) => {
    for (let py = 0; py < PAL_H; py++) for (let px = c * TW / PAL_N; px < (c + 1) * TW / PAL_N; px++) {
      const o = (py * TW + px) * 4;
      col[o] = pt ? 0 : hex >> 16; col[o + 1] = pt ? 0 : (hex >> 8) & 255; col[o + 2] = pt ? 0 : hex & 255; col[o + 3] = pt * 255; aux[o + 1] = rough * 255; aux[o + 2] = metal * 255;
    }
  });
  return { col: dataTex(col, true), aux: dataTex(aux, false) };
}

// ---------- Habitacle et pièces rapportées (même maillage et même texture que la caisse) ----------
function pal(g: THREE.BufferGeometry, cell: number): THREE.BufferGeometry {
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (cell + 0.5) / PAL_N, PAL_H / 2 / TH); return g;
}
const bx = (cell: number, w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (tilt) g.rotateZ(tilt); return pal(g.translate(x, y, z), cell); };
function cabin(sp: Spec, sh: Shape): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [], fl = sp.suv ? 0.34 : 0.3, xf = sp.cowl - 0.02, xr = sp.rwBase + 0.32, hw = sh.sec(0).w - 0.1, beltF = sh.sec(sp.cowl - 0.3).belt;
  out.push(bx(PAL.floor, xf - xr + 0.5, 0.04, hw * 2, (xf + xr) / 2 + 0.2, fl, 0));
  const nw = sp.track - sp.wheelW / 2 - 0.13, ax = sp.wheelX[0] - sh.archR - 0.02, ar = sp.wheelX[1] + sh.archR + 0.02;        // dessous de caisse, plus étroit entre les roues
  out.push(bx(PAL.dark, ax - ar, 0.03, hw * 2, (ax + ar) / 2, sh.sec(0).yb0 + 0.03, 0), bx(PAL.dark, sp.L1 - 0.2 - ax, 0.03, nw * 2, (sp.L1 - 0.2 + ax) / 2, sh.sec(0).yb0 + 0.06, 0), bx(PAL.dark, ar - sp.L0 - 0.2, 0.03, nw * 2, (ar + sp.L0 + 0.2) / 2, sh.sec(0).yb0 + 0.08, 0));
  // Planche de bord, volant (conduite à gauche : côté −z), écran central pour le SUV
  out.push(bx(PAL.dash, 0.42, 0.3, hw * 2, xf - 0.2, beltF - 0.2, 0), bx(PAL.trim, 0.3, 0.05, hw * 2, xf - 0.1, beltF - 0.03, 0));
  const sw = new THREE.TorusGeometry(0.175, 0.02, 4, 12).rotateY(Math.PI / 2).rotateZ(-0.4).translate(xf - 0.5, beltF - 0.08, -0.37); out.push(pal(sw, PAL.trim));
  out.push(bx(PAL.trim, 0.2, 0.045, 0.045, xf - 0.41, beltF - 0.12, -0.37, -0.4));
  if (sp.suv) out.push(bx(PAL.screen, 0.02, 0.21, 0.34, xf - 0.44, beltF - 0.02, 0, -0.15));
  out.push(bx(PAL.dash, 1.1, 0.16, 0.22, xf - 0.95, fl + 0.14, 0));
  // Sièges avant, banquette et appuie-tête
  const sx = sp.xB + 0.12, sy = fl + 0.2, hb = sp.suv ? 0.62 : 0.58;
  for (const z of [-0.37, 0.37]) out.push(bx(PAL.seat, 0.5, 0.16, 0.48, sx + 0.22, sy, z), bx(PAL.light, 0.13, hb, 0.46, sx - 0.1, sy + hb / 2, z, -0.2), bx(PAL.seat, 0.1, 0.19, 0.26, sx - 0.19, sy + hb + 0.1, z, -0.2));
  const rx = sp.xC + (sp.suv ? 0.12 : 0.15);
  out.push(bx(PAL.seat, 0.48, 0.16, hw * 2 - 0.1, rx + 0.22, sy, 0), bx(PAL.light, 0.13, hb - 0.04, hw * 2 - 0.1, rx - 0.1, sy + hb / 2, 0, -0.24));
  for (const z of [-0.4, 0.4]) out.push(bx(PAL.seat, 0.1, 0.17, 0.25, rx - 0.2, sy + hb + 0.06, z, -0.24));
  out.push(bx(PAL.dash, rx - 0.25 - xr, 0.04, hw * 2, (rx - 0.25 + xr) / 2, sy + hb - 0.1, 0));                 // tablette arrière
  // Coques de passage de roue : demi-cylindres sombres fermés côté habitacle
  for (const xw of sp.wheelX) for (const sg of [1, -1]) {
    const zo = sh.sec(xw).w - 0.05, zi = sp.track - sp.wheelW / 2 - 0.1;
    const c = new THREE.CylinderGeometry(sh.archR, sh.archR, zo - zi, 8, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(xw, sp.wheelR, sg * (zo + zi) / 2);
    out.push(pal(c, PAL.dark));
  }
  // Rétroviseurs : coque peinte sur un pied sombre
  const mx = sp.cowl - 0.42, ms = sh.sec(mx), my = ms.belt + 0.085;
  for (const sg of [1, -1]) {
    const shell = new THREE.SphereGeometry(0.5, 8, 6).scale(0.26, 0.13, 0.21), sp2 = shell.attributes.position;
    for (let i = 0; i < sp2.count; i++) if (sp2.getX(i) < -0.025) sp2.setX(i, -0.025);                       // face du miroir : plane
    shell.computeVertexNormals(); shell.rotateY(sg * -0.2).translate(mx, my, sg * (ms.zs[R_LEDGE] + 0.115));
    out.push(pal(shell, PAL.paint), bx(PAL.dark, 0.07, 0.035, 0.1, mx + 0.02, my - 0.035, sg * (ms.zs[R_LEDGE] + 0.02)));
  }
  if (!sp.suv) out.push(pal(new THREE.CylinderGeometry(0.004, 0.008, 0.22, 4).rotateZ(0.8).translate(sp.rwTop + 0.02, sh.sec(sp.rwTop + 0.12).yt + 0.07, 0), PAL.dark));   // antenne
  return out;
}

// ---------- Roues ----------
// Axe = z, face visible vers +z. Pneu fermé côté intérieur (on voit la roue d'en face sous la caisse), jante tournée, branches à
// arête. De loin : même pneu, même jonc de jante, et un disque à secteurs alternés aux tons des branches et du fond de jante, pour
// que le changement de niveau de détail ne change ni la teinte ni le dessin. Couleurs par sommet ; le métal se déduit de la clarté.
function wheel(sp: Spec, far: boolean): THREE.BufferGeometry {
  const R = sp.wheelR, w = sp.wheelW / 2, rim = R * (sp.suv ? 0.7 : 0.66), ns = sp.suv ? 5 : 6, SEG = far ? 12 : 20, parts: THREE.BufferGeometry[] = [], c = new THREE.Color(), c2 = new THREE.Color();
  const tint = (g: THREE.BufferGeometry, hex: number, hex2 = hex) => { const ng = g.index ? g.toNonIndexed() : g; ng.deleteAttribute('uv'); c.setHex(hex); c2.setHex(hex2); const n = ng.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const q = Math.floor(i / 3) % 2 ? c2 : c; a[i * 3] = q.r; a[i * 3 + 1] = q.g; a[i * 3 + 2] = q.b; } ng.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(ng); };
  const lathe = (pts: Pts) => new THREE.LatheGeometry(pts.map(([r, a]) => new THREE.Vector2(r, a)), SEG).rotateX(Math.PI / 2);
  const metal = sp.suv ? 0x8f949b : 0xc3c7cc, dark = sp.suv ? 0x2c2e33 : 0x9aa0a6, TYRE = 0x131416;
  if (far) {
    tint(lathe([[0.001, -w + 0.06], [R, -w + 0.025], [R, w - 0.03], [rim + 0.004, w - 0.012]]), TYRE);
    tint(lathe([[rim + 0.004, w - 0.012], [rim - 0.022, w - 0.03]]), metal);
    tint(new THREE.CircleGeometry(rim - 0.022, ns * 2).rotateZ(-Math.PI / (2 * ns)).translate(0, 0, w - 0.03), sp.suv ? dark : 0xb4b8be, sp.suv ? 0x4b4e54 : 0x36383c);
    return mergeGeometries(parts)!;
  }
  tint(lathe([[0.001, -w + 0.07], [R - 0.03, -w + 0.004], [R, -w + 0.035], [R, w - 0.035], [R - 0.028, w - 0.004], [rim + 0.004, w - 0.012]]), TYRE);
  tint(lathe([[rim + 0.004, w - 0.012], [rim - 0.014, w - 0.018], [rim - 0.026, w - 0.085]]), metal);
  tint(new THREE.CircleGeometry(rim - 0.026, SEG).translate(0, 0, w - 0.085), 0x1a1b1e); tint(new THREE.CircleGeometry(rim * 0.52, SEG).translate(0, 0, w - 0.075), 0x64676d);   // fond de jante, disque de frein
  const len = rim - 0.02, sw = sp.suv ? 0.075 : 0.05;
  for (let k = 0; k < ns; k++) {
    // Branche : plus large (SUV) ou plus fine (citadine) vers la jante, arête centrale en relief, bout extérieur en retrait
    const g = new THREE.BoxGeometry(len, sw, 0.03, 1, 2, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const out = p.getX(i) > 0, top = p.getZ(i) > 0; p.setX(i, p.getX(i) + len / 2); if (out) p.setY(i, p.getY(i) * (sp.suv ? 1.7 : 0.75));
      if (top) p.setZ(i, p.getZ(i) + (Math.abs(p.getY(i)) < 1e-6 ? 0.012 : 0) - (out ? 0.006 : 0));
    }
    g.translate(0, 0, w - 0.045 + (sp.suv ? 0.012 : 0.004)); g.rotateZ(k / ns * Math.PI * 2); g.computeVertexNormals(); tint(g, sp.suv ? dark : metal);
  }
  tint(new THREE.CylinderGeometry(0.055, 0.07, 0.04, 8).rotateX(Math.PI / 2).translate(0, 0, w - 0.028), sp.suv ? 0x1f2024 : 0xaeb3b9);
  return mergeGeometries(parts)!;
}

// ---------- Matières ----------
// Reflet net par-dessus la matière (vernis de carrosserie, verre). La carte d'environnement de la scène n'a ni sol ni ville : on
// reflète le ciel au-dessus d'une ligne de toits et d'arbres sombre, et une teinte de pavé sous l'horizon. C'est ce contraste
// (ciel clair, ville sombre, sol) qui fait lire le vernis sur les flancs et les vitres, sans aucune passe de rendu en plus.
const COAT = `
vec3 carReflect( vec3 viewDir, vec3 n, float skyK ) {
	vec3 rw = inverseTransformDirection( reflect( - viewDir, n ), viewMatrix );
	vec3 sky = vec3( 0.5 );
	#ifdef USE_ENVMAP
		sky = getIBLRadiance( viewDir, n, 0.03 );
	#endif
	float sl = 0.075 + 0.05 * sin( rw.x * 7.0 + 1.0 ) * sin( rw.z * 5.0 ) + 0.02 * sin( ( rw.x - rw.z ) * 19.0 );
	vec3 c = mix( mix( vec3( 0.5, 0.46, 0.42 ), vec3( 0.12, 0.11, 0.105 ), smoothstep( 0.3, 0.9, - rw.y ) ), vec3( 0.05, 0.052, 0.046 ), smoothstep( - 0.035, 0.0, rw.y ) );
	return mix( c, sky * skyK, smoothstep( sl, sl + 0.03, rw.y ) );
}
float carFresnel( vec3 viewDir, vec3 n, float f0 ) { return f0 + ( 1.0 - f0 ) * pow( 1.0 - saturate( dot( n, viewDir ) ), 5.0 ); }
`;
// Trois variantes d'une même matière opaque. `near` : caisse proche, simple face, aucun pixel rejeté (le tri des surfaces cachées
// du processeur graphique des iPhone reste efficace). `cut` : les seules bandes vitrées, double face (garniture sombre à l'envers),
// percées là où la texture dit « vitre ». `far` : caisse lointaine, vitres opaques au même ton que le verre vu de près ; leur reflet
// se calcule sur la normale réelle de la facette (les normales lissées du maillage allégé penchent vers le ciel et blanchissaient la vitre).
function bodyMaterial(col: THREE.Texture, aux: THREE.Texture, kind: 'near' | 'cut' | 'far'): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: col, roughnessMap: aux, metalnessMap: aux, roughness: 1, metalness: 1, emissive: 0xffffff, side: kind === 'cut' ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: 0.4 });
  if (kind !== 'near') m.defines = { ...m.defines, [kind === 'cut' ? 'CAR_CUT' : 'CAR_FAR']: 1 };
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBrake;\nvarying float vBrake;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBrake = aBrake;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBrake;').replace('void main() {', COAT + 'void main() {')
      // Couleur = parties non peintes + alpha × couleur de l'instance (peinture) ; rouge de la seconde texture = vitre.
      .replace('#include <map_fragment>', `vec4 tx = texture2D( map, vMapUv ); vec4 ax = texture2D( roughnessMap, vMapUv );
	float carGlass = 0.0;
	#ifdef CAR_CUT
		if ( ax.r > 0.5 ) discard;
	#endif
	#ifdef CAR_FAR
		carGlass = step( 0.5, ax.r );
	#endif
	diffuseColor.rgb *= mix( tx.rgb + tx.a * vColor.rgb, vec3( 0.028, 0.03, 0.033 ), carGlass );
	#ifdef CAR_CUT
		if ( ! gl_FrontFacing ) diffuseColor.rgb = vec3( 0.022, 0.023, 0.026 );
	#endif`)
      .replace('#include <color_fragment>', '')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n#ifdef CAR_CUT\nif ( ! gl_FrontFacing ) { roughnessFactor = 0.9; metalnessFactor = 0.0; }\n#endif')
      // La carte d'environnement est claire sous l'horizon : sans correction, les noirs mats tournés vers le bas virent au beige.
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
	#ifdef USE_ENVMAP
		radiance = ( 1.0 - carGlass ) * mix( vec3( 0.16, 0.147, 0.134 ), radiance, smoothstep( - 0.3, 0.25, inverseTransformDirection( reflect( - geometryViewDir, geometryNormal ), viewMatrix ).y ) );
	#endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	float coat = max( tx.a, 0.5 * saturate( 1.0 - roughnessFactor * 2.5 ) );
	#ifdef CAR_CUT
		if ( ! gl_FrontFacing ) coat = 0.0;
	#endif
	vec3 cn = geometryNormal;
	#ifdef CAR_FAR
		cn = mix( cn, normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ), carGlass );
	#endif
	reflectedLight.indirectSpecular += mix( coat, 1.0, carGlass ) * carFresnel( geometryViewDir, cn, mix( 0.09, 0.05, carGlass ) ) * carReflect( geometryViewDir, cn, mix( 2.0, 2.1, carGlass ) );`)
      // Feux : la couleur peinte éclaire d'elle-même. À l'arrière (moitié gauche de la texture) : veilleuse faible, et au freinage
      // un rouge franc sur les parties rouges des feux et sur la peinture qui les borde (lueur) ; les parties blanches ne s'allument pas.
      .replace('#include <emissivemap_fragment>', `float rear = step( vMapUv.x, 0.5 );
	totalEmissiveRadiance = tx.rgb * ax.a * mix( 1.5, 0.14, rear ) + rear * vBrake * ax.a * max( step( 0.5, tx.a ), saturate( ( tx.r - max( tx.g, tx.b ) ) * 4.0 ) ) * vec3( 2.0, 0.012, 0.01 );
	#ifdef CAR_CUT
		if ( ! gl_FrontFacing ) totalEmissiveRadiance = vec3( 0.0 );
	#endif`);
  };
  return m;
}
// Verre teinté : sombre, le reflet (ciel, ligne de toits, sol) s'ajoute en entier ; plus opaque en vue rasante. Il écrit la
// profondeur et se dessine avant les autres objets transparents : ce qui passe devant une voiture (cœurs, fumée, noms, halos) se
// dessine ensuite par-dessus, au lieu d'être repeint par la vitre.
function glassMaterial(col: THREE.Texture, aux: THREE.Texture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: col, roughness: 0.04, metalness: 0, transparent: true, envMapIntensity: 1,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = s => {
    s.uniforms.uAux = { value: aux };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uAux;').replace('void main() {', COAT + 'void main() {')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance = vec3( 0.0 );')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular += carFresnel( geometryViewDir, geometryNormal, 0.05 ) * carReflect( geometryViewDir, geometryNormal, 0.85 );')
      .replace('#include <map_fragment>', 'if ( texture2D( uAux, vMapUv ).r < 0.5 ) discard;\ndiffuseColor.rgb = vec3( 0.008, 0.012, 0.014 );')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nfloat fr = pow( 1.0 - saturate( dot( normalize( vViewPosition ), normal ) ), 3.0 );\ngl_FragColor.a = mix( 0.72, 0.98, fr );');
  };
  return m;
}
const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.1 });
wheelMat.onBeforeCompile = s => {
  s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', 'float lum = dot( vColor.rgb, vec3( 0.33 ) );\nfloat metalnessFactor = smoothstep( 0.02, 0.12, lum ) * 0.9;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( 0.85, 0.32, smoothstep( 0.01, 0.12, dot( vColor.rgb, vec3( 0.33 ) ) ) );');
};

// Ombre de contact sous la voiture : rectangle arrondi aux bords fondus (calculé point par point : le flou de canevas n'existe pas partout).
function shadowTex(): THREE.DataTexture {
  const W = 64, H = 32, d = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, a = sstep(-0.02, 0.2, rbox((x + 0.5) / W, (y + 0.5) / H * 0.5, 0.5, 0.25, 0.47, 0.22, 0.12)); d[o] = 14; d[o + 1] = 10; d[o + 2] = 22; d[o + 3] = a * 255; }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

// ---------- Flotte ----------
export interface Fleet {
  /** Pose de la voiture i. `spin` : angle cumulé des roues ; `brake` : 0 ou 1 (feux stop). */
  set(i: number, x: number, y: number, h: number, roll: number, pitch: number, steer: number, spin: number, brake: number): void;
  /** Voiture automatique : braquage, rotation des roues et feux stop déduits du mouvement. */
  auto(i: number, x: number, y: number, h: number, v: number, dt: number): void;
  /** Écrit les instances visibles (dans le champ de la caméra, ou près du point suivi pour l'ombre portée). */
  commit(camera: THREE.Camera, fx: number, fy: number): void;
  wheelR(i: number): number;
}
// Par modèle, deux niveaux de détail. Proche : caisse avec habitacle, bandes vitrées percées et vitres transparentes, roues à
// branches, ombre portée. Lointain : peau allégée aux vitres opaques, roues simples, pas d'ombre portée. Le passage se fait avec
// une marge (vers le lointain au-delà de LOD_OUT, retour en deçà de LOD_IN) : une voiture qui roule à la limite ne clignote pas.
const LOD_IN = 35, LOD_OUT = 41;
interface Level { body: THREE.InstancedMesh; frame: THREE.InstancedMesh | null; glass: THREE.InstancedMesh | null; wheels: THREE.InstancedMesh; brake: THREE.InstancedBufferAttribute; n: number }
export function buildFleet(scene: THREE.Scene, list: { model: number; color: number }[]): Fleet {
  const n = list.length, counts = SPECS.map((_, m) => list.filter(c => c.model === m).length), white = new THREE.Color(1, 1, 1);
  const gfx: Level[][] = SPECS.map((sp, m) => {
    const sh = shape(sp), lf = loft(sp, sh), tex = bake(sp, sh, lf), cnt = Math.max(1, counts[m]), all = (k: number) => Array.from({ length: k }, (_, i) => i), coarse = farRings(sp, lf, sh.archR);
    return [false, true].map(far => {
      const sk = far ? skin(sp, lf, coarse, FAR_ROWS) : skin(sp, lf, all(lf.ringX.length), all(ROWS));
      const sub = (index: number[]) => { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, sk.geo.attributes[k]); g.setIndex(index); return g; };
      const geo = far ? sk.geo : mergeGeometries([sub(sk.rest), liner(sp, lf, coarse), ...cabin(sp, sh)])!;
      const brake = new THREE.InstancedBufferAttribute(new Float32Array(cnt), 1); brake.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aBrake', brake);
      const body = new THREE.InstancedMesh(geo, bodyMaterial(tex.col, tex.aux, far ? 'far' : 'near'), cnt), wheels = new THREE.InstancedMesh(wheel(sp, far), wheelMat, cnt * 4);
      body.castShadow = !far; body.setColorAt(0, white);
      let frame: THREE.InstancedMesh | null = null, glass: THREE.InstancedMesh | null = null;
      if (!far) {
        // Bandes vitrées : un seul maillage pour les montants (opaques, percés) et pour le verre ; positions, couleurs et feux partagés avec la caisse.
        const gg = sub(sk.band); gg.setAttribute('aBrake', brake);
        frame = new THREE.InstancedMesh(gg, bodyMaterial(tex.col, tex.aux, 'cut'), cnt); glass = new THREE.InstancedMesh(gg, glassMaterial(tex.col, tex.aux), cnt);
        frame.instanceMatrix = glass.instanceMatrix = body.instanceMatrix; frame.instanceColor = body.instanceColor; glass.renderOrder = -0.5;
      }
      for (const o of [body, frame, glass, wheels]) if (o) { o.frustumCulled = false; o.count = 0; scene.add(o); }
      return { body, frame, glass, wheels, brake, n: 0 };
    });
  });
  // Ombre de contact : après les silhouettes lointaines (ordre −1), avant les vitres et tous les autres objets transparents.
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: 0.8 }), n);
  shadow.frustumCulled = false; shadow.count = 0; shadow.renderOrder = -0.8; scene.add(shadow);
  // État par voiture
  const S = list.map(c => ({ x: 0, y: 0, h: 0, roll: 0, pitch: 0, steer: 0, spin: 0, brake: 0, model: c.model, color: new THREE.Color(c.color), ph: NaN, pv: 0, hold: 0, far: false }));
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), sphere = new THREE.Sphere(new THREE.Vector3(), 3);
  const mc = new THREE.Matrix4(), mw = new THREE.Matrix4(), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), sc = new THREE.Vector3();
  return {
    set(i, x, y, h, roll, pitch, steer, spin, brake) { const s = S[i]; s.x = x; s.y = y; s.h = h; s.roll = roll; s.pitch = pitch; s.steer = steer; s.spin = spin; s.brake = brake; },
    auto(i, x, y, h, v, dt) {
      const s = S[i], sp = SPECS[s.model]; let dh = Number.isNaN(s.ph) ? 0 : h - s.ph; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      const steer = v > 0.3 && Math.abs(dh) < 0.2 ? clamp(Math.atan(2.6 * dh / (v * dt)), -0.6, 0.6) : 0, kk = Math.min(1, dt * 6);
      s.steer += (steer - s.steer) * kk; s.spin -= v * dt / sp.wheelR;
      if ((v - s.pv) / dt < -2.5 || v < 0.15) s.hold = 0.25; else s.hold -= dt;      // feux stop : au freinage et à l'arrêt
      s.brake = s.hold > 0 ? 1 : 0; s.ph = h; s.pv = v; s.x = x; s.y = y; s.h = h;
    },
    commit(camera, fx, fy) {
      pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
      for (const m of gfx) for (const l of m) l.n = 0; let ns = 0; const cp = camera.position;
      for (let i = 0; i < n; i++) {
        const s = S[i]; sphere.center.set(s.x, 0.8, -s.y);
        if (!frustum.intersectsSphere(sphere) && Math.hypot(s.x - fx, s.y - fy) > 30) continue;
        const dc = Math.hypot(s.x - cp.x, s.y + cp.z, cp.y); if (s.far ? dc < LOD_IN : dc > LOD_OUT) s.far = !s.far;
        const sp = SPECS[s.model], g = gfx[s.model][s.far ? 1 : 0], j = g.n++;
        q.setFromEuler(e.set(0, s.h, 0)); p.set(s.x, 0, -s.y); mc.compose(p, q, one);
        mt.compose(p.set(0, 0.03, 0), q.identity(), sc.set(sp.L1 - sp.L0 + 0.75, 1, 2.75)); shadow.setMatrixAt(ns++, mw.multiplyMatrices(mc, mt));
        // Roues : sur le sol, sans le roulis de la caisse ; les roues gauches sont retournées. Braquage affiché un peu réduit, pour que le pneu reste dans l'aile.
        for (let w = 0; w < 4; w++) {
          const frontW = w < 2, left = w % 2 === 1;
          q.setFromEuler(e.set(0, (frontW ? clamp(s.steer * 0.75, -0.48, 0.48) : 0) + (left ? Math.PI : 0), left ? -s.spin : s.spin, 'YXZ'));
          mt.compose(p.set(sp.wheelX[frontW ? 0 : 1], sp.wheelR, left ? -sp.track : sp.track), q, one); g.wheels.setMatrixAt(j * 4 + w, mw.multiplyMatrices(mc, mt));
        }
        q.setFromEuler(e.set(s.roll, 0, s.pitch, 'XYZ')); mt.compose(p.set(0, 0, 0), q, one); mw.multiplyMatrices(mc, mt);
        g.body.setMatrixAt(j, mw); g.body.setColorAt(j, s.color); g.brake.setX(j, s.brake);
      }
      for (const m of gfx) for (const g of m) {
        g.body.count = g.n; g.wheels.count = g.n * 4; if (g.frame && g.glass) g.frame.count = g.glass.count = g.n;
        if (g.n) { g.body.instanceMatrix.needsUpdate = g.wheels.instanceMatrix.needsUpdate = true; g.body.instanceColor!.needsUpdate = true; g.brake.needsUpdate = true; }
      }
      shadow.count = ns; shadow.instanceMatrix.needsUpdate = true;
    },
    wheelR: i => SPECS[S[i].model].wheelR,
  };
}
