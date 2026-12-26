// T395 : le sol de nuit prend la lumière (carte cuite et bande de reflets, decor/sol-nuit.ts) et les phares éclairent ce qui se dresse
// devant eux (decor/eclairs.ts). Sans navigateur : la bande et la carte sont relues telles que la carte graphique les reçoit.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { CUBE } from '@shared/cube';
import { STATICS, WORLD } from '@shared/world';
import { ECLAIRS, ECLAIRS_GLSL, ECLAIRS_N, ECLAIRS_U, poserEclairs } from '../src/decor/eclairs';
import { debutPhares, DEUX, eclairsPhares, maillagePhares, PHARES, pharesDeNuit, phareVoiture, poserPhares } from '../src/decor/phares';
import { BANDE, carteSol, lampesDuSol, niveauLampe, peindreSol, poseNuit, rythmeSol, SOL_NUIT, SOL_NUIT_GLSL, SOL_NUIT_U, solCompte, solDeNuit } from '../src/decor/sol-nuit';
import { pierreAuSoleil } from '../src/soleil';
import { FEUX } from '../src/personnages/feux';
import { lampesNuit } from '../src/personnages/lampes';
vi.stubGlobal('document', { createElement: () => ({ getContext: () => null, width: 0, height: 0 }) });

const SOURCES = import.meta.glob(['../src/cars.ts', '../src/marks.ts', '../src/decor/{sol,nuit,peinture}.ts', '../src/personnages/lampes.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const lire = (f: string): string => { const t = SOURCES[`../src/${f}`]; if (!t) throw new Error('source absente : ' + f); return t; };
const cam = new THREE.PerspectiveCamera(50, 667 / 297, 0.1, 1000);
const viser = (x: number, y: number, h = Math.PI / 2, haut = 2.9) => { cam.position.set(x, haut, -y); cam.lookAt(x + 10 * Math.cos(h), 1.2, -(y + 10 * Math.sin(h))); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); peindreSol(cam); };
/** Ce que le nuanceur lit au point (avance, écart à droite) du sol devant la caméra : r, v, b, phares (lumière, donc au carré). */
const lu = (av: number, cote: number): number[] => {
  const d = (SOL_NUIT_U.uSolBande.value as THREE.DataTexture).image.data as Uint8Array, k = SOL_NUIT_U.uSolVue.value.z;
  const i = Math.min(BANDE.n - 1, Math.max(0, Math.floor((0.5 + k * cote / av) * BANDE.n))), j = Math.min(BANDE.m - 1, Math.floor(BANDE.s0 / (av + BANDE.s0) * BANDE.m)), o = (j * BANDE.n + i) * 4;
  return [0, 1, 2, 3].map(c => (d[o + c] / 255) ** 2);
};
const total = (c: number) => { const d = (SOL_NUIT_U.uSolBande.value as THREE.DataTexture).image.data as Uint8Array; let s = 0; for (let k = c; k < d.length; k += 4) s += (d[k] / 255) ** 2; return s; };
const scene = new THREE.Scene();
const allumer = (x: number, y: number, h: number, i = 0, n = 60) => { for (let k = 0; k < n; k++) { debutPhares(); phareVoiture(i, x, y, h, DEUX, 2.2, 0.7, -2.2, 0.7, true, 5, false, 0, 1, 1 / 60); } };
beforeEach(() => { pharesDeNuit(false); pharesDeNuit(true, scene); debutPhares(); solDeNuit('nuit'); lampesDuSol([]); poserPhares(cam.position); });

describe('T395 : le sol de nuit', () => {
  it('le bloc est sauté le jour : deux lectures au plus, sous la condition, après la somme des lumières du jour', () => {
    solDeNuit(null); expect(SOL_NUIT_U.uSolNuit.value.toArray()).toEqual([0, 0, 0, 0]); solDeNuit('nuit'); expect(SOL_NUIT_U.uSolNuit.value.w).toBe(SOL_NUIT.fond);
    const nuit = SOL_NUIT_GLSL.slice(SOL_NUIT_GLSL.indexOf('#else') + 5, SOL_NUIT_GLSL.indexOf('#endif'));   // la variante NEIGE : t430.test.ts
    for (const g of [nuit, poseNuit('vK.zw')]) { expect(g.match(/texture2D/g)!.length).toBe(2); expect(g.trim().startsWith('if ( uSolNuit.w > 0.0 ) {')).toBe(true); expect(g.trim().endsWith('}')).toBe(true); expect(g).not.toMatch(/time|uT\b/); }
    expect(SOL_NUIT_GLSL).not.toContain('reflectedLight'); expect(lire('decor/sol.ts')).toContain("replace('#include <opaque_fragment>', SOL_NUIT_GLSL + ");
    expect(lire('decor/nuit.ts')).toContain("solDeNuit(L === NUIT ? 'nuit' : L ? 'noel' : null);"); expect(lire('cars.ts')).toContain('poserPhares(camera.position); peindreSol(camera as THREE.PerspectiveCamera);');
    expect(lire('decor/peinture.ts')).toContain("poseNuit('vW.xy')"); expect(lire('marks.ts')).toContain("poseNuit('vK.zw')");
  });
  it('un réverbère laisse un trait chaud, long, sur la ligne qui va de lui à l\'œil ; éteint, rien', () => {
    lampesDuSol([{ x: 0, y: 8, z: -30, r: 11 }]); viser(0, 0);
    const base = lu(9, 6)[0], axe = lu(9, 0); expect(axe[0]).toBeGreaterThan(0.03); expect(axe[0]).toBeGreaterThan(3 * axe[2]); expect(axe[0]).toBeGreaterThan(10 * base);
    // long : encore la moitié de sa force sur plus de 8 m ; étroit : moins du tiers à 1,5 m de l'axe
    const profil = Array.from({ length: 27 }, (_, k) => lu(3 + k, 0)[0]), pic = Math.max(...profil); expect(profil.filter(v => v > pic / 2).length).toBeGreaterThan(8);
    expect(lu(9, 1.5)[0]).toBeLessThan(axe[0] / 3);
    niveauLampe(0, 0); viser(0, 0); expect(lu(9, 0)[0]).toBeLessThan(axe[0] / 50); niveauLampe(0, 1); viser(0, 0); expect(lu(9, 0)).toEqual(axe);
  });
  it('le trait suit l\'œil sans saut : 0,2 m de marche, une lampe qui entre et sort de portée', () => {
    lampesDuSol([{ x: 3, y: 8, z: 0, r: 11 }]); rythmeSol(10);
    let avant: number[] | null = null, pire = 0, pic = 0;
    for (let y = -SOL_NUIT.portee - 2; y < 2; y += 0.2) { viser(0, y); const t = [4, 6, 9, 14, 20].map(f => lu(f, f * 3 / Math.max(3, -y))[0]); if (avant && y < -8) pire = Math.max(pire, ...t.map((v, i) => Math.abs(v - avant![i]))); pic = Math.max(pic, ...t); avant = t; }
    expect(pic).toBeGreaterThan(0.05); expect(pire).toBeLessThan(pic * 0.12);
  });
  it('le cube arc-en-ciel se reflète dans sa couleur du moment', () => {
    const teintes = [0, 4, 8].map(t => { rythmeSol(t); viser(CUBE.x - 25, CUBE.y, 0); const v = lu(8, 0); return v.slice(0, 3).map(x => x / Math.max(...v.slice(0, 3))); });
    expect(Math.max(...[0, 1, 2].map(c => Math.abs(teintes[0][c] - teintes[1][c]) + Math.abs(teintes[1][c] - teintes[2][c])))).toBeGreaterThan(0.25);
  });
  it('la carte : claire sous une lampe de la place, noire entre deux, rose devant l\'écran ; les lampes du chemin et du bord n\'y sont pas', () => {
    lampesDuSol([{ x: -40, y: 8, z: 0, r: 11 }, { x: -40, y: 8, z: -60, r: 11 }, { x: WORLD.halfW - 2, y: 8, z: -60, r: 11 }]);
    expect(solCompte(-40, 0, 11)).toBe(true); expect(solCompte(WORLD.halfW - 2, 60, 11)).toBe(false);
    for (const _ of carteSol(new Set([1]))) { /* par morceaux */ }
    const im = (SOL_NUIT_U.uSolCarte.value as THREE.DataTexture).image, c = (x: number, y: number) => { const o = (Math.floor((y + WORLD.halfH) / (2 * WORLD.halfH) * im.height) * im.width + Math.floor((x + WORLD.halfW) / (2 * WORLD.halfW) * im.width)) * 4; return [0, 1, 2, 3].map(k => (im.data as Uint8Array)[o + k] / 255); };
    expect(c(-40, 0)[0]).toBeGreaterThan(0.95); expect(c(-40, 0)[0]).toBeGreaterThan(1.8 * c(-40, 0)[2]); expect(c(-40, 25)[0]).toBeLessThan(0.05); expect(c(-40, 60)[0]).toBeLessThan(0.05); expect(c(WORLD.halfW - 2, 60)[0]).toBeLessThan(0.05);
    const e = c(66, -72); expect(e[0]).toBeGreaterThan(0.7); expect(e[0]).toBeGreaterThan(1.3 * e[1]);
    // pierre mouillée par taches : des sèches et des mouillées
    const a = (im.data as Uint8Array).filter((_, i) => i % 4 === 3); expect(Math.min(...a.subarray(0, 40000))).toBeLessThan(20); expect(Math.max(...a.subarray(0, 40000))).toBeGreaterThan(230);
  });
});

describe('T395 : les phares', () => {
  it('le sol s\'éclaire devant la voiture, pas derrière, et plus rien après un mur ; éteinte, rien', () => {
    viser(0, -60); expect(total(3)).toBe(0);
    allumer(0, -52, Math.PI / 2); poserPhares(cam.position); viser(0, -60);
    expect(eclairsPhares().n).toBe(1); expect(lu(16, 0)[3]).toBeGreaterThan(0.3); expect(lu(6, 0)[3]).toBe(0); expect(lu(16, 9)[3]).toBeLessThan(lu(16, 0)[3] / 3);
    eclairsPhares().l[0].portee = 12; viser(0, -60); expect(lu(16, 0)[3]).toBeGreaterThan(0.2); expect(lu(26, 0)[3]).toBe(0);
  });
  it('sur la place les éventails de devant n\'ajoutent plus rien ; hors d\'elle ils restent, sans saut au bord', () => {
    let avant = -1; const a = (x: number) => { debutPhares(); allumer(x, 0, 0, 0, 1); cam.position.set(x - 6, 2.9, 0); poserPhares(cam.position); return (maillagePhares()!.geometry.attributes.color.array as Float32Array)[3]; };
    allumer(0, 0, 0); expect(a(0)).toBe(0); expect(a(WORLD.halfW + 5)).toBeCloseTo(PHARES.large.a, 4);
    for (let x = WORLD.halfW - PHARES.seuil - 1; x < WORLD.halfW + 1; x += 0.2) { const v = a(x); if (avant >= 0) expect(Math.abs(v - avant)).toBeLessThan(0.01); avant = v; }
  });
  it('un mur qui sort du faisceau rouvre la lumière peu à peu, pas en une image', () => {
    const pav = STATICS.find(s => s.tag === 'pavilion' && s.kind === 'box')!, x = pav.x - 22, image = (h: number) => { debutPhares(); allumer(x, pav.y, h, 0, 1); cam.position.set(x, 3, -pav.y); poserPhares(cam.position); return eclairsPhares().l[0].portee; };
    allumer(x, pav.y, 0); const ferme = image(0); expect(ferme).toBeLessThan(23);
    let avant = ferme; for (let k = 0; k < 120; k++) { const p = image(Math.PI); expect(p - avant).toBeLessThanOrEqual(PHARES.ouvre / 60 + 1e-6); expect(p).toBeGreaterThanOrEqual(avant); avant = p; } expect(avant).toBeCloseTo(PHARES.portee, 4);
  });
  // le texte du nuanceur, exécuté
  const recu = (() => {
    const js = ECLAIRS_GLSL.slice(ECLAIRS_GLSL.indexOf('float e = 0.0;'), ECLAIRS_GLSL.lastIndexOf('}')).replace('float e', 'let e').replace('int i', 'let i').replace('vec3 d = p - uPhares[ i ].xyz; vec4 a = uPharesD[ i ]; float x = dot( d.xz, a.xy );', 'const P = L[i], a = D[i], d = { x: p[0] - P.x, y: p[1] - P.y, z: p[2] - P.z }, x = d.x * a.x + d.z * a.y;')
      .replace('float l = dot( d.xz, vec2( - a.y, a.x ) )', 'const l = ( d.z * a.x - d.x * a.y )').replace('uPhares[ i ].w', 'P.w').replace('dot( n, d )', '( n[0] * d.x + n[1] * d.y + n[2] * d.z )').replace('dot( d, d )', '( d.x * d.x + d.y * d.y + d.z * d.z )').replace(/uPharesN/g, 'N');
    const f = new Function('p', 'n', 'L', 'D', 'N', 'max', 'min', 'inversesqrt', js) as (...a: unknown[]) => number;
    return (p: number[], n: number[]) => f(p, n, ECLAIRS_U.uPhares.value, ECLAIRS_U.uPharesD.value, ECLAIRS_U.uPharesN.value, Math.max, Math.min, (v: number) => 1 / Math.sqrt(v));
  })();
  const auto = (x: number, y: number, h: number, portee = 40) => ({ x, y, h, nez: 2, portee, nv: 1 });
  it('la face tournée vers les phares s\'éclaire, le dos non, ni au-dessus, ni à côté, ni derrière la voiture, ni après le premier solide', () => {
    poserEclairs([auto(0, 0, 0)], 1, -6, 0); const face = [-1, 0, 0], v = recu([10, 1, 0], face);
    expect(v).toBeGreaterThan(0.4); expect(recu([10, 1, 0], [1, 0, 0])).toBe(0); expect(recu([10, 5, 0], face)).toBeLessThan(v / 10); expect(recu([10, 1, 8], face)).toBeLessThan(v / 5); expect(recu([-4, 1, 0], [1, 0, 0])).toBe(0);
    poserEclairs([auto(0, 0, 0, 10)], 1, -6, 0); expect(recu([10, 1, 0], face)).toBeGreaterThan(0.4); expect(recu([10 + ECLAIRS.passe + 0.1, 1, 0], face)).toBe(0);
  });
  it('les plus proches de la caméra seulement, et deux voitures qui échangent leur rang ne font rien sauter', () => {
    const l = [0, 1, 2, 3, 4].map(i => auto(12 * i, 0, Math.PI / 2)), pts = l.map(p => [p.x, 1, -10]); let avant: number[] | null = null;
    for (let x = -10; x < 60; x += 0.1) { poserEclairs(l, l.length, x, 6); expect(ECLAIRS_U.uPharesN.value).toBe(ECLAIRS_N); const v = pts.map(p => recu(p, [0, 0, 1])); if (avant) v.forEach((w, i) => expect(Math.abs(w - avant![i])).toBeLessThan(0.05)); avant = v; }
    expect(Math.max(...avant!)).toBeGreaterThan(0.4); pharesDeNuit(false); expect(ECLAIRS_U.uPharesN.value).toBe(0);
  });
  it('la pierre, les voitures et tous les corps lisent les mêmes phares ; la pierre ne calcule rien quand aucun n\'est allumé', () => {
    const sh = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader }; pierreAuSoleil(sh);
    expect(sh.uniforms.uPhares).toBe(ECLAIRS_U.uPhares); expect(sh.fragmentShader).toContain('if ( uPharesN > 0 && vPnY < 9.0 ) reflectedLight.directDiffuse += diffuseColor.rgb *'); expect(FEUX.uPhares).toBe(ECLAIRS_U.uPhares);
    expect(lire('personnages/lampes.ts')).toContain('* phareRecu( p, n ); }'); expect(lire('cars.ts')).toContain('vPhare = uPharesN > 0 ? phareRecu( P,'); lampesNuit(false);
    expect(STATICS.length).toBeGreaterThan(0);
  });
});
