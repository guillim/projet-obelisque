// T113 (B171) : « ?feuilles=0 » cache les cartes de feuilles à alpha testé des arbres (près et franges) et rien d'autre ; sans
// l'interrupteur, rien ne change.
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

function caches(search: string): string[] {
  vi.stubGlobal('location', { search });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: ctx }) });
  const scene = new THREE.Scene();
  arbres({ scene, lods: [], maj: [], differe: [] } as unknown as Decor);
  // T141 : sans l'interrupteur, un septième maillage, les images des arbres lointains (elles aussi à alpha testé)
  expect(scene.children.map(o => o.name).includes('t141-cartes')).toBe(!/feuilles=0/.test(search)); expect(scene.children.length).toBe(/feuilles=0/.test(search) ? 6 : 7);
  return scene.children.filter(o => !o.visible).map(o => o.name).sort();
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('T113 : interrupteur des feuilles', () => {
  it('sans lui, ou avec une autre valeur, tout est visible', () => {
    for (const q of ['', '?bench', '?feuilles=1']) expect(caches(q)).toEqual([]);
  });
  it('« ?feuilles=0 » cache les cartes proches et les franges', () => {
    expect(caches('?bench&feuilles=0')).toEqual(['t80-cartes', 't88-franges']);
  });
  it('le rapport iPhone le dit, et n\'en parle pas sans lui', () => {
    for (const [nom, v] of [['navigator', { userAgent: 'x' }], ['screen', {}], ['innerWidth', 1], ['innerHeight', 1], ['devicePixelRatio', 2]] as const) vi.stubGlobal(nom, v);
    vi.stubGlobal('location', { search: '?feuilles=0' });
    expect(rapport()).toContain('cartes de feuilles des arbres cachées (?feuilles=0)');
    vi.stubGlobal('location', { search: '' });
    expect(rapport()).not.toContain('feuilles');
  });
});
