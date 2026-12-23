// T113 (B171) : « ?feuilles=0 » cache les cartes de feuilles à alpha testé des arbres (près et franges) et rien d'autre ; sans
// l'interrupteur, rien ne change.
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { arbres } from '../src/decor/arbres';
import type { Decor } from '../src/decor/contexte';

// toile 2D factice : les textures des feuilles se peignent sans navigateur, rien n'est dessiné
const image = (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
const ctx = () => new Proxy({ createImageData: image, getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });

function caches(search: string): string[] {
  vi.stubGlobal('location', { search });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: ctx }) });
  const scene = new THREE.Scene();
  arbres({ scene, lods: [], maj: [], differe: [] } as unknown as Decor);
  expect(scene.children.length).toBe(6);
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
});
