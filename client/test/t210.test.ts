// T210 — l'horizon : massifs lointains en images d'arbres (les chevaux sculptés, repris par T230 : `t230.test.ts`).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { WORLD } from '@shared/world';
import { buildLointain, CARTES_MASSIFS, MASSIF, MASSIFS_CHAMPS, MASSIFS_ROND_POINT } from '../src/lointain';
import { arbresLoin, BRUME_LOIN, CADRES_MASSIF, CARTE_N, cartesMassifs, MASSIF_DRAPEAU, matriceMassif } from '../src/decor/arbres-loin';
import { CADRE, ECRANS, ENVELOPPES } from '../src/decor/arbres-loin-data';
import { SH } from '../src/soleil';

/** Distance (m) au bord de la place en deçà de laquelle T210 ne veut aucune image de massif. */
const MASSIF_AU_MOINS = 59;
const ctx2d = () => new Proxy({}, { get: (_t, k) => k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}, set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };
const G = globalThis as unknown as { location?: { search: string } };
function ville(recherche: string): { scene: THREE.Scene; tri: number; cartes: number[]; lots: number[][] } {
  const avant = G.location; G.location = { search: recherche };
  try { const scene = new THREE.Scene(); buildLointain(scene, SH, 0xc4d4e4, -260, -400);
    return { scene, // T490, T618 : le bas et le haut de l'avenue des Champs-Élysées sont à part (`champs-loin`, `rondpoint-loin`, écrits une seule fois ; la ville l'est deux)
      tri: (scene.getObjectByName('lointain-ville') as THREE.Mesh).geometry.index!.count / 6 + ['champs-loin', 'rondpoint-loin'].reduce((n, nom) => n + (scene.getObjectByName(nom) as THREE.Mesh).geometry.index!.count / 3, 0),
      cartes: [...CARTES_MASSIFS, ...MASSIFS_CHAMPS, ...MASSIFS_ROND_POINT], lots: [[...CARTES_MASSIFS], [...MASSIFS_CHAMPS], [...MASSIFS_ROND_POINT]] }; } finally { G.location = avant; }
}

