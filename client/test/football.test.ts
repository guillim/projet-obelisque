// T1401 : les gestes de football (personnages/football.ts), posés image par image sans navigateur sur les corps du paquet.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { GESTE, PAS } from '@shared/match-types';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { NB } from '../src/personnages/squelette';
import { CONTACT } from '../src/personnages/football';
import type { Pose } from '../src/people';

// @ts-expect-error module Node, absent des types du client
import process from 'node:process';
const MESURE = !!process.env.MESURE;

const SAUT_PASSAGE = 0.2, CAP = 66, MAINS = [9, 13], PIEDS = [16, 20], ORTEILS = [17, 21];
/** Gestes tels que les joue la simulation : durée, allure, coefficients (côté, portée, hauteur) ; `plein` : durée prévue d'un geste que sa suite coupe à D. */
type Cas = { g: number; D: number; v: number; K: number[]; suite?: { g: number; D: number }; glisse?: number; plein?: number };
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
    P.pose(i, { x, y, h, phase: 0, speed: v, loin: true, foot: g, footT: t, footD: dans ? deux ? c.suite!.D : c.plein ?? c.D : 0, footK: dans ? k : 0, ...plus }, T + f / hz);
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

/** Plus grand pas d'un os par image autour des instants `t` (s), à `d` près. */
const pasPres = (l: Image[], os: number[], t: number[], d: number) => saut(l.filter(m => t.some(a => Math.abs(m.s - a) <= d)), os)[0];
const cm = (v: number) => Math.round(v * 1000) / 10;

