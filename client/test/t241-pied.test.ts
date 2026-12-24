// T241 (B308) : coup de pied parti dans les dixièmes de seconde qui suivent un demi-tour en pleine course ; les mains rejoignent la garde sans
// saut, et les jambes frappent comme avant (l'entrée plus lente ne vaut que pour le haut du corps).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { banc, joueur, type Banc } from './banc-pose';

import { temoin } from './temoin-gestes';

let b: Banc, av: Banc; beforeAll(async () => {
  b = await banc(4);
  // le même rendu avec la couche des gestes d'avant T241
  vi.resetModules(); vi.doMock('../src/personnages/gestes', async f => { const m = await f<typeof import('../src/personnages/gestes')>(); return { ...m, gestes: temoin(m) }; });
  av = await banc(4); vi.doUnmock('../src/personnages/gestes');
});
const T = 2.5;
describe('coup de pied après un demi-tour (B308)', () => {
  it('mains : au plus 14 cm par image à 60 Hz, sur les dix profils et les trois coups', () => {
    let pire = 0, debout = 0; const l: number[] = [];
    for (const act of [7, 13, 14]) for (let pf = 0; pf < 10; pf++) {
      const pic = (o: { t: number; mains: number }[]) => 100 * Math.max(...o.filter(x => x.t > T && x.t < T + 0.9).map(x => x.mains));
      debout = Math.max(debout, pic(joueur(b, 1, pf, 60, 3.5, t => t < T ? { mx: 0 } : { mx: 0, gel: true }, t => t > T ? { act, actT: t - T } : {})));
      for (const d of [0.1, 0.2, 0.3, 0.4]) l.push(pic(joueur(b, 0, pf, 60, 3.5, t => t < T - d ? { mx: 1 } : t < T ? { mx: -1 } : { mx: 0, gel: true }, t => t > T ? { act, actT: t - T } : {})));
    }
    pire = Math.max(...l); const moy = l.reduce((x, y) => x + y, 0) / l.length;
    console.log(`B308 : ${pire.toFixed(1)} cm au plus, ${moy.toFixed(1)} en moyenne ; debout ${debout.toFixed(1)}`);
    // avant T241 : 18,2 au plus, 13,1 en moyenne
    expect(pire).toBeLessThan(14); expect(moy).toBeLessThan(11);
  }, 30000);
  it('sans course, tous les coups, chocs, chutes et plaquages : la même pose qu\'avant au bit près', () => {
    let n = 0;
    for (let act = 0; act < 20; act++) { if (act === 8 || act === 9) continue;
      for (const pf of [0, 3, 7]) for (const hz of [60, 120]) for (const marche of [0, 1.4]) {
        if (marche && act !== 7 && act > 3) continue;
        const pose = (z: Banc) => { const l: number[] = []; z.P.hide(2); z.P.look(2, pf, 0x808080); z.P.entree(2, 0.25); z.P.probe(2);
          for (let k = 0; k < 1.2 * hz; k++) { const t = k / hz, s = t - 0.3; z.P.pose(2, { x: marche * t, y: 0, h: 0.4, phase: 0, speed: marche, ...(s >= 0 ? { act, actT: s } : {}) }, 900 + act * 50 + t); l.push(...z.J); } return l; };
        const x = pose(b), y = pose(av); n += x.length; expect(x.length).toBe(y.length); expect(x.findIndex((v, k) => !Object.is(v, y[k])), `geste ${act}, profil ${pf}, ${hz} Hz`).toBe(-1);
      } }
    expect(n).toBeGreaterThan(1e6);
  });
  it('après un demi-tour en course : bassin et jambes au bit près ceux d\'avant, bras au contact à moins de 1 cm', () => {
    for (const act of [7, 13, 14]) for (const pf of [0, 5]) {
      const suite = (z: Banc) => { const l: { t: number; J: Float32Array }[] = [], P = z.P, pose = P.pose; P.pose = (i, q, t) => { pose(i, q, t); l.push({ t: q.actT ?? -1, J: z.J.slice() }); };
        joueur(z, 0, pf, 60, 3.3, t => t < T - 0.2 ? { mx: 1 } : t < T ? { mx: -1 } : { mx: 0, gel: true }, t => t > T ? { act, actT: t - T } : {}); P.pose = pose; return l; };
      const x = suite(b), y = suite(av); let bras = 0, contact = 0;
      // os 0 (bassin) et 14 à 21 (jambes) : rotations ; os 9 et 13 : mains
      x.forEach((a, k) => { for (const o of [0, 14, 15, 16, 17, 18, 19, 20, 21]) for (let c = 0; c < 4; c++) expect(a.J[67 + o * 4 + c], `geste ${act}, os ${o}, ${a.t} s`).toBe(y[k].J[67 + o * 4 + c]);
        const d = Math.max(...[9, 13].map(o => Math.hypot(...[0, 1, 2].map(c => a.J[o * 3 + c] - y[k].J[o * 3 + c])))); bras = Math.max(bras, d); if (a.t >= 0.3) contact = Math.max(contact, d); });
      // les bras, eux, prennent bien l'entrée lente
      expect(bras).toBeGreaterThan(0.05); expect(contact).toBeLessThan(0.01);
    }
  });
});
