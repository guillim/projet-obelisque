// T431 : les gens en moins d'appels de dessin. Un modèle de la foule (quatre niveaux), un corps éloigné du paquet (deux niveaux) et les quatre objets
// portés partent chacun en un appel (lots.ts), avec les mêmes personnes, les mêmes matrices et les mêmes teintes que les maillages d'avant,
// qui restent dans la scène comme fiches. Une séparation remise, une fiche dessinée ou une valeur mal rangée fait échouer un test.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeCrowd } from '@shared/concert';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { GENRE_FOULE, GENRE_PROMENEUR } from '../src/personnages/rendu';
import { Lot, boutABout, lotir, parClasse, Fiches } from '../src/personnages/lots';
import { crowdMat, matFondu } from '../src/personnages/materiaux';
import { cartesAttente, matProche } from '../src/personnages/proches';

const N = 40; let b: Banc, t = 100, foule: ReturnType<Banc['P']['crowd']>;
const cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500);
const noms = (re: RegExp) => b.S.children.filter((o): o is THREE.InstancedMesh => re.test(o.name));
const lots = (re = /^lot-/) => b.S.children.filter((o): o is Lot => o instanceof Lot && re.test(o.name));
const ficheDe = (l: Lot) => { const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: (l.name.includes('proche') || l.name.includes('acc') ? THREE.ShaderLib.standard : THREE.ShaderLib.basic).vertexShader, fragmentShader: (l.name.includes('proche') || l.name.includes('acc') ? THREE.ShaderLib.standard : THREE.ShaderLib.basic).fragmentShader }; l.material.onBeforeCompile(sh as never, null as never); return sh; };
/** Une foule mêlée : promeneurs du paquet de 1 à 24 m devant la caméra, et 60 personnes de la foule aux quatre niveaux. */
const image = (pas = 0) => {
  t += 1 / 60; cam.position.set(0, 2.9, 0); cam.lookAt(10, 1.2, 0); cam.updateMatrixWorld();
  for (let i = 0; i < N; i++) { b.P.look(i, i % 10, 0x808080, i % 3 ? GENRE_PROMENEUR : GENRE_FOULE); b.P.pose(i, { x: 3 + i * 0.6 + pas, y: (i % 5 - 2) * 0.8, h: 1, phase: t * 6, speed: 1.4 }, t); }
  foule.begin(); const ten = Float32Array.from([0.5, 0.3, 0.2, 0.1, 0.2, 0.3, 0.3, 0.2, 0.1, 1.1, 1, 1, 3]);
  for (let i = 0; i < 60; i++) { ten[0] = i / 60; ten[10] = 0.95 + i / 600; foule.add(i % 7, i % 4, 10 + i * 0.3, i % 9 - 4, 0, i, 0, (i % 10) / 10, ten, 0); }
  foule.end(true); b.P.commit(0, 0, cam);
};
const calls = (l: Lot, avec: boolean) => {
  const appels: { genre: string; nb: number[]; inst: number[]; debuts: number[] }[] = [], info: number[][] = [];
  const gl = { TRIANGLES: 4, UNSIGNED_INT: 5125, UNSIGNED_SHORT: 5123, drawElementsInstanced: (_m: number, nb: number, _t: number, d: number, i: number) => appels.push({ genre: 'un', nb: [nb], inst: [i], debuts: [d] }) };
  const ext = { multiDrawElementsInstancedWEBGL: (_m: number, nb: Int32Array, _a: number, _t: number, d: Int32Array, _b: number, i: Int32Array, _c: number, n: number) => appels.push({ genre: 'lot', nb: [...nb.subarray(0, n)], inst: [...i.subarray(0, n)], debuts: [...d.subarray(0, n)] }) };
  l.onAfterRender({ getContext: () => gl, extensions: { has: () => avec, get: () => ext }, info: { update: (...a: number[]) => info.push(a) } } as never, null as never, null as never, l.geometry);
  return { appels, info };
};

