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
  Object.assign(globalThis, { matchMedia: () => ({ matches: false }), location: { hash: '#test', search: '' }, window: { setInterval: () => 0, addEventListener: () => {} }, document: { addEventListener: () => {}, querySelector: () => element, getElementById: () => element } });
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
  // T141, T212, T250 : sans l'interrupteur, trois maillages de plus, les images d'arbres (à alpha testé), leurs écrans opaques
  // et la voûte fixe des arbres voisins (opaque)
  for (const n of ['t141-cartes', 't212-ecrans', 't250-voute']) expect(scene.children.map(o => o.name).includes(n), n).toBe(!/feuilles=0/.test(search));
  expect(scene.children.length).toBe(/feuilles=0/.test(search) ? 5 : 8);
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
  it('T212, T233 : à 50 m comme à 6 m du premier rang, chaque arbre a son image et sa coque opaque, dessinée avant elle ; aucun cœur plein au sol', () => {
    caches('');
    const m = (n: string) => decor.scene.getObjectByName(n) as THREE.InstancedMesh, [cartes, ecrans, coeurs, bois] = ['t141-cartes', 't212-ecrans', 't36-couronnes-loin', 't36-bois-loin'].map(m);
    // l'arbre de l'ouest le plus proche de la place, entre y = 20 et y = 80
    const mk = new THREE.Matrix4(), lu = (w: THREE.InstancedMesh, k: number, q: number) => { w.getMatrixAt(k, mk); return mk.elements[q]; };
    let x1 = -1e9; for (let k = 0; k < bois.count; k++) { const x = lu(bois, k, 12), y = -lu(bois, k, 14); if (x < -60 && y > 20 && y < 80) x1 = Math.max(x1, x); }
    for (const f of decor.lods) f(x1 + 50, 50);
    expect(cartes.count).toBe(380); expect(ecrans.count).toBe(380); expect(coeurs.count).toBe(0);
    expect(ecrans.instanceMatrix).toBe(cartes.instanceMatrix); expect(ecrans.instanceColor).toBe(cartes.instanceColor);
    const [mc, me] = [cartes, ecrans].map(w => w.material as THREE.MeshBasicMaterial);
    expect([mc.alphaTest, me.alphaTest, me.transparent, me.depthWrite]).toEqual([0.5, 0, false, true]); expect(ecrans.renderOrder).toBeLessThan(cartes.renderOrder);
    // T233 — à 6 m du premier rang, caméra du jeu : chaque arbre est encore son image ; ni cœur ni cartes de feuilles, même tout près
    for (const f of decor.lods) f(x1 + 6, 50);
    const pres = m('t36-bois').count; expect(pres).toBeGreaterThan(10);
    expect([cartes.count, ecrans.count, coeurs.count, m('t36-couronnes').count, m('t80-cartes').count]).toEqual([380, 380, 0, 0, 0]);
    // la caméra monte (scène, voiture, cube) : les couronnes pleines des arbres proches sont listées sans avoir marché, puis rendues
    const camera = (y: number) => { bois.onBeforeRender(null as never, null as never, { position: { y } } as never, null as never, null as never, null as never); for (const f of decor.lods) f(x1 + 6, 50); };
    // T250 : le bois détaillé ne suit plus le niveau des couronnes (40 m) mais la voûte des arbres voisins ; les couronnes pleines
    // proches sont celles des arbres à moins de 38 m du joueur, plus ceux que la marge de 2 m a gardés
    const dist = [m('t36-bois'), bois].flatMap(w => Array.from({ length: w.count }, (_, k) => Math.hypot(lu(w, k, 12) - (x1 + 6), -lu(w, k, 14) - 50)));
    const sur = dist.filter(d => d < 38).length, auPlus = dist.filter(d => d <= 42).length; expect(sur).toBeGreaterThan(pres);
    camera(6); const pleines = m('t36-couronnes').count; expect(pleines).toBeGreaterThanOrEqual(sur); expect(pleines).toBeLessThanOrEqual(auPlus);
    expect([m('t80-cartes').count, cartes.count, m('t250-voute').count]).toEqual([pleines, 380, 0]);
    camera(4.2); expect(m('t36-couronnes').count).toBe(pleines); camera(3); expect([m('t36-couronnes').count, m('t80-cartes').count, coeurs.count]).toEqual([0, 0, 0]);
  });
  it('le rapport iPhone le dit, et n\'en parle pas sans lui', () => {
    for (const [nom, v] of [['navigator', { userAgent: 'x' }], ['screen', {}], ['innerWidth', 1], ['innerHeight', 1], ['devicePixelRatio', 2]] as const) vi.stubGlobal(nom, v);
    vi.stubGlobal('location', { search: '?feuilles=0' });
    expect(rapport()).toContain('cartes de feuilles des arbres cachées (?feuilles=0)');
    vi.stubGlobal('location', { search: '' });
    expect(rapport()).not.toContain('feuilles');
  });
});
