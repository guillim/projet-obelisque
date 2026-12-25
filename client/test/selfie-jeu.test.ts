// Colle du selfie du joueur (T129, B120) : `emote` et `poseEmote` de jeu/emoticones.ts, le monde du jeu et le rendu remplacés.
// Ce qui décide n'est pas remplacé : la règle pure de shared/emote.ts et le relais des émoticônes (aucun message de plus).
import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({ t: 100_000, envoyes: [] as number[], montres: [] as number[][] }));
vi.mock('../src/jeu/etat', () => ({ get nowMs() { return h.t; }, started: true }));
vi.mock('../src/emotes', () => ({
  buildEmotes: () => ({ atlas: null, show: (k: number, e: number) => { h.montres.push([k, e]); }, update: () => {}, live: () => [] }),
  initEmoteWheel: () => ({ open() {}, close() {}, isOpen: () => false }),
}));
vi.mock('../src/net', () => ({ net: { online: true, id: 7, onEmote: null as null | ((from: number, e: number) => void) }, sendEmote: (e: number) => { h.envoyes.push(e); } }));
vi.mock('../src/jeu/monde', () => ({ camera: {}, cars: [], meBody: {}, PED_AMB: 0, promo: [], PED_N: 0, peds: [], pedSt: [], people: {}, scene: {}, shown: () => false, SLOT_ME: 0, SLOT_PED: 10, walker: { x: 0, y: 0 } }));
vi.mock('../src/jeu/voiture', () => ({ driving: -1, mode: 'foot' }));
vi.mock('../src/jeu/calins', () => ({ PEDK: (i: number) => 1000 + i, pedOfHug: () => -1, remoteVisuals: new Map() }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));

import { bulleHaut, couperSelfie, emote, mainsSelfie, monSelfie, poseEmote, selfiePris } from '../src/jeu/emoticones';
import { net } from '../src/net';
import { selfieBoitier, selfieEtape, E_HELLO, E_SELFIE, EMOTE_MS, SELFIE_BAISSE, SELFIE_LEVE } from '@shared/emote';
import type { Pose } from '../src/people';

const MOI = 7, AUTRE = 12;
const pose = (key: number, slot: number, p: Partial<Pose> = {}) => poseEmote(key, slot, { speed: 0, ...p });
/** Pose `key` à chaque image (60 Hz) jusqu'à l'instant `ms`, puis rend la pose de cet instant : un corps posé en continu. */
const jusqua = (ms: number, key: number, slot: number, p: Partial<Pose> = {}) => { while (h.t < ms - 17) { h.t += 1000 / 60; poseEmote(key, slot, { speed: 0 }); } h.t = ms; mainsSelfie.length = 0; return pose(key, slot, p); };
beforeEach(() => { h.t += 10_000; h.envoyes.length = 0; h.montres.length = 0; mainsSelfie.length = 0; });