describe('T431 : les gens dessinés par lots', () => {
  beforeAll(async () => { b = await banc(N); foule = b.P.crowd(makeCrowd().n); await chargerPaquet(b); image(); for (let k = 0; k < 6; k++) image(); }, 60000);

  it('un seul maillage dessiné par modèle de foule, par corps éloigné et pour les objets : la foule et les deux niveaux éloignés ne repartent pas niveau par niveau', () => {
    const vues = (re: RegExp) => noms(re).filter(m => m.count), dessinables = b.S.children.filter(o => o.layers.mask && (o as THREE.Mesh).isMesh && /^(foule-\d|proche-\d-[12]|accessoires)/.test(o.name));
    expect(dessinables.map(o => o.name)).toEqual([]);
    const avant = vues(/^(foule-\d|proche-\d-[12]|accessoires)/).length, apres = lots().filter(l => l.visible).length;
    expect(new Set(vues(/^foule-\d-\d$/).map(m => m.name.slice(-1))).size).toBe(4); expect(vues(/^proche-\d-1$/).length).toBeGreaterThan(2); expect(vues(/^proche-\d-2$/).length).toBeGreaterThan(2);
    expect(lots(/^lot-foule-\d$/).length).toBe(7); expect(lots(/^lot-accessoires$/).length).toBe(1);
    expect(apres).toBeLessThanOrEqual(avant * 0.6);
  });
  it('mêmes personnes et mêmes triangles qu’en maillages séparés, en un appel ; un par morceau sans l’extension', () => {
    let tri = 0; for (const m of noms(/^(foule-\d|proche-\d-[12]|accessoires)/)) tri += m.count * m.geometry.index!.count;
    for (const avec of [true, false]) { let s = 0; for (const l of lots().filter(q => q.visible)) { const { appels, info } = calls(l, avec), n = l.personnes.filter(x => x > 0).length;
      expect(appels.length, l.name).toBe(avec ? 1 : n); expect(info.length).toBe(appels.length); for (const [nb, , i] of info) s += nb * i;
      expect(appels.flatMap(a => a.inst)).toEqual(l.personnes.filter(x => x > 0)); } expect(s).toBe(tri); }
  });
  it('chaque valeur est à sa place : matrice, teintes, ligne des os et motif de la foule ; teintes des corps du paquet ; objets', () => {
    let vus = 0;
    for (const l of lots(/^lot-foule-\d$/)) { const T = ficheDe(l).uniforms.uLot.value.image as { data: Float32Array; width: number };
      for (let n = 0; n < 4; n++) { const m = noms(new RegExp(`^foule-${l.name.slice(-1)}-${n}$`))[0], A = m.geometry.attributes, M = new THREE.Matrix4();
        for (let k = 0; k < m.count; k++) { vus++; m.getMatrixAt(k, M); const o = (n * T.width + k * 6) * 4, e = M.elements, d = T.data;
          expect([...d.subarray(o, o + 12)]).toEqual([0, 1, 2].flatMap(r => [e[r], e[r + 4], e[r + 8], e[r + 12]].map(Math.fround)));
          expect([...d.subarray(o + 12, o + 24)]).toEqual([A.aShirt.getX(k), A.aShirt.getY(k), A.aShirt.getZ(k), A.aRow.getX(k), A.aBas.getX(k), A.aBas.getY(k), A.aBas.getZ(k), A.aRow.getY(k), A.aChev.getX(k), A.aChev.getY(k), A.aChev.getZ(k), A.aChev.getW(k)]); } } }
    expect(vus).toBeGreaterThanOrEqual(60);
    let loin = 0; for (const l of lots(/^lot-proche-\d$/)) { const T = ficheDe(l).uniforms.uLot.value.image as { data: Float32Array; width: number };
      for (const n of [0, 1]) { const m = noms(new RegExp(`^proche-${l.name.slice(-1)}-${n + 1}$`))[0], A = m.geometry.attributes; for (let k = 0; k < m.count; k++) { loin++; const o = (n * T.width + k * 4) * 4; expect([...T.data.subarray(o, o + 13)]).toEqual([A.aShirt, A.aBas, A.aChev].flatMap(a => [a.getX(k), a.getY(k), a.getZ(k), a.getW(k)]).concat(A.aFondu.getX(k))); } } }
    expect(loin).toBeGreaterThan(8);
    const l = lots(/^lot-accessoires$/)[0], T = ficheDe(l).uniforms.uLot.value.image as { data: Float32Array; width: number }; let portes = 0;
    ['sac', 'sacoche', 'chapeau', 'lunettes'].forEach((nom, n) => { const m = noms(new RegExp(`^accessoires-${nom}$`))[0], M = new THREE.Matrix4(); expect(l.personnes[n]).toBe(m.count); for (let k = 0; k < m.count; k++) { portes++; m.getMatrixAt(k, M); const o = (n * T.width + k * 4) * 4; expect([T.data[o + 3], T.data[o + 7], T.data[o + 11], T.data[o + 15]]).toEqual([M.elements[12], M.elements[13], M.elements[14], m.geometry.attributes.aAcc.getW(k)]); } });
    expect(portes).toBeGreaterThan(0);
  });
  it('un pas de ±20 cm autour de chaque place : chacun reste compté dans son lot, au même niveau que sa fiche', () => {
    for (let k = 0; k < 24; k++) { image(k % 2 ? 0.2 : -0.2); for (const l of lots(/^lot-proche-\d$/)) expect(l.personnes, l.name).toEqual([1, 2].map(n => noms(new RegExp(`^proche-${l.name.slice(-1)}-${n}$`))[0].count)); }
  });
  it('chaque sommet sait de quel morceau il est, sous le nom que le nuanceur lit', () => {
    const g = (x: number) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([x, 0, 0, x, 1, 0, x, 0, 1]), 3)); q.setAttribute('aClasse', new THREE.BufferAttribute(new Uint8Array([4, 1, 2]), 1)); q.setIndex([0, 1, 2]); return q; };
    const q = boutABout([g(5), g(7)], 'aClasse', [3, 1]); expect(Object.keys(q.g.attributes).sort()).toEqual(['aClasseN', 'position']);
    expect([...q.g.attributes.aClasseN.array]).toEqual([28, 25, 26, 12, 9, 10]); expect([...q.g.index!.array]).toEqual([0, 1, 2, 3, 4, 5]); expect([q.debuts, q.nombres]).toEqual([[0, 3], [3, 3]]);
    // chaque attribut que déclare le nuanceur d'un lot existe dans sa géométrie : sinon WebGL lit 0 et tout le monde prend le premier morceau
    for (const l of lots()) { const vs = ficheDe(l).vertexShader; for (const [, nom] of vs.matchAll(/\battribute\s+\w+\s+(\w+)\s*;/g)) if (!/^(aUv2|aFw|aSm)$/.test(nom)) expect(Object.keys(l.geometry.attributes), `${l.name} : ${nom}`).toContain(nom); }
  });
  it('le programme partagé avec les gabarits ne porte aucun nombre propre à un lot, et aucun attribut d’instance', () => {
    const os = new THREE.DataTexture(new Float32Array(4), 1, 1), S = new THREE.Scene(), texte = (m: THREE.Material, lib: { vertexShader: string; fragmentShader: string }) => { const sh = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader }; m.onBeforeCompile(sh as never, null as never); return sh.vertexShader; };
    const plan = { niveau: 'gl_VertexID >= uLotNv ? 1 : 0', avant: 'uniform int uLotNv;', matrice: false, champs: [['aShirt', 'lotT( 0 )'], ['aBas', 'lotT( 1 )'], ['aChev', 'lotT( 2 )'], ['aFondu', 'lotT( 3 ).x']] as const };
    const un = (cap: number) => texte(lotir(matFondu(matProche(cartesAttente(), os, false, false, S)), plan, new Fiches(cap, 4, 2), cap), THREE.ShaderLib.standard);
    expect(un(1)).toBe(un(115)); expect(un(1)).not.toMatch(/attribute\s+\w+\s+(aShirt|aBas|aChev|aFondu)\b/); expect(un(1)).toContain('textureSize( uLot, 0 ).x / 4');
    const C = parClasse('aClasse'), f = texte(lotir(crowdMat(os, [0.2, 0.2, 0.1], S, new THREE.Vector2(), new THREE.Vector3()), { niveau: C.niveau, matrice: true, champs: [...C.champs, ['aRow', 'lotT( 3 ).xy']] }, new Fiches(9, 6, 4)), THREE.ShaderLib.basic);
    expect(f).toContain('attribute float aClasseN;'); expect(f).not.toContain('attribute vec2 aRow;'); expect((f.match(/gl_InstanceID/g) ?? []).length).toBe(2);
    expect(() => texte(lotir(crowdMat(os, [0.2, 0.2, 0.1], S, new THREE.Vector2(), new THREE.Vector3()), { niveau: '0', matrice: true, champs: [['aAbsent', 'lotT( 3 ).x']] }, new Fiches(9, 6, 4)), THREE.ShaderLib.basic)).toThrow('aAbsent');
  });
});
