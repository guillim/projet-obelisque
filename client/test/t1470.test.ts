// T1470 : essai « ?corps=1 » (ombre propre par capsules, tissu). Le texte même de la capsule est exécuté ; les bouts des capsules sont lus dans la
// ligne d'os que le moteur remplit, sur le vrai corps h1 du paquet commité.
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const dire = (...a: unknown[]) => { if (process.env.T1470_MESURE) process.stderr.write('T1470 ' + a.join(' ') + '\n'); };

type V = { x: number; y: number; z: number; w: number };
type Capsule = (a: V, b: V, p: V, n: V, l: V, k: number, o: { x: number; y: number }) => void;
const sol: Record<string, unknown> = { clamp: (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), smoothstep: (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b), max: Math.max, min: Math.min, sqrt: Math.sqrt };
/** La fonction du nuanceur, mot pour mot, déclarations mises à part. */
function executer(glsl: string): Capsule {
  const corps = glsl.slice(glsl.indexOf('{') + 1, glsl.lastIndexOf('}')).replace(/float /g, 'let ');
  const fn = new Function('a', 'b', 'p', 'n', 'l', 'k', 'o', ...Object.keys(sol), corps); return (...a) => { fn(...a, ...Object.values(sol)); };
}
/** Les textes et réglages du corps proche d'un modèle, tels que Three.js les compilerait. */
const nuanceur = (m: THREE.Material) => { const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; m.onBeforeCompile(sh as never, null as never); return sh; };
const v = (x: number, y: number, z: number, w = 0): V => ({ x, y, z, w });
const charger = async (search: string) => { vi.resetModules(); vi.stubGlobal('location', { search, hash: '#test', pathname: '/', hostname: 'localhost', protocol: 'http:', href: 'http://localhost/' }); return import('../src/personnages/essai-corps'); };
afterAll(() => { vi.unstubAllGlobals(); });

describe('T1470 : une capsule', () => {
  let capsule: Capsule, C: typeof import('../src/personnages/essai-corps');
  beforeAll(async () => { C = await charger('?corps=1'); capsule = executer(C.CAPSULE_GLSL); });
  // segment vertical de rayon 5 cm, soleil à l'horizontale selon +x, point éclairé de face
  const A = v(0, 1, 0, 0.05), H = v(0, 1.5, 0), L = v(1, 0, 0);
  const vu = (p: V, l = L, k = 1, n = v(1, 0, 0)) => { const o = { x: 1, y: 1 }; capsule(A, H, p, n, l, k, o); return o; };
  it('arrête le soleil derrière elle, pas devant, ni à côté, ni au-delà de ses bouts', () => {
    expect(vu(v(-0.15, 1.2, 0)).x).toBe(0);
    expect(vu(v(0.15, 1.2, 0)).x).toBe(1); expect(vu(v(-0.15, 1.2, 0.2)).x).toBe(1); expect(vu(v(-0.15, 1.7, 0)).x).toBe(1); expect(vu(v(-0.15, 0.8, 0)).x).toBe(1);
    // qui appartient au membre n'en reçoit rien
    expect(vu(v(-0.15, 1.2, 0), L, 0)).toEqual({ x: 1, y: 1 });
  });
  it('bord au rayon, pénombre progressive, soleil parallèle au segment sans division nulle', () => {
    const q = C.CAPSULES.penombre[0] + C.CAPSULES.penombre[1] * 0.15, s = (z: number) => vu(v(-0.15, 1.2, z)).x;
    expect(s(0.05)).toBeCloseTo(0.5, 2); expect(s(0.05 - q * 1.02)).toBe(0); expect(s(0.05 + q * 1.02)).toBe(1);
    let d = 0; for (let z = 0; z < 0.12; z += 0.001) d = Math.max(d, s(z + 0.001) - s(z)); expect(d).toBeLessThan(0.06);
    expect(vu(v(0, 0.7, 0), v(0, 1, 0)).x).toBeLessThan(0.05); expect(vu(v(0.2, 0.7, 0), v(0, 1, 0)).x).toBe(1);
  });
  it('cache le ciel à qui la regarde, selon rayon sur distance', () => {
    const c = (d: number, n = 1) => 1 - vu(v(-d, 1.2, 0), L, 1, v(n, 0, 0)).y;
    expect(c(0.05)).toBeCloseTo(C.CAPSULES.ciel, 5); expect(c(0.1)).toBeCloseTo(C.CAPSULES.ciel / 2, 5); expect(c(0.1, -1)).toBe(0);
  });
});

