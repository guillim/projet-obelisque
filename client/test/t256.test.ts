// T256 : rien n'avale la caméra. Mur des Tuileries et grille du jardin ne se tracent que du côté de la place ; guérites, statues
// et troncs s'effacent entre la caméra et le joueur (`efface.ts`) ; et le branchement de la règle dans le rendu (T251 et T256).
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { foot } from '../src/tuning';

// canevas factice : rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }), createElementNS: () => ({ style: {}, getContext: ctx2d, addEventListener() {}, removeEventListener() {} }) };
const { EFFACE, EFFACE_VERT, effacer, partEffacee } = await import('../src/decor/efface');
const { Decor } = await import('../src/decor/contexte');
const { bords, sansDos, MUR_TUILERIES, MUR_FACE, aplatiMur, APLATI_VERT } = await import('../src/decor/bords');
const { guerites, EFFACE_GUERITE } = await import('../src/decor/monuments');
const { EFFACE_TRONC } = await import('../src/decor/arbres');
const { EFFACE_FUT } = await import('../src/decor/reverberes');
const { WORLD, STATICS, EDGE } = await import('@shared/world');

const CORPS: [number, number] = [0.3, 0.3], P = Math.PI;
/** Caméra du jeu à pied : celle de src/tuning.ts, derrière le joueur (repère du rendu : z = −y). */
const cam = (x: number, y: number, h: number) => ({ x: x - foot.camDist * Math.cos(h), y: foot.camHeight, z: -(y - foot.camDist * Math.sin(h)) });
const compile = (m: THREE.Material, lib = THREE.ShaderLib.lambert) => { const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, defines: {} }; m.onBeforeCompile(sh as never, null as never); return sh; };
/** Aire des triangles d'un maillage selon l'axe de leur normale : [est, ouest, dessous]. */
function aires(g: THREE.BufferGeometry): [number, number, number] {
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), r: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < n; i += 3) { const [i0, i1, i2] = [0, 1, 2].map(k => ix ? ix.getX(i + k) : i + k);
    a.fromBufferAttribute(p, i0); b.fromBufferAttribute(p, i1); c.fromBufferAttribute(p, i2); b.sub(a); c.sub(a); b.cross(c); const s = b.length() / 2; b.normalize();
    if (b.x > 0.7) r[0] += s; else if (b.x < -0.7) r[1] += s; else if (b.y < -0.7) r[2] += s; }
  return r;
}

describe('T256 — mur des Tuileries et grille : tracés du seul côté de la place', () => {
  const d = new Decor(new THREE.Scene(), null as never); bords(d);
  const mur = d.scene.getObjectByName('d5-mur') as THREE.Mesh;
  it('le mur n\'a plus aucune face vers le jardin ; sa face côté place est entière ; seul dessous : la saillie du chaperon', () => {
    const [est, ouest, dessous] = aires(mur.geometry), sideL = WORLD.halfH - EDGE.gateHalf;
    expect(est).toBe(0);
    // face ouest : au moins le mur nu sur ses deux moitiés (socle, pilastres et plaques d'ombre s'y ajoutent)
    expect(ouest).toBeGreaterThan(2 * sideL * MUR_TUILERIES.haut);
    // dessous : la saillie du chaperon seule, sur la longueur des deux moitiés
    expect(dessous).toBeCloseTo(2 * sideL * MUR_TUILERIES.chaperon.saillie, 3);
  });
  it('caméra derrière la face : le mur est ramené dans son plan, sans saut ; devant, et vu du ballon, il est intact', () => {
    for (const x of [0, 50, MUR_FACE - 0.01, MUR_FACE]) expect(aplatiMur(x, 2.9)).toBe(0);
    expect(aplatiMur(MUR_FACE + MUR_TUILERIES.aplati.prof, 2.9)).toBe(1); expect(aplatiMur(MUR_FACE + 6, 4)).toBe(1); expect(aplatiMur(MUR_FACE + 6, MUR_TUILERIES.haut + 4)).toBe(0);
    let pire = 0; for (let x = MUR_FACE - 0.5; x < MUR_FACE + 2; x += 0.02) pire = Math.max(pire, Math.abs(aplatiMur(x + 0.02, 2.9) - aplatiMur(x, 2.9)));
    expect(pire).toBeLessThan(0.03); expect(pire).toBeGreaterThan(0.01);
    // le shader du mur porte le même calcul, sur son programme à lui, et le maillage est posé sur la face, sans rotation
    const sh = compile(mur.material as THREE.Material);
    expect(sh.vertexShader).toContain(APLATI_VERT); expect(APLATI_VERT).toContain(MUR_FACE.toFixed(3)); expect(APLATI_VERT).toContain(MUR_TUILERIES.aplati.prof.toFixed(3));
    expect(sh.fragmentShader).not.toContain('vEfface'); expect((mur.material as THREE.Material).customProgramCacheKey()).toContain('|aplati');
    expect(mur.position.x).toBe(MUR_FACE); expect(mur.rotation.y).toBe(0);
    // la face côté place est dans le plan x = 0 du maillage : l'aplatir ne la déplace pas
    mur.geometry.computeBoundingBox(); expect(mur.geometry.boundingBox!.max.x).toBeGreaterThan(1.5);
  });
  it('`sansDos` ôte la face est et le dessous d\'une boîte, garde le reste ; le dessous et la face ouest à la demande', () => {
    const b = () => new THREE.BoxGeometry(2, 3, 5);
    expect(aires(b())).toEqual([15, 15, 10]); expect(sansDos(b()).index!.count).toBe(24); expect(aires(sansDos(b()))).toEqual([0, 15, 0]);
    expect(aires(sansDos(b(), true))).toEqual([0, 15, 10]); expect(aires(sansDos(b(), false, true))).toEqual([0, 0, 0]); expect(sansDos(b(), false, true).index!.count).toBe(18);
  });
  it('la grille n\'a qu\'une face, et elle regarde la place : vue du jardin elle n\'est pas tracée', () => {
    const grilles = d.scene.children.filter(o => (o as THREE.Mesh).isMesh && ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).alphaTest === 0.4 && o.position.x < -WORLD.halfW) as THREE.Mesh[];
    expect(grilles.length).toBe(2);
    for (const g of grilles) { expect((g.material as THREE.Material).side).toBe(THREE.FrontSide);
      const n = new THREE.Vector3().fromBufferAttribute(g.geometry.attributes.normal, 0).applyQuaternion(g.quaternion);
      expect(n.x).toBeCloseTo(1, 5); }
  });
});

