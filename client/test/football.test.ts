// T1401 : les gestes de football (personnages/football.ts), posés image par image sans navigateur sur les corps du paquet.
import { beforeAll, describe, it } from 'vitest';
import { GESTE, PAS } from '@shared/match-types';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { NB } from '../src/personnages/squelette';
import type { Pose } from '../src/people';

// @ts-expect-error module Node, absent des types du client
import process from 'node:process';
const MESURE = !!process.env.MESURE;

const CAP = 66, MAINS = [9, 13], PIEDS = [16, 20], ORTEILS = [17, 21], CONTACT = 0.36;
/** Gestes tels que les joue la simulation : durée, allure, coefficients (côté, portée, hauteur). */
type Cas = { g: number; D: number; v: number; K: number[]; suite?: { g: number; D: number }; glisse?: number };
const CAS: Record<string, Cas> = {
  'passe arrêtée': { g: GESTE.passe, D: 0.45, v: 0, K: [0.3] }, 'passe en course': { g: GESTE.passe, D: 0.45, v: 5, K: [0.3, 1] }, 'passe en marche': { g: GESTE.passe, D: 0.45, v: 2, K: [0.5] },
  'frappe arrêtée': { g: GESTE.frappe, D: 0.55, v: 0, K: [0.6] }, 'frappe en course': { g: GESTE.frappe, D: 0.5, v: 6, K: [0, 1] },
  'dégagement au sol': { g: GESTE.degage, D: 0.6, v: 0, K: [1] }, 'volée du gardien': { g: GESTE.capte, D: 0.5, v: 0, K: [0.3], suite: { g: GESTE.degage, D: 0.6 } },
  'contrôle': { g: GESTE.controle, D: 0.35, v: 3, K: [0.5] }, 'contrôle arrêté': { g: GESTE.controle, D: 0.35, v: 0, K: [0.5] },
  'tacle manqué': { g: GESTE.tacle, D: 0.6, v: 6.5, K: [1, -1], suite: { g: GESTE.auSol, D: 0.9 } }, 'tacle gagné': { g: GESTE.tacle, D: 0.6, v: 6.5, K: [1, -1] },
  'tête': { g: GESTE.tete, D: 0.6, v: 2, K: [-0.3, 0.2, 0.8] }, 'touche': { g: GESTE.touche, D: 0.7, v: 0, K: [0.5] },
  'plongeon': { g: GESTE.plongeon, D: 0.75, v: 0, K: [1, -1, 0.4, -0.4], suite: { g: GESTE.auSol, D: 0.55 }, glisse: 2.6 },
  'prise': { g: GESTE.capte, D: 0.5, v: 0, K: [-1, 0, 1] }, 'prise en marche': { g: GESTE.capte, D: 0.5, v: 2, K: [-1, 0.5] },
  'joie': { g: GESTE.joie, D: 2, v: 0, K: [1] }, 'joie en course': { g: GESTE.joie, D: 2, v: 5, K: [1] }, 'dépit': { g: GESTE.depit, D: 1.8, v: 0, K: [1] }, 'dépit en marche': { g: GESTE.depit, D: 1.8, v: 1.5, K: [1] },
  'sifflet': { g: GESTE.siffle, D: 1, v: 0, K: [1] }, 'sifflet en marche': { g: GESTE.siffle, D: 1, v: 2, K: [1] },
};
// corps du paquet et corps ordinaires : hommes et femmes, grands et petits
const PROFILS = [0, 3, 5, 8];
let b: Banc, T = 1000;
beforeAll(async () => { b = await banc(4); await chargerPaquet(b); }, 60000);

interface Image { u: number; g: number; s: number; os: number[][]; monde: number[][]; x: number; y: number }
/** Joue un cas sur la place i : 1 s de course, le geste (et sa suite), 1 s encore ; `hz` images par seconde, l'horloge du geste avance par pas
 *  de 1/60 s comme dans le match ; `coupe` : le geste s'arrête net à cet instant. */