describe('T1470 : sur h1, dans la pose du jeu', () => {
  it('le moteur range les bouts des capsules ; le bras devant le torse y fait son ombre, et elle part avec lui', async () => {
    const C = await charger('?corps=1'), { banc } = await import('./banc-pose'), { chargerPaquet } = await import('./banc-tenue'), { B, NB } = await import('../src/personnages/squelette'), { LUM } = await import('../src/personnages/materiaux'), { SH } = await import('../src/soleil');
    const capsule = executer(C.CAPSULE_GLSL), b = await banc(2); await chargerPaquet(b);
    const PAS = (NB * 3 + 1 + C.TEXELS_CAPSULES) * 4, cam = new THREE.PerspectiveCamera(60, 2, 0.5, 1500);
    const mailles = () => b.S.children.filter((o): o is THREE.InstancedMesh => /^proche-\d-0$/.test(o.name)), h1 = mailles()[0];
    const os = () => nuanceur(h1.material as THREE.Material).uniforms.uBones.value as THREE.DataTexture;
    const g = h1.geometry, P = g.attributes.position, N = g.attributes.normal, bi = g.attributes.aBi, bw = g.attributes.aBw, vus = [...new Set(Array.from(g.index!.array).slice(g.drawRange.start, g.drawRange.start + g.drawRange.count))];
    const TRONC = new Set([B.pelvis, B.spine_01, B.spine_02, B.spine_03, B.neck_01, B.clavicle_l, B.clavicle_r]);
    /** Part des sommets du devant du tronc mis à l'ombre ; `sans` : bras éloignés de 50 m. */
    const mesurer = (pose: Record<string, unknown>, cap: number, sans = false) => {
      b.P.hide(1); b.P.look(0, 0, 0x808080); for (let k = 0; k < 90; k++) b.P.pose(0, { x: 5, y: 0, h: cap, phase: 0, speed: 0, ...pose }, 100 + k / 30);
      cam.position.set(9, 1.6, 0); cam.lookAt(5, 1.2, 0); cam.updateMatrixWorld(); b.P.commit(0, 0, cam);
      const d = os().image.data as unknown as Float32Array, D = (NB * 3 + 1) * 4, M = new THREE.Vector3(), Q = new THREE.Vector3(), l = LUM.uSunDir.value as THREE.Vector3;
      expect(h1.count).toBe(1); expect(os().image.width * 4).toBe(PAS);
      const bout = (j: number) => v(d[D + j * 4] + (sans && j < 6 ? 50 : 0), d[D + j * 4 + 1], d[D + j * 4 + 2], d[D + j * 4 + 3]);
      let n = 0, noirs = 0, ciel = 0;
      for (const i of vus) {
        let tronc = 0, gauche = 0, droite = 0; M.set(0, 0, 0); Q.set(0, 0, 0);
        for (let c = 0; c < 4; c++) { const o = bi.getComponent(i, c), w = bw.getComponent(i, c); if (TRONC.has(o)) tronc += w; if (o >= B.upperarm_l && o <= B.hand_l) gauche += w; if (o >= B.upperarm_r && o <= B.hand_r) droite += w;
          for (let q = 0; q < 3; q++) { const m = o * 12 + q * 4, e = d[m] * P.getX(i) + d[m + 1] * P.getY(i) + d[m + 2] * P.getZ(i) + d[m + 3], u = d[m] * N.getX(i) + d[m + 1] * N.getY(i) + d[m + 2] * N.getZ(i); M.setComponent(q, M.getComponent(q) + w * e); Q.setComponent(q, Q.getComponent(q) + w * u); } }
        Q.normalize(); if (tronc < 0.95 || M.y < 1 || M.y > 1.5 || Q.dot(l) < 0.15) continue;
        const o = { x: 1, y: 1 }, p = v(M.x, M.y, M.z), q = v(Q.x, Q.y, Q.z), s = v(l.x, l.y, l.z);
        for (const [j, k] of [[0, 1 - gauche], [3, 1 - droite]]) { capsule(bout(j), bout(j + 1), p, q, s, k, o); capsule(bout(j + 1), bout(j + 2), p, q, s, k, o); }
        n++; if (o.x < 0.5) noirs++; ciel += 1 - o.y;
      }
      return { n, noirs: noirs / n, ciel: ciel / n };
    };
    LUM.uSunDir.value.set(-SH.dx, 1 / SH.k, SH.dy).normalize();
    // face au soleil : le cap qui met le ventre vers lui
    const face = Math.atan2(-LUM.uSunDir.value.z, LUM.uSunDir.value.x) + 0.5, tenu = mesurer({ hold: true }, face), sans = mesurer({ hold: true }, face, true), repos = mesurer({}, face);
    dire('bras devant', JSON.stringify(tenu), 'bras retirés', JSON.stringify(sans), 'bras ballants', JSON.stringify(repos));
    expect(tenu.n).toBeGreaterThan(50); expect(sans.noirs).toBe(0); expect(sans.ciel).toBeLessThan(1e-4);
    // bras plié devant le torse : plus d'un sommet éclairé sur dix passe à l'ombre ; bras le long du corps, moins de la moitié de cela
    expect(tenu.noirs).toBeGreaterThan(0.1); expect(repos.noirs).toBeLessThan(tenu.noirs / 2); expect(tenu.ciel).toBeGreaterThan(repos.ciel);
  }, 60000);
});

