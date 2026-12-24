// B322 : ce qui coupe la caméra du selfie dans le jeu (jeu/selfie.ts, pour de vrai), le monde remplacé.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

const h = vi.hoisted(() => ({
  mode: 'foot', dedans: false, porte: null as number | null, duo: 0,
  selfie: { geste: -1, t: 0, coupe: false }, look: { active: false }, stick: { x: 0, y: 0 },
  walker: { x: 0, y: -20, vx: 0, vy: 0, h: -Math.PI / 2 }, corps: { z: 0, fly: { ph: 0, alt: 0 }, down: 0, stag: 0 },
}));
vi.mock('../src/input', () => ({ look: h.look, stick: h.stick }));
vi.mock('../src/jeu/monde', () => ({ meBody: h.corps, people: { height: () => 1.75 }, SLOT_ME: 0, specPos: [], concertView: { montre: () => false }, walker: h.walker }));
vi.mock('../src/jeu/voiture', () => ({ get mode() { return h.mode; } }));
vi.mock('../src/jeu/passage', () => ({ dedans: () => h.dedans, passageCam: () => h.porte }));
vi.mock('../src/jeu/emoticones', () => ({ monSelfie: () => h.selfie }));
vi.mock('../src/jeu/foule', () => ({ someoneNear: () => false }));
vi.mock('../src/jeu/plaquage', () => ({ duoCamK: () => h.duo, solidClear: () => 9 }));

import { cameraSelfie, oublierSelfie } from '../src/jeu/selfie';
import { FLY_RISE, FLY_NONE } from '@shared/balloon';
import { ALLER, COUPE } from '../src/jeu/selfie-vue';

const DT = 1 / 60;
let geste = 0;
// une image à pied : part de la vue de jeu (6 m derrière moi) et rend l'écart de la caméra à cette vue
function image(): number {
  const base = new THREE.Vector3(0, 2.9, 14), cam = base.clone(), vise = new THREE.Vector3(0, 1.5, 22);
  h.selfie.t += DT; cameraSelfie(cam, vise, h.walker.x, h.walker.y, h.walker.h, DT);
  return cam.distanceTo(base);
}
const images = (s: number): number[] => Array.from({ length: Math.round(s / DT) }, image);
const dernier = (r: number[]): number => r[r.length - 1];
beforeEach(() => {
  oublierSelfie();
  Object.assign(h, { mode: 'foot', dedans: false, porte: null, duo: 0 });
  h.look.active = false; h.stick.x = h.stick.y = 0; h.walker.vx = h.walker.vy = 0;
  h.corps.fly.ph = FLY_NONE; h.corps.down = h.corps.stag = 0;
  Object.assign(h.selfie, { geste: ++geste, t: 0, coupe: false });
});

describe('B322 : colle de la caméra du selfie', () => {
  const coupures: [string, () => void][] = [
    ['marcher', () => { h.walker.vx = 1; }], ['pousser le manche', () => { h.stick.x = 0.5; }], ['tourner la vue', () => { h.look.active = true; }],
    ['ballon', () => { h.corps.fly.ph = FLY_RISE; }], ['à terre', () => { h.corps.down = 1; }], ['bousculé', () => { h.corps.stag = 0.3; }],
    ['prise au sol', () => { h.duo = 0.5; }], ['porte du passage', () => { h.porte = 0; }], ['dans la cabine', () => { h.dedans = true; }],
    ['autre mode', () => { h.mode = 'car'; }], ['geste coupé', () => { h.selfie.coupe = true; }],
  ];
  for (const [nom, coupe] of coupures) it(`${nom} : retour à la vue de jeu en ${COUPE} s, sans saut`, () => {
    expect(dernier(images(ALLER + 0.3))).toBeGreaterThan(5);
    coupe();
    const r = images(COUPE + 2 * DT);
    expect(r[0]).toBeGreaterThan(4); expect(dernier(r)).toBe(0);
  });
  it('monté en voiture puis sorti pendant le selfie : la caméra de jeu, sans reprise', () => {
    expect(dernier(images(1.2))).toBeGreaterThan(5);
    h.mode = 'car'; for (let t = 0; t < 5; t += DT) oublierSelfie();
    h.mode = 'foot';
    expect(Math.max(...images(1))).toBe(0);
  });
  it('selfie lancé au volant : rien à la sortie', () => {
    oublierSelfie(); Object.assign(h.selfie, { geste: ++geste, t: 0 }); oublierSelfie();
    expect(Math.max(...images(1))).toBe(0);
  });
  it('le rendu oublie la vue au volant', () => {
    const src = Object.values(import.meta.glob('../src/jeu/rendu.ts', { query: '?raw', import: 'default', eager: true }))[0] as string;
    const auVolant = src.slice(src.indexOf("if (mode === 'car') {\n    const c = cars[driving]"), src.indexOf('  } else {\n    const x = wPrev.x'));
    expect(auVolant).toContain('oublierSelfie();');
  });
});
