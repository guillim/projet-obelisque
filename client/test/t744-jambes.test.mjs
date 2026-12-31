// T744 : « à pied » pour les devantures en haute définition : seulement quand mes jambes m'avancent, jamais quand quelque chose m'emporte.
import { beforeEach, expect, it, vi } from 'vitest';

const J = vi.hoisted(() => ({ mode: 'foot', trott: false, manege: -1, corps: { fly: { ph: 0 }, down: 0 } }));
vi.mock('../src/jeu/voiture', () => ({ get mode() { return J.mode; } }));
vi.mock('../src/jeu/trottinette', () => ({ enTrott: () => J.trott }));
vi.mock('../src/jeu/foire', () => ({ enManege: () => J.manege }));
vi.mock('../src/jeu/monde', () => ({ meBody: J.corps }));
import { surMesJambes } from '../src/jeu/jambes';

beforeEach(() => { J.mode = 'foot'; J.trott = false; J.manege = -1; J.corps.fly.ph = 0; J.corps.down = 0; });
it.each([
  ['une voiture', () => { J.mode = 'car'; }], ['un engin à deux roues ou la rosalie', () => { J.trott = true; }], ['un manège', () => { J.manege = 0; }], ['le traîneau', () => { J.manege = 9; }],
  ['des ballons', () => { J.corps.fly.ph = 2; }], ['une chute, projeté par une voiture', () => { J.corps.down = 1; }],
])('emporté par %s : pas à pied', (_, f) => { expect(surMesJambes()).toBe(true); f(); expect(surMesJambes()).toBe(false); });
