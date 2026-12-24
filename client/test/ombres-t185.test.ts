// T185 — B138 (ombre portée des voitures lointaines) et B141 (débris à l'ombre cuite), sans navigateur.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';

// canevas factice : l'atlas des taches et les textures du sol ne sont pas dessinés
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

import { alphaVoiture, ombrePortee, TACHE, tachesMat, VOITURE_MARGE } from '../src/contact';
import { AMBIANT, buildDebris, DIRECT, eclairage, FROID } from '../src/debris';
import { OMBRE_U } from '../src/decor/sol-texture';
import { OMBRE_JOUR } from '../src/soleil';
import voitures from '../src/cars.ts?raw';

describe('B138 — ombre portée d\'une voiture lointaine : forme de voiture au bord adouci', () => {
  const K = 1 / (1 - VOITURE_MARGE);
  it('tuile : pleine au cœur, 0,5 sur le bord nominal, nulle au bord de la tuile, coins ronds, bord adouci sur 0,1 à 0,25 demi-tuile', () => {
    expect(alphaVoiture(0, 0)).toBe(1); expect(alphaVoiture(1 - VOITURE_MARGE, 0)).toBeCloseTo(0.5, 6); expect(alphaVoiture(0, -(1 - VOITURE_MARGE))).toBeCloseTo(0.5, 6);
    for (const t of [-1, -0.5, 0, 0.5, 1]) { expect(alphaVoiture(1, t)).toBe(0); expect(alphaVoiture(t, -1)).toBe(0); }
    expect(alphaVoiture(1 - VOITURE_MARGE, 1 - VOITURE_MARGE)).toBeLessThan(0.02);
    let avant = 1, u99 = 0, u01 = 0; for (let u = 0; u <= 1.0001; u += 0.005) { const a = alphaVoiture(u, 0.1); expect(a).toBeLessThanOrEqual(avant + 1e-12); avant = a; if (a > 0.99) u99 = u; if (a > 0.01) u01 = u; }
    expect(u01 - u99).toBeGreaterThan(0.1); expect(u01 - u99).toBeLessThan(0.25);
    // l'ellipse d'avant (tuile OMBRE) était presque vide là où l'ombre d'une voiture est pleine : à (0,6 ; 0,6)
    const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    expect(1 - ss(0.5, 0.97, Math.hypot(0.6, 0.6))).toBeLessThan(0.2); expect(alphaVoiture(0.6, 0.6)).toBeGreaterThan(0.95);
  });
  it('atlas : une sixième tuile, qui s\'efface dans l\'ombre cuite comme les tuiles 0 et 4 (seuil du shader à 3,5)', () => {
    expect(TACHE.VOITURE).toBe(5); expect(TACHE.VOITURE).toBeGreaterThan(3.5);
    expect((tachesMat().map!.image as { width: number }).width).toBe(6 * 64);
  });
  const L = 4.63, W = 1.92, o = [0, 0, 0, 0];
  it('soleil dans l\'axe ou en travers : le rectangle exact, allongé du seul côté utile', () => {
    ombrePortee(L, W, 2, 0, o); expect(o[0]).toBeCloseTo((L + 2) * K, 6); expect(o[1]).toBeCloseTo(0, 6); expect(o[2]).toBeCloseTo(0, 6); expect(o[3]).toBeCloseTo(W * K, 6);
    ombrePortee(L, W, 0, -2, o); expect(o[0]).toBeCloseTo(L * K, 6); expect(o[1]).toBeCloseTo(0, 6); expect(o[2]).toBeCloseTo(0, 6); expect(o[3]).toBeCloseTo((W + 2) * K, 6);
  });
  it('en biais : couché vers l\'ombre, dans la boîte (L + |ex|) × (W + |ey|), contient la voiture et le bout de l\'ombre, aire entre voiture et boîte', () => {
    for (let a = 0; a < 360; a += 7) { const ex = 2.04 * Math.cos(a * Math.PI / 180), ey = 2.04 * Math.sin(a * Math.PI / 180); ombrePortee(L, W, ex, ey, o);
      expect(Math.abs(o[0]) + Math.abs(o[2])).toBeCloseTo((L + Math.abs(ex)) * K, 6); expect(Math.abs(o[1]) + Math.abs(o[3])).toBeCloseTo((W + Math.abs(ey)) * K, 6);
      const det = o[0] * o[3] - o[1] * o[2]; expect(det).toBeGreaterThanOrEqual(L * W * K * K - 1e-9); expect(det).toBeLessThanOrEqual((L + Math.abs(ex)) * (W + Math.abs(ey)) * K * K + 1e-9);
      // centre de la voiture (−e/2 depuis le centre de l'ombre) et centre de son ombre au bout (+e/2) : dans le bord nominal
      for (const s of [-0.5, 0.5]) { const px = s * ex, py = s * ey, u = (px * o[3] - py * o[2]) / det, v = (o[0] * py - o[1] * px) / det; expect(Math.abs(u)).toBeLessThanOrEqual(0.5 / K + 1e-9); expect(Math.abs(v)).toBeLessThanOrEqual(0.5 / K + 1e-9); }
      // couché du bon côté : le coin (a + b) / 2 du côté de l'ombre va plus loin vers l'ombre que le coin de la voiture seule
      expect(Math.abs(o[0] + Math.sign(ex * ey || 1) * o[2]) / 2 + Math.abs(o[1] + Math.sign(ex * ey || 1) * o[3]) / 2).toBeGreaterThan((L + W) / 2); }
  });
  it('voiture qui tourne : aucun saut de forme, pas à pas de 0,5° sur un tour', () => {
    const p = [0, 0, 0, 0]; let saut = 0; ombrePortee(L, W, 2.04, 0, p);
    for (let a = 0.5; a <= 360; a += 0.5) { ombrePortee(L, W, 2.04 * Math.cos(a * Math.PI / 180), 2.04 * Math.sin(a * Math.PI / 180), o); for (let k = 0; k < 4; k++) { saut = Math.max(saut, Math.abs(o[k] - p[k])); p[k] = o[k]; } }
    // 0,5° de rotation déplace le bout de l'ombre de 1,8 cm : aucun côté ne bouge de plus de quatre fois autant
    expect(saut).toBeLessThan(4 * 2.04 * 0.5 * Math.PI / 180);
  });
  it('la flotte pose cette tuile et ce parallélogramme, plus l\'ellipse', () => {
    expect(voitures).toMatch(/ombrePortee\(L - 0\.7, W - 0\.55, ex, ey, OP\)[^\n]*TACHE\.VOITURE/); expect(voitures).not.toMatch(/TACHE\.OMBRE/);
  });
});

