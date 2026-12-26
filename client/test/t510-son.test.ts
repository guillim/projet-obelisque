// T510 : la boîte à musique de la patinoire (audio-noel.ts) programme la basse une mesure à la fois, à l'horloge de la mélodie.
import { expect, it, vi } from 'vitest';

const H = vi.hoisted(() => ({ t: 0, notes: [] as number[] }));
vi.mock('../src/audio', () => {
  const p = () => ({ value: 0, setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, linearRampToValueAtTime: () => {}, setTargetAtTime: () => {} });
  const noeud = () => ({ frequency: p(), gain: p(), type: '', connect: (x: unknown) => x, start: (a: number) => { H.notes.push(a); }, stop: () => {} });
  const ctx = { get currentTime() { return H.t; }, destination: {}, createGain: noeud, createOscillator: noeud };
  return { coupures: [], sonCommun: () => ({ ctx }) };
});

it('jamais plus d’une mesure d’avance, et rien ne reste programmé loin après un à-coup', async () => {
  const { boiteMusique } = await import('../src/audio-noel');
  let pire = 0, lot = 0;
  for (let i = 0; i < 60 * 90; i++) {
    H.t = i / 60 + (i > 1200 ? 3 : 0); const n = H.notes.length; boiteMusique(1);
    lot = Math.max(lot, H.notes.length - n); for (const a of H.notes.slice(n)) pire = Math.max(pire, a - H.t);
  }
  expect(H.notes.length).toBeGreaterThan(500);
  // une note de mélodie (2 oscillateurs) et une mesure de basse (4 temps de 2)
  expect(lot).toBeLessThanOrEqual(10);
  // au plus une mesure (4 temps de 0,42 s) au-delà de l'avance de 0,25 s
  expect(pire).toBeLessThan(2.2);
});
