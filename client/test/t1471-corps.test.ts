// T1471 (essai) : `?corps`, ombre propre par capsules et réponse du tissu. Éteint, rien ne change ; allumé, les deux ajouts sont dans les nuanceurs, sans attribut ni texture de plus.
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { fichierPaquet } from './paquet-commite';
import { inflateRaw } from '../src/blob';

const charger = async (search: string) => {
  vi.resetModules(); vi.stubGlobal('location', { search, hash: '' });
  const T = await import('three'), corps = await import('../src/personnages/corps-ombre'), proches = await import('../src/personnages/proches');
  const os = new T.DataTexture(new Float32Array(4), 1, 1, T.RGBAFormat, T.FloatType);
  const texte = (pres: boolean, coupe = false) => { const sh = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: T.ShaderLib.standard.vertexShader, fragmentShader: T.ShaderLib.standard.fragmentShader };
    const m = proches.matProche(proches.cartesAttente(), os, pres, coupe, new T.Scene()); m.onBeforeCompile(sh as never, null as never); return { ...sh, cle: m.customProgramCacheKey() }; };
  return { T, corps, proches, texte };
};
afterEach(() => vi.unstubAllGlobals());
const nb = (t: string, mot: string) => (t.match(new RegExp(`\\b${mot}\\b[^;()]*;`, 'g')) ?? []).length;

describe('T1471 : drapeau `?corps`', () => {
  it('ne s’allume que par son nom exact', async () => {
    for (const [s, v] of [['', false], ['?corpse', false], ['?corps=0', false], ['?hd=1', false], ['?corps', true], ['?hd=1&corps=1', true]] as const) expect((await charger(s)).corps.CORPS, s).toBe(v);
  });
  it('éteint : ligne d’os de la même largeur, aucun mot de l’essai dans le nuanceur', async () => {
    const { corps, texte } = await charger(''); expect(corps.CASES_CORPS).toBe(0);
    for (const pres of [true, false]) { const t = texte(pres); expect(t.vertexShader + t.fragmentShader).not.toMatch(/vCorps|gSol|uSoleilM|gTissu|vCreux/); expect(t.fragmentShader).toContain('smoothstep( 8.5, 12.5'); expect(t.uniforms.uSoleilM).toBeUndefined(); }
  });
  it('allumé : ombre propre et tissu dans le corps proche, même clé, mêmes attributs, aucune texture en plus', async () => {
    const e = await charger(''), avant = e.texte(true), a = await charger('?corps'), t = a.texte(true);
    expect(a.corps.CASES_CORPS).toBe(22); expect(t.cle).toBe(avant.cle);
    expect(t.fragmentShader).toContain('gSol = vSoleil * ombreCorps( vViewPosition );');
    expect(t.fragmentShader).toContain('material.specularColor *= 1.0 - 0.700 * gTissu');
    expect(t.fragmentShader).toContain('material.diffuseColor += gTissu * rase');
    // la peau et les cheveux sortent du tissu
    expect(t.fragmentShader).toContain('gTissu = ( ( 1.0 - gPeau ) * ( 1.0 - tete )');
    // plus rien n'éclaire sans passer par l'ombre propre : vSoleil n'est lu que pour la composer
    expect(t.fragmentShader.match(/\bvSoleil\b/g)).toHaveLength(2);
    expect(nb(t.vertexShader, 'attribute')).toBe(nb(avant.vertexShader, 'attribute'));
    // la texture des os, déjà liée au sommet, est la seule lue en plus au pixel
    expect(nb(t.fragmentShader, 'uniform highp sampler2D')).toBe(nb(avant.fragmentShader, 'uniform highp sampler2D') + 1);
    expect(t.fragmentShader).toContain('uniform highp sampler2D uBones;');
  });
});

