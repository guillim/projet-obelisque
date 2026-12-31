// T1282 : les sons de l'Arc, sans son : volumes et rythme par nombres, boucles créées une fois et arrêtées, faux contexte audio.
import { beforeEach, describe, expect, it, vi } from 'vitest';
const joue = { coeur: 0, sources: 0, arrets: 0, gains: [] as { value: number; vers: number }[] };
const param = () => { const p = { value: 0, vers: NaN, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime(v: number) { p.vers = v; } }; return p; };
const noeud = () => { const n = { frequency: param(), gain: param(), buffer: null as unknown, loop: false, type: '', connect: <T>(x: T): T => x, disconnect() {}, start() {}, stop() { joue.arrets++; } }; return n; };
const ctx = { currentTime: 1, destination: {}, createGain: () => { const n = noeud(); joue.gains.push(n.gain); return n; }, createBiquadFilter: noeud, createOscillator: noeud, createBufferSource: () => { joue.sources++; return noeud(); } };
let pret = true; const coupures: (() => void)[] = [];
vi.mock('../src/audio', () => ({ sonCommun: () => pret ? { ctx, bruit: {} } : null, get coupures() { return coupures; }, coeur() { joue.coeur++; }, souffle() {}, thud() {} }));
const S = await import('../src/audio-arc');
beforeEach(() => { S.finSonArc(); pret = true; Object.assign(joue, { coeur: 0, sources: 0, arrets: 0, gains: [] }); });

describe('T1282 : sons de l\'Arc', () => {
  it('le vent croît avec la hauteur et la vitesse, sans jamais dépasser 0,5', () => {
    expect(S.volumeVent(0, 0)).toBe(0); expect(S.volumeVent(0, 40)).toBeGreaterThan(S.volumeVent(0, 5)); expect(S.volumeVent(16, 40)).toBeGreaterThan(5 * S.volumeVent(0, 45)); expect(S.volumeVent(99, 999)).toBe(0.5);
  });
  it('le cœur bat sous 14 m, de plus en plus vite', () => {
    let t = 0; const compte = (h: number): number => { joue.coeur = 0; for (let n = 0; n < 240; n++) S.coeurArc(h, t += 1 / 60); return joue.coeur; };
    expect(compte(20)).toBe(0); const loin = compte(13), pres = compte(3); expect(loin).toBeGreaterThanOrEqual(6); expect(pres).toBeGreaterThanOrEqual(loin + 3); expect(compte(0)).toBe(0);
  });
  it('deux boucles créées une seule fois, coupées avec le son du jeu, arrêtées à la fin', () => {
    for (let n = 0; n < 50; n++) S.sonArc(10, 20, 1); expect(joue.sources).toBe(2); expect(joue.gains[0].vers).toBeCloseTo(S.volumeVent(10, 20), 6);
    expect(coupures.length).toBe(1); joue.gains[0].value = 1; coupures[0](); expect(joue.gains[0].value).toBe(0); S.finSonArc(); expect(joue.arrets).toBe(3); S.sonArc(1, 1, 0); expect(coupures.length).toBe(1);
  });
  it('son bloqué : rien ne se crée, rien ne casse', () => {
    pret = false; S.sonArc(5, 5, 1); for (const f of [S.mainPierre, S.elanArc, S.glisseArc, S.enfileSac, S.claqueVoile, S.touchArc, S.tasDeToile]) f(); S.pierreFriable(false); expect(joue.sources).toBe(0);
  });
});
