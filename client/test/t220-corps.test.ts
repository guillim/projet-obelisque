// T220 : corps des gens près de la caméra. B403 : qui est posé pour la première fois déjà à terre y est, sans rejouer la chute ;
// B455 : l'ombre cuite n'est pas lue hors de la place (lignes sorties des nuanceurs composés, puis exécutées).
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { WORLD } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { crowdMat, ombreRecue } from '../src/personnages/materiaux';

let b: Banc;
beforeAll(async () => { b = await banc(4); await chargerPaquet(b); });

describe('posé pour la première fois à terre (B403)', () => {
  const COUCHE = Math.PI / 2, OS = [0, 5, 9, 13, 16, 20];
  const os = (J: Float32Array) => OS.map(q => [J[q * 3], J[q * 3 + 1], J[q * 3 + 2]]);
  const ecart = (a: number[][], c: number[][]) => Math.max(...a.map((p, k) => Math.hypot(p[0] - c[k][0], p[1] - c[k][1], p[2] - c[k][2])));
  for (const avant of [false, true]) it(`${avant ? 'à plat ventre' : 'sur le dos'} : couché dès la première image, à la place de qui est tombé pour de bon`, () => {
    const { P, J } = b, pose = (tilt: number) => ({ x: 0, y: 0, h: 0.4, phase: 0, speed: 0, tilt, avant, cle: 7 });
    // le témoin tombe : tilt monte comme dans la simulation, puis il repose 3 s
    P.hide(0); P.look(0, 0, 0x808080, 1); P.probe(0); let t = 900; P.pose(0, pose(0), t);
    for (let k = 1; k <= 180; k++) { t += 1 / 60; P.pose(0, pose(Math.min(COUCHE, k * 0.12)), t); }
    const tombe = os(J); expect(tombe[1][1]).toBeLessThan(0.35);
    // le même corps vu pour la première fois, puis les images suivantes
    P.hide(1); P.look(1, 0, 0x808080, 1); P.probe(1); t = 2000; P.pose(1, pose(COUCHE), t);
    const premiere = os(J); let pire = 0;
    for (let k = 1; k <= 90; k++) { t += 1 / 60; P.pose(1, pose(COUCHE), t); pire = Math.max(pire, ecart(os(J), premiere)); }
    console.log(`B403 ${avant ? 'ventre' : 'dos'} : écart à qui est tombé ${(100 * ecart(premiere, tombe)).toFixed(1)} cm, mouvement ensuite ${(100 * pire).toFixed(1)} cm`);
    expect(ecart(premiere, tombe)).toBeLessThan(0.03);
    expect(pire).toBeLessThan(0.03);
  });
});

describe('posé pour la première fois pendant le relevé (B403)', () => {
  const COUCHE = Math.PI / 2, OS = [0, 5, 9, 13, 16, 20], os = (J: Float32Array) => OS.map(q => [J[q * 3], J[q * 3 + 1], J[q * 3 + 2]]), ecart = (a: number[][], z: number[][]) => Math.max(...a.map((p, k) => Math.hypot(p[0] - z[k][0], p[1] - z[k][1], p[2] - z[k][2])));
  for (const avant of [false, true]) for (const vu of [0.2, 0.5, 0.8]) it(`${avant ? 'à plat ventre' : 'sur le dos'}, relevé à ${100 * vu} % : à sa place dès la première image, puis sans saut`, () => {
    const { P, J } = b, pose = (tilt: number) => ({ x: 0, y: 0, h: 0.4, phase: 0, speed: 0, tilt, avant, cle: 7 }), PAS = COUCHE / 60;
    // le témoin tombe, repose, et se relève en 1 s ; le second n'est posé qu'à partir de `vu`
    P.hide(0); P.look(0, 0, 0x808080, 1); P.hide(1); P.look(1, 0, 0x808080, 1); let t = 3000; P.pose(0, pose(0), t);
    for (let k = 1; k <= 180; k++) { t += 1 / 60; P.pose(0, pose(Math.min(COUCHE, k * 0.12)), t); }
    let av: number[][] | null = null, prem = 0, saut = 0, temoin = 0, avT: number[][] | null = null;
    for (let k = 1; k <= 60; k++) { t += 1 / 60; const tilt = Math.max(0, COUCHE - k * PAS); P.probe(0); P.pose(0, pose(tilt), t); const T = os(J); if (avT) temoin = Math.max(temoin, ecart(avT, T)); avT = T;
      if (k < 60 * vu) continue; P.probe(1); P.pose(1, pose(tilt), t); const z = os(J); if (av) saut = Math.max(saut, ecart(av, z)); else prem = ecart(z, T); av = z; }
    console.log(`B403 relevé ${avant ? 'ventre' : 'dos'} ${vu} : première image à ${(100 * prem).toFixed(1)} cm du témoin, puis au plus ${(100 * saut).toFixed(1)} cm par image (témoin ${(100 * temoin).toFixed(1)})`);
    expect(prem).toBeLessThan(0.05); expect(saut).toBeLessThan(temoin * 1.2 + 0.005);
  });
});

describe('ombre cuite hors de la place (B455)', () => {
  const clamp = (v: number, a: number, c: number) => Math.min(c, Math.max(a, v));
  /** Part de soleil calculée par le nuanceur au point (x, y) du sol quand toute la couche est à l'ombre. */
  const lire = (vs: string) => { const m = /1\.0 - texture2D\( uOmbre, vec2\([^;]+?\) \)\.r[^;]*;/.exec(vs); if (!m) throw new Error('lecture introuvable');
    const f = new Function('gs', 'uOmbreK', 'texture2D', 'vec2', 'uOmbre', 'clamp', 'abs', 'return ' + m[0]) as (...a: unknown[]) => number;
    const k = { x: 0.5 / WORLD.halfW, y: 0.5 / WORLD.halfH };
    return (x: number, y: number) => f({ x, y }, k, () => ({ r: 1 }), () => 0, 0, clamp, Math.abs); };
  const compose = (m: THREE.Material) => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader }; m.onBeforeCompile(sh as never, null as never); return sh.vertexShader; };
  it('à l\'ombre dedans, plein soleil dehors, sans marche au bord, pour les quatre corps', () => {
    const pres = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; ombreRecue(pres);
    const std = (m: THREE.Material) => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh as never, null as never); return sh.vertexShader; };
    b.P.crowd(1);
    const de = (nom: string) => (b.S.children.find(o => o.name === nom) as THREE.InstancedMesh).material as THREE.Material;
    const corps: [string, string][] = [['proche', pres.vertexShader], ['foule', compose(crowdMat(new THREE.DataTexture(new Float32Array(4), 1, 1), [0.2, 0.2, 0.1], new THREE.Scene(), new THREE.Vector2(), new THREE.Vector3()))], ['silhouette', compose(de('foule-silhouettes'))], ['porté', std(de('lot-accessoires'))]];
    for (const [nom, vs] of corps) {
      const sol = lire(vs);
      expect(sol(0, 0), nom).toBe(0); expect(sol(WORLD.halfW - 3, -WORLD.halfH + 3), nom).toBeCloseTo(0, 6);
      for (const [x, y] of [[WORLD.halfW + 0.1, 0], [-WORLD.halfW - 40, 10], [0, WORLD.halfH + 0.1], [30, -WORLD.halfH - 200]]) expect(sol(x, y), `${nom} (${x}, ${y})`).toBe(1);
      for (let d = -4; d < 1; d += 0.05) expect(Math.abs(sol(WORLD.halfW + d + 0.05, 0) - sol(WORLD.halfW + d, 0)), nom).toBeLessThan(0.04);
    }
  });
});
