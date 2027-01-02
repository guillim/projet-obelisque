// Images des effets (T1434), calculées au chargement : 8 × 8 cases de 96 points, une seule texture (3,1 Mio avec ses réductions). R : forme, V : relief (éclairage des
// volutes, creux des impacts), B : matière claire ou sombre, A : inutilisé (1). Cases nommées ci-dessous.
import * as THREE from 'three';
import { suite } from './lumiere';

/** Rang de la première case de chaque image, et nombre de variantes. */
export const CASE = { volute: 0, flamme: 4, etoile: 8, etincelle: 12, eclat: 13, anneau: 15, sang: 16, flaque: 24, trou: 28, brulure: 32, gouttes: 36, halo: 40, gerbe: 41, filet: 45 } as const;
export const COTE = 8;
function atlasEffets(): THREE.DataTexture {
  const c = 96, t = c * COTE, d = new Uint8Array(t * t * 4), al = suite(77);
  const bruit2 = (gr: number) => { const g = new Float32Array(33 * 33).map(() => al()); return (x: number, y: number) => { const u = ((x * gr) % 32 + 32) % 32, v = ((y * gr) % 32 + 32) % 32, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b); return (g[j * 33 + i] * (1 - s) + g[j * 33 + i + 1] * s) * (1 - w) + (g[j * 33 + 33 + i] * (1 - s) + g[j * 33 + 34 + i] * s) * w; }; };
  const n3 = bruit2(3), n7 = bruit2(7), n15 = bruit2(15), fbm = (x: number, y: number) => n3(x, y) * 0.52 + n7(x, y) * 0.31 + n15(x, y) * 0.17;
  const k01 = (x: number) => Math.max(0, Math.min(1, x)), ss = (a: number, b: number, x: number) => { const k = k01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const case_ = (k: number, f: (x: number, y: number) => readonly [number, number, number]) => { const ox = k % COTE * c, oy = Math.floor(k / COTE) * c; for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) { const x = (i + 0.5) / c * 2 - 1, y = (j + 0.5) / c * 2 - 1, r = f(x, y), o = ((oy + j) * t + ox + i) * 4, bord = k01((1 - Math.max(Math.abs(x), Math.abs(y))) * 14); d[o] = 255 * k01(r[0]) * bord; d[o + 1] = 255 * k01(r[1]); d[o + 2] = 255 * k01(r[2]); d[o + 3] = 255; } };
  for (let k = 0; k < 4; k++) {
    const s = k * 2.7;
    // gerbe : jet de terre vers +y, grains détachés sur les bords et à la pointe
    case_(CASE.gerbe + k, (x, y) => { const v = (y + 1) * 0.5, l = 0.1 + 0.62 * Math.pow(v, 0.8), f = fbm(x * 1.7 + s + 4, y * 1.1 + s), h = fbm(x * 1.7 + s + 4.06, y * 1.1 + s + 0.1), g = n15(x * 2.6 + s, y * 1.9), cor = ss(1, 0.25, Math.abs(x) / l + (f - 0.5) * 1.5) * ss(1.02, 0.45, v + (f - 0.5) * 0.9) * ss(0, 0.08, v), gr = ss(0.7, 0.8, g) * ss(1.25, 0.8, Math.abs(x) / l) * ss(1, 0.7, v); return [Math.max(cor * (0.5 + 0.7 * f), gr * 0.9), 0.5 + (f - h) * 3.4, g]; });
    case_(CASE.volute + k, (x, y) => { const r = Math.hypot(x, y), bou = (u: number, v: number) => n3(u, v) * 0.66 + n7(u * 0.9 + 3, v * 0.9) * 0.24 + n15(u * 0.8, v * 0.8) * 0.1, f = bou(x * 0.85 + s, y * 0.85 + s), a = ss(0.98, 0.3, r + (f - 0.5) * 1.15), h = bou(x * 0.85 + s + 0.1, y * 0.85 + s + 0.16); return [a * (0.55 + 0.6 * f), 0.5 + (f - h) * 2.1 + y * 0.26, f]; });
    case_(CASE.flamme + k, (x, y) => { const r = Math.hypot(x, y), f = n3(x * 1.1 + s + 9, y * 1.1 + s) * 0.65 + n7(x + s, y + 5) * 0.35; const d = Math.abs(n3(x * 1.5 + s, y * 1.5 + 2) - 0.5) * 2, e = r + (f - 0.5) * 1.1 + (0.4 - d) * 0.5; return [ss(0.95, 0.25, e), f, ss(0.62, 0.05, e) * (0.45 + 0.55 * d)]; });
    const br = [5, 7, 6, 8][k], ph = Array.from({ length: br }, (_, i) => [(i + al() * 0.5) / br * Math.PI * 2, 0.45 + al() * 0.55] as const);
    case_(CASE.etoile + k, (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x); let m = ss(0.34, 0, r) * 1.2; for (const [b, l] of ph) { let e = a - b; e -= Math.round(e / 6.2831853) * 6.2831853; const larg = 0.085 * (1 - r / l) + 0.01; if (Math.abs(e) < 1 && r < l) m = Math.max(m, ss(larg * 2.2, larg * 0.2, Math.abs(Math.sin(e) * r)) * ss(l, l * 0.3, r)); } return [m * (0.8 + 0.3 * n15(x, y)), 0.5, ss(0.45, 0, r)]; });
    case_(CASE.flaque + k, (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x), f = n3(Math.cos(a) * 0.7 + s + 3, Math.sin(a) * 0.7 + s) * 0.6 + n7(Math.cos(a) * 0.5 + s, Math.sin(a) * 0.5) * 0.25, l = 0.46 + f * 0.55; return [ss(l, l - 0.09, r), ss(l, l - 0.3, r), ss(l - 0.02, l - 0.16, r)]; });
    const fis = Array.from({ length: 5 }, () => [al() * 6.28, 0.5 + al() * 0.45] as const);
    case_(CASE.trou + k, (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x), f = n7(x * 1.6 + s, y * 1.6), trou = ss(0.24, 0.15, r + (f - 0.5) * 0.1), ecl = ss(0.62, 0.42, r + (f - 0.5) * 0.55); let fi = 0; for (const [b, l] of fis) { let e = a - b; e -= Math.round(e / 6.2831853) * 6.2831853; if (Math.abs(e) < 0.6 && r < l) fi = Math.max(fi, ss(0.045, 0.01, Math.abs(e * r + (f - 0.5) * 0.12)) * ss(l, l * 0.5, r)); } return [Math.max(trou, ecl * 0.85, fi * 0.7), 0.5 + (x * -0.45 + y * 0.6) * ecl, trou > 0.3 || fi > ecl ? 0 : 1]; });
    case_(CASE.brulure + k, (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x), f = n15(Math.cos(a) * 1.3 + s, Math.sin(a) * 1.3 + s), g = fbm(x * 2.2 + s, y * 2.2), h = ss(0.95, 0, r + (g - 0.5) * 0.7 + (f - 0.5) * 0.22); return [h * h * (0.62 + 0.5 * g), 0.5, 0]; });
    case_(CASE.gouttes + k, (x, y) => { const q = n3(x * 3.1 + s * 3, y * 3.1 + s), r = Math.hypot(x, y); return [ss(0.72, 0.78, q) * ss(0.95, 0.6, r), 0.8, 0.6]; });
  }
  for (let k = 0; k < 8; k++) {
    // éclaboussure : cœur irrégulier, filets et gouttes projetés vers +y
    const g = Array.from({ length: 26 }, () => { const l = 0.15 + al() * al() * 0.8, a = (al() - 0.5) * 1.5; return [Math.sin(a) * l, -0.35 + Math.cos(a) * l * 1.25, 0.018 + al() * 0.055 * (1 - l * 0.5), 1 + al() * 1.8] as const; }), s = k * 1.9;
    case_(CASE.sang + k, (x, y) => { const f = n7(x * 1.5 + s, y * 1.5) - 0.5; let m = ss(0.3, 0.2, Math.hypot(x * 1.1, y + 0.42) + f * 0.32); for (const [gx, gy, gr, al2] of g) { const a = Math.atan2(gx, gy + 0.5), u = (x - gx) * Math.cos(a) - (y - gy) * Math.sin(a), v = (x - gx) * Math.sin(a) + (y - gy) * Math.cos(a); m = Math.max(m, ss(gr * 1.15, gr * 0.75, Math.hypot(u, v / al2))); } return [m, 0.5 + f, 0.3 + m * 0.5]; });
  }
  case_(CASE.etincelle, (x, y) => [Math.exp(-x * x * 30) * ss(1, 0.2, Math.abs(y)), 0.5, Math.exp(-x * x * 90)]);
  for (let k = 0; k < 2; k++) case_(CASE.eclat + k, (x, y) => { let d = -1; for (let j = 0; j < 5; j++) { const a = j * 1.257 + Math.sin(j * 3.7 + k * 2) * 0.42; d = Math.max(d, x * Math.cos(a) + y * Math.sin(a) - 0.5 - 0.22 * Math.sin(j * 5.1 + k)); } return [ss(0.06, -0.06, d), x * 0.9 + y * 0.5 > 0.1 ? 0.95 : 0.35, 0.5]; });
  case_(CASE.filet, (x, y) => { const v = (y + 1) * 0.5, c0 = (n3(v * 0.9 + 2, 0.3) - 0.5) * 0.9 * v, l = 0.1 + 0.3 * v, f = n7(x + 3, y * 0.7); return [ss(1, 0, Math.abs(x - c0) / l) * ss(0, 0.15, v) * ss(1, 0.35, v) * (0.5 + 0.7 * f), 0.5 + (x - c0) * 0.5, 0.5]; });
  case_(CASE.anneau, (x, y) => { const r = Math.hypot(x, y); return [Math.exp(-(((r - 0.78) / 0.1) ** 2)) * (0.6 + 0.6 * n7(x, y)), 0.5, 0.5]; });
  case_(CASE.halo, (x, y) => { const r = Math.hypot(x, y); return [ss(1, 0, r) ** 2, 0.5, 0.5]; });
  const tex = new THREE.DataTexture(d, t, t, THREE.RGBAFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true; return tex;
}
let commun: { value: THREE.DataTexture } | null = null;
export const uAtlas = (): { value: THREE.DataTexture } => commun ??= { value: atlasEffets() };
export function libererAtlas(): void { commun?.value.dispose(); commun = null; }
