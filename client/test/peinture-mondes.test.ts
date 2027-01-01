// T183 — la peinture routière d'un monde à l'autre (jour, nuit du festival, Noël), sans navigateur : la vraie peinture dans une scène,
// les vraies bascules. Revue de T163 : rien ne rougissait si la peinture restait visible sur la glace.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';

const contexte = (): unknown => { const e: Record<string, unknown> = {}, donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), degrade = () => ({ addColorStop() { /* rien */ } });
  const m: Record<string, unknown> = { getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h), createRadialGradient: degrade, createLinearGradient: degrade, measureText: () => ({ width: 10 }) };
  return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } }); };
(globalThis as { document?: unknown }).document ??= { createElement: () => { let c: unknown; return { width: 0, height: 0, getContext: () => c ??= contexte() }; } };
const { NOM_PEINTURE, poserPeinture } = await import('../src/decor/peinture');
const { eclairer, NUIT } = await import('../src/decor/nuit');
const { basculerNoel } = await import('../src/decor/noel');

describe('peinture d\'un monde à l\'autre', () => {
  const scene = new THREE.Scene(), rendu = { toneMappingExposure: 1 } as THREE.WebGLRenderer, t = new THREE.Texture();
  scene.fog = new THREE.Fog(0xffffff, 1, 100); scene.add(new THREE.DirectionalLight(), new THREE.HemisphereLight());
  const peinture = poserPeinture(scene, t, t, t);
  it('la peinture est dans la scène sous son nom, visible le jour et la nuit', () => {
    expect(scene.getObjectByName(NOM_PEINTURE)).toBe(peinture); expect(peinture.visible).toBe(true); expect(peinture.renderOrder).toBeLessThan(0);
    eclairer(scene, rendu, NUIT); expect(peinture.visible).toBe(true); eclairer(scene, rendu, null);
  });
  it('le monde de Noël cache la peinture sous la glace et la rend au retour, deux séjours de suite', () => {
    for (let k = 0; k < 2; k++) {
      basculerNoel(scene, rendu, true); expect(peinture.visible).toBe(false);
      basculerNoel(scene, rendu, false); expect(peinture.visible).toBe(true); }
  });
});
