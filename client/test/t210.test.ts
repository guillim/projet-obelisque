// T210 — l'horizon : massifs lointains en images d'arbres, chevaux sculptés.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { WORLD } from '@shared/world';
import { buildLointain, CARTES_MASSIFS, MASSIF } from '../src/lointain';
import { arbresLoin, BRUME_LOIN, CADRES_MASSIF, CARTE_N, cartesMassifs, MASSIF_DRAPEAU, matriceMassif } from '../src/decor/arbres-loin';
import { CADRE, ENVELOPPES } from '../src/decor/arbres-loin-data';
import { aile, ECHELLE, groupe, marly, SOCLE } from '../src/decor/chevaux';
import { SH } from '../src/soleil';

/** Distance (m) au bord de la place en deçà de laquelle T210 ne veut aucune image de massif. */
const MASSIF_AU_MOINS = 59;
const ctx2d = () => new Proxy({}, { get: (_t, k) => k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}, set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };
const G = globalThis as unknown as { location?: { search: string } };
function ville(recherche: string): { scene: THREE.Scene; tri: number; cartes: number[] } {
  const avant = G.location; G.location = { search: recherche };
  try { const scene = new THREE.Scene(); buildLointain(scene, SH, 0xc4d4e4, -260, -400);
    return { scene, tri: (scene.getObjectByName('lointain-ville') as THREE.Mesh).geometry.index!.count / 6, cartes: [...CARTES_MASSIFS] }; } finally { G.location = avant; }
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
    let d0 = 0;
    for (let k = 0; k < images.cartes.length; k += CARTE_N) { const [x, y, hs, hx, ton] = images.cartes.slice(k, k + CARTE_N), d = Math.hypot(x, y);
      expect(d).toBeGreaterThanOrEqual(d0); d0 = d;
      expect(hs * MASSIF.haut).toBeGreaterThan(9); expect(hs * MASSIF.haut).toBeLessThan(23); expect(hx).toBeGreaterThanOrEqual(hs * 0.92); expect(hx).toBeLessThan(3.6);
      expect(ton).toBeGreaterThan(0.8); expect(ton).toBeLessThan(1.2); }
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
    expect(sh.fragmentShader).toContain('max( smoothstep( fogNear, fogFar, vFogDepth ), vBrume )'); expect(sh.fragmentShader).not.toContain('#include <fog_fragment>');
    // le même voile que la ville lointaine, lu dans sa source
    const src = readFileSync(new URL('../src/lointain.ts', import.meta.url), 'utf8'), v = /vFogDepth - ([\d.]+)\) \/ ([\d.]+)\)/.exec(src)!;
    expect([+v[1], +v[2]]).toEqual([BRUME_LOIN.debut, BRUME_LOIN.longueur]);
  });
  it('le carré de chaque image contient son enveloppe et tient dans le cadre de l\'atlas', () => {
    CADRES_MASSIF.forEach((c, q) => { const p = ENVELOPPES[q];
      for (let k = 0; k < p.length; k += 2) { expect(p[k]).toBeGreaterThanOrEqual(c[0]); expect(p[k]).toBeLessThanOrEqual(c[2]); expect(p[k + 1]).toBeGreaterThanOrEqual(c[1]); expect(p[k + 1]).toBeLessThanOrEqual(c[5]); }
      expect(c[0]).toBeGreaterThanOrEqual(CADRE.x0); expect(c[2]).toBeLessThanOrEqual(CADRE.x0 + CADRE.cote); expect(c[1]).toBeGreaterThanOrEqual(CADRE.y0); expect(c[5]).toBeLessThanOrEqual(CADRE.y0 + CADRE.cote); });
  });
});