describe('T1470 : le drapeau', () => {
  const corps = async (search: string) => {
    const C = await charger(search), { banc } = await import('./banc-pose'), { chargerPaquet } = await import('./banc-tenue'), b = await banc(2); await chargerPaquet(b);
    const ms = b.S.children.filter((o): o is THREE.InstancedMesh => /^proche-\d-0$/.test(o.name)).map(o => nuanceur(o.material as THREE.Material));
    return { C, ms, larg: ms.map(m => (m.uniforms.uBones.value as THREE.DataTexture).image.width) };
  };
  it('éteint : rien de l’essai dans le texte ni dans la texture d’os ; allumé : même texte pour tous, un seul modèle actif', async () => {
    const non = await corps(''), oui = await corps('?corps=1');
    expect(non.ms.length).toBe(8); expect(oui.ms.length).toBe(8);
    for (const m of non.ms) { expect(m.vertexShader + m.fragmentShader).not.toMatch(/uEssai|vPropre|capsule|gTissu/); expect(m.uniforms.uEssai).toBeUndefined(); }
    expect(new Set(non.larg)).toEqual(new Set([67])); expect(oui.larg).toEqual([67 + oui.C.TEXELS_CAPSULES, ...Array(7).fill(67)]);
    expect(oui.ms.map(m => m.uniforms.uEssai.value)).toEqual([1, ...Array(7).fill(0)]);
    // le programme est partagé (clé « proche ») : un texte différent d'un modèle à l'autre donnerait à tous celui du premier compilé
    expect(new Set(oui.ms.map(m => m.vertexShader)).size).toBe(1); expect(new Set(oui.ms.map(m => m.fragmentShader)).size).toBe(1);
  });
});
