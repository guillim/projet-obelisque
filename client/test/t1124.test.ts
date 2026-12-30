// T1124 — de jour l'ombre est une masse (sol, arbres, murs, ville lointaine) ; la nuit du festival et Noël gardent leurs valeurs.
// Sans navigateur : les vraies bascules de monde (`eclairer`) et les mêmes calculs que les shaders.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';

const contexte = (): unknown => { const e: Record<string, unknown> = {}, donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), degrade = () => ({ addColorStop() { /* rien */ } });
  const m: Record<string, unknown> = { getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h), createRadialGradient: degrade, createLinearGradient: degrade, measureText: () => ({ width: 10 }) };
  return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } }); };
(globalThis as { document?: unknown }).document ??= { createElement: () => { let c: unknown; return { width: 0, height: 0, getContext: () => c ??= contexte() }; } };
const S = await import('../src/soleil'), M = await import('../src/decor/nuit'), { eclairer, NUIT } = M, { NOEL } = await import('../src/decor/noel'), { NUAGE_U, NUAGES, poserNuages } = await import('../src/decor/nuages'), { poserAir } = await import('../src/decor/air');
const { feuSurCorps } = await import('../src/personnages/feux'), { GENS_DORES } = await import('../src/personnages/gens-dores');
const SOL = (import.meta.glob('../src/decor/sol.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)['../src/decor/sol.ts'];
const scene = new THREE.Scene(), rendu = { toneMappingExposure: 1 } as THREE.WebGLRenderer; scene.fog = new THREE.Fog(0, 1, 2);
const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight(); scene.add(sun, hemi); M.nuit({ scene, renderer: rendu, sun, maj: [] } as unknown as Parameters<typeof M.nuit>[0]);
const clore = (g: number, plein: number) => Math.min(g * (1 + plein * g * g), 1);
/** Écart relatif entre une dalle claire et un joint, à la part de soleil `reste` : la ligne du fragment du sol. */
const grain = (reste: number, plein: number, pres = 0) => { const fin = plein * (1 - 0.5 * pres), v = [0.65, 0.35].map(dt => dt * (1 + (0.5 / Math.max(dt, 0.12) - 1) * fin * (1 - reste))); return (v[0] - v[1]) / (v[0] + v[1]); };

/** Les blocs de Three.js après `poserAir` et `poserNuages`, dans l'ordre du jeu : les modules des gens sont chargés avant. */
describe('T1124 : les gens passent à l\'ombre des nuages', () => {
  it('un corps et ses lumières lisent la part de soleil du nuage ; le liseré doré aussi', () => {
    poserAir(); poserNuages(); const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: '#include <lights_fragment_begin>' };
    feuSurCorps(sh, 'transformed', 'objectNormal'); expect(sh.fragmentShader).toContain('directLight.color *= vAir.z;'); expect(sh.fragmentShader).toContain('mix( uGensSol');
    expect(GENS_DORES).toContain('float solG = vSoleil * vAir.z;'); expect(GENS_DORES.match(/vSoleil/g)).toHaveLength(2);
  });
});
describe('T1124 : grandes masses d\'ombre et de soleil', () => {
  it('nuit et Noël : ni grain retiré, ni ombre fermée, ni nuage ; le jour revient après', () => {
    for (const L of [NUIT, NOEL, null, NOEL, NUIT, null]) { eclairer(scene, rendu, L);
      expect(S.SOL_MASSE.value).toEqual(L ? [0, 0, 0.45, 0] : [S.MASSE_JOUR.fin, S.MASSE_JOUR.plein, S.MASSE_JOUR.paves, S.MASSE_JOUR.pres]); expect(NUAGE_U.uNuage.value[3]).toBeCloseTo(L ? 0 : NUAGES.force, 6);
      if (L === NOEL) for (const k of ['mur', 'relief'] as const) expect(S.facteurPierreNuit(k, 1)).toEqual([1, 1, 1]); }
  });
  it('le sol garde tout son grain au soleil et en perd au moins les deux tiers dans l\'ombre ; sans la masse, il le garderait', () => {
    expect(grain(1, S.MASSE_JOUR.fin)).toBeCloseTo(0.3, 6); expect(grain(0, S.MASSE_JOUR.fin)).toBeLessThan(0.1); expect(grain(0, S.solMasse(false)[0])).toBeCloseTo(0.3, 6);
    // autour du joueur il en revient : entre la moitié et les deux tiers de celui du soleil
    expect(grain(0, S.MASSE_JOUR.fin, 1)).toBeGreaterThan(0.15); expect(grain(0, S.MASSE_JOUR.fin, 1)).toBeLessThan(0.2);
    expect(SOL).toContain('so *= mix( 1.0, 0.5 / max( dt, 0.12 ), solMasse.x * ( 1.0 - 0.5 * solPres ) * ( 1.0 - solReste ) );');
  });
  it('l\'ombre cuite des arbres se ferme, une ombre légère bouge à peine', () => {
    expect(clore(0.89, S.MASSE_JOUR.plein)).toBeGreaterThan(0.98); expect(clore(0.3, S.MASSE_JOUR.plein) - 0.3).toBeLessThan(0.01); expect(clore(0.89, S.solMasse(false)[1])).toBe(0.89);
  });
});
