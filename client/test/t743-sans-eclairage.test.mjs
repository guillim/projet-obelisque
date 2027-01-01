// T743 (docs/lieux/devantures-hd.md) : le dedans d'un métier se dessine sans éclairage, avec un programme lié au chargement et la lumière du jour
// cuite dans ses sommets ; une salle où entre le soleil garde la matière éclairée.
// Ici les calculs seuls, sur un ciel, un masque et des matières inventés ; les vrais paquets et les vraies matières : `t743-paquets-reels.test.mjs`.
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { auSoleil, BASE_DEDANS, flouCiel, lumiereDedans, partReflet, reduireCiel, voiler } from '../src/zones/pres-lumiere';
import { clarte, recu, renvoi } from './lumiere-attendue.mjs';

const finir = it => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
const VERS = [-0.793, 0.507, 0.336], NOIR = [0, 0, 0];
const uni = c => { const px = new Float32Array(3 * 64 * 32); for (let i = 0; i < px.length; i += 3) px.set(c, i); return { l: 64, h: 32, px }; };
const piece = n => ({ idx: Uint16Array.from([0, 1, 2]), att: { position: { a: Float32Array.from([0, 0, 0, 0, 1, 0, 0, 0, 1]), t: 3 }, normal: { a: Float32Array.from([...n, ...n, ...n]), t: 3 }, uv: { a: Float32Array.from([0.1, 0.5, 0.1, 0.5, 0.9, 0.5]), t: 2 } } });
// deux texels : à gauche du mat rugueux, à droite du laiton
const MASQUE = { l: 2, h: 1, data: Uint8Array.from([0, 230, 0, 255, 0, 60, 255, 255]) };

describe('T743 : la lumière cuite dans les sommets', () => {
  it('un ciel uni rend sa couleur dans toutes les directions et à toute rugosité', () => {
    for (const r of [0.2, 0.6, 1]) for (const d of [[0, 1, 0], [0.8, 0, -0.6]]) flouCiel(uni([0.2, 0.3, 0.5]), d, r).forEach((v, i) => expect(v).toBeCloseTo([0.2, 0.3, 0.5][i], 5));
  });
  it('la toile du ciel se réduit en linéaire, et le haut reste en haut', () => {
    const w = 128, h = 64, q = new Uint8ClampedArray(4 * w * h); for (let i = 0; i < q.length; i++) q[i] = i < q.length / 2 ? 255 : 0;
    const c = reduireCiel(q, w, h); expect(c.px[0]).toBeCloseTo(1, 5); expect(c.px[c.px.length - 1]).toBe(0);
    expect(flouCiel(c, [0, 1, 0], 1)[0]).toBeGreaterThan(0.99); expect(flouCiel(c, [0, -1, 0], 1)[0]).toBeLessThan(0.01);
  });
  it('la part de reflet : presque tout à une matière lisse, peu à une mate', () => {
    const [x, y] = partReflet(0.05, 1); expect(x + y).toBeGreaterThan(0.97); const [a, b] = partReflet(0.9, 1); expect(0.04 * a + b).toBeLessThan(0.05);
    expect(partReflet(0.9, 0)[1]).toBeGreaterThan(partReflet(0.9, 1)[1]);
  });
  it('mat : le gain de la normale ; laiton : le ciel renvoyé ; le voile vient du mat', () => {
    const L = { ciel: NOIR, sol: NOIR, soleil: NOIR, vers: VERS, env: 1 }, M = { levee: 0.22, reflet: 1.9 }, ciel = uni([0.1, 0.2, 0.3]);
    const { couleurs: c, voile } = finir(lumiereDedans(piece([1, 0, 0]), MASQUE, ciel, L, M, [1e4, 0, 0]));
    // sous un ciel uni, ce que la matière mate ne diffuse pas, elle le renvoie : diffus blanc + voile = le ciel
    for (let k = 0; k < 3; k++) { expect(c[k] + voile[k]).toBeCloseTo(ciel.px[k], 2); expect(voile[k]).toBeGreaterThan(0); expect(c[6 + k]).toBeCloseTo(ciel.px[k] * 2.9, 4); }
  });
  it('la clarté d\'une surface mate, contre un calcul fait à part : dessus, dessous, de côté, face au soleil, environnement à 0,8', () => {
    const L = { ciel: [0.27, 0.33, 0.46], sol: [0.32, 0.26, 0.18], soleil: [3.1, 2.5, 1.8], vers: VERS, env: 0.8 }, gris = [0.24, 0.3, 0.42];
    for (const n of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0.6, 0.8, 0]]) {
      const { couleurs } = finir(lumiereDedans(piece(n), MASQUE, uni(gris), L, { levee: 0.22, reflet: 1.9 }, n.map(v => 1e4 * v)));   // vue de face
      clarte(n, L, gris, renvoi(230 / 255, 1), n).forEach((e, c) => { expect(Math.abs(couleurs[c] / e - 1), n.join()).toBeLessThan(0.02); });
    }
  });
  it('B1712 : une pièce brillante qui regarde le soleil, vue de biais : le soleil ne perd que la part de Fresnel, le ciel tout ce qui est renvoyé', () => {
    const L = { ciel: [0.27, 0.33, 0.46], sol: [0.32, 0.26, 0.18], soleil: [3.1, 2.5, 1.8], vers: VERS, env: 0.8 }, gris = [0.24, 0.3, 0.42], n = [-1, 0, 0];
    const brillant = { l: 2, h: 1, data: Uint8Array.from([0, 51, 0, 255, 0, 60, 255, 255]) }, vue = [-0.375, Math.sqrt(1 - 0.375 ** 2), 0], nv = 0.375, part = renvoi(51 / 255, nv);
    const { couleurs } = finir(lumiereDedans(piece(n), brillant, uni(gris), L, { levee: 0.22, reflet: 1.9 }, vue.map(v => 1e4 * v)));
    clarte(n, L, gris, part, vue).forEach((e, c) => { expect(Math.abs(couleurs[c] / e - 1)).toBeLessThan(0.02); });
    // le cas rouge : l'ancien essai ôtait au soleil tout ce que la matière renvoie, et refusait la boutique
    recu(n, L, gris).forEach((e, c) => { expect(Math.abs(couleurs[c] / (e * (1 - part)) - 1)).toBeGreaterThan(0.02); });
  });
  it('une salle face au soleil est reconnue, la même à l\'envers ne l\'est pas', () => {
    expect(auSoleil(piece([-0.96, 0, 0.28]).att.normal.a, VERS)).toBe(true); expect(auSoleil(piece([0.96, 0, -0.28]).att.normal.a, VERS)).toBe(false);
  });
});
describe('T743 : le programme', () => {
  it('façades, toits et dedans ont la même clé et le même crochet ; le voile entre dans la couleur', () => {
    const a = new THREE.MeshBasicMaterial(), b = new THREE.MeshBasicMaterial(), sh = { uniforms: {}, fragmentShader: '#include <opaque_fragment>' }; let vu = 0;
    a.onBeforeCompile = () => { vu++; }; voiler(a, b); b.onBeforeCompile(sh, null);
    expect(vu).toBe(1); expect(b.name).toBe(BASE_DEDANS); expect(b.customProgramCacheKey()).toBe(a.customProgramCacheKey()); expect(sh.uniforms.uVoile.value).toEqual([0, 0, 0]); expect(sh.fragmentShader).toMatch(/outgoingLight \+= uVoile;\n#include <opaque_fragment>/);
  });
});
