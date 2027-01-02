// T1468 : la matière photographiée (`?matiere`) lit des images à la taille que son nuanceur suppose, trouve ses repères, vide sa photo là où
// le jeu garde ses fenêtres, et rien ne bouge sans le drapeau.
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { crochetPierre, crochetSol, PLAN, photographier } from '../src/cuit-matiere';
import { crochetCuit } from '../src/cuit';
import { fenetreShader } from '../src/decor/fenetres-nuit';
import type { PaquetZone } from '../src/zones/paquet';

const lire = (f: string): Uint8Array => readFileSync(new URL(`../${f}`, import.meta.url)), texte = (f: string): string => new TextDecoder().decode(lire(f));
/** Taille d'un WebP, avec canal alpha (VP8X) ou sans (VP8). */
const taille = (b: Uint8Array): [number, number] => {
  const t = new TextDecoder().decode(b.subarray(12, 16));
  if (t === 'VP8X') return [1 + b[24] + b[25] * 256 + b[26] * 65536, 1 + b[27] + b[28] * 256 + b[29] * 65536];
  if (t === 'VP8 ') return [(b[26] + b[27] * 256) & 16383, (b[28] + b[29] * 256) & 16383];
  throw new Error(`webp inattendu : ${t}`);
};
const compiler = (m: THREE.Material, base: 'standard' | 'lambert') => {
  const s = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib[base].vertexShader, fragmentShader: THREE.ShaderLib[base].fragmentShader };
  m.onBeforeCompile(s as never, null as never); return s;
};
const photo = { value: new THREE.Texture() }, vide = { mailles: [], mats: [] } as unknown as PaquetZone;
afterEach(() => { vi.unstubAllGlobals(); });

describe('matière photographiée de la rue Royale (T1468)', () => {
  it('sans le drapeau, ou ailleurs que rue Royale, rien ne part : aucun fichier demandé', () => {
    const fetch = vi.fn(() => new Promise(() => {})); vi.stubGlobal('fetch', fetch); vi.stubGlobal('createImageBitmap', vi.fn());
    for (const search of ['', '?cuit', '?matieres', '?x=matiere']) { vi.stubGlobal('location', { search }); expect(photographier('royale', vide).next()).toEqual({ done: true, value: null }); }
    vi.stubGlobal('location', { search: '?cuit&matiere' }); expect(photographier('rivoli', vide).next()).toEqual({ done: true, value: null });
    expect(fetch).not.toHaveBeenCalled();
    // témoin : avec le drapeau, les deux images partent
    expect(photographier('royale', vide).next().done).toBe(false); expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('les images ont la taille que le nuanceur et l\'outil supposent', () => {
    expect(taille(lire('public/cuit/royale-matiere-v1-mur.webp'))).toEqual([PLAN.l, 2 * PLAN.nb + PLAN.nh + 6 * PLAN.marge]);
    expect(taille(lire('public/cuit/royale-matiere-v1-sol.webp'))).toEqual([PLAN.ls, PLAN.l]);
    const py = texte('../tools/cuit/matiere.py');
    expect(py).toContain(`U0, PAS, L = ${PLAN.u0}, ${PLAN.pas}, ${PLAN.l}`); expect(py).toContain(`COUPE, HAUT, NB, NH, MARGE = ${PLAN.coupe}, ${PLAN.haut}, ${PLAN.nb}, ${PLAN.nh}, ${PLAN.marge}`);
    expect(py).toContain(`K, KSOL = ${PLAN.k.toFixed(1)}, ${PLAN.ksol.toFixed(1)}`); expect(py).toContain(`{-1: ${PLAN.ouest}, 1: ${PLAN.est}}, ${PLAN.x0}, ${PLAN.ls}`);
  });
  it('la photo remplace la couleur du mur, et le facteur de ?cuit s\'y annule', () => {
    const m = new THREE.MeshStandardMaterial(); m.onBeforeCompile = fenetreShader as never; crochetCuit(m, photo, 2); crochetPierre(m, photo);
    const s = compiler(m, 'standard'); expect(s.fragmentShader).toContain('cuit = mix( cuit, vec3( 1.0 ), photoA )'); expect(s.fragmentShader.indexOf('float photoA')).toBeLessThan(s.fragmentShader.indexOf('mix( cuit'));
    expect(s.uniforms.photoMur).toBe(photo); expect(m.customProgramCacheKey()).toMatch(/-cuit-matiere$/);
  });
  it('la pierre en relief et le sol trouvent leurs repères ; un repère absent se dit', () => {
    const p = new THREE.MeshLambertMaterial(); crochetPierre(p, photo, true); const l = compiler(p, 'lambert').fragmentShader; expect(l).toContain('textureGrad( photoMur'); expect(l).toContain('vec3( 0.58, 0.66, 0.84 )');
    const s = new THREE.MeshStandardMaterial(); crochetSol(s, photo); expect(compiler(s, 'standard').fragmentShader).toContain('texture2D( photoSol');
    const x = new THREE.MeshLambertMaterial(); crochetSol(x, photo); expect(() => compiler(x, 'lambert')).toThrow(/repère absent/);
  });
});
