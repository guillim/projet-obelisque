// T767 (docs/lieux/devantures-hd.md) : une devanture faite d'un seul maillage (sans métier) a la lumière de sa salle cuite dans `aFen` : le pixel sort de
// la matière commune avant l'éclairage, sans maillage, programme ni attribut de plus. Vrais paquets, montés par le vrai moteur ; le ciel est inventé.
// Les boutiques sont prises par l'absence de métier, jamais par leur nom : la suivante est vérifiée sans rien ajouter ici.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { nomPaquet, paquetMetier, paquetPres, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { brancherZones, etatZones, imageZones, pasZones, viserZones } from '../src/zones/zones';
import { aFiger, CIEL_BAS, FIGE, FIGER, figerDedans } from '../src/zones/pres-lumiere';
import { fenetreShader } from '../src/decor/fenetres-nuit';
import { LUM } from '../src/personnages/materiaux';
import { LIEUX } from '@shared/gp';
import { comparer, texel } from './lumiere-attendue.mjs';

const finir = it => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
const VERS = [-0.793, 0.507, 0.336], texte = nom => readFileSync(new URL(`../public/zones/${nom}`, import.meta.url), 'utf8');
const ouvrir = async c => { const s = texte(nomPaquet(c)); return lirePaquet(await decompresser(deBase64(s)), c, s.length); };
const CAS = ZONES.flatMap((z, k) => (z.pres ?? []).map(p => ({ k, z, p }))), SEULES = CAS.filter(c => !c.p.metier && c.p.nx * VERS[0] - c.p.ny * VERS[2] < 0);
const lumiere = vers => ({ ciel: [0.27, 0.33, 0.46], sol: [0.32, 0.26, 0.18], soleil: [3.1, 2.5, 1.8], vers, env: 1 }), METAL = { levee: 0.22, reflet: 1.9 };
const profondeur = (a, i, p) => (a[3 * i] - p.x) * p.nx + (-a[3 * i + 2] - p.y) * p.ny;

