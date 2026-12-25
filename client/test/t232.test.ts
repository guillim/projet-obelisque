// T232 — verdure du mur des Tuileries : des images d'arbres posées sur le haut du mur, dans le maillage des massifs lointains,
// et leur ombre écrite dans la carte du mur (T394).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { EDGE, WORLD } from '@shared/world';
import { buildLointain, CARTES_MASSIFS } from '../src/lointain';
import { arbresLoin, CADRES_MASSIF, CARTE_N, cartesMassifs, MASSIF_DRAPEAU } from '../src/decor/arbres-loin';
import { BAS } from '../src/decor/feuillage';
import { ETALE, IMAGE, imagesVerdure, MUR, OMBRE, ombreDecalage, ombreVerdure, RANGS, touffes, VERDURE_N, verdureEtMassifs } from '../src/decor/verdure';
import { SH } from '../src/soleil';

const ctx2d = () => new Proxy({}, { get: (_t, k) => k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}, set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };
const G = globalThis as unknown as { location?: { search: string } };
const sous = <T>(recherche: string, f: () => T): T => { const avant = G.location; G.location = { search: recherche }; try { return f(); } finally { G.location = avant; } };
const { carteMur, MUR_TUILERIES } = await import('../src/decor/mur');

describe('T232 : verdure du mur des Tuileries en images d\'arbres', () => {
  const T = touffes(), v = imagesVerdure(), n = v.length / VERDURE_N;
  const image = (k: number) => ({ x: v[k * VERDURE_N], y: v[k * VERDURE_N + 1], hs: v[k * VERDURE_N + 2], hx: v[k * VERDURE_N + 3], ton: v[k * VERDURE_N + 4], pied: v[k * VERDURE_N + 5] });
  const images = Array.from({ length: n }, (_, k) => image(k));
  const large = (i: { hx: number }) => i.hx * IMAGE.large, haut = (i: { hs: number }, hh = 1.04) => i.hs * (IMAGE.haut - BAS) * hh;

  it('le mur vu d\'ici est celui de `mur.ts` ; les touffes ne se recouvrent pas, tiennent sur le mur, et aucun pas ne se répète (T394)', () => {
    expect(MUR.chaperon).toBeCloseTo(MUR_TUILERIES.chaperon.saillie - MUR.face, 6);
    expect(MUR.dessus).toBeCloseTo(MUR_TUILERIES.haut + MUR_TUILERIES.chaperon.ep, 6); expect(MUR.parapet).toBe(MUR_TUILERIES.balustrade.dessus);
    for (const c of [1, -1]) { const L = T.filter(t => Math.sign(t.y) === c).map(t => ({ s: Math.abs(t.y), L: t.L })).sort((a, b) => a.s - b.s), e = L.slice(1).map((t, k) => t.s - L[k].s);
      expect(L[0].s - L[0].L / 2).toBeGreaterThan(EDGE.gateHalf); expect(L[L.length - 1].s + L[L.length - 1].L / 2).toBeLessThan(WORLD.halfH);
      for (let k = 1; k < L.length; k++) expect(L[k].s - L[k].L / 2).toBeGreaterThan(L[k - 1].s + L[k - 1].L / 2 + 3);
      expect(Math.max(...e) / Math.min(...e)).toBeGreaterThan(1.8); expect(Math.max(...L.map(t => t.L)) / Math.min(...L.map(t => t.L))).toBeGreaterThan(1.95 * 1.15); }   // 1,95 : l'ancienne liste (4 à 7,8 m)
  });

  it('chaque image devant le chaperon, sur la longueur de sa touffe ; le dos passe le parapet, les brins pendent plus bas et inégaux', () => {
    const sousBas = BAS - Math.min(...CADRES_MASSIF.map(c => c[1]));
    for (const i of images) {
      // face à la place, la carte (`recul` derrière son axe) reste devant l'arête du chaperon, et l'axe à moins de 0,9 m du bord
      expect(i.x + IMAGE.recul).toBeLessThan(WORLD.halfW - MUR.chaperon - 0.1); expect(i.x).toBeGreaterThan(WORLD.halfW - 0.9);
      const t = T.find(q => Math.abs(i.y - q.y) <= q.L / 2 + 1e-9)!;
      expect(t).toBeDefined(); expect(Math.abs(i.y - t.y) + large(i) / 2).toBeLessThanOrEqual(t.L / 2 + (1 - ETALE) / 2 * large(i) + 1e-9); expect((1 - ETALE) / 2 * large(i)).toBeLessThan(0.5);
      // le bas du cadre (les branches sous la couronne, pour le dôme le plus haut) reste au-dessus des têtes
      expect(i.pied - sousBas * 1.24 * i.hs).toBeGreaterThan(2.1);
      expect(i.pied).toBeGreaterThan(2.4); expect(i.pied).toBeLessThan(MUR.dessus); expect(i.ton).toBeGreaterThan(0.6); expect(i.ton).toBeLessThan(1.15);
    }
    for (const t of T) { const I = images.filter(i => Math.abs(i.y - t.y) <= t.L / 2), dos = I.filter(i => i.x > WORLD.halfW - RANGS.dos.axe - 0.05), brins = I.filter(i => large(i) < 1);
      expect(dos.length).toBeGreaterThanOrEqual(2); expect(brins.length).toBeGreaterThanOrEqual(2);
      // le dos : pied sous le dessus du chaperon, cime au-dessus du parapet pour un dôme moyen (le shader tire sa hauteur de la place : 0,84 à 1,24)
      expect(Math.max(...dos.map(i => i.pied + haut(i)))).toBeGreaterThan(MUR.parapet + 0.1); expect(Math.max(...dos.map(i => i.pied + haut(i, 1.24)))).toBeLessThan(8.2);
      for (const i of dos) expect(i.pied).toBeLessThan(MUR.dessus - 0.4);
      // les brins : étroits, plus hauts que larges, plus bas que tout le dos, et de pieds inégaux d'une touffe à l'autre
      for (const b of brins) { expect(haut(b) / large(b)).toBeGreaterThan(1.3); expect(b.pied).toBeLessThan(Math.min(...dos.map(i => i.pied)) - 0.4); }
    }
    const pieds = images.filter(i => large(i) < 1).map(i => i.pied);
    expect(Math.max(...pieds) - Math.min(...pieds)).toBeGreaterThan(0.3);
  });

  it('aucun maillage de plus : la verdure est en tête du maillage des massifs, levée à son pied, les massifs inchangés', () => {
    const massifs = sous('', () => { buildLointain(new THREE.Scene(), SH, 0xc4d4e4, -260, -400); return [...CARTES_MASSIFS]; });
    const scene = new THREE.Scene(), seul = new THREE.Scene();
    expect(arbresLoin(scene, new THREE.Object3D(), 8)).not.toBeNull();
    const avant = scene.children.length, w = sous('', () => verdureEtMassifs(scene, massifs))!, ref = cartesMassifs(seul, massifs)!;
    expect(scene.children.length).toBe(avant + 1); expect(w.name).toBe('t210-massifs'); expect(w.count).toBe(n + massifs.length / CARTE_N);
    expect(w.material).toBe((scene.getObjectByName('t141-cartes') as THREE.Mesh).material); expect(w.geometry.index!.count).toBe(12);
    // les mesures de l'image que `verdure.ts` suppose sont celles du matériau et des cadres
    const def = (w.material as THREE.Material).defines as Record<string, string>;
    expect(IMAGE.large).toBeCloseTo(Math.max(...CADRES_MASSIF.map(q => q[2] - q[0])) * +def.LARGEUR, 9); expect(IMAGE.recul).toBe(+def.RECUL);
    const m = new THREE.Matrix4(), q = new THREE.Matrix4(), c = new THREE.Color();
    for (let k = 0; k < n; k++) { const i = images[k]; w.getMatrixAt(k, m); const e = m.elements;
      expect(e[MASSIF_DRAPEAU]).toBe(1); expect(e[12]).toBeCloseTo(i.x, 3); expect(e[14]).toBeCloseTo(-i.y, 3); expect(e[5]).toBeCloseTo(i.hs, 6); expect(e[0]).toBeCloseTo(i.hx, 6);
      // le bas de la couronne (hauteur `BAS` de l'image, que le shader garde quelle que soit la hauteur du dôme) est au pied voulu
      expect(e[13] + BAS * e[5]).toBeCloseTo(i.pied, 4);
      w.getColorAt(k, c); expect(c.r).toBeCloseTo(i.ton, 5); }
    for (const k of [0, 1, ref.count - 1]) { w.getMatrixAt(n + k, m); ref.getMatrixAt(k, q); expect(m.elements).toEqual(q.elements); expect(m.elements[13]).toBe(0); }
  });

  it('sous ?feuilles=0 : ni image ni ombre', () => {
    expect(sous('?feuilles=0', () => verdureEtMassifs(new THREE.Scene(), []))).toBeNull();
    const lierre = (q: string) => { const d = sous(q, carteMur); let m = 0; for (let i = 1; i < d.length; i += 4) m = Math.max(m, d[i]); return m; };
    expect(lierre('?feuilles=0')).toBe(0); expect(lierre('')).toBe(255);
  });

  it('budget : pas plus de triangles que le drapé remplacé (844), et moins de 7 m² de carrés par mètre de touffe', () => {
    expect(n * 4).toBeLessThanOrEqual(844);
    for (const t of T) { const aire = images.filter(i => Math.abs(i.y - t.y) <= t.L / 2).reduce((s, i) => s + large(i) * haut(i), 0);
      expect(aire / t.L).toBeLessThan(7); expect(aire / t.L).toBeGreaterThan(3); }
  });

  it('ombre portée : nulle hors des touffes, pleine sous la touffe, décalée par le soleil, sans marche', () => {
    const { nord, chute } = ombreDecalage();
    expect(nord).toBeCloseTo(OMBRE.devant * SH.dy / SH.dx, 9); expect(nord).toBeGreaterThan(0.05); expect(chute).toBeGreaterThan(0.15); expect(chute).toBeLessThan(0.6);
    for (const t of T) {
      expect(ombreVerdure(t.y + nord, 4)).toBeCloseTo(OMBRE.part, 6);
      // décalée vers le nord : à égale distance des deux bouts de la touffe, le bout nord est plus à l'ombre
      expect(ombreVerdure(t.y + t.L / 2 + 0.3, 4)).toBeGreaterThan(ombreVerdure(t.y - t.L / 2 - 0.3, 4) + 0.05);
      expect(ombreVerdure(t.y + nord, OMBRE.bas - 0.26)).toBe(0); expect(ombreVerdure(t.y + nord + t.L / 2 + 1.6, 4)).toBe(0); expect(ombreVerdure(t.y + nord - t.L / 2 - 1.6, 4)).toBe(0);
      let saut = 0; for (let h = 2.3; h < 4.1; h += 0.02) saut = Math.max(saut, Math.abs(ombreVerdure(t.y, h + 0.02) - ombreVerdure(t.y, h)));
      for (let y = t.y - t.L; y < t.y + t.L; y += 0.02) saut = Math.max(saut, Math.abs(ombreVerdure(y + 0.02, 3.9) - ombreVerdure(y, 3.9)));
      expect(saut).toBeLessThan(0.04);
    }
    expect(ombreVerdure(0, 4)).toBe(0);
  });
});
