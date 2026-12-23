// Câlin entre deux joueurs en ligne (T76), sans navigateur : deux téléphones qui simulent chacun leur joueur, un serveur qui ne connaît de chacun
// que son dernier état reçu (15 par seconde), des retards et de la gigue dans les deux sens. Les deux courent l'un vers l'autre ; le serveur joint
// au câlin les positions qu'il connaît, chaque téléphone en tire le but de son joueur (hugGoalNet) : une seule place, un seul axe.
// Témoin : la règle d'avant (chacun vise d'après ce qu'il voit de l'autre, en retard) rejouée sur les mêmes parties doit manquer la place.
import { describe, expect, it } from 'vitest';
import { HUG_GESTURE_S, HUG_NEAR, HUG_SIDE, hugGoal, hugGoalNet, hugStep, type HugGoal } from '@shared/hug';
import { INTERP_MS } from '@shared/proto';
import { makeWalker, stepWalker, type WalkerState } from '@shared/walker';

const DT = 1 / 60, SERRES = Math.hypot(HUG_NEAR, HUG_SIDE), VU = INTERP_MS / 1000;
interface Tel { s: WalkerState; v: number; dir: number; up: number; down: number; hist: { x: number; y: number }[]; g: HugGoal | null; age: number }
// Une partie : vitesses (m/s), retards montants et descendants (s), gigue (s), graine ; `commun` : la règle du jeu, sinon celle d'avant
function partie(vA: number, vB: number, upA: number, downA: number, upB: number, downB: number, gigue: number, graine: number, commun: boolean) {
  let r = graine >>> 0; const alea = () => { r = (r * 1664525 + 1013904223) >>> 0; return (r / 2 ** 32 - 0.5) * 2 * gigue; };
  const tel = (x: number, v: number, dir: number, up: number, down: number): Tel => ({ s: makeWalker(x, -60, dir > 0 ? 0 : Math.PI), v, dir, up, down, hist: [], g: null, age: 0 });
  // à l'arrêt tous les deux : déjà à portée
  const xB = vA + vB > 0 ? -30 : -38.5, A = tel(-40, vA, 1, upA, downA), B = tel(xB, vB, -1, upB, downB), srv = [{ x: -40, y: -60 }, { x: xB, y: -60 }];
  const file: { t: number; f: () => void }[] = [], poste = (t: number, f: () => void) => file.push({ t: Math.max(t, 0), f });
  let demande = false, fini = 0, m: { x: number; y: number; x2: number; y2: number } | null = null;
  for (let n = 0, t = 0; n < 900 && fini < 2; n++, t = n * DT) {
    file.sort((a, b) => a.t - b.t); while (file.length && file[0].t <= t) file.shift()!.f();
    [A, B].forEach((T, k) => {
      const O = k ? A : B;
      if (T.g) { if (T.age < HUG_GESTURE_S) { hugStep(T.s, T.g, T.age, DT, []); T.age += DT; if (T.age >= HUG_GESTURE_S) fini++; } }
      else stepWalker(T.s, T.dir, 0, { speed: T.v, accel: 34 }, [], DT);
      T.hist.push({ x: T.s.x, y: T.s.y });
      if (n % 4 === k) { const e = { x: T.s.x, y: T.s.y }; poste(t + T.up + alea(), () => { srv[k] = e; }); }
      // A câline dès que B est à portée
      if (k === 0 && !demande && Math.abs(O.s.x - T.s.x) < 2.2) {
        demande = true; const e = { x: T.s.x, y: T.s.y };
        poste(t + T.up + alea(), () => {
          srv[0] = e; m = { x: srv[0].x, y: srv[0].y, x2: srv[1].x, y2: srv[1].y };
          for (const [P, Q, lead] of [[A, B, true], [B, A, false]] as const) { const d = P.down + alea(); poste(t + T.up + gigue + d, () => {
            if (commun) { P.g = hugGoalNet(m!, lead); return; }
            // avant : l'autre tel qu'il est dessiné (INTERP_MS et les retards plus tôt), avancé de sa vitesse × INTERP_MS
            const i = Math.max(0, Q.hist.length - 1 - Math.round((VU + Q.up + P.down) / DT)), q = Q.hist[i] ?? Q.s, q0 = Q.hist[i - 1] ?? q;
            P.g = hugGoal(P.s, q.x + (q.x - q0.x) / DT * VU, q.y + (q.y - q0.y) / DT * VU, lead);
          }); }
        });
      }
    });
  }
  return { d: Math.hypot(A.s.x - B.s.x, A.s.y - B.s.y), axe: Math.atan2(B.s.y - A.s.y, B.s.x - A.s.x), m: m!, fini, cote: Math.sign(B.s.x - A.s.x) };
}
const PARTIES: [number, number, number, number, number, number, number, number][] = [];
for (const [vA, vB] of [[0, 0], [3.4, 0], [6.2, 0], [0, 6.2], [3.4, 3.4], [6.2, 3.4], [6.2, 6.2]])
  for (const [uA, dA, uB, dB, j] of [[0, 0, 0, 0, 0], [0.02, 0.02, 0.02, 0.02, 0.01], [0.05, 0.01, 0.01, 0.05, 0.015], [0.01, 0.06, 0.05, 0.005, 0.02], [0.04, 0.04, 0.04, 0.04, 0.03]])
    for (const graine of [1, 7, 42]) PARTIES.push([vA, vB, uA, dA, uB, dB, j, graine]);

describe('câlin entre deux joueurs, retards et gigue', () => {
  it('une seule place et un seul axe sur les deux téléphones, à toute vitesse', () => {
    for (const p of PARTIES) {
      const r = partie(...p, true), nom = p.join(' ');
      expect(r.fini, nom).toBe(2);
      expect(Math.abs(r.d - SERRES), nom).toBeLessThan(0.002);
      // l'axe est celui des positions du serveur, tourné du pas de côté
      const attendu = Math.atan2(r.m.y2 - r.m.y, r.m.x2 - r.m.x) - Math.atan2(HUG_SIDE, HUG_NEAR);
      expect(Math.abs(Math.atan2(Math.sin(r.axe - attendu), Math.cos(r.axe - attendu))), nom).toBeLessThan(0.01);
      expect(r.cote, nom).toBe(1);
    }
  });
  it('témoin : chacun d\'après ce qu\'il voit de l\'autre, les mêmes parties manquent la place', () => {
    const e = PARTIES.map(p => Math.abs(partie(...p, false).d - SERRES));
    expect(Math.max(...e)).toBeGreaterThan(0.2);
    // à l'arrêt et sans retard les deux règles se valent
    expect(Math.abs(partie(0, 0, 0, 0, 0, 0, 0, 1, false).d - SERRES)).toBeLessThan(0.002);
  });
});