describe('chaque geste, image par image', () => {
  for (const hz of [60, 120]) it(`à ${hz} images par seconde : ni saut, ni corps sous l'herbe, du début à la reprise de la course`, () => {
    const L: number[][] = [];
    chaque((nom, c, k, pf, i) => {
      const l = jouer(c, k, pf, i, hz), fin = c.D + (c.suite?.D ?? 0), ou = `${nom} k${k} corps ${pf}`, r = [saut(l, MAINS)[0], saut(l, PIEDS)[0], pasPres(l, [...MAINS, ...PIEDS], [0], 2.5 / hz), pasPres(l, [...MAINS, ...PIEDS], [fin], 2.5 / hz), Math.min(...l.flatMap(m => m.os.map(o => o[1])))];
      L.push(r); if (MESURE) { if (r[2] > 0.13 || r[4] < -0.006) { const m = l.reduce((a, q) => Math.min(...q.os.map(o => o[1])) < Math.min(...a.os.map(o => o[1])) ? q : a); console.log('FORT', ou, r.map(cm).join(' '), 'à', m.s.toFixed(2), 'os', m.os.findIndex(o => o[1] === r[4])); } return; }
      expect.soft(r[0], `mains, ${ou}`).toBeLessThan(hz === 60 ? 0.24 : 0.13); expect.soft(r[1], `pieds, ${ou}`).toBeLessThan(hz === 60 ? 0.27 : 0.145);
      expect.soft(r[2], `début, ${ou}`).toBeLessThan(hz === 60 ? 0.23 : 0.1); expect.soft(r[3], `fin, ${ou}`).toBeLessThan(hz === 60 ? 0.11 : 0.06);
      expect.soft(r[4], `sous l'herbe, ${ou}`).toBeGreaterThan(-0.006);
    });
    if (MESURE) console.log(`MAX ${hz} : mains pieds debut fin`, [0, 1, 2, 3].map(a => cm(Math.max(...L.map(r => r[a])))), 'bas', cm(Math.min(...L.map(r => r[4]))));
  });
  it('coupé net à n\'importe quel instant, le corps revient sans saut à la course', () => {
    const L: number[][] = [];
    for (const u of [0.1, 0.25, 0.4, 0.6, 0.85]) chaque((nom, c, k, pf, i) => {
      if (i % 2) return;
      const t = u * c.D, l = jouer(c, k, pf, i, 60, t), a = pasPres(l, [...MAINS, ...PIEDS], [t], 0.05), bas = Math.min(...l.flatMap(m => m.os.map(o => o[1]))), der = l[l.length - 1]; L.push([a, bas, der.os[0][1]]);
      if (MESURE) return;
      expect.soft(a, `${nom} k${k} coupé à ${u}`).toBeLessThan(0.23); expect.soft(bas, `${nom} k${k} coupé à ${u}, sous l'herbe`).toBeGreaterThan(-0.006);
      expect.soft(der.os[0][1], `${nom} k${k} coupé à ${u} : debout`).toBeGreaterThan(0.8);
    });
    if (MESURE) console.log('MAX coupe', cm(Math.max(...L.map(r => r[0]))), 'bas', cm(Math.min(...L.map(r => r[1]))), 'bassin', cm(Math.min(...L.map(r => r[2]))));
  });
  it('un geste coupé par un autre : le corps passe de l\'un à l\'autre sans saut', () => {
    const paires = [[GESTE.controle, 0.35, GESTE.frappe, 0.5], [GESTE.controle, 0.35, GESTE.passe, 0.45], [GESTE.passe, 0.45, GESTE.controle, 0.35], [GESTE.frappe, 0.5, GESTE.joie, 2], [GESTE.frappe, 0.5, GESTE.auSol, 0.9], [GESTE.capte, 0.5, GESTE.degage, 0.6], [GESTE.tete, 0.6, GESTE.controle, 0.35], [GESTE.joie, 2, GESTE.depit, 1.8]];
    let max = 0;
    for (const [g, plein, g2, D2] of paires) for (const u of [0.25, 0.4, 0.6, 0.85]) for (const v of [0, 4]) for (const [i, pf] of PROFILS.entries()) {
      if (i % 2) continue;
      const D = u * plein, l = jouer({ g, D, v, K: [0.5], suite: { g: g2, D: D2 }, plein }, 0.5, pf, i, 60), a = pasPres(l, [...MAINS, ...PIEDS], [D], 0.04); max = Math.max(max, a);
      if (!MESURE) expect.soft(a, `geste ${g} coupé à ${u} par ${g2}, allure ${v}, corps ${pf}`).toBeLessThan(SAUT_PASSAGE);
    }
    if (MESURE) console.log('MAX passage', cm(max));
  });
  it('tacle et plongeon : le corps va à terre, s\'étire, puis tout le monde est debout', () => {
    const L: number[][] = [];
    for (const nom of ['tacle manqué', 'tacle gagné', 'plongeon']) for (const k of CAS[nom].K) for (const [i, pf] of PROFILS.entries()) {
      const c = CAS[nom], l = jouer(c, k, pf, i, 60), dans = l.filter(m => m.g === c.g), bas = Math.min(...dans.map(m => m.os[0][1])), long = Math.max(...dans.map(m => Math.max(...PIEDS.map(p => loin(m.os[p], m.os[MAINS[0]]))))), der = l[l.length - 1].os;
      // côté de la chute : k positif tombe vers la gauche (-z)
      const cote = Math.min(...dans.map(m => -Math.sign(k) * m.os[5][2])); L.push([bas, long, der[0][1], der[5][1], cote]);
      if (MESURE) continue;
      expect.soft(bas, `${nom} à terre`).toBeLessThan(0.36); expect.soft(der[0][1], `${nom} debout`).toBeGreaterThan(0.8); expect.soft(der[5][1], `${nom} tête haute`).toBeGreaterThan(1.35);
      if (nom === 'plongeon') expect.soft(long, 'étiré').toBeGreaterThan(1.75);
    }
    if (MESURE) console.log('SOL bassin étiré debout tête', L.map(r => r.map(v => v.toFixed(2)).join('/')).join('  '));
  });
});

describe('frappe et passe', () => {
  it('à l\'instant du contact le pied est au ballon, et le pied d\'appui ne glisse pas', () => {
    const L: string[] = [];
    for (const nom of ['passe arrêtée', 'passe en marche', 'passe en course', 'frappe arrêtée', 'frappe en course', 'dégagement au sol']) for (const [i, pf] of PROFILS.entries()) {
      const c = CAS[nom], l = jouer(c, c.K[0], pf, i, 120), ic = l.findIndex(m => m.g === c.g && m.s >= CONTACT * c.D - 1e-6), im = l[ic], va = PIEDS.map(p => loin(rel(im, p), rel(l[ic - 2], p))), d = va[0] > va[1] ? 0 : 1;
      // du centre du ballon au segment cheville-orteils
      const A = im.os[PIEDS[d]], O = im.os[ORTEILS[d]], bal = [0.42 + 0.035 * c.v, 0.11, 0], ab = O.map((v, a) => v - A[a]), u = Math.max(0, Math.min(1, ab.reduce((s, v, a) => s + v * (bal[a] - A[a]), 0) / ab.reduce((s, v) => s + v * v, 0)));
      const ecart = loin(A.map((v, a) => v + ab[a] * u), bal), app = PIEDS[1 - d], tenue = l.filter(m => m.s >= CONTACT * c.D && m.s < CONTACT * c.D + 0.06), glisse = Math.max(...tenue.map(m => Math.hypot(m.monde[app][0] - im.monde[app][0], m.monde[app][2] - im.monde[app][2])));
      L.push(`${nom} ${pf} : ballon à ${cm(ecart)} glisse ${cm(glisse)} hauteur appui ${cm(im.os[app][1])}`); if (MESURE) continue;
      expect.soft(ecart, `${nom} corps ${pf}, pied au ballon`).toBeLessThan(0.17); expect.soft(glisse, `${nom} corps ${pf}, appui`).toBeLessThan(0.01);
    }
    if (MESURE) console.log('CONTACT\n' + L.join('\n'));
  });
});

