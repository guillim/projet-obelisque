// T412 : une place de réserve change d'occupant ; la bulle (cœur) et le geste de l'ancien ne passent pas au nouveau.
import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ t: 100_000, promo: new Int16Array(6).fill(-1), vues: [] as unknown[] }));
const K = vi.hoisted(() => (p: number) => -1000 - p);
vi.mock('../src/jeu/etat', () => ({ get nowMs() { return h.t; }, started: true }));
vi.mock('../src/emotes', () => ({
  buildEmotes: () => ({ atlas: null, show: () => {}, update: (_t: number, ou: (k: number) => unknown) => { h.vues.push(ou(K(36))); }, live: () => [] }),
  initEmoteWheel: () => ({ open() {}, close() {}, isOpen: () => false }),
}));
vi.mock('../src/net', () => ({ net: { online: false, id: 7, onEmote: null }, sendEmote: () => {} }));
vi.mock('../src/jeu/monde', () => ({ camera: {}, cars: [], meBody: {}, PED_AMB: 36, PED_N: 42, minds: [], peds: Array.from({ length: 42 }, () => ({ st: { x: 1, y: 2 }, z: 0, tilt: 0, fly: { alt: 0 } })), pedSt: [], people: { height: () => 1.7 }, promo: h.promo, scene: {}, shown: () => true, SLOT_ME: 0, SLOT_PED: 10, walker: { x: 0, y: 0 } }));
vi.mock('../src/jeu/voiture', () => ({ driving: -1, mode: 'foot' }));
vi.mock('../src/jeu/calins', () => ({ PEDK: K, pedOfHug: (id: number) => id <= -1000 ? -1000 - id : -1, remoteVisuals: new Map() }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));

const { npcDit, renderEmotes } = await import('../src/jeu/emoticones');
const { E_HEART } = await import('@shared/emote');
const image = () => { h.vues.length = 0; renderEmotes(); return h.vues[0]; };

describe('T412 : la bulle reste à qui l\'a dite', () => {
  it('même occupant : elle se voit ; un autre sur la place : elle disparaît, même annoncée avant le changement', () => {
    h.promo[0] = 200; npcDit(K(36), E_HEART); h.t += 600;
    expect(image()).not.toBeNull();
    h.promo[0] = 300;
    expect(image()).toBeNull();
    h.promo[0] = -1;
    expect(image()).toBeNull();
    // dite par l'un, montrée après le départ : rien
    h.t += 5000; h.promo[0] = 200; npcDit(K(36), E_HEART); h.promo[0] = 300; h.t += 600;
    expect(image()).toBeNull();
    // T422 : le nouvel occupant parle à son tour ; la bulle de l'ancien, encore en cours, ne reparaît pas sur lui avant la sienne
    h.t += 5000; h.promo[0] = 200; npcDit(K(36), E_HEART); h.t += 600; expect(image()).not.toBeNull();
    h.promo[0] = 300; npcDit(K(36), E_HEART); h.t += 100;
    expect(image()).toBeNull();
    h.t += 500; expect(image()).not.toBeNull();
  });
});