describe('T256 — guérites, statues et troncs s\'effacent entre la caméra et le joueur', () => {
  const pav = STATICS.filter(s => s.tag === 'pavilion')[0], rot = Math.atan2(-pav.y, -pav.x), [H, B] = EFFACE_GUERITE;
  /** Part effacée de la guérite quand le joueur est à `r` m de son centre du côté `a` (repère de la guérite), cap `h`. */
  const part = (a: number, r: number, h: number) => { const x = pav.x + r * Math.cos(a + rot), y = pav.y + r * Math.sin(a + rot);
    return partEffacee(cam(x, y, h), { x, y: 0, z: -y }, CORPS, { x: pav.x, z: -pav.y, boite: [B[0], B[1], rot] }, 0, H); };
  it('dos à la guérite sur ses quatre faces et à un angle : effacée en entier', () => {
    for (let k = 0; k < 4; k++) expect(part(k * P / 2, B[0] + 0.45, k * P / 2 + rot)).toBe(1);
    expect(part(P / 4, B[0] * Math.SQRT2 + 0.45, P / 4 + rot)).toBe(1);
  });
  it('le joueur qui longe un mur de la guérite à le toucher, ou qui lui fait face, la garde entière', () => {
    for (let t = -6; t <= 6; t += 0.5) { const r = Math.hypot(B[0] + 0.3, t), a = Math.atan2(t, B[0] + 0.3);
      expect(part(a, r, rot + P / 2)).toBe(0); expect(part(a, r, rot - P / 2)).toBe(0); }
    expect(part(0, B[0] + 0.45, rot + P)).toBe(0); expect(part(0, 9, rot + P)).toBe(0);
  });
  it('en tournant sur place dos au mur, par pas de 0,5° : aucun saut de plus de 0,1', () => {
    let avant = part(0, B[0] + 0.45, rot + P / 2), max = 0, vu0 = false, vu1 = false;
    for (let h = P / 2; h >= -P / 2; h -= P / 360) { const v = part(0, B[0] + 0.45, rot + h); max = Math.max(max, Math.abs(v - avant)); avant = v; vu0 ||= v === 0; vu1 ||= v === 1; }
    expect(max).toBeLessThan(0.1); expect(vu0 && vu1).toBe(true);
  });
  it('la guérite et sa statue suivent la même règle, sur leur matériau ; le bois des arbres aussi, proche et lointain', async () => {
    const d = new Decor(new THREE.Scene(), null as never); guerites(d);
    const g = d.scene.getObjectByName('d5-guerites') as THREE.InstancedMesh, sh = compile(g.material as THREE.Material);
    expect(sh.vertexShader).toContain('vEfface = uEffaceS.w'); expect(sh.fragmentShader).toContain('trame < vEfface ) discard');
    expect(sh.uniforms.uEffaceB.value.toArray()).toEqual(B); expect(sh.uniforms.uEffaceO.value.toArray()).toEqual([0, H]);
    // la boîte est celle du corps de la guérite (6,6 m de côté)
    g.geometry.computeBoundingBox(); expect(B[0]).toBeGreaterThan(3.2); expect(B[0]).toBeLessThan(g.geometry.boundingBox!.max.x);
    const statues = d.scene.children.filter(o => (o as THREE.InstancedMesh).isInstancedMesh && o !== g && (o as THREE.InstancedMesh).instanceMatrix.count === g.count) as THREE.InstancedMesh[];
    expect(statues.length).toBe(2);
    const proche = compile(statues[0].material as THREE.Material, THREE.ShaderLib.standard);
    expect(proche.uniforms.uEffaceB.value.toArray()).toEqual(B); expect(proche.uniforms.uEffaceO.value.toArray()).toEqual([0, H]);
    expect((await import('../src/decor/arbres.ts?raw')).default).toMatch(/effacer\(boisMat, EFFACE_TRONC\[0\], EFFACE_TRONC\[1\]\);\s*\n\s*const mk = /);
    expect(EFFACE_TRONC[0]).toBeGreaterThan(0.2); expect(EFFACE_TRONC[1]).toBeGreaterThan(5.9);
  });
  it('`effacer` pose la règle sur le matériau lui-même : pas de copie, clé de programme propre, ancres trouvées', () => {
    const m = new THREE.MeshLambertMaterial(), cle = m.customProgramCacheKey();
    expect(effacer(m, 0.3, 7)).toBe(m); expect(m.customProgramCacheKey()).not.toBe(cle); expect(m.customProgramCacheKey().endsWith('|efface')).toBe(true);
    const sh = compile(m); expect(sh.vertexShader).toContain('uEffaceB'); expect(sh.uniforms.uEffaceB.value.toArray()).toEqual([0, 0]);
    for (const v of [EFFACE.dedans, EFFACE.dedans + EFFACE.dehors]) expect(EFFACE_VERT).toContain(v.toFixed(3));
  });
  it('un fût ou un tronc à 0,9 et 1,2 m de l\'axe, 2,5 m derrière le joueur, ne reste pas une barre pleine ; à côté du joueur il reste', () => {
    const C = { x: 0, y: 2.9, z: 6 }, M = { x: 0, y: 0, z: 0 }, [R, Hf] = EFFACE_FUT.reverbere;
    for (const [r, h] of [[R, Hf], EFFACE_TRONC]) {
      expect(partEffacee(C, M, CORPS, { x: 0.9, z: 2.5 }, r, h)).toBe(1); expect(partEffacee(C, M, CORPS, { x: 1.2, z: 2.5 }, r, h)).toBeGreaterThan(0.75);
      expect(partEffacee(C, M, CORPS, { x: 0.9, z: 0.3 }, r, h)).toBe(0); expect(partEffacee(C, M, CORPS, { x: 2.3, z: 3 }, r, h)).toBe(0);
    }
  });
});