describe('le reste de Paris', () => {
  it('`foot` à 0 : chaque os au bit près comme si la couche n\'existait pas, avec un cas témoin', async () => {
    vi.resetModules(); vi.doMock('../src/personnages/football', () => ({ football: () => ({ etat: [], etapes: [] }) }));
    const sans: Banc = await (await import('./banc-pose')).banc(4); await (await import('./banc-tenue')).chargerPaquet(sans);
    vi.doUnmock('../src/personnages/football');
    const film = (bb: Banc, champs: Partial<Pose>): Float32Array => {
      const { P, J } = bb, out = new Float32Array(4 * 240 * J.length); let o = 0;
      PROFILS.forEach((pf, i) => {
        P.hide(i); P.look(i, pf, 0x808080); P.probe(i); let x = 0, y = 0, h = 0.3;
        for (let f = 0; f < 240; f++) {
          const v = [0, 1.4, 3, 6, 2, 0][Math.floor(f / 40)]; h += v > 2 ? 0.02 : 0; x += v * Math.cos(h) / 60; y += v * Math.sin(h) / 60;
          P.pose(i, { x, y, h, phase: 0, speed: v, act: i === 3 && f > 200 ? 19 : undefined, actT: (f - 200) / 60, ...champs }, 5000 + 20 * i + f / 60); out.set(J, o); o += J.length;
        }
      }); return out;
    };
    const a = film(sans, {}), z = film(b, { foot: 0, footT: 0.4, footD: 0.5, footK: 1 }), memes = (p: Float32Array, q: Float32Array) => { let n = 0; const P = new Uint32Array(p.buffer), R = new Uint32Array(q.buffer); for (let e = 0; e < P.length; e++) if (P[e] !== R[e]) n++; return n; };
    expect(a.some(v => v !== 0)).toBe(true); expect(memes(a, z)).toBe(0);
    expect(memes(a, film(b, { foot: GESTE.siffle, footT: 0.4, footD: 1 })), 'témoin : un geste change les os').toBeGreaterThan(1000);
    expect(memes(a, film(b, { footV: 1 })), 'témoin : un virage de footballeur change les os').toBeGreaterThan(1000);
    // après un geste, la place cachée puis reprise par un passant n'en garde rien
    expect(memes(film(sans, {}), film(b, {}))).toBe(0);
  }, 60000);
  it('en virage, `footV` couche le corps davantage, du même côté, sans à-coup', () => {
    const penche = (footV: number) => {
      const { P } = b, M = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(); P.hide(0); P.look(0, 3, 0x808080); let x = 0, y = 0, h = 0, max = 0, pas = 0, av = 0; T += 20;
      for (let f = 0; f < 120; f++) { const v = 5; h += f > 30 ? 3 / 60 : 0; x += v * Math.cos(h) / 60; y += v * Math.sin(h) / 60; P.pose(0, { x, y, h, phase: 0, speed: v, footV }, T + f / 60); P.os(0, 5, M, A); A.applyMatrix4(M); P.os(0, 0, M, B); B.applyMatrix4(M);
        // écart de la tête au bassin, vers la droite de la marche
        const l = (A.x - B.x) * Math.sin(h) + (A.z - B.z) * Math.cos(h); if (f) pas = Math.max(pas, Math.abs(l - av)); av = l; if (f > 90) max += l / 29; }
      return [max, pas];
    };
    const [sans] = penche(0), [avec, pas] = penche(1); if (MESURE) { console.log('VIRAGE', sans, avec, pas, penche(0)[1]); return; }
    expect(Math.sign(avec)).toBe(Math.sign(sans)); expect(Math.abs(avec)).toBeGreaterThan(1.4 * Math.abs(sans)); expect(pas).toBeLessThan(0.1);
  });
});