describe('selfie depuis la roue des émoticônes (T129, B120)', () => {
  it('mon selfie part par le message des émoticônes, et ma pose suit la règle image par image', () => {
    const t0 = h.t; expect(emote(E_SELFIE)).toBe(true);
    expect(h.envoyes).toEqual([E_SELFIE]); expect(h.montres).toEqual([[MOI, E_SELFIE]]);
    let leve = 0;
    for (let ms = 0; ms <= EMOTE_MS + 200; ms += 1000 / 120) {
      h.t = t0 + ms; mainsSelfie.length = 0; const s = ms / 1000, p = pose(MOI, 0);
      expect(p.selfie ?? 0, `à ${s}`).toBe(ms < EMOTE_MS ? selfieEtape(s) : 0);
      // le boîtier reste dans la main un dixième de seconde après le début de la descente
      expect(mainsSelfie, `à ${s}`).toEqual(ms < EMOTE_MS && selfieBoitier(s) ? [0] : []);
      if (p.selfie === 2) leve++;
    }
    expect(leve / 120).toBeGreaterThan(2);
  });
  it('le selfie relayé d\'un autre joueur donne la même pose, à son emplacement ; une autre émoticône ne lève rien', () => {
    const t0 = h.t; (net as unknown as { onEmote: (from: number, e: number) => void }).onEmote(AUTRE, E_SELFIE);
    expect(jusqua(t0 + 1000, AUTRE, 4).selfie).toBe(2); expect(mainsSelfie).toEqual([4]);
    expect(pose(MOI, 0).selfie).toBeUndefined();
    jusqua(h.t + 5000, AUTRE, 4); (net as unknown as { onEmote: (from: number, e: number) => void }).onEmote(AUTRE, E_HELLO);
    expect(jusqua(h.t + 1000, AUTRE, 4).selfie).toBeUndefined(); expect(mainsSelfie).toEqual([]);
  });
  it('chaque empêchement arrête le geste pour de bon ; la bulle et l\'émoticône restent', () => {
    const pris: Partial<Pose>[] = [{ act: 0 }, { tilt: 0.2 }, { hang: 1 }, { hug: true }, { lull: true }, { batte: true }, { hold: true }, { huddle: 1 }, { loop: 0 }, { speed: 2.6 },
      { grimpe: {} as Pose['grimpe'] }];
    for (const q of pris) {
      h.t += 10_000; const t0 = h.t; expect(emote(E_SELFIE)).toBe(true);
      expect(jusqua(t0 + 1000, MOI, 0).selfie, 'libre').toBe(2);
      expect(selfiePris(q), JSON.stringify(q)).toBe(true);
      const p = jusqua(t0 + 1200, MOI, 0, q); expect(p.selfie, JSON.stringify(q)).toBeUndefined(); expect(p.emo).toBe(E_SELFIE); expect(mainsSelfie).toEqual([]);
      expect(jusqua(t0 + 1400, MOI, 0).selfie, 'ne revient pas').toBeUndefined();
    }
    expect(selfiePris({ speed: 1.4 })).toBe(false);
  });
  it('carabine épaulée : le geste s\'arrête pour de bon, sa caméra aussi ; une autre émoticône n\'est pas touchée', () => {
    h.t += 10_000; const t0 = h.t; expect(emote(E_SELFIE)).toBe(true); expect(jusqua(t0 + 1000, MOI, 0).selfie).toBe(2); expect(monSelfie().coupe).toBe(false);
    couperSelfie(); expect(monSelfie().coupe).toBe(true); expect(jusqua(t0 + 1100, MOI, 0).selfie).toBeUndefined(); expect(mainsSelfie).toEqual([]);
    h.t += 10_000; expect(emote(E_HELLO)).toBe(true); couperSelfie(); expect(pose(MOI, 0).emo).toBe(E_HELLO);
  });
  it('un promeneur déjà en selfie par son but garde son étape, sans second boîtier ; relancé, le geste repart', () => {
    const t0 = h.t; expect(emote(E_SELFIE)).toBe(true);
    expect(jusqua(t0 + 1000, MOI, 0, { selfie: 1 }).selfie).toBe(1); expect(mainsSelfie).toEqual([]);
    jusqua(t0 + 1100, MOI, 0, { act: 0 }); expect(jusqua(t0 + 1300, MOI, 0).selfie).toBeUndefined();
    jusqua(t0 + 2500, MOI, 0); expect(emote(E_SELFIE)).toBe(true);
    expect(jusqua(t0 + 2500 + SELFIE_LEVE * 1000 + 50, MOI, 0).selfie).toBe(2);
  });
  it('monté en voiture pendant le selfie (corps plus posé) : à la sortie le geste ne reprend pas ; une image en retard de 0,2 s ne le coupe pas', () => {
    const t0 = h.t; expect(emote(E_SELFIE)).toBe(true);
    expect(jusqua(t0 + 500, MOI, 0).selfie).toBe(2);
    h.t = t0 + 700; expect(pose(MOI, 0).selfie, 'image en retard').toBe(2);
    h.t = t0 + 1500; mainsSelfie.length = 0; expect(pose(MOI, 0).selfie, 'sortie de voiture').toBeUndefined(); expect(mainsSelfie).toEqual([]);
    h.t = t0 + 1520; expect(pose(MOI, 0).selfie).toBeUndefined();
    // l'émoticône lancée en voiture : pas de geste non plus en sortant une seconde après
    h.t += 10_000; const t1 = h.t; expect(emote(E_SELFIE)).toBe(true); h.t = t1 + 1000; expect(pose(MOI, 0).selfie).toBeUndefined();
  });
  it('la bulle du selfie monte au-dessus de la main levée puis redescend, sans saut, même coupée ; aucune montée pour une autre émoticône', () => {
    const suit = (coupeA: number) => { const t0 = h.t; let max = 0, saut = 0, prev = bulleHaut(MOI), aLeve = 0;
      for (let ms = 0; ms <= EMOTE_MS; ms += 1000 / 120) { h.t = t0 + ms; pose(MOI, 0, ms >= coupeA ? { act: 0 } : {}); const b = bulleHaut(MOI); saut = Math.max(saut, Math.abs(b - prev)); prev = b; max = Math.max(max, b); if (Math.abs(ms - (SELFIE_LEVE + 0.9) * 1000) < 5) aLeve = b; }
      return { max, saut, fin: prev, aLeve }; };
    expect(bulleHaut(MOI)).toBe(0); h.t += 10_000; expect(emote(E_SELFIE)).toBe(true);
    const a = suit(1e9); expect(a.aLeve).toBeGreaterThan(0.33); expect(a.max).toBeLessThan(0.41); // quand la bulle s'efface (3 s) il lui reste moins de 5 cm à descendre
    expect(a.fin).toBeLessThan(0.05); expect(a.saut).toBeLessThan(0.015);
    h.t += 10_000; expect(emote(E_SELFIE)).toBe(true);
    const c = suit(1000); expect(c.fin).toBeLessThan(0.005); expect(c.saut).toBeLessThan(0.03); expect(c.max).toBeGreaterThan(0.3);
    expect(SELFIE_BAISSE).toBeGreaterThan(SELFIE_LEVE + 1.4);
    h.t += 10_000; expect(emote(E_HELLO)).toBe(true); h.t += 1000; expect(bulleHaut(MOI)).toBe(0);
  });
});
