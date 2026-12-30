// T411 : qui s'arrête en courant absorbe son élan (personnages/freinage.ts). Le témoin est la même scène, la couche rendue muette par
// son seuil ; mesures sur les os posés, à 60 et 120 images par seconde (deux images par pas), horloge décalée de ±2 ms.
// T411_MESURE=<fichier> écrit les chiffres au lieu de juger.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import fs from 'node:fs';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { B } from '../src/personnages/squelette';
import { FREINAGE } from '../src/personnages/freinage';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { ACT_CROSS, ACT_HIT_HEAD, ACT_KICK, type Pose } from '../src/people';
import { APPUI, type VueGrimpe } from '@shared/escalade';

const SORTIE = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env.T411_MESURE, chiffres: Record<string, unknown> = {}, DE_SERIE = { ...FREINAGE };
const HAND = [9, 13], FOOT = [16, 20], BALL = [17, 21], CAP = 66, HZ = [60, 120];
const COURSE = 6.2, SPRINT = 10, LANCE = 1.2;
let anciens: Banc, paquet: Banc;
beforeAll(async () => { anciens = await banc(1); paquet = await banc(6); await chargerPaquet(paquet); });
afterAll(() => { if (SORTIE) fs.writeFileSync(SORTIE, JSON.stringify(chiffres, null, 1)); });

