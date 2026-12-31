// T1121 : la marche capturée. Témoin tiré de la même scène : `propre: 1` rend la marche des foules, celle d'avant. Chiffres lus sur les os
// posés (banc-pose.ts), sur les corps du paquet et trois profils de secours. T1121_MESURE=1 affiche sans juger. Aucun navigateur.
import { beforeAll, describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { banc, glissement, resume, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { peau, profondeur, type Corps } from './peau-calin';
import type { Pose } from '../src/personnages/couche';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const MESURE = !!process.env.T1121_MESURE, dire = (...a: unknown[]) => { if (MESURE) process.stderr.write('T1121 ' + a.join(' ') + '\n'); };
const N = 11, V = 1.45, HZ = 60, DEG = 180 / Math.PI, BRAS = new Set([7, 8, 9, 11, 12, 13]);
let b: Banc;
beforeAll(async () => { b = await banc(N); await chargerPaquet(b); });
/** Les corps : 0 à 7, les modèles du paquet (promeneurs) ; 8 et 9, les corps des joueurs, homme et femme. */
const os = (q: number) => [b.J[q * 3], b.J[q * 3 + 1], b.J[q * 3 + 2]];
type Trace = { x: number; y: number; h: number; p: number[][] }[];
/** `sec` secondes de marche après `avant` secondes de mise en route ; cap(t) : vitesse de rotation (rad/s). */
function marche(i: number, sec: number, o: Partial<Pose> = {}, v = V, rot = (_: number) => 0, avant = 3, hz = HZ, vue?: (k: number) => void): Trace {
  let x = 0, y = i * 5, h = 0, t = 100 + i; const out: Trace = []; b.P.hide(i); b.P.probe(i); b.P.debug(i, 0.75);
  for (let k = 0; k < (avant + sec) * hz; k++) { const s = k / hz - avant, w = s > 0 ? rot(s) : 0; h += w / hz; x += Math.cos(h) * v / hz; y += Math.sin(h) * v / hz; t += 1 / hz + (k % 3 - 1) * 0.002;
    b.P.pose(i, { x, y, h, phase: 0, speed: v, ...o }, t); if (s >= 0) { out.push({ x, y, h, p: Array.from({ length: 22 }, (_, q) => os(q)) }); vue?.(k); } }
  return out;
}
const etendue = (a: number[]) => Math.max(...a) - Math.min(...a), moy = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
/** pente et lacet (degrés) de la ligne qui joint deux os */
const pente = (T: Trace, g: number, d: number) => T.map(({ p }) => Math.atan2(p[d][1] - p[g][1], p[d][2] - p[g][2]) * DEG);
function chiffres(T: Trace) {
  const L = T.map(e => e.p[16]), R = T.map(e => e.p[20]), bas = [L, R].map(a => Math.min(...a.map(q => q[1])));
  const pose = (a: number[][], m: number) => moy(a.filter(q => q[1] < m + 0.012).map(q => q[2]));
  const bras = (e: number, m: number, sg: number) => { const d = T.map(({ p }) => [0, 1, 2].map(k => p[m][k] - p[e][k])); return { bal: etendue(d.map(q => Math.atan2(q[0], -q[1]) * DEG)), ec: moy(d.map(q => Math.atan2(sg * q[2], -q[1]) * DEG)) }; };
  const g = bras(7, 9, -1), d = bras(11, 13, 1), bz = T.map(({ p }) => Math.atan2(p[4][2] - p[0][2], p[4][1] - p[0][1]) * DEG);
  return { ecart: 100 * (pose(R, bas[1]) - pose(L, bas[0])), epaules: etendue(pente(T, 7, 11)), bassin: etendue(pente(T, 14, 18)), chute: 100 * etendue(T.map(e => e.p[0][1])), buste: etendue(bz), penche: moy(T.map(({ p }) => Math.atan2(p[4][0] - p[0][0], p[4][1] - p[0][1]) * DEG)), balG: g.bal, balD: d.bal, ecG: g.ec, ecD: d.ec };
}
const NOMS = ['h1', 'f1', 'h2', 'h3', 'f2', 'h4', 'h5', 'f3', 'joueur', 'joueuse'];
const habiller = () => { b.P.look(8, 0, 0x808080, 1); b.P.look(9, 2, 0x808080, 1); };

describe('la marche capturée (T1121)', () => {
  it('de dos : épaules qui roulent, bras écartés et inégaux chez l\'homme, buste penché et foulées différentes ; pieds pas plus écartés', () => {
    habiller();
    for (const [i, epaules, buste, bras] of [[8, 2, 4, 1.6], [9, 1.1, 1.3, 2]] as const) {
      const T = [marche(i, 6.7, { propre: 1 }), marche(i, 6.7)], [A, Z] = T.map(chiffres);
      for (const [nom, c] of [['avant', A], ['après', Z]] as const) dire(NOMS[i], nom, Object.entries(c).map(([k, v]) => k + ' ' + v.toFixed(1)).join(' '));
      if (MESURE) continue;
      expect(Z.epaules).toBeGreaterThan(A.epaules * epaules); expect(Z.buste).toBeGreaterThan(A.buste * buste);
      expect(Z.ecG).toBeGreaterThan(A.ecG * bras); expect(Z.ecD).toBeGreaterThan(A.ecD * bras);
      expect(Math.abs(Z.balG - Z.balD)).toBeGreaterThan(Math.abs(A.balG - A.balD) + 5);
      expect(Z.ecart).toBeLessThan(A.ecart + 1.5); expect(Z.chute).toBeLessThan(A.chute * 1.3); expect(Z.penche).toBeGreaterThan(A.penche + 1);
    }
  });
  it('trois foulées enchaînées : la suivante n\'est pas la même, la quatrième si', () => {
    habiller();
    for (const i of [8, 9]) for (const o of [{ propre: 1 }, {}]) {
      const T: number[][] = [[], []]; let u = 0, av = -1;
      marche(i, 9, o, V, undefined, 3, HZ, () => { const f = b.P.foulee(i); if (av >= 0 && f < av - 0.5) u++; av = f; const m = os(9); T[0].push(u + f); T[1].push(m[2] - b.J[2]); });
      const a = (x: number) => { const k = T[0].findIndex(q => q >= x), r = (x - T[0][k - 1]) / (T[0][k] - T[0][k - 1]); return T[1][k - 1] + (T[1][k] - T[1][k - 1]) * r; };
      const d = (n: number) => Math.max(...Array.from({ length: 20 }, (_, k) => Math.abs(a(1.02 + k / 20) - a(1.02 + n + k / 20)))) * 100;
      dire(NOMS[i], o.propre ? 'avant' : 'après', 'main gauche, écart avec la foulée suivante', d(1).toFixed(2), 'et avec la troisième', d(3).toFixed(2), 'cm');
      if (MESURE) continue;
      if (o.propre) expect(d(1)).toBeLessThan(0.4); else { expect(d(1)).toBeGreaterThan(0.5); expect(d(3)).toBeLessThan(d(1) * 0.5); }
    }
  });
  it('les mains et les avant-bras ne traversent plus le corps', () => {
    habiller();
    for (const i of [1, 3, 8, 9]) { const { pos, bi, bw } = b.P.maillage(i), nv = pos.length / 3, dom = new Uint8Array(nv), ma: number[] = [], tri: number[] = [], vus = new Set<string>();
      for (let s = 0; s < nv; s++) { let m = 0; for (let j = 0; j < 4; j++) if (bw[s * 4 + j] > m) { m = bw[s * 4 + j]; dom[s] = bi[s * 4 + j]; } }
      b.S.traverse(o => { const me = o as THREE.Mesh; if (tri.length || !me.isMesh || me.geometry.getAttribute('position')?.array !== pos) return; const x = me.geometry.index!.array, D = me.geometry.drawRange, fin = Math.min(x.length, D.start + D.count); for (let k = D.start; k < fin; k += 3) if (![x[k], x[k + 1], x[k + 2]].some(v => BRAS.has(dom[v]))) tri.push(x[k], x[k + 1], x[k + 2]); });
      for (let s = 0; s < nv; s++) if ([8, 9, 12, 13].includes(dom[s])) { const k = [0, 1, 2].map(a => Math.round(pos[s * 3 + a] * 40)).join(); if (!vus.has(k)) { vus.add(k); ma.push(s); } }
      const C = { pos, bi, bw, dom, R: b.P.gabarit(i)!.R, tri: Uint32Array.from(tri), i, m: new Float32Array(pos.length) } as unknown as Corps;
      const r = [{ propre: 1 }, {}].map(o => { let f = 0; marche(i, 1.6, o, V, () => 0, 2, 15, () => { peau(C, b.J, 0, 0, 0); for (const v of ma) f = Math.max(f, profondeur(C.m[v * 3], C.m[v * 3 + 1], C.m[v * 3 + 2], C)[0]); }); return f * 100; });
      dire(NOMS[i], 'mains et avant-bras dans le corps, cm : avant', r[0].toFixed(1), 'après', r[1].toFixed(1));
      if (!MESURE) { if (i !== 8) expect(r[0], 'témoin').toBeGreaterThan(1); expect(r[1]).toBeLessThan(0.3); }
    }
  });
  it('virage au pas : le buste se tourne et penche vers l\'intérieur, à gauche comme à droite ; rien tout droit ni pour qui sort d\'une foule', () => {
    habiller();
    // moyennes sur 3 s : buste (bassin → cou) et ligne des épaules par rapport au bassin, dans le repère du corps ; + vers la gauche
    const mes = (i: number, w: number, o: Partial<Pose> = {}) => { const T = marche(i, 3.4, o, V, () => w).slice(24), l = (g: number, d: number) => moy(T.map(({ p }) => Math.atan2(p[d][0] - p[g][0], p[d][2] - p[g][2]) * DEG));
      return { penche: -moy(T.map(({ p }) => Math.atan2(p[4][2] - p[0][2], p[4][1] - p[0][1]) * DEG)), tourne: l(7, 11) - l(14, 18) }; };
    for (const i of [8, 9]) { const D = mes(i, 0);
      for (const sg of [1, -1]) { const Z = mes(i, 1.6 * sg), A0 = mes(i, 0, { propre: 1 }), A = mes(i, 1.6 * sg, { propre: 1 });
        const p = sg * (Z.penche - D.penche), t = sg * (Z.tourne - D.tourne); dire(NOMS[i], sg > 0 ? 'à gauche' : 'à droite', 'penche', p.toFixed(1), 'tourne', t.toFixed(1), '; foule', (sg * (A.penche - A0.penche)).toFixed(1), (sg * (A.tourne - A0.tourne)).toFixed(1));
        if (!MESURE) { expect(p).toBeGreaterThan(1.6); expect(t).toBeGreaterThan(4.5); expect(Math.abs(A.penche - A0.penche) + Math.abs(A.tourne - A0.tourne)).toBeLessThan(0.3); } } }
  });
  it('départ, arrêt, virage pris et lâché, sortie d\'une foule, à 60 et 120 Hz : pas de saut', () => {
    habiller();
    const saut = (i: number, hz: number, v: (s: number) => number, w: (s: number) => number, o: (s: number) => Partial<Pose>) => { let x = 0, h = 0, sp = 0, m = 0, d = 0, prev: number[][] | null = null; b.P.hide(i); b.P.probe(i); b.P.debug(i, 0.6);
      for (let k = 0; k < 6 * hz; k++) { const s = k / hz; if (k % (hz / 60) === 0) sp += Math.max(-4 / 60, Math.min(4 / 60, v(s) - sp)); h += w(s) / hz; x += sp / hz;
        b.P.pose(i, { x, y: i * 5, h, phase: 0, speed: sp, ...o(s) }, 300 + s); const c = [9, 13, 16, 20, 5].map(q => os(q).map((e, a) => e - b.J[a]));
        if (prev && s > 1) c.forEach((p, q) => { const l = Math.hypot(p[0] - prev![q][0], p[1] - prev![q][1], p[2] - prev![q][2]) * 100; if (q < 2) m = Math.max(m, l); else d = Math.max(d, l); }); prev = c; }
      return [m, d]; };
    for (const i of [8, 9]) for (const hz of [60, 120]) {
      const base = saut(i, hz, () => V, () => 0, () => ({}));
      const cas: [string, (s: number) => number, (s: number) => number, (s: number) => Partial<Pose>][] = [
        ['départ et arrêt', s => s > 2 && s < 4 ? V : 0, () => 0, () => ({})], ['arrêt interrompu', s => s > 3 && s < 3.15 ? 0 : V, () => 0, () => ({})],
        ['virage pris, renversé, lâché', () => V, s => s < 2 ? 0 : s < 3 ? 2 : s < 4 ? -2 : 0, () => ({})], ['sortie d\'une foule', () => V, () => 0, s => s < 3 ? { propre: 1 } : {}]];
      for (const [nom, v, w, o] of cas) { const r = saut(i, hz, v, w, o); dire(NOMS[i], hz, nom, 'mains', r[0].toFixed(2), 'pieds et tête', r[1].toFixed(2), '; marche établie', base.map(z => z.toFixed(2)).join(' '));
        if (!MESURE) { expect(r[0], `${nom} ${hz} mains`).toBeLessThan(base[0] * 1.6); expect(r[1], `${nom} ${hz} pieds`).toBeLessThan(base[1] * 1.45); } }
    }
  });
  it('les pieds ne glissent pas, tout droit, en virage et à petite vitesse', () => {
    type S = { v: number; h: number };
    for (const pf of [0, 2]) for (const [cas, f] of [['droit', (s: S) => { s.v = V; }], ['virage', (s: S) => { s.v = V; s.h += 1.6 / 60; }], ['1.0', (s: S) => { s.v = 1; }], ['2.0', (s: S) => { s.v = 2; }]] as [string, (s: S) => void][]) {
      const [m, p] = resume(glissement(b, 10, pf, 400, 60, f as never)); dire('profil', pf, cas, 'glissement m/s (moyenne, 95e)', m.toFixed(3), p.toFixed(3));
      if (!MESURE) { expect(m, cas).toBeLessThan(0.02); expect(p, cas).toBeLessThan(0.08); }
    }
  });
});
