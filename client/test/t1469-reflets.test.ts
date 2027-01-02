// T1469 : la rue d'en face dans les vitres et les flaques (`?reflets`) : l'image tient sur le paquet de la page, le nuanceur trouve ses
// repères, le rayon réfléchi touche le bon point, et rien ne bouge sans le drapeau.
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { lireCuit } from '../src/cuit';
import { crochetReflets, mailleEau, refleter, refletsGlsl, type PlanReflets } from '../src/cuit-reflets';
import { deBase64, decompresser, lirePaquet, type PaquetZone } from '../src/zones/paquet';
import { ZONES } from '@shared/zones';

const lire = (f: string) => decompresser(deBase64(readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8')));
let p: PaquetZone, q: PlanReflets;
beforeAll(async () => { const cat = ZONES.find(z => z.nom === 'royale')!; p = lirePaquet(await lire(`zones/royale-v${cat.version}.txt`), cat); q = lireCuit(await lire('cuit/royale-reflets-v1.txt')).plan as unknown as PlanReflets; });
afterEach(() => { vi.unstubAllGlobals(); });
const nuanceur = (mur: boolean) => {
  const l = mur ? THREE.ShaderLib.standard : THREE.ShaderLib.basic, m = mur ? new THREE.MeshStandardMaterial() : new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide });
  crochetReflets(m, { value: new THREE.Texture() }, q, mur);
  const s = { uniforms: {} as Record<string, unknown>, vertexShader: l.vertexShader, fragmentShader: l.fragmentShader }; m.onBeforeCompile(s as never, null as never); return { s, m };
};

describe('reflets de la rue Royale (T1469)', () => {
  it('les vitrines du tronçon sont devant les façades de l\'image, et le lieu a les deux matériaux visés', () => {
    const v = p.mailles.find(m => m.nom === 'royale-boutiques-verre')!, P = v.att.position.a, U = v.att.uv.a; let n = 0;
    expect(v.mat).toBe('z-vitrine'); expect(p.mats.some(d => d.base === 't38-vitres')).toBe(true);
    for (let i = 0; i < P.length / 3; i++) { const y = -P[3 * i + 2]; if (U[2 * i + 1] < 0.5 || y < q.troncon[0] || y > q.troncon[1]) continue; n++; expect(Math.min(Math.abs(P[3 * i] - q.est), Math.abs(P[3 * i] - q.ouest))).toBeLessThan(0.7); }
    expect(n).toBeGreaterThan(60); expect([q.y[0] < q.troncon[0], q.y[1] > q.troncon[1]]).toEqual([true, true]);
  });
  it('l\'eau reste au sol du tronçon, jamais à cheval sur une bordure', () => {
    expect(q.eau.length).toBeGreaterThan(50);
    for (const [x0, y0, x1, y1, h] of q.eau) {
      if (!(x0 < x1 && y0 < y1 && y0 >= q.troncon[0] - 0.6 && y1 <= q.troncon[1] + 0.6 && x0 >= q.ouest - 0.01 && x1 <= q.est + 0.01)) throw new Error([x0, y0, x1, y1].join());
      for (const b of [9.3, -8.7]) expect(x0 < b - 0.06 && x1 > b + 0.06).toBe(false);
      const m = (x0 + x1) / 2; expect(h).toBe(m > 9.3 || m < -8.7 ? 0.1 : 0);
    }
    const m = mailleEau(q.eau), P = m.att.position.a, [a, b, c] = [0, 1, 2].map(i => new THREE.Vector3().fromArray(P, 3 * m.idx[i]));
    expect(b.sub(a).cross(c.sub(a)).y).toBeGreaterThan(0); expect(m.idx.length).toBe(6 * q.eau.length); expect(4 * q.eau.length).toBeLessThan(65536);
  });
  it('le nuanceur trouve ses repères, et garde sa propre clé de programme', () => {
    const v = nuanceur(false), m = nuanceur(true);
    for (const { s, m: mat } of [v, m]) { expect(s.vertexShader).toContain('vRef = ( modelMatrix'); expect(s.fragmentShader.match(/refVoir\( vRef/g)!.length).toBeGreaterThan(0); expect(Object.keys(s.uniforms).sort()).toEqual(['refRue', 'vivCiel', 'vivCielC']); expect(mat.customProgramCacheKey()).toMatch(/-reflets$/); }
    expect(v.s.fragmentShader).toContain('gl_FragColor.rgb *= refK;'); expect(v.s.fragmentShader).not.toContain('REF_SOL'); expect(v.m.forceSinglePass).toBe(true);
    expect(m.s.fragmentShader.match(/#include <opaque_fragment>/g)).toHaveLength(1);
    // le masque de verre est lu après sa déclaration
    expect(m.s.fragmentShader.indexOf('part = texelMetalness.b')).toBeGreaterThan(m.s.fragmentShader.indexOf('#include <metalnessmap_fragment>')); expect(THREE.ShaderChunk.metalnessmap_fragment).toContain('texelMetalness');
  });
  it('le point reflété est celui que touche le rayon : il bouge du double du pas quand on longe la vitre', () => {
    // même calcul que `refVoir`, sur les nombres écrits dans le nuanceur
    const [, o, e] = refletsGlsl(q).match(/mix\( (-?[\d.]+), (-?[\d.]+), est \)/)!.map(Number), vitre = -14.1;
    const touche = (oeil: number, y: number) => { const dx = vitre - (-11.2), d = [-dx, y - oeil], t = ((d[0] > 0 ? e : o) - vitre) / d[0]; return y + d[1] * t; };
    expect([o, e]).toEqual([q.ouest, q.est]);
    const portee = (e - vitre) / 2.9; expect(touche(262, 262)).toBeCloseTo(262, 6); expect(touche(262, 263)).toBeCloseTo(263 + portee, 6);
    // deux mètres plus loin, la même vitre montre la façade d'en face décalée d'autant de fois la distance
    expect(touche(264, 263) - touche(262, 263)).toBeCloseTo(-2 * portee, 6);
  });
  it('sans le drapeau, hors de la rue Royale ou avec un autre drapeau, rien ne part et le paquet ne change pas', () => {
    const n = p.mailles.length, charge = vi.fn(() => new Promise(() => {})); vi.stubGlobal('fetch', charge);
    for (const s of [undefined, '', '?cuit', '?reflets=0', '?refletsx']) { vi.stubGlobal('location', s === undefined ? undefined : { search: s }); expect(refleter('royale', p).next()).toEqual({ done: true, value: null }); }
    vi.stubGlobal('location', { search: '?a=1&reflets' }); expect(refleter('opera', p).next()).toEqual({ done: true, value: null });
    expect(charge).not.toHaveBeenCalled(); expect(p.mailles.length).toBe(n);
    // témoin : avec le drapeau, le fichier est demandé
    expect(refleter('royale', p).next().done).toBe(false); expect(charge).toHaveBeenCalledTimes(1);
  });
});