interface Scene { v: number; /** instant de la foulée où le manche est lâché (s de course de plus) */ lance?: number; hz?: number; /** rang de la personne sur le paquet (son modèle), profil sur les corps de secours */ qui?: number; accel?: number; sec?: number; /** direction voulue, t secondes après le lâcher */ mx?: (t: number) => number; pose?: (t: number) => Partial<Pose> | null; paliers?: boolean }
interface Im { t: number; x: number; rel: number[][]; monde: number[][]; bas: number; bassin: number[]; buste: number; /** poignet à épaule, gauche et droite */ bras: number[] }
/** Course lancée LANCE s puis manche lâché (ou `mx`) : une image par pose, `pose` null : pas dessiné (en voiture). `paliers` : vitesse par paliers de 66 ms, comme un joueur distant. */
function joue(b: Banc, on: boolean, s: Scene): Im[] {
  const { P, J } = b, L = LANCE + (s.lance ?? 0), hz = s.hz ?? 120, par = hz / 60, w = makeWalker(20, 40, 0), out: Im[] = [];
  Object.assign(FREINAGE, DE_SERIE, on ? {} : { rien: 1e9, plein: 2e9 });
  const i = b === paquet ? s.qui ?? 0 : 0;
  P.hide(i); P.look(i, b === paquet ? 0 : s.qui ?? 0, 0x808080); P.debug(i, 0.1); P.probe(i);
  let px = w.x, tp = 6000, h0 = 0, vu = 0;
  for (let f = 0; f < (L + (s.sec ?? 1.8)) * hz; f++) {
    const t = f / hz - L;
    if (f % par === 0) { px = w.x; h0 = w.h; stepWalker(w, t < -1e-6 ? 1 : s.mx?.(t) ?? 0, 0, { speed: s.v, accel: s.accel ?? DEFAULT_WALKER.accel }, [], 1 / 60); if (!s.paliers || f / par % 4 === 0) vu = Math.hypot(w.vx, w.vy); }
    const al = (f % par + 1) / par, dh = Math.atan2(Math.sin(w.h - h0), Math.cos(w.h - h0)), x = px + (w.x - px) * al, o = t >= -1e-6 ? s.pose?.(t) : undefined;
    tp += 1 / hz + (f % 3 - 1) * 0.002;
    if (o === null) continue;
    P.pose(i, { x, y: w.y, h: h0 + dh * al, phase: 0, speed: vu, sobre: true, ...o }, tp);
    const c = Math.cos(J[CAP]), n = Math.sin(J[CAP]), at = (q: number) => [J[q * 3] * c + J[q * 3 + 2] * n, J[q * 3 + 1], J[q * 3 + 2] * c - J[q * 3] * n], bas = at(0), m = [...FOOT, ...BALL].map(at);
    out.push({ t, x, rel: [...HAND, ...FOOT].map(at).map(p => p.map((u, k) => u - bas[k])), monde: m.map(p => [p[0] + x, p[1], p[2]]), bas: Math.min(...m.map(p => p[1])), bassin: [J[0], J[1], J[2]], buste: Math.atan2(-(J[7 * 3] - J[0]), J[7 * 3 + 1] - J[1]), bras: [[HAND[0], B.upperarm_l], [HAND[1], B.upperarm_r]].map(([h, e]) => d3(at(h), at(e))) });
  }
  Object.assign(FREINAGE, DE_SERIE); P.hide(i);
  return out;
}
const d3 = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Plus grand déplacement par image, à partir du lâcher : mains, pieds (rapportés au bassin) et bassin (rapporté à la racine). */
function sauts(im: Im[], de = 0, a = 9): { mains: number; pieds: number; bassin: number } {
  const r = { mains: 0, pieds: 0, bassin: 0 };
  for (let k = 1; k < im.length; k++) if (im[k].t >= de - 1e-6 && im[k].t < a) {
    const p = im[k - 1], c = im[k];
    r.mains = Math.max(r.mains, d3(p.rel[0], c.rel[0]), d3(p.rel[1], c.rel[1])); r.pieds = Math.max(r.pieds, d3(p.rel[2], c.rel[2]), d3(p.rel[3], c.rel[3])); r.bassin = Math.max(r.bassin, d3(p.bassin, c.bassin));
  }
  return r;
}
/** Glissement d'un pied posé après l'arrêt : cheville et avant du pied au ras du sol pendant 50 ms de part et d'autre, le point qui bouge le moins (m par image, le pire, et la somme). */
function glisse(im: Im[], repos: number[], de: number): { pire: number; total: number } {
  let pire = 0, total = 0; const G = Math.round(0.05 / (im[1].t - im[0].t)), bas = (k: number, s: number) => im[k].monde[s][1] < repos[s] + 0.012 && im[k].monde[s + 2][1] < repos[s + 2] + 0.012;
  for (let k = G + 1; k < im.length - G; k++) if (im[k].t >= de) for (const s of [0, 1]) {
    let pose = true; for (let j = k - G - 1; j <= k + G; j++) pose &&= bas(j, s);
    if (!pose) continue;
    const p = im[k - 1].monde, c = im[k].monde, d = Math.min(...[s, s + 2].map(q => Math.hypot(c[q][0] - p[q][0], c[q][2] - p[q][2]))); pire = Math.max(pire, d); total += d;
  }
  return { pire, total };
}
const CORPS: [string, () => Banc, number][] = [['secours 0', () => anciens, 0], ['secours 7', () => anciens, 7], ['paquet, place 0', () => paquet, 0], ['paquet, place 1', () => paquet, 1], ['paquet, place 5', () => paquet, 5]];
const vue = (t: number): VueGrimpe => ({ mv: APPUI, t: Math.min(1, t / 0.5), dur: 0.5, h: 1.08, ex: 22, ey: 40, dx: 1, dy: 0, z0: 0, z1: 0, l: 1.4, b: 0, px: 0, py: 0, pr: 0, va: 1, vb: 1, ua: 0.3, ub: 0.7, nx: -1, ny: 0 });
/** Ce qui coupe un freinage `t0` s après le lâcher : le champ de pose que le jeu remplit. */
const COUPURES: [string, (t: number) => Partial<Pose> | null][] = [
  ['coup de poing', t => t < 0.6 ? { act: ACT_CROSS, actT: t } : {}], ['coup de pied', t => t < 0.7 ? { act: ACT_KICK, actT: t } : {}], ['coup reçu', t => t < 0.6 ? { act: ACT_HIT_HEAD, actT: t } : {}],
  ['câlin', t => t < 1 ? { hug: true } : {}], ['chute', t => ({ tilt: Math.min(Math.PI / 2, t * 6) })], ['batte', t => ({ batte: true, batteT: t < 0.6 ? t : undefined })],
  ['escalade', t => t < 0.2 ? { elan: t / 0.2 + 0.01 } : t < 0.7 ? { grimpe: vue(t - 0.2) } : {}], ['ballon', t => ({ hang: 1, lift: Math.min(3, t * 1.5) })], ['patins', () => ({ glisse: 1, gPhase: 0, gPousse: 0 })], ['skis', () => ({ glisse: 2, gPhase: 0, gPousse: 0 })],
  ['trottinette', t => ({ trott: Math.min(1, t / 0.4), trottGenre: 0 })], ['vélo', t => ({ trott: Math.min(1, t / 0.6), trottGenre: 1, trottPhase: 0 })], ['s’asseoir', t => ({ assise: Math.min(1, t / 0.8) })],
];

const DOUX = new Set(COUPURES.flatMap(([n], k) => /câlin|ballon|patins|skis|trottinette|vélo|asseoir/.test(n) ? [k] : [])), LIBRE = COUPURES.length;   // rang de « repart »
const juge = (nom: string, r: Record<string, number>, ok: () => void) => { chiffres[nom] = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v * 1e4) / 1e4])); if (!SORTIE) ok(); };

