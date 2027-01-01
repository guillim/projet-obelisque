// T1399 : les sons du match, sans son : la foule monte avec le danger, chaque événement a son bruit, tout s'arrête à la fin.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { creerMatch } from '@shared/match';
import { EV, EV_N } from '@shared/match-types';

const vu = { nees: 0, arrets: 0, notes: [] as number[], gains: [] as { value: number; hauts: number[] }[] };
const param = () => { const p = { value: 0, hauts: [] as number[], cancelScheduledValues() {}, setValueAtTime(v: number) { p.hauts.push(v); }, linearRampToValueAtTime(v: number) { p.hauts.push(v); }, exponentialRampToValueAtTime() {} }; return p; };
const noeud = () => ({ frequency: param(), gain: param(), Q: param(), buffer: null as unknown, loop: false, type: '', connect: <T>(x: T): T => x, disconnect() {}, start() { vu.nees++; }, stop() { vu.arrets++; } });
const ctx = {
  currentTime: 1, destination: {}, createBiquadFilter: noeud, createBufferSource: noeud, createGain: () => { const n = noeud(); vu.gains.push(n.gain); return n; },
  createOscillator: () => { const n = noeud(); n.frequency.setValueAtTime = v => { vu.notes.push(v); }; return n; },
};
let pret = true; const coupures: (() => void)[] = [];
vi.mock('../src/audio', () => ({ sonCommun: () => pret ? { ctx, bruit: {} } : null, get coupures() { return coupures; } }));
const S = await import('../src/audio-match'), m = creerMatch(1);
const jouer = (danger: number, code = 0, x = 0) => { m.nEv = code ? 1 : 0; m.ev[0] = code; m.ev[1] = 9; m.ev[2] = x; m.ev[EV_N - 1] = 0; S.sonsDuPas(m, danger); };
beforeEach(() => { S.fermerSons(); pret = true; Object.assign(vu, { nees: 0, arrets: 0, notes: [], gains: [] }); });

describe('les sons du match', () => {
  it('la foule : une seule boucle pour tout le match, qui monte avec le danger, se tait avec le son du jeu et s\'arrête à la fin', () => {
    jouer(0); const calme = vu.gains.slice(0, 2).map(g => g.value); for (let i = 0; i < 100; i++) jouer(1);
    expect(vu.nees).toBe(1); vu.gains.slice(0, 2).forEach((g, i) => expect(g.value).toBeGreaterThan(2 * calme[i]));
    expect(coupures.length).toBe(1); coupures[0](); for (const g of vu.gains) expect(g.value).toBe(0);
    S.fermerSons(); expect(vu.arrets).toBe(1);
  });
  it('chaque événement fait naître un son ; un pas sans événement, aucun', () => {
    jouer(0.5); vu.nees = 0; jouer(0.5); expect(vu.nees).toBe(0);
    for (const nom of ['frappe', 'passe', 'controle', 'rebond', 'tacle', 'arret', 'poteau', 'filet', 'sifflet', 'periode', 'fin'] as const) { vu.nees = 0; jouer(0.5, EV[nom]); expect(vu.nees, nom).toBeGreaterThan(0); }
    vu.notes = []; jouer(0.5, EV.poteau); expect(Math.max(...vu.notes), 'le poteau tinte').toBeGreaterThan(3000);
  });
  it('le Parc se lève pour le PSG (but en +x), à peine pour Arsenal', () => {
    jouer(0); const clameur = vu.gains[2]; jouer(0, EV.but, 53); const psg = Math.max(...clameur.hauts); clameur.hauts.length = 0; jouer(0, EV.but, -53); expect(psg).toBeGreaterThan(3 * Math.max(...clameur.hauts));
  });
  it('son bloqué par le téléphone : rien ne naît, rien ne casse, et la foule arrive dès qu\'il est permis', () => { pret = false; jouer(1, EV.but, 53); expect(vu.nees).toBe(0); pret = true; jouer(1); expect(vu.nees).toBe(1); });
});