describe('T210 : massifs lointains en images d\'arbres', () => {
  const plein = ville('?feuilles=0'), images = ville('');
  const n = images.cartes.length / CARTE_N;
  it('sous ?feuilles=0 aucune image : les houppiers pleins restent', () => { expect(plein.cartes.length).toBe(0); expect(cartesMassifs(new THREE.Scene(), plein.cartes)).toBeNull(); });
  it('les images remplacent des houppiers : ville et images ensemble pèsent moins que la ville d\'avant', () => {
    expect(n).toBeGreaterThan(300);
    // 4 triangles par image, toutes dessinées ; la ville, elle, est triée par secteurs
    expect(images.tri + 4 * n).toBeLessThan(plein.tri);
    expect(plein.tri - images.tri).toBeGreaterThan(4000);
  });
  it('chaque image est au-delà de la distance où une carte est entière, où que soit le joueur sur la place', () => {
    let dmin = 1e9;
    for (let k = 0; k < images.cartes.length; k += CARTE_N) dmin = Math.min(dmin, Math.hypot(Math.max(0, Math.abs(images.cartes[k]) - WORLD.halfW), Math.max(0, Math.abs(images.cartes[k + 1]) - WORLD.halfH)));
    // 59 m : l'intention de T210 (57 m, où une carte de T141 était entière, plus 2 m). La borne ne suit plus `CARTE_LOIN.pousse`,
    // que T212 a rapproché à 30 m : elle laissait alors passer un massif à 40 m de la place (T231)
    expect(dmin).toBeGreaterThan(MASSIF_AU_MOINS);
  });
  it('rangées de la plus proche à la plus lointaine ; échelles et tons bornés', () => {
    for (const lot of images.lots) { let d0 = 0;
    for (let k = 0; k < lot.length; k += CARTE_N) { const [x, y, hs, hx, ton] = lot.slice(k, k + CARTE_N), d = Math.hypot(x, y);
      expect(d).toBeGreaterThanOrEqual(d0); d0 = d;
      expect(hs * MASSIF.haut).toBeGreaterThan(9); expect(hs * MASSIF.haut).toBeLessThan(23); expect(hx).toBeGreaterThanOrEqual(hs * 0.92); expect(hx).toBeLessThan(3.6);
      expect(ton).toBeGreaterThan(0.8); expect(ton).toBeLessThan(1.2); } }
  });
  it('la matrice porte le drapeau « lointain » hors des colonnes que le shader lit', () => {
    const m = matriceMassif(new THREE.Matrix4(), 12, -34, 1.5, 2).elements;
    expect([m[12], m[13], m[14]]).toEqual([12, 0, 34]); expect([m[0], m[5], m[10]]).toEqual([2, 1.5, 2]); expect(m[MASSIF_DRAPEAU]).toBe(1); expect(MASSIF_DRAPEAU).toBe(3);
    expect(new THREE.Matrix4().elements[MASSIF_DRAPEAU]).toBe(0);
  });
  it('un second maillage du même matériau : quatre triangles par image, voile de la ville lointaine, arbres de la place inchangés', () => {
    const scene = new THREE.Scene(), temoin = new THREE.Object3D();
    expect(arbresLoin(scene, temoin, 8)).not.toBeNull();
    const w = cartesMassifs(scene, images.cartes)!, t141 = scene.getObjectByName('t141-cartes') as THREE.InstancedMesh;
    expect(w.name).toBe('t210-massifs'); expect(w.count).toBe(n); expect(w.material).toBe(t141.material); expect(w.geometry.index!.count).toBe(12); expect(w.renderOrder).toBe(t141.renderOrder);
    const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
    (w.material as THREE.Material).onBeforeCompile(sh as never, null as never);
    expect(sh.vertexShader).toContain('float hlo = instanceMatrix[0].w; hk = max( hk, hlo );');
    expect(sh.vertexShader).toContain(`vBrume = hlo * ( 1.0 - exp( - max( 0.0, - mvPosition.z - ${BRUME_LOIN.debut.toFixed(4)} ) / ${BRUME_LOIN.longueur.toFixed(4)} ) );`);
    expect(sh.fragmentShader).toContain('max( airVoile(), vBrume )'); expect(sh.fragmentShader).not.toContain('#include <fog_fragment>');
    // le même voile que la ville lointaine, lu dans sa source
    const src = readFileSync(new URL('../src/lointain.ts', import.meta.url), 'utf8'), v = /vFogDepth - ([\d.]+)\) \/ ([\d.]+)\)/.exec(src)!;
    expect([+v[1], +v[2]]).toEqual([BRUME_LOIN.debut, BRUME_LOIN.longueur]);
  });
  it('le carré de chaque image contient sa coque, inscrite dans la découpe, et ne dépasse pas de son enveloppe ni de l\'atlas', () => {
    CADRES_MASSIF.forEach((c, q) => { const p = ECRANS[q], xs = ENVELOPPES[q].filter((_, k) => k % 2 === 0), ys = ENVELOPPES[q].filter((_, k) => k % 2);
      expect(c[0]).toBeGreaterThanOrEqual(Math.min(...xs) - 0.05); expect(c[2]).toBeLessThanOrEqual(Math.max(...xs) + 0.05); expect(c[1]).toBeGreaterThanOrEqual(Math.min(...ys) - 0.05); expect(c[5]).toBeLessThanOrEqual(Math.max(...ys) + 0.05);
      for (let k = 0; k < p.length; k += 2) { expect(p[k]).toBeGreaterThanOrEqual(c[0]); expect(p[k]).toBeLessThanOrEqual(c[2]); expect(p[k + 1]).toBeGreaterThanOrEqual(c[1]); expect(p[k + 1]).toBeLessThanOrEqual(c[5]); }
      expect(c[0]).toBeGreaterThanOrEqual(CADRE.x0); expect(c[2]).toBeLessThanOrEqual(CADRE.x0 + CADRE.cote); expect(c[1]).toBeGreaterThanOrEqual(CADRE.y0); expect(c[5]).toBeLessThanOrEqual(CADRE.y0 + CADRE.cote); });
  });
});