function jouer(c: Cas, k: number, pf: number, i: number, hz: number, coupe = Infinity, plus: Partial<Pose> = {}): Image[] {
  const { P, J } = b; P.hide(i); P.look(i, pf, 0x808080); P.probe(i);
  const out: Image[] = [], par = hz / 60, h = 0.4; let x = 10 * i, y = 5; T += 20;
  const fin = c.D + (c.suite?.D ?? 0), sol = c.g === GESTE.tacle || c.g === GESTE.plongeon;
  for (let f = 0; f < (2 + fin) * hz; f++) {
    const n = Math.floor(f / par), s = n * PAS - 1, a = f / hz - 1, dans = s >= -1e-9 && s < Math.min(fin, coupe) - 1e-9, deux = s >= c.D - 1e-9;
    const g = dans ? deux ? c.suite!.g : c.g : 0, t = dans ? deux ? s - c.D : s : 0;
    let v = c.v, lat = 0;
    if (sol && a >= 0) { v = a < c.D ? c.v * (1 - 0.6 * a / c.D) : a < fin ? 0 : Math.min(c.v, (a - fin) * 6); if (c.glisse && a < 0.45 && a < coupe) lat = k * c.glisse / 0.45; }
    if (c.g === GESTE.tacle && !c.suite && a >= c.D) v = Math.min(c.v, 2.6 + (a - c.D) * 8);
    x += (v * Math.cos(h) - lat * Math.sin(h)) / hz; y += (v * Math.sin(h) + lat * Math.cos(h)) / hz;
    P.pose(i, { x, y, h, phase: 0, speed: v, loin: true, foot: g, footT: t, footD: dans ? deux ? c.suite!.D : c.D : 0, footK: dans ? k : 0, ...plus }, T + f / hz);
    const ch = Math.cos(J[CAP]), sh = Math.sin(J[CAP]), os: number[][] = [], monde: number[][] = [];
    for (let q = 0; q < NB; q++) { const X = J[q * 3], Y = J[q * 3 + 1], Z = J[q * 3 + 2]; os.push([X, Y, Z]); monde.push([x + X * ch + Z * sh, Y, -y - X * sh + Z * ch]); }
    out.push({ u: t / (deux ? c.suite?.D ?? 1 : c.D), g, s: a, os, monde, x, y });
  }
  return out;
}
const loin = (a: number[], c: number[]) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
const rel = (m: Image, q: number) => m.monde[q].map((v, a) => v - m.monde[0][a]);
const saut = (l: Image[], os: number[]) => { let d = 0, ou = 0; for (let f = 1; f < l.length; f++) for (const q of os) { const e = loin(rel(l[f], q), rel(l[f - 1], q)); if (e > d) { d = e; ou = l[f].s; } } return [d, ou]; };
const chaque = (f: (nom: string, c: Cas, k: number, pf: number, i: number) => void) => { for (const [nom, c] of Object.entries(CAS)) for (const k of c.K) for (const [i, pf] of PROFILS.entries()) f(nom, c, k, pf, i); };

describe('mesures', () => {
  it.runIf(MESURE)('tableau', () => {
    const L: Record<string, number[]> = {};
    chaque((nom, c, k, pf, i) => { for (const hz of [60, 120]) {
      const l = jouer(c, k, pf, i, hz), cle = `${nom} k${k} ${hz}`, m = saut(l, MAINS), p = saut(l, PIEDS), av = l.slice(0, hz * 0.9), pb = saut(av, PIEDS)[0];
      let bas = 1, qb = 0, sb = 0; for (const im of l) im.os.forEach((o, q) => { if (o[1] < bas) { bas = o[1]; qb = q; sb = im.s; } });
      const r = [m[0], m[1], p[0], p[1], pb, bas, qb, sb]; if (!L[cle] || r[0] + r[2] > L[cle][0] + L[cle][2]) L[cle] = r;
    } });
    console.log('cas | mains cm/img à | pieds à | foulée | bas à\n' + Object.entries(L).map(([n, r]) => `${n.padEnd(28)} ${(r[0] * 100).toFixed(1)} @${r[1].toFixed(2)}  ${(r[2] * 100).toFixed(1)} @${r[3].toFixed(2)}  ${(r[4] * 100).toFixed(1)}  ${(r[5] * 100).toFixed(1)} os${r[6]} @${r[7].toFixed(2)}`).join('\n'));
  });
  it.runIf(MESURE)('contact', () => {
    const L: string[] = [];
    for (const nom of ['passe arrêtée', 'passe en marche', 'passe en course', 'frappe arrêtée', 'frappe en course', 'dégagement au sol']) for (const [i, pf] of PROFILS.entries()) {
      const c = CAS[nom], l = jouer(c, c.K[0], pf, i, 120), im = l.reduce((a, m) => m.g === c.g && Math.abs(m.s - CONTACT * c.D) < Math.abs(a.s - CONTACT * c.D) ? m : a, l[0]);
      const f0 = l.indexOf(im), a = loin(rel(im, 16), rel(l[f0 - 2], 16)) > loin(rel(im, 20), rel(l[f0 - 2], 20)) ? 0 : 1, o = im.os[ORTEILS[a]], che = im.os[PIEDS[a]], app = PIEDS[1 - a], posee = l.filter(m => m.s > CONTACT * c.D && m.s < CONTACT * c.D + 0.06);
      const g = Math.max(...posee.map(m => Math.hypot(m.monde[app][0] - im.monde[app][0], m.monde[app][2] - im.monde[app][2])));
      L.push(`${nom} pf${pf} ${a ? 'G' : 'D'} cheville ${che.map(v => v.toFixed(2))} orteils ${o.map(v => v.toFixed(2))} balle x ${(0.42 + 0.035 * c.v).toFixed(2)} appui ${im.os[app].map(v => v.toFixed(2))} glisse ${(g * 100).toFixed(1)} bassin ${im.os[0].map(v => v.toFixed(2))}`);
    }
    console.log(L.join('\n'));
  });
});