describe('B141 — un débris à l\'ombre cuite n\'est plus éclairé comme au soleil', () => {
  const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  it('au soleil : la formule d\'avant, à l\'identique ; à l\'ombre : l\'ambiance seule, refroidie comme l\'ombre du sol', () => {
    for (const ns of [0, 0.5, 1]) for (const v of eclairage(ns, 1)) expect(v).toBeCloseTo(0.34 + 0.86 * ns, 12);
    const plat = 0.5, o = eclairage(plat, 0), s = eclairage(plat, 1);
    expect(lum(o) / lum(s)).toBeLessThan(0.5); expect(lum(o) / lum(s)).toBeGreaterThan(0.3);
    expect(o[2] / o[0]).toBeCloseTo(OMBRE_JOUR[2] / OMBRE_JOUR[0], 2); expect(FROID[1]).toBe(1); expect(AMBIANT + DIRECT).toBeCloseTo(1.2, 12);
    // demi-ombre des arbres : entre les deux
    expect(lum(eclairage(plat, 0.5))).toBeGreaterThan(lum(o)); expect(lum(eclairage(plat, 0.5))).toBeLessThan(lum(s));
  });
  it('le shader lit la couche d\'ombre des personnes par sommet, rien par pixel, et les deux maillages gardent un seul programme', () => {
    const scene = new THREE.Scene(); buildDebris(scene);
    const mats: THREE.ShaderMaterial[] = []; scene.traverse(q => { const m = (q as THREE.Mesh).material as THREE.ShaderMaterial | undefined; if (m?.uniforms?.uT) mats.push(m); });
    expect(mats.length).toBe(2); expect(mats[0].vertexShader).toBe(mats[1].vertexShader); expect(mats[0].fragmentShader).toBe(mats[1].fragmentShader);
    for (const m of mats) { expect(m.uniforms.uOmbre).toBe(OMBRE_U);
      expect(m.vertexShader).toMatch(/float sol = 1\.0 - texture2D\( uOmbre,/); expect(m.vertexShader).toMatch(/abs\( dot\( n, SOLEIL \) \) \* sol/); expect(m.vertexShader).toMatch(/eclat \* sol;/);
      expect(m.fragmentShader).not.toMatch(/texture2D|uOmbre/); }
  });
});