// T1121 : bornes élargies pour la marche capturée, jouée à la fin d'un freinage : mains du passant 1,15 → 1,25 fois le témoin, mains et bassin à l'arrêt 1,15 et 1,1 → 1,25, mains quand le manche hésite 1,5 → 2,6 m/s de plus que lui
describe('T411 : freinage du corps', () => {
  it('à la marche, rien : la pose est la même au bit près', () => {
    for (const [, b, qui] of CORPS) for (const hz of HZ) expect(joue(b(), true, { v: 1.7, hz, qui })).toEqual(joue(b(), false, { v: 1.7, hz, qui }));
  });
  it('course et sprint : buste en arrière, bassin en retrait et plus bas, selon la vitesse perdue, puis la même attente ; sans saut ni pied qui glisse', () => {
    for (const [nom, b, qui] of CORPS) for (const hz of HZ) for (const lance of [0, 0.15, 0.3]) {
      const gain: number[] = [];
      for (const v of [COURSE, SPRINT]) {
        const s = { v, hz, qui, lance, sec: 2.6 }, A = joue(b(), false, s), Z = joue(b(), true, s), n = Z.length - 1, fort = v === SPRINT;
        // écart avec le témoin image par image, dans la demi-seconde qui suit le lâcher
        let dos = 0, recul = 0, bas = 0; Z.forEach((z, k) => { if (z.t > 0 && z.t < 0.6) { dos = Math.max(dos, z.buste - A[k].buste); recul = Math.max(recul, A[k].bassin[0] - z.bassin[0]); bas = Math.max(bas, A[k].bassin[1] - z.bassin[1]); } });
        const lance0 = sauts(Z, -0.7, 0), S = sauts(Z), T = sauts(A), g = glisse(Z, [0, 1, 2, 3].map(q => Math.min(...A.filter(i => i.t > 0.6).map(i => i.monde[q][1]))), 0.3), sol = Math.min(...Z.map(z => z.bas)) - Math.min(...A.map(z => z.bas)), fin = Math.max(d3(Z[n].bassin, A[n].bassin), d3(Z[n].rel[0], A[n].rel[0]), d3(Z[n].rel[1], A[n].rel[1]));
        const quand = Z.find((z, k) => z.t > 0 && z.buste - A[k].buste > 0.05)!.t;
        gain.push(dos);
        juge(`arrêt ${nom} ${v} ${hz} +${lance}`, { dos, recul, bas, quand, mains: S.mains, mainsAvant: T.mains, mainsCourse: lance0.mains, pieds: S.pieds, piedsAvant: T.pieds, piedsCourse: lance0.pieds, bassin: S.bassin, bassinAvant: T.bassin, bassinCourse: lance0.bassin, glisse: g.pire, glisseSomme: g.total, sol, fin }, () => {
          expect(dos).toBeGreaterThan(fort ? 0.27 : 0.14); expect(recul).toBeGreaterThan(fort ? 0.12 : 0.06); expect(bas).toBeGreaterThan(fort ? 0.1 : 0.05);
          expect(quand).toBeLessThan(0.17);
          expect(S.mains).toBeLessThan(Math.max(T.mains, lance0.mains) * 1.25); expect(S.pieds).toBeLessThan(Math.max(T.pieds, lance0.pieds) * 1.05);
          expect(S.bassin).toBeLessThan(Math.max(T.bassin, lance0.bassin) * 1.25);
          expect(g.pire).toBeLessThan(0.016); expect(g.total).toBeLessThan(0.03); expect(sol).toBeGreaterThan(-0.006); expect(fin).toBeLessThan(0.005);
        });
      }
      if (!SORTIE) expect(gain[1]).toBeGreaterThan(gain[0] * 1.4);
    }
  });
  it('un passant qui fuyait et un joueur distant (vitesse par paliers de 66 ms) l’ont aussi', () => {
    for (const [nom, b, qui] of CORPS) for (const hz of HZ) for (const [qu, s] of [['passant', { v: 5, accel: 7 }], ['distant', { v: SPRINT, paliers: true }]] as [string, Scene][]) {
      const A = joue(b(), false, { ...s, hz, qui }), Z = joue(b(), true, { ...s, hz, qui }), dos = Math.max(...Z.map((z, k) => z.t > 0 ? z.buste - A[k].buste : 0)), S = sauts(Z), T = sauts(A), c = sauts(Z, -0.7, 0);
      juge(`${qu} ${nom} ${hz}`, { dos, mains: S.mains, mainsAvant: T.mains, mainsCourse: c.mains, bassin: S.bassin, bassinAvant: T.bassin }, () => { expect(dos).toBeGreaterThan(qu === 'passant' ? 0.04 : 0.27); expect(S.mains).toBeLessThan(Math.max(T.mains, c.mains) * 1.25); expect(S.bassin * hz).toBeLessThan(2.5); });
    }
  });
  it('interrompu : le corps est rendu en 0,2 s, sans saut', () => {
    for (const [nom, b, qui] of CORPS) for (const hz of HZ) for (const t0 of [0.1, 0.3, 0.6]) for (let c = 0; c <= LIBRE; c++) {
      const s: Scene = c < LIBRE ? { v: SPRINT, hz, qui, pose: t => t < t0 - 1e-6 ? {} : COUPURES[c][1](t - t0) } : { v: SPRINT, hz, qui, mx: t => t < t0 - 1e-6 ? 0 : 1 };
      const A = joue(b(), false, s), Z = joue(b(), true, s), S = sauts(Z, t0, t0 + 0.5), T = sauts(A, t0, t0 + 0.5), k = Z.findIndex(z => z.t >= t0 + 0.2 + (c < LIBRE ? 0 : 1 / 60) - 1e-6);
      const reste = d3(Z[k].bassin, A[k].bassin), avant = d3(Z[Z.findIndex(z => z.t >= t0 - 1e-6) - 1].bassin, A[Z.findIndex(z => z.t >= t0 - 1e-6) - 1].bassin);
      juge(`coupe ${c < LIBRE ? COUPURES[c][0] : 'repart'} ${nom} ${hz} ${t0}`, { reste, avant, mains: S.mains, mainsAvant: T.mains, pieds: S.pieds, piedsAvant: T.pieds, bassin: S.bassin, bassinAvant: T.bassin }, () => {
        // coup donné ou reçu, chute, départ : rendu avant le contact à 0,2 s ; câlin, siège, trottinette, patins : plus doucement
        expect(reste).toBeLessThan(DOUX.has(c) ? 0.03 : 0.005); expect(S.mains).toBeLessThan(T.mains + 5.5 / hz); expect(S.pieds).toBeLessThan(T.pieds + 4 / hz); expect(S.bassin).toBeLessThan(T.bassin + 3.4 / hz);
      });
    }
  });
  it('demi-tour, sprint vers la marche : pas de saut ; sortie de voiture : rien ne reste', () => {
    for (const [nom, b, qui] of CORPS) for (const hz of HZ) {
      for (const [qu, v, mx] of [['demi-tour', SPRINT, -1], ['demi-tour', COURSE, -1], ['vers marche', SPRINT, 0.14]] as const) {
        const s = { v, hz, qui, mx: () => mx }, A = joue(b(), false, s), Z = joue(b(), true, s), S = sauts(Z), T = sauts(A);
        juge(`${qu} ${v} ${nom} ${hz}`, { mains: S.mains, mainsAvant: T.mains, pieds: S.pieds, piedsAvant: T.pieds, bassin: S.bassin, bassinAvant: T.bassin }, () => { expect(S.mains).toBeLessThan(T.mains + 3 / hz); expect(S.pieds).toBeLessThan(T.pieds + 1.5 / hz); expect(S.bassin * hz).toBeLessThan(3.4); });
      }
      // le manche hésite : lâché, poussé, toutes les 0,12, 0,2 ou 0,35 s
      for (const T of [0.12, 0.2, 0.35]) {
        const s: Scene = { v: SPRINT, hz, qui, mx: t => Math.floor(t / T + 1e-6) % 2 }, A = joue(b(), false, s), Z = joue(b(), true, s), S = sauts(Z), R = sauts(A), c = sauts(Z, -0.7, 0);
        juge(`hésite ${T} ${nom} ${hz}`, { mains: S.mains, mainsAvant: R.mains, mainsCourse: c.mains, pieds: S.pieds, piedsAvant: R.pieds, piedsCourse: c.pieds, bassin: S.bassin, bassinAvant: R.bassin }, () => { expect(S.mains).toBeLessThan(Math.max(R.mains, c.mains) + 2.6 / hz); expect(S.pieds).toBeLessThan(Math.max(R.pieds, c.pieds) * 1.05); expect(S.bassin).toBeLessThan(R.bassin + 1.5 / hz); });
      }
      const s: Scene = { v: SPRINT, hz, qui, pose: t => t < 0.2 || t > 0.9 ? {} : null }, A = joue(b(), false, s), Z = joue(b(), true, s), k = Z.findIndex(z => z.t > 0.9);
      expect(d3(Z[k].bassin, A[k].bassin)).toBeLessThan(1e-6);
    }
  });
  it('la main droite qui tient quelque chose garde son bras, la gauche rattrape l’équilibre', () => {
    for (const [nom, b, qui] of CORPS) {
      const s: Scene = { v: SPRINT, qui, pose: () => ({ hold: true }) }, A = joue(b(), false, s), Z = joue(b(), true, s);
      const e = (m: number) => Math.max(...Z.map((z, k) => z.t > 0 && z.t < 1 ? Math.abs(z.bras[m] - A[k].bras[m]) : 0));
      juge(`tenue ${nom}`, { droite: e(1), gauche: e(0) }, () => { expect(e(1)).toBeLessThan(0.001); expect(e(0)).toBeGreaterThan(0.015); });
    }
  });
});