describe('T210 : chevaux sculptés', () => {
  const E = ECHELLE;
  /** Sommets de la figure (au-dessus de la tablette), en mètres du modèle : x, hauteur au-dessus du piédestal, z. */
  const figure = (g: THREE.BufferGeometry): [number, number, number][] => { const p = g.attributes.position, out: [number, number, number][] = [];
    for (let i = 0; i < p.count; i++) if (p.getY(i) > SOCLE + 0.03) out.push([p.getX(i) / E, (p.getY(i) - SOCLE) / E, p.getZ(i) / E]); return out; };
  const gm = groupe(marly()), ga = groupe(aile()), M = figure(gm), A = figure(ga);
  const min = (v: [number, number, number][], k: number) => v.reduce((a, q) => Math.min(a, q[k]), 1e9), max = (v: [number, number, number][], k: number) => v.reduce((a, q) => Math.max(a, q[k]), -1e9);
  it('le piédestal seul est celui de toujours ; la figure tient sur sa tablette', () => {
    const p = groupe(null); p.computeBoundingBox();
    expect(p.index!.count / 3).toBe(24); expect(p.boundingBox!.min.toArray().map(v => +v.toFixed(3) + 0)).toEqual([-1.9, 0, -3]); expect(p.boundingBox!.max.toArray().map(v => +v.toFixed(3))).toEqual([1.9, SOCLE, 3]);
    for (const v of [M, A]) { expect(max(v, 0) * E).toBeLessThan(1.8); expect(min(v, 0) * E).toBeGreaterThan(-1.8); expect(max(v, 2) * E).toBeLessThan(2.9); expect(min(v, 2) * E).toBeGreaterThan(-2.9); }
  });
  it('budget : moins de 2 800 triangles par groupe, indexé, couleur à trois composantes, sans uv', () => {
    for (const g of [gm, ga]) { expect(g.index!.count / 3).toBeLessThan(2800); expect(g.index!.count / 3).toBeGreaterThan(1200); expect(g.attributes.color.itemSize).toBe(3); expect(g.attributes.uv).toBeUndefined(); expect(g.attributes.normal.count).toBe(g.attributes.position.count); }
  });
  it('cheval cabré : tête en haut et en avant, antérieurs en l\'air, postérieurs au sol, queue derrière', () => {
    for (const v of [M, A]) {
      const haut = v.filter(q => Math.abs(q[0]) < 0.3).reduce((a, q) => q[1] > a[1] ? q : a);
      // le point le plus haut de l'axe est la tête (oreilles), en avant du garrot, à plus de deux fois la hauteur de la croupe au-dessus des sabots
      expect(haut[1]).toBeGreaterThan(4.1); expect(haut[2]).toBeGreaterThan(0.8);
      // rien ne touche le sol en avant du poitrail : les antérieurs battent l'air, repliés (le sabot revient sous le genou,
      // plus bas et en arrière de lui)
      const devant = v.filter(q => q[2] > 1.15 && Math.abs(q[0]) < 0.5);
      expect(min(devant, 1)).toBeGreaterThan(2.0); expect(min(devant, 1)).toBeLessThan(2.7);
      const sous = (y0: number, y1: number) => v.filter(q => q[2] > 0.75 && q[2] < 1.12 && Math.abs(q[0]) > 0.12 && Math.abs(q[0]) < 0.48 && q[1] > y0 && q[1] < y1).length;
      expect(sous(1.7, 2.45)).toBeGreaterThan(4); expect(sous(1.15, 1.6)).toBe(0);
      // encolure arquée : le bout du nez est plus bas que la nuque et en avant d'elle
      const nez = v.filter(q => Math.abs(q[0]) < 0.3).reduce((a, q) => q[2] > a[2] ? q : a);
      expect(nez[2]).toBeGreaterThan(haut[2] + 0.4); expect(nez[1]).toBeLessThan(haut[1] - 0.5); expect(nez[1]).toBeGreaterThan(3.1);
      // postérieurs posés, queue en panache derrière la croupe
      expect(min(v.filter(q => q[2] < -0.4 && q[2] > -1.2 && Math.abs(q[0]) > 0.15), 1)).toBeLessThan(0.3);
      expect(min(v, 2)).toBeLessThan(-1.9); expect(max(v, 2)).toBeGreaterThan(1.6);
    }
  });
  it('Marly a son palefrenier au flanc, bras levé vers la bride ; pas d\'ailes', () => {
    const flanc = M.filter(q => q[0] > 0.72 && q[2] > -0.6 && q[2] < 0.9);
    expect(min(flanc, 1)).toBeLessThan(0.3); expect(max(flanc, 1)).toBeGreaterThan(2.1); expect(max(flanc, 1)).toBeLessThan(2.6);
    expect(M.filter(q => Math.abs(q[0]) > 0.75 && q[1] > 3.0).length).toBe(0);
  });
  it('le groupe du jardin a deux ailes et un cavalier, pas de palefrenier', () => {
    for (const sx of [-1, 1]) expect(max(A.filter(q => q[0] * sx > 0.75 && q[2] < 0), 1)).toBeGreaterThan(3.5);
    expect(A.filter(q => q[0] > 0.75 && q[1] < 1.2).length).toBe(0);
    // le cavalier dépasse du dos, derrière l'encolure
    expect(max(A.filter(q => Math.abs(q[0]) < 0.3 && q[2] < -0.2 && q[2] > -0.9), 1)).toBeGreaterThan(3.6);
    expect(max(M.filter(q => Math.abs(q[0]) < 0.3 && q[2] < -0.2 && q[2] > -0.9), 1)).toBeLessThan(3.0);
  });
});
