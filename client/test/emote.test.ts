import { describe, expect, it } from 'vitest';
import { EMOTE_GAP_MS, EMOTE_N, emoteAllowed, emoteId, npcEmote, EV_HUGGED, EV_PUNCHED, EV_TAKEN, EV_SAW, E_HEART, E_ANGRY, E_SAD, E_HELLO, E_SURPRISE } from '@shared/emote';

describe('émoticônes (T23)', () => {
  it('seuls les rangs entiers de 0 à 7 sont valables', () => {
    expect(EMOTE_N).toBe(8);
    for (let i = 0; i < EMOTE_N; i++) expect(emoteId(i)).toBe(i);
    for (const v of [-1, 8, 1.5, NaN, Infinity, '1', null, undefined, {}, [2], true]) expect(emoteId(v)).toBe(-1);
  });
  it('au plus un émoji par seconde', () => {
    const s = { last: -1e9 };
    expect(emoteAllowed(s, 1000)).toBe(true);
    expect(emoteAllowed(s, 1500)).toBe(false);
    expect(emoteAllowed(s, 1000 + EMOTE_GAP_MS - 1)).toBe(false);
    expect(emoteAllowed(s, 1000 + EMOTE_GAP_MS)).toBe(true);
    // Rafale de 100 émoji en 5 s : 5 acceptés
    const r = { last: -1e9 }; let n = 0;
    for (let t = 0; t < 5000; t += 50) if (emoteAllowed(r, t)) n++;
    expect(n).toBe(5);
  });
  it('réponses des personnages : cœur au câlin, colère ou rien au coup, jamais de rang invalide', () => {
    let r = 7; const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
    expect(npcEmote(EV_HUGGED, rnd)).toBe(E_HEART);
    for (let i = 0; i < 200; i++) {
      expect([E_ANGRY, -1]).toContain(npcEmote(EV_PUNCHED, rnd));
      expect([E_ANGRY, E_SAD]).toContain(npcEmote(EV_TAKEN, rnd));
      const a = npcEmote(EV_SAW, rnd, i % EMOTE_N); expect(a === -1 || emoteId(a) === a).toBe(true);
    }
    expect(npcEmote(EV_SAW, () => 0, E_HELLO)).toBe(E_HELLO);
    expect(npcEmote(EV_SAW, () => 0, E_ANGRY)).toBe(E_SURPRISE);
    expect(npcEmote(EV_SAW, () => 0.99, E_HELLO)).toBe(-1);
  });
});