describe('T251, T256 — le rendu vise le joueur à chaque image, à pied et en voiture', () => {
  it('`viserSujet` est appelé dans chaque branche de la caméra, entre sa pose et le tracé', async () => {
    const src = (await import('../src/jeu/rendu.ts?raw')).default as string, lignes = src.split('\n');
    const appels = lignes.map((l, i) => [l, i] as const).filter(([l]) => /^\s*viserSujet\(/.test(l));
    expect(appels.length).toBe(2);
    const [auto, pied] = appels;
    expect(auto[0]).toContain('viserSujet(x, c.pose.z, -y, moto ? 0.4 : 0.95, moto ? 1.1 : 2.3);');
    expect(pied[0]).toContain('viserSujet(x, meBody.fly.alt + meBody.z, -y, 0.3, 0.3);');
    // chaque appel suit la pose de la caméra de sa branche et précède son `lookAt` ; le tracé (`people.commit`) vient après
    const avant = (i: number, motif: RegExp) => { for (let k = i - 1; k >= 0; k--) if (motif.test(lignes[k])) return k; return -1; };
    const apres = (i: number, motif: RegExp) => lignes.findIndex((l, k) => k > i && motif.test(l));
    for (const [, i] of appels) { expect(i - avant(i, /camera\.position\.set\(/)).toBeLessThan(8); expect(avant(i, /camera\.position\.set\(/)).toBeGreaterThan(0); expect(apres(i, /camera\.lookAt\(tmp\)/) - i).toBeLessThan(6); }
    expect(avant(auto[1], /camera\.position\.set\(/)).not.toBe(avant(pied[1], /camera\.position\.set\(/));
    expect(apres(pied[1], /people\.commit\(/)).toBeGreaterThan(pied[1]);
    expect(src).toContain("import { viserSujet } from '../decor/efface';");
  });
});
