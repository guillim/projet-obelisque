// Colle du téléphone en main (T125, B4) : `telPed` de jeu/telephone.ts, avec le vrai état d'escalade de jeu/escalade.ts
// (`grimpeurs`, `vueDe`). Sa première version testait `!grimpeurs.g[i]`, toujours faux puisque cet état existe pour chaque
// promeneur : aucun téléphone ne sortait et aucun test ne le voyait. Ici le monde du jeu est remplacé par de vrais promeneurs
// de shared/, sans rendu ; ce qui décide (règle pure, escalade, ballon) n'est pas remplacé.
import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/jeu/monde', async () => {
  const { makePeds } = await import('@shared/peds'); const { makeGoals } = await import('@shared/but');
  const PED_AMB = 36, PED_N = 42;
  return { PED_AMB, PED_N, peds: makePeds(PED_N), goals: makeGoals(PED_AMB), minds: Array.from({ length: PED_N }, () => ({ fache: false })), crepes: { hold: new Float32Array(PED_N + 1) },
    AI_N: 0, ai: [], allCarStates: [], cars: [], DT: 1 / 60, fleetModels: [], meBody: {}, pedSt: [], shown: PED_N, walker: {}, world: {} };
});
vi.mock('../src/jeu/calins', () => ({ PEDK: (i: number) => 1000 + i, posing: new Map<number, number>() }));
vi.mock('../src/jeu/coups', () => ({ angry: (m: { fache: boolean }) => m.fache }));
vi.mock('../src/jeu/explosions', () => ({ horsService: () => false }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false }));
vi.mock('../src/jeu/reseau', () => ({ remotes: new Map() }));
vi.mock('../src/net', () => ({ net: { online: false, id: 'moi' }, sendGrimpe: () => {} }));
vi.mock('../src/jeu/etat', () => ({ nowMs: 0 }));

import { telPed, tels } from '../src/jeu/telephone';
import { grimpeurs } from '../src/jeu/escalade';
import { crepes, goals, minds, peds } from '../src/jeu/monde';
import { posing } from '../src/jeu/calins';
import { telPose, telVu } from '@shared/comportements/telephone';
import { VENDOR } from '@shared/crepes';
import { epingle } from '@shared/comportements/caracteres/postes';
import { APPUI, AUCUN } from '@shared/escalade';

/** Premier instant (ms, par pas de 0,25 s) où la règle donne le téléphone au promeneur i, boîtier visible. */
const quand = (i: number) => { for (let t = 0; t < 900; t += 0.25) if (telPose(i, t) && telVu(i, t)) return t * 1000; throw new Error('jamais ' + i); };

describe('telPed, la colle du téléphone en main (T125, B4)', () => {
  it('des promeneurs libres sortent leur téléphone : exactement ceux de la règle, vendeur et personnages à caractère exclus', () => {
    const vus = new Set<number>(); let n = 0;
    for (let t = 0; t < 600; t += 0.5) for (let i = 0; i < 42; i++) {
      const a = telPed(i, false, t * 1000);
      expect(a, `${i} à ${t}`).toBe(i < goals.n && i !== VENDOR && !epingle(i) && telPose(i, t));
      expect(tels[i]).toBe(i < goals.n && i !== VENDOR && !epingle(i) && telVu(i, t) ? 1 : 0);
      if (a) { vus.add(i); n++; }
    }
    // la première version rendait toujours faux : 0 ici
    const libres = [...Array(goals.n).keys()].filter(i => i !== VENDOR && !epingle(i)).length;
    expect(libres).toBeGreaterThan(18); expect(vus.size).toBe(libres); expect(n / 1200).toBeGreaterThan(3); expect(n / 1200).toBeLessThan(9);
  });
  it('chaque empêchement le range, et lui seul : geste ou parole, selfie, serré, crêpe, à terre, titubant, engourdi, ballon, escalade, colère, câlin', () => {
    const i = [...Array(goals.n).keys()].find(k => k !== VENDOR && !epingle(k))!, ms = quand(i), p = peds[i];
    const essai = (nom: string, met: () => void, ote: () => void) => {
      expect(telPed(i, false, ms), 'libre avant ' + nom).toBe(true); expect(tels[i]).toBe(1);
      met(); expect(telPed(i, false, ms), nom).toBe(false); ote();
      expect(telPed(i, false, ms), 'libre après ' + nom).toBe(true);
    };
    expect(telPed(i, true, ms), 'occupé').toBe(false); expect(tels[i]).toBe(0);
    essai('selfie', () => { goals.sf[i] = 2; }, () => { expect(tels[i]).toBe(2); goals.sf[i] = 0; });
    essai('serré', () => { goals.hd[i] = 1; }, () => { goals.hd[i] = 0; });
    essai('crêpe', () => { crepes.hold[i] = 5; }, () => { crepes.hold[i] = 0; });
    essai('à terre', () => { p.tilt = 0.5; }, () => { p.tilt = 0; });
    essai('titubant', () => { p.stag = 0.3; }, () => { p.stag = 0; });
    essai('engourdi', () => { p.lull = 2; }, () => { p.lull = 0; });
    essai('ballon', () => { p.fly.ph = 1; p.fly.alt = 3; }, () => { p.fly.ph = 0; p.fly.alt = 0; });
    essai('escalade', () => { const g = grimpeurs.g[i]; g.mv = APPUI; g.t = 0.4; g.dur = 0.5; }, () => { grimpeurs.g[i].mv = AUCUN; });
    const m = minds[i] as unknown as { fache: boolean };
    essai('colère', () => { m.fache = true; }, () => { m.fache = false; });
    essai('câlin', () => { posing.set(1000 + i, ms + 500); }, () => { posing.delete(1000 + i); });
    // en courant il le range, boîtier compris ; seuil pas à pas de 0,2 m/s, dans les deux sens : un seul changement par sens, 0,6 m/s d'écart
    const bascules: number[] = []; let etat = true;
    for (let k = 0; k <= 40; k++) { p.amp = k <= 20 ? k * 0.2 : (40 - k) * 0.2; const a = telPed(i, false, ms); expect(tels[i]).toBe(a ? 1 : 0); if (a !== etat) { bascules.push(p.amp); etat = a; } }
    expect(bascules.length).toBe(2); expect(bascules[0]).toBeCloseTo(3, 5); expect(bascules[1]).toBeCloseTo(2.2, 5); p.amp = 0;
    // un promeneur tiré d'une foule (rang sans but) et le vendeur n'en ont jamais
    for (let t = 0; t < 600; t += 0.5) { expect(telPed(VENDOR, false, t * 1000)).toBe(false); expect(telPed(38, false, t * 1000)).toBe(false); }
  });
});