describe('T1471 : capsules', () => {
  const MAN = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; fichiers: { geo: { taille: number } } }[] };
  const modele = (lireGeo: (b: ArrayBuffer) => unknown, nom: string) => { const m = MAN.modeles.find(x => x.nom === nom)!; return lireGeo(inflateRaw(Uint8Array.from(atob(fichierPaquet(`${nom}-geo`)), c => c.charCodeAt(0)), m.fichiers.geo.taille).buffer as ArrayBuffer); };
  it.each(['h1', 'f1', 'h4'])('%s : membres aux mesures du maillage, les deux côtés pareils', async nom => {
    const { corps, proches } = await charger('?corps'), c = corps.capsulesDe(modele(proches.lireGeo, nom) as never);
    expect(c).toHaveLength(corps.CAPSULES);
    const r = c.map(q => q.r);
    // bras de 2,5 à 8 cm (h4, le plus carré, mesure 7,2), avant-bras de 2 à 6, cuisses de 5 à 11, jambes de 3,5 à 8, tronc de 7 à 17, tête de 7 à 14
    const bornes = [[0.025, 0.08], [0.025, 0.08], [0.02, 0.06], [0.02, 0.06], [0.05, 0.11], [0.05, 0.11], [0.035, 0.08], [0.035, 0.08], [0.07, 0.17], [0.07, 0.17], [0.07, 0.14]];
    r.forEach((v, k) => { expect(v, `capsule ${k}`).toBeGreaterThan(bornes[k][0]); expect(v, `capsule ${k}`).toBeLessThan(bornes[k][1]); });
    for (let k = 0; k < 8; k += 2) expect(Math.abs(r[k] - r[k + 1])).toBeLessThan(0.008);
  });
  it('dans le repère du soleil, un point derrière l’avant-bras tombe sur lui, un point à côté non', async () => {
    const { T, corps } = await charger('?corps'), { NB } = await import('../src/personnages/squelette');
    const soleil = new T.Vector3(-0.8, 0.5, 0.33).normalize(); corps.orienter(soleil);
    const src = new Float32Array(NB * 12); for (let b = 0; b < NB; b++) { src[b * 12] = src[b * 12 + 5] = src[b * 12 + 10] = 1; }
    const q = { a: 0, pa: new T.Vector3(0, 1, -0.1), b: 1, pb: new T.Vector3(0, 1, 0.15), r: 0.04 }, data = new Float32Array((NB * 3 + 1 + corps.CASES_CORPS) * 4); corps.ecrireCapsules([q], src, 0, data, 0);
    const o = (NB * 3 + 1) * 4, A = data.subarray(o, o + 4), D = data.subarray(o + 4, o + 8); expect(A[3]).toBeCloseTo(0.04, 6);
    const sh = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: T.ShaderLib.standard.vertexShader, fragmentShader: 'varying float vSoleil;\n#include <lights_physical_fragment>\n#include <aomap_fragment>' };
    corps.brancherCorps(sh as never, '1.0', '0.0'); const M = sh.uniforms.uSoleilM.value as InstanceType<typeof T.Matrix3>;
    const ecart = (p: InstanceType<typeof T.Vector3>) => { const s = p.clone().applyMatrix3(M), t = Math.min(1, Math.max(0, ((s.x - A[0]) * D[0] + (s.y - A[1]) * D[1]) * D[3])); return { d: Math.hypot(A[0] + D[0] * t - s.x, A[1] + D[1] * t - s.y), z: A[2] + D[2] * t - s.z }; };
    const milieu = new T.Vector3(0, 1, 0.02), derriere = ecart(milieu.clone().addScaledVector(soleil, -0.15));
    expect(derriere.d).toBeLessThan(1e-5); expect(derriere.z).toBeCloseTo(0.15, 5);
    expect(ecart(milieu.clone().addScaledVector(soleil, 0.15)).z).toBeCloseTo(-0.15, 5);
    expect(ecart(milieu.clone().addScaledVector(soleil, -0.15).add(new T.Vector3(0, 0.2, 0))).d).toBeGreaterThan(0.1);
  });
  it('la texture des os est partout à sa largeur commune', () => {
    const rendu = readFileSync(new URL('../src/personnages/rendu.ts', import.meta.url), 'utf8');
    expect(rendu).toContain('const LARGE = NB * 3 + 1 + CASES_CORPS'); expect(rendu).not.toMatch(/DataTexture\([^;]*NB \* 3 \+ 1/);
  });
});
