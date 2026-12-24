// T113 (B171) : « ?feuilles=0 » cache les cartes de feuilles à alpha testé des arbres et rien d'autre ; sans l'interrupteur,
// rien ne change. T212 : les images d'arbres et leurs écrans opaques, les listes au sol.
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { arbres } from '../src/decor/arbres';
import type { Decor } from '../src/decor/contexte';
import { rapport } from '../src/jeu/rapport';

// le rapport iPhone, le jeu autour de lui remplacé par des doublures
vi.hoisted(() => {
  const element = { addEventListener: () => {} };
  Object.assign(globalThis, { window: { setInterval: () => 0, addEventListener: () => {} }, document: { addEventListener: () => {}, querySelector: () => element } });
});
vi.mock('../src/hd', async original => ({ ...await original<object>(), hdEtat: () => ({ etat: 'repos', poses: [], octetsGpu: 0 }) }));
vi.mock('../src/people', () => ({ prochesEtat: () => ({ etat: 'repos', modeles: [] }) }));
vi.mock('../src/jeu/monde', () => ({
  ambShown: 0, crowdShown: 36, pixelRatio: 2, PR_MAX: 2, specShown: 0, el: () => ({ addEventListener: () => {} }), scene: { traverse: () => {} },
  renderer: { extensions: { has: () => false }, domElement: { width: 1, height: 1 }, info: { render: {}, memory: {} } },
}));

// toile 2D factice : les textures des feuilles se peignent sans navigateur, rien n'est dessiné
const image = (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
const ctx = () => new Proxy({ createImageData: image, getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });

let decor: { scene: THREE.Scene; lods: ((px: number, py: number) => void)[] };
function caches(search: string): string[] {
  vi.stubGlobal('location', { search });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: ctx }) });
  const scene = new THREE.Scene();
  decor = { scene, lods: [] }; arbres({ scene, lods: decor.lods, maj: [], differe: [] } as unknown as Decor);
  // T141, T212 : sans l'interrupteur, deux maillages de plus, les images d'arbres (à alpha testé) et leurs écrans opaques
  for (const n of ['t141-cartes', 't212-ecrans']) expect(scene.children.map(o => o.name).includes(n), n).toBe(!/feuilles=0/.test(search));
  expect(scene.children.length).toBe(/feuilles=0/.test(search) ? 5 : 7);
  return scene.children.filter(o => !o.visible).map(o => o.name).sort();
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('T113 : interrupteur des feuilles', () => {
  it('sans lui, ou avec une autre valeur, tout est visible', () => {
    for (const q of ['', '?bench', '?feuilles=1']) expect(caches(q)).toEqual([]);
  });
  it('« ?feuilles=0 » cache les cartes proches ; les franges de T88 n\'existent plus', () => {
    expect(caches('?bench&feuilles=0')).toEqual(['t80-cartes']); expect(decor.scene.getObjectByName('t88-franges')).toBeUndefined();
  });
  it('T212 : à 50 m du premier rang, chaque arbre a son image et son écran opaque, dessiné avant elle ; aucun cœur lointain au sol', () => {
    caches('');
    const m = (n: string) => decor.scene.getObjectByName(n) as THREE.InstancedMesh, [cartes, ecrans, coeurs, bois] = ['t141-cartes', 't212-ecrans', 't36-couronnes-loin', 't36-bois-loin'].map(m);
    // l'arbre de l'ouest le plus proche de la place, entre y = 20 et y = 80
    let x1 = -1e9; for (let k = 0; k < bois.count; k++) { const x = bois.instanceMatrix.array[k * 16 + 12], y = -bois.instanceMatrix.array[k * 16 + 14]; if (x < -60 && y > 20 && y < 80) x1 = Math.max(x1, x); }
    for (const f of decor.lods) f(x1 + 50, 50);
    expect(cartes.count).toBe(380); expect(ecrans.count).toBe(380); expect(coeurs.count).toBe(0);
    expect(ecrans.instanceMatrix).toBe(cartes.instanceMatrix); expect(ecrans.instanceColor).toBe(cartes.instanceColor);
    const [mc, me] = [cartes, ecrans].map(w => w.material as THREE.MeshBasicMaterial);
    expect([mc.alphaTest, me.alphaTest, me.transparent, me.depthWrite]).toEqual([0.5, 0, false, true]); expect(ecrans.renderOrder).toBeLessThan(cartes.renderOrder);
    // à 14 m du premier rang : les arbres à moins de 16 m n'ont pas d'image, ceux du niveau proche gardent leur cœur
    for (const f of decor.lods) f(x1 + 14, 50);
    expect(cartes.count).toBeLessThan(380); expect(cartes.count).toBeGreaterThan(300); expect(ecrans.count).toBe(cartes.count); expect(m('t36-couronnes').count).toBeGreaterThan(10);
  });
  it('le rapport iPhone le dit, et n\'en parle pas sans lui', () => {
    for (const [nom, v] of [['navigator', { userAgent: 'x' }], ['screen', {}], ['innerWidth', 1], ['innerHeight', 1], ['devicePixelRatio', 2]] as const) vi.stubGlobal(nom, v);
    vi.stubGlobal('location', { search: '?feuilles=0' });
    expect(rapport()).toContain('cartes de feuilles des arbres cachées (?feuilles=0)');
    vi.stubGlobal('location', { search: '' });
    expect(rapport()).not.toContain('feuilles');
  });
});
