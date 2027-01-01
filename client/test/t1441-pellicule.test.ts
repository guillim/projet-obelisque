// T1441 : la passe « pellicule » est éteinte sans `?pellicule` (rien ne change), et l'inverse de la courbe de tons est juste.
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

const charger = async (search: string) => {
  vi.resetModules(); vi.stubGlobal('location', { search, hash: '' });
  return import('../src/pellicule');
};
afterEach(() => vi.unstubAllGlobals());
/** Assez du rendeur pour construire les passes et suivre leur ordre. */
const faux = () => {
  const vues: [string, string][] = []; let cible: THREE.WebGLRenderTarget | null = null;
  return { vues, toneMappingExposure: 1.54, autoClear: true, info: { autoReset: true }, extensions: { has: () => true },
    getDrawingBufferSize: (v: THREE.Vector2) => v.set(1688, 780), setRenderTarget: (c: THREE.WebGLRenderTarget | null) => { cible = c; },
    render(s: THREE.Scene) { const m = (s.children[0] as THREE.Mesh | undefined)?.material as THREE.Material | undefined; vues.push([m?.name ?? 'scene', cible ? `${cible.width}x${cible.height}` : 'ecran']); } };
};

describe('T1441 : passe « pellicule »', () => {
  it('ne s\'allume que par son drapeau exact', async () => {
    for (const [s, v] of [['', false], ['?zones=1', false], ['?pellicules', false], ['?pellicule=0', false], ['?pellicule', true], ['?zones=1&pellicule=1', true]] as const) expect((await charger(s)).PELLICULE, s).toBe(v);
  });
  it('éteinte : un seul rendu, à l\'écran, et les textes des nuanceurs au caractère près', async () => {
    const m = await charger(''), r = faux(), scene = new THREE.Scene();
    m.tracer(r as unknown as THREE.WebGLRenderer, scene, new THREE.Camera());
    expect(r.vues).toEqual([['scene', 'ecran']]);
    expect(m.siPellicule('avant', 'apres')).toBe('avant'); expect(m.voileLineaire('k')).toBe('k');
  });
  it('allumée : la scène dans la cible, quatre réductions, trois remontées, une seule composition à l\'écran ; brume et compteurs rendus', async () => {
    const blocs = { ...THREE.ShaderChunk }, setValues = THREE.Material.prototype.setValues;
    try {
      const m = await charger('?pellicule'), T = await import('three'), r = faux(), scene = new T.Scene(); scene.fog = new T.Fog(0x8899aa, 1, 100);
      const avant = scene.fog.color.getHex();
      m.preparerPellicule(r as unknown as THREE.WebGLRenderer); m.tracer(r as unknown as THREE.WebGLRenderer, scene, new T.Camera());
      expect(r.vues).toEqual([['scene', '1688x780'], ['pellicule-reduit', '422x195'], ['pellicule-reduit', '211x97'], ['pellicule-reduit', '105x48'], ['pellicule-reduit', '52x24'],
        ['pellicule-monte', '105x48'], ['pellicule-monte', '211x97'], ['pellicule-monte', '422x195'], ['pellicule', 'ecran']]);
      expect(scene.fog.color.getHex()).toBe(avant); expect(r.info.autoReset).toBe(true); expect(r.autoClear).toBe(true);
    } finally { Object.assign(THREE.ShaderChunk, blocs); THREE.Material.prototype.setValues = setValues; }
  });
  it('l\'inverse de la courbe ramène la couleur d\'écran, de jour et de nuit', async () => {
    const { inverse } = await charger(''), { tons } = await import('../src/soleil');
    let pire = 0;
    for (const expo of [0.4536, 1.54]) for (const r of [0.02, 0.1, 0.3, 0.6, 0.9]) for (const g of [0.02, 0.1, 0.3, 0.6, 0.9]) for (const b of [0.02, 0.1, 0.3, 0.6, 0.9]) {
      const y = tons([r, g, b], expo), z = tons(inverse(y, expo), expo); for (let i = 0; i < 3; i++) pire = Math.max(pire, Math.abs(y[i] - z[i])); }
    console.log('écart le plus grand', pire.toFixed(4)); expect(pire).toBeLessThan(0.01);
  });
});
