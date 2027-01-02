// T1495 : les promeneurs choisissent leurs mouvements capturés (personnages/choix.ts). Un trajet de promeneur mené par shared/walker.ts, avec ses
// vraies accélérations (7 m/s², cap tourné sur place à 5 rad/s), posé par le vrai code de pose sur les corps du paquet. Les os sont lus image par
// image, à 60 et 120 Hz (deux images par pas), horloge décalée de ±2 ms. T1495_MESURE=1 affiche sans juger. Aucun navigateur.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { makeWalker, stepWalker } from '@shared/walker';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { glisse } from './banc-mouvements';
import type { Pose } from '../src/personnages/couche';
import { armer, preparer, marcheChoisie, RETARD_MAX } from '../src/personnages/choix';
import { lireBanque, type Banque } from '../src/personnages/mouvements';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const MESURE = !!process.env.T1495_MESURE, dire = (...a: unknown[]) => { if (MESURE) process.stderr.write('T1495 ' + a.join(' ') + '\n'); };
const N = 10, SUIVIS = { mains: [9, 13], pieds: [16, 20], tete: [5] }, rad = Math.PI / 180;
let b: Banc, K: Banque;
beforeAll(async () => {
  b = await banc(N); await chargerPaquet(b);
  K = lireBanque(readFileSync(new URL('../public/tex/m2-mouvements.txt', import.meta.url), 'utf8') as string);
});
afterEach(() => armer(null));

/** [durée (s), vitesse voulue (m/s), direction (degrés)] ; vitesse 0 : il s'arrête et se tourne sur place vers cette direction */
type Ordre = [number, number, number];
const TRAJET: Ordre[] = [[2, 0, 0], [5, 1.4, 0], [5, 0, 0], [4, 1.4, 60], [4, 0, 60], [5, 0, 150], [4, 1.3, 150], [5, 0, 150], [4, 1.5, -90], [6, 0, 90], [4, 1.35, 90], [4, 1.35, 20], [4, 0, 20], [4, 1.4, 200], [5, 0, 200]];
interface Image { t: number; /** clip joué, « marche » (la sienne) ou « libre » */ m: string; os: number[][]; rel: number[][]; x: number; y: number; h: number; sx: number; sy: number; v: number }
function joue(i: number, hz: number, ordres: Ordre[], o: { sans?: boolean; part?: number; cle?: number; pose?: (t: number) => Partial<Pose>; change?: (q: Pose) => void } = {}): Image[] {
  const s = makeWalker(20, 40, 0), out: Image[] = [], par = hz / 60; let t = 0, f = 0; b.P.hide(i); b.P.probe(i);
  for (const [dur, v, a] of ordres) for (let k = 0; k < dur * hz; k++, f++) {
    if (f % par === 0) { if (v) stepWalker(s, Math.cos(a * rad), Math.sin(a * rad), { speed: v, accel: 7 }, [], 1 / 60); else { stepWalker(s, 0, 0, { speed: 1, accel: 7 }, [], 1 / 60); if (Math.hypot(s.vx, s.vy) < 0.05) { const e = Math.atan2(Math.sin(a * rad - s.h), Math.cos(a * rad - s.h)); s.h += Math.max(-5 / 60, Math.min(5 / 60, e)); } } }
    t += 1 / hz + (f % 3 - 1) * 0.002; const sp = Math.hypot(s.vx, s.vy), q: Pose = { x: s.x, y: s.y, h: s.h, phase: 0, speed: sp, cle: o.cle, ...(o.sans ? {} : { choix: o.part ?? 1 }), ...o.pose?.(t) };
    b.P.pose(i, q, 1000 + i * 100 + t); const J = b.J, c = Math.cos(J[66]), n = Math.sin(J[66]), os = Array.from({ length: 22 }, (_, p) => [q.x + J[p * 3] * c + J[p * 3 + 2] * n, J[p * 3 + 1], -q.y - J[p * 3] * n + J[p * 3 + 2] * c]);
    out.push({ t, m: q.mvt?.nom ?? (q.marche ? 'marche' : 'libre'), os, rel: os.map(p => p.map((w, j) => w - os[0][j])), x: q.x, y: q.y, h: J[66], sx: s.x, sy: s.y, v: sp });
  }
  return out;
}
const loin = (a: number[], q: number[]) => Math.hypot(a[0] - q[0], a[1] - q[1], a[2] - q[2]);
function sauts(E: Image[], os: number[]): { max: number; ou: string } {
  let max = 0, ou = ''; for (let k = 1; k < E.length; k++) { const d = 100 * Math.max(...os.map(q => loin(E[k].rel[q], E[k - 1].rel[q]))); if (d > max) { max = d; ou = `${E[k - 1].m}>${E[k].m} ${E[k].t.toFixed(2)}`; } } return { max, ou };
}
const suite = (E: Image[]) => { const l: string[] = []; let d = 0; E.forEach((e, k) => { if (k === E.length - 1 || e.m !== E[k + 1].m) { l.push(`${e.m} ${(e.t - d).toFixed(2)}`); d = e.t; } }); return l.join(', '); };

describe('mouvements choisis (T1495)', () => {
  it('mesure', () => {
    const t0 = performance.now(); const J = preparer(K); dire('preparer', (performance.now() - t0).toFixed(1), 'ms');
    J.forEach((j, x) => { for (const p of [...j.departs, ...j.tournants.flat(), ...j.arrets, ...j.virages.flat()]) dire(x, p.m.nom, p.m.rang, 'av', p.av[p.m.n - 1].toFixed(2), 'ph', Array.from(p.ph).filter((_, k) => k % 3 === 0).map(v => v.toFixed(2)).join(' ')); dire(j.marches.map(m => m.speed.toFixed(2)).join()); });
    armer(K);
    for (const i of [0, 1, 2, 3, 4, 5]) for (const hz of [60, 120]) {
      const E = joue(i, hz, TRAJET), A = joue(i, hz, TRAJET, { sans: true }); if (hz === 60) dire(i, 'pf', b.P.gabarit(i)!.pf, suite(E));
      const g = glisse(E, hz), a = glisse(A, hz); dire(i, hz, 'glisse', g.nb, g.moyen.toFixed(2), g.max.toFixed(1), g.ou, '| avant', a.nb, a.moyen.toFixed(2), a.max.toFixed(1), a.ou, '| retard max', Math.max(...E.map(e => Math.hypot(e.x - e.sx, e.y - e.sy))).toFixed(2));
      for (const [n, os] of Object.entries(SUIVIS)) { const s = sauts(E, os), q = sauts(A, os); dire(i, hz, n, s.max.toFixed(1), s.ou, '| avant', q.max.toFixed(1), q.ou); }
    }
  });
});
void marcheChoisie; void RETARD_MAX;
