// T245 (B513) : le dernier pas d'arrivée est posé avant que l'étreinte ne soit tenue (0,9 s), sans pied qui glisse ni saute, quel que soit l'écart
// de départ, à l'arrêt ou en marche ; avant, un pied restait en l'air jusqu'à 1,1 à 1,2 s, genou plié. Corps du paquet et de secours. Le reste
// (paumes, têtes, genoux, vitesse des mains) : t241-calin.test.ts. T245_MESURE=1 affiche les chiffres sans juger.
import { beforeAll, describe, expect, it } from 'vitest';
import { hugNear, HUG_DIST, HUG_GESTURE_S, HUG_NEAR, HUG_SIDE, HUG_STEP_S } from '@shared/hug';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';

// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T245_MESURE;
const CAP = 66, PIEDS = [[16, 17], [20, 21]];
let paquet: Banc, secours: Banc, t = 100;
beforeAll(async () => { paquet = await banc(10); await chargerPaquet(paquet); secours = await banc(10); });

/** Deux personnes à `ecart` m, à l'arrêt ou qui marchaient l'une vers l'autre, se prennent dans les bras ; hz images par seconde. Rend l'instant du
 *  dernier pied en l'air (s), le chemin parcouru par un pied posé après 0,4 s (m), et le plus grand pas d'un pied en une image, par seconde (m/s). */
function calin(b: Banc, A: number, B: number, ecart: number, marche: number, hz: number): { pose: number; glisse: number; vite: number } {
  const J = b.P.probe(-1), av: number[][][] = [[], []], sol: number[][] = [[], []], gl = [0, 0, 0, 0], o = { pose: 0, glisse: 0, vite: 0 }; let pa: number[] | null = null; t += 20;
  for (const i of [A, B]) { b.P.hide(i); b.P.look(i, i, 0x808080); }
  for (let n = -2 * hz; n <= Math.round((HUG_GESTURE_S - 0.02) * hz); n++) {
    const s = n / hz, u = Math.max(0, Math.min(1, s / HUG_STEP_S)), w = hugNear(s), avant = marche * Math.max(0, Math.min(1, -s)), loin = ecart - HUG_DIST, serre = HUG_DIST - HUG_NEAR; t += 1 / hz;
    const ax = 0.7 * (loin * u + serre * w) - avant, bx = ecart - 0.3 * (loin * u + serre * w) + avant, ay = HUG_SIDE / 2 * w, v = pa ? [Math.hypot(ax - pa[0], ay - pa[2]) * hz, Math.hypot(bx - pa[1], ay - pa[2]) * hz] : [0, 0]; pa = [ax, bx, ay];
    ([[A, ax, ay, 0, B], [B, bx, -ay, Math.PI, A]] as const).forEach(([i, x, y, h, autre], e) => {
      b.P.probe(i); b.P.pose(i, { x, y, h, phase: 0, speed: v[e], hug: s >= 0, avec: autre }, t);
      const c = Math.cos(J[CAP]), z = Math.sin(J[CAP]), os = PIEDS.flat().map(k => [x + J[k * 3] * c + J[k * 3 + 2] * z, J[k * 3 + 1], -y - J[k * 3] * z + J[k * 3 + 2] * c]);
      if (!sol[e].length) sol[e] = os.map(p => p[1]);
      if (s >= 0 && av[e].length) for (const j of [0, 1]) {
        const k = 2 * j, haut = (p: number[][], q: number) => p[q][1] - sol[e][q], d = (q: number) => Math.hypot(os[q][0] - av[e][q][0], os[q][2] - av[e][q][2]);
        if (haut(os, k) > 0.02 && haut(os, k + 1) > 0.02) o.pose = Math.max(o.pose, s);
        const tenus = [k, k + 1].filter(q => haut(os, q) < 0.012 && haut(av[e], q) < 0.012).map(d); if (tenus.length && s > 0.4) gl[2 * e + j] += Math.min(...tenus);
        o.vite = Math.max(o.vite, d(k) * hz);
      }
      av[e] = os;
    });
  }
  for (const i of [A, B]) b.P.hide(i); o.glisse = Math.max(...gl); return o;
}
describe('arrivée dans l\'étreinte', () => {
  it.each([['paquet', [[0, 6], [3, 9], [4, 7], [2, 5]]], ['secours', [[0, 1], [5, 7], [4, 8]]]] as const)('%s : les deux pieds posés avant 0,9 s, tenus au sol', (nom, paires) => {
    for (const [A, B] of paires) for (const ecart of [0.7, 1.2, 1.9]) for (const marche of [0, 1.2]) for (const hz of [60, 120]) {
      const r = calin(nom === 'paquet' ? paquet : secours, A, B, ecart, marche, hz), q = `${nom} ${A}→${B}, ${ecart} m, ${marche ? 'en marche' : 'à l\'arrêt'}, ${hz} Hz`;
      if (MESURE) { console.log(`${q} : posés à ${r.pose.toFixed(2)} s, glisse ${(100 * r.glisse).toFixed(1)} cm, ${r.vite.toFixed(1)} m/s`); continue; }
      expect.soft(r.pose, `${q} : dernier pied en l'air`).toBeLessThan(0.9); expect.soft(r.glisse, `${q} : pied posé qui glisse`).toBeLessThan(0.06);
    }
  });
});
