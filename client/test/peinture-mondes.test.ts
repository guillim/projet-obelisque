// T183 — la peinture routière et la lueur des pièces d'un monde à l'autre (jour, nuit du festival, Noël), sans navigateur : la vraie
// peinture et les vraies pièces dans une scène, les vraies bascules. Revue de T163 : rien ne rougissait si la peinture restait
// visible sur la glace ou si la lueur des pièces ne suivait pas le monde.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';

const contexte = (): unknown => { const e: Record<string, unknown> = {}, donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), degrade = () => ({ addColorStop() { /* rien */ } });
  const m: Record<string, unknown> = { getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h), createRadialGradient: degrade, createLinearGradient: degrade, measureText: () => ({ width: 10 }) };
  return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } }); };
(globalThis as { document?: unknown }).document ??= { createElement: () => { let c: unknown; return { width: 0, height: 0, getContext: () => c ??= contexte() }; } };
const { NOM_PEINTURE, poserPeinture } = await import('../src/decor/peinture');
const { buildCoins, PIECE_LUEUR } = await import('../src/scene');
const { basculerNuit, eclairer, NUIT, PIECE_LUEUR_NUIT } = await import('../src/decor/nuit');
const { basculerNoel, NOEL } = await import('../src/decor/noel');

describe('peinture et pièces d\'un monde à l\'autre', () => {
  const scene = new THREE.Scene(), rendu = { toneMappingExposure: 1 } as THREE.WebGLRenderer, t = new THREE.Texture();
  scene.fog = new THREE.Fog(0xffffff, 1, 100); scene.add(new THREE.DirectionalLight(), new THREE.HemisphereLight());
  const peinture = poserPeinture(scene, t, t, t); buildCoins(scene, [[0, 0], [3, 4]]);
  const lueur = () => ((scene.getObjectByName('pieces') as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity;
  it('la peinture est dans la scène sous son nom, visible le jour et la nuit', () => {
    expect(scene.getObjectByName(NOM_PEINTURE)).toBe(peinture); expect(peinture.visible).toBe(true); expect(peinture.renderOrder).toBeLessThan(0);
    eclairer(scene, rendu, NUIT); expect(peinture.visible).toBe(true); eclairer(scene, rendu, null);
  });
  it('la lueur des pièces suit le monde : 0,62 le jour, 1,5 la nuit, 1 à Noël, et revient à 0,62', () => {
    expect(lueur()).toBe(PIECE_LUEUR); expect(PIECE_LUEUR).toBe(0.62);
    eclairer(scene, rendu, NUIT); expect(lueur()).toBe(PIECE_LUEUR_NUIT); expect(PIECE_LUEUR_NUIT).toBe(1.5);
    eclairer(scene, rendu, NOEL); expect(lueur()).toBe(NOEL.piece); expect(NOEL.piece).toBe(1);
    eclairer(scene, rendu, null); expect(lueur()).toBe(PIECE_LUEUR);
    // par les bascules du jeu : retour de la nuit, puis un séjour à Noël
    eclairer(scene, rendu, NUIT); basculerNuit(scene, rendu, false); expect(lueur()).toBe(PIECE_LUEUR);
  });
  it('le monde de Noël cache la peinture sous la glace et la rend au retour, deux séjours de suite', () => {
    for (let k = 0; k < 2; k++) {
      basculerNoel(scene, rendu, true); expect(peinture.visible).toBe(false); expect(lueur()).toBe(1);
      basculerNoel(scene, rendu, false); expect(peinture.visible).toBe(true); expect(lueur()).toBe(PIECE_LUEUR); }
  });
});