describe('la matière commune', () => {
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; fenetreShader(sh); const f = sh.fragmentShader;
  it('un pixel figé sort après sa couleur et avant le masque, les reflets et les lumières, avec la même fin que les autres', () => {
    const sortie = f.match(/if \( vFenB\.y < (-[\d.]+) \) \{[^]*?return; \}/); expect(sortie).not.toBeNull();
    // 1 est ce que lit un maillage sans `aFen`, 0 ce que porte celui de toute façade
    expect(FIGE).toBeLessThan(+sortie[1]); expect(+sortie[1]).toBeLessThan(0);
    expect(f.indexOf(sortie[0])).toBeGreaterThan(f.indexOf('#include <color_fragment>')); for (const s of ['roughnessmap_fragment', 'normal_fragment_maps', 'lights_fragment_begin', 'emissivemap_fragment']) expect(f.indexOf(`#include <${s}>`), s).toBeGreaterThan(f.indexOf(sortie[0]));
    expect(sortie[0].match(/#include <\w+>/g)).toEqual(['#include <opaque_fragment>', '#include <tonemapping_fragment>', '#include <colorspace_fragment>']);
    expect(sh.vertexShader).toContain(`if ( aFen.w < ${sortie[1]} ) vFenC = aFen.xyz;`); expect(sh.uniforms.uVoileFige.value).toEqual([0, 0, 0]);
  });
  it('sa couleur : la carte fois le gain, plus le voile', () => {
    // la ligne du nuanceur, calculée pour un canal : 0,5 de carte, 1,4 de gain, 0,03 de voile
    const [, calcul] = f.match(/if \( vFenB\.y < -[\d.]+ \) \{ vec3 outgoingLight = ([\w.+*\-/ ()]+);/); expect(new Function('diffuseColor', 'vFenC', 'uVoileFige', `return ${calcul};`)({ rgb: 0.5 }, 1.4, 0.03)).toBeCloseTo(0.73, 9);
  });
  it('aucun attribut ni aucune variable passée au pixel de plus que ceux des fenêtres de nuit', () => {
    expect(sh.vertexShader.match(/attribute \w+ \w+;/g)).toEqual(['attribute vec4 aFen;']); expect(f.match(/varying vec\d vFen\w+;/g)).toHaveLength(2);
  });
});

describe('ce qui se fige, sur un maillage inventé', () => {
  // la façade regarde +x ; quatre triangles : au fond et mat, au fond et en laiton, au fond et verni, dans la vitrine
  const P = [[-2, 0.1], [-2, 0.4], [-2, 0.6], [-0.1, 0.1]], M = { l: 8, h: 1, data: Uint8Array.from([[0, 230, 0], [0, 230, 0], [0, 230, 0], [0, 230, 255], [0, 230, 0], [0, 40, 0], [0, 40, 0], [0, 230, 0]].flatMap(t => [...t, 255])) };
  const maille = idx => ({ idx: Uint16Array.from(idx), att: {
    position: { a: Float32Array.from(P.flatMap(([x]) => [x, 0, 0, x, 1, 0, x, 0, 1])), t: 3 }, normal: { a: Float32Array.from(P.flatMap(() => [1, 0, 0, 1, 0, 0, 1, 0, 0])), t: 3 },
    uv: { a: Float32Array.from(P.flatMap(([, u]) => [u, 0.5, u + 0.05, 0.5, u, 0.9])), t: 2 }, aFen: { a: new Float32Array(48), t: 4 } } });
  const TOUS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], c = { x: 0, y: 0, nx: 1, ny: 0 }, quoi = (m, vers = VERS) => [...finir(aFiger(m, M, c, vers))];
  it('le fond mat seul : ni laiton, ni verni, ni ce qui est contre la vitre', () => { expect(quoi(maille(TOUS))).toEqual([1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]); });
  it('un satiné (150 sur 255) reste éclairé, un mat (170) se fige : à 150, les sacs de Théma perdaient un reflet qui se voyait', () => {
    const de = v => { const N = { ...M, data: M.data.map((q, i) => (i % 4 === 1 && q === 230 ? v : q)) }; return [...finir(aFiger(maille(TOUS), N, c, VERS))].slice(0, 3); };
    expect(de(150)).toEqual([0, 0, 0]); expect(de(170)).toEqual([1, 1, 1]);
  });
  it('un sommet partagé avec un triangle éclairé garde le sien éclairé, et de proche en proche', () => {
    expect(quoi(maille([...TOUS, 2, 3, 4]))).toEqual(Array(12).fill(0));
  });
  it('rien au soleil', () => { expect(quoi(maille(TOUS), VERS.map(v => -v))).toEqual(Array(12).fill(0)); });
  it('une carte répétée n\'est pas lue d\'avance : elle reste éclairée', () => { const m = maille(TOUS); m.att.uv.a[2] = 1.4; expect(quoi(m)).toEqual(Array(12).fill(0)); });
  it('rien à figer : pas de voile, `aFen` intact', () => { const m = maille(TOUS); expect(finir(figerDedans(m, M, { ...c, x: -9 }, { l: 1, h: 1, px: Float32Array.from([1, 1, 1]) }, lumiere(VERS), METAL))).toBeNull(); expect(m.att.aFen.a.every(v => v === 0)).toBe(true); });
});

describe('le Grand Prix', () => {
  it('change la lumière sans fermer ses lieux : aucune devanture HD, avec ou sans métier, dans aucun d\'eux', () => {
    expect(LIEUX.length).toBeGreaterThan(0); for (const n of LIEUX) { const z = ZONES.find(q => q.nom === n); expect(z, n).toBeDefined(); expect((z.pres ?? []).map(p => p.cle), n).toEqual([]); }
    expect(CAS.length).toBeGreaterThan(0);   // et la donnée lue est bien celle qui les porte ailleurs
  });
});

const REFLETS = [0.24, 0.3, 0.42], ENV = 0.8;   // un ciel uni, d'une couleur à lui, et une intensité qui n'est pas celle par défaut
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(140); let t = 0, heure = 0;
async function image1(x, y) { t += 1 / 60; pasZones(t, x, y, 0, 0, true, false, [], Infinity); camera.position.set(x, 2, -y); scene.updateMatrixWorld(); imageZones(false); await new Promise(r => setImmediate(r)); }
describe('dans le jeu', () => {
  beforeAll(async () => {
    const noms = new Set(['lointain-plat']), cats = [...new Set(CAS.map(c => c.z))];
    for (const c of [...cats, ...cats.flatMap(z => z.pres.map(p => paquetPres(z.nom, p))), ...[...new Set(cats.flatMap(z => z.pres.flatMap(p => p.metier ?? [])))].map(paquetMetier)]) { const q = await ouvrir(c); for (const m of q.mats) noms.add(m.base); for (const m of [...q.mailles, ...q.inst ?? []]) if (m.mat) noms.add(m.mat); }
    for (const n of noms) { const m = n === 't38-vitres' ? new THREE.MeshStandardMaterial() : new THREE.MeshLambertMaterial(); m.name = n; if (n === 't38-vitres') { m.onBeforeCompile = fenetreShader; m.customProgramCacheKey = () => 'vitres'; } scene.add(new THREE.Mesh(new THREE.BufferGeometry(), m), new THREE.InstancedMesh(new THREE.BufferGeometry(), m, 1)); }
    CIEL_BAS.px = Float32Array.from({ length: 3 * 64 * 32 }, (_, i) => REFLETS[i % 3]); scene.environmentIntensity = ENV; LUM.uSunDir.value.fromArray(VERS); LUM.uSky.value.setRGB(0.27, 0.33, 0.46); LUM.uGround.value.setRGB(0.32, 0.26, 0.18); LUM.uSun.value.setRGB(3.1, 2.5, 1.8);
    vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
    vi.stubGlobal('fetch', async u => new Response(texte(u.split('/').pop()))); vi.stubGlobal('DecompressionStream', undefined); vi.stubGlobal('createImageBitmap', async () => ({ width: 4, height: 4, close() {} }));
    vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + 0.01, t * 1000)));
    brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera, veille: () => {} });
  }, 120000);
  afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const vus = [];
  const montrer = async ({ k, z, p }) => {
    const P = () => etatZones()[k].pres.find(q => q.cle === p.cle); viserZones(k, -1); for (let i = 0; i < 6000 && !P().montree; i++) await image1(p.x + 4 * p.nx, p.y + 4 * p.ny);
    expect(P()).toMatchObject({ montree: true, raison: '' }); const l = []; scene.traverse(o => { if (o.isMesh && o.name.startsWith(`zone-${z.nom}-pres-${p.cle}-`)) l.push(o); }); return { l, q: await ouvrir(paquetPres(z.nom, p)) };
  };
  it('il existe une devanture sans métier, à l\'ombre', () => { expect(SEULES.length).toBeGreaterThan(0); });
  it.each(SEULES.map(c => [`${c.z.nom} ${c.p.cle}`, c]))('%s : sa salle est figée, dans le même maillage', async (_n, c) => {
    const { l, q } = await montrer(c); expect(l).toHaveLength(q.mailles.length); let figes = 0, satines = 0;
    for (const o of l) {
      const b = q.mailles.find(m => o.name.endsWith(`-${m.nom}`)), g = o.geometry, fen = g.attributes.aFen; expect(Object.keys(g.attributes).sort()).toEqual(Object.keys(b.att).sort()); expect([...g.index.array]).toEqual([...b.idx]);
      if (!o.material.isMeshStandardMaterial) continue;
      expect(o.material.customProgramCacheKey().replace(/\|devant1?/, '')).toBe('vitres'); const ix = g.index.array, oui = i => fen.getW(i) === FIGE, plan = q.mats.find(d => d.nom === b.mat), K = q.tex.find(x => x.nom === plan.tex.roughnessMap), uv = b.att.uv.a;
      for (let i = 0; i < ix.length; i += 3) {
        const s = [ix[i], ix[i + 1], ix[i + 2]], n = s.filter(oui).length; if (n % 3) throw new Error(`triangle ${i / 3} à moitié figé`);
        const mats = s.map(v => texel(K, uv[2 * v], uv[2 * v + 1]).rug), min = Math.min(...mats); if (!n) { if (min >= 128 && min < 160) satines++; continue; } figes++; if (min < 160) throw new Error('satiné figé, rugosité ' + min);
        for (const v of s) { if (profondeur(b.att.position.a, v, c.p) > -FIGER.fond) throw new Error('figé hors de la salle'); if (!(fen.getX(v) > 0 && fen.getX(v) < 4)) throw new Error('gain ' + fen.getX(v));
          const e = 4 * (Math.min(K.h - 1, Math.floor(uv[2 * v + 1] * K.h)) * K.l + Math.min(K.l - 1, Math.floor(uv[2 * v] * K.l))); if (K.data[e + 2] > 60) throw new Error('laiton figé'); }
      }
      for (let i = 0; i < fen.count; i++) if (!oui(i) && (fen.getX(i) || fen.getY(i) || fen.getZ(i) || fen.getW(i))) throw new Error('un sommet éclairé porte une lumière cuite');
      const sh = { uniforms: {}, vertexShader: '', fragmentShader: '' }; o.material.onBeforeCompile(sh, null); expect(Math.min(...sh.uniforms.uVoileFige.value)).toBeGreaterThan(0); expect(Math.max(...sh.uniforms.uVoileFige.value)).toBeLessThan(0.05);
      // la clarté elle-même, contre un calcul fait à part
      const A = comparer(b, K, c.p, { ...lumiere(VERS), env: ENV }, REFLETS, oui, (i, k) => fen.array[4 * i + k]); expect(A.lus).toBeGreaterThan(300); expect(A.pire).toBeLessThan(0.02);
      A.voile.forEach(([bas, haut], k) => { expect(sh.uniforms.uVoileFige.value[k]).toBeGreaterThan(bas * 0.95); expect(sh.uniforms.uVoileFige.value[k]).toBeLessThan(haut * 1.05); });
    }
    // de quoi valoir la peine : les deux premières en figent plus de mille
    expect(figes).toBeGreaterThan(300); vus.push(satines);
  }, 60000);
  it('le seuil sert : une salle au moins a des satinés (128 à 159), restés éclairés', () => { expect(Math.max(...vus)).toBeGreaterThan(0); });
  it.each(CAS.filter(c => c.p.metier).slice(0, 2).map(c => [`${c.z.nom} ${c.p.cle}`, c]))('%s, de métier : son dehors reste éclairé en entier', async (_n, c) => {
    for (const o of (await montrer(c)).l) if (o.geometry.attributes.aFen) expect(o.geometry.attributes.aFen.array.every(v => v === 0), o.name).toBe(true);
  }, 60000);
});
