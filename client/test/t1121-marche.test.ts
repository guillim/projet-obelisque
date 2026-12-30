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
const NOMS = ['h1', 'f1', 'h2', 'h3', 'f2', 'h4', 'h5', 'f3', 'joueur', 'joueuse'], lire: { [k: string]: ReturnType<typeof chiffres>[] } = {};
const habiller = () => { b.P.look(8, 0, 0x808080, 1); b.P.look(9, 2, 0x808080, 1); };

describe('la marche capturée (T1121)', () => {
  it('chiffres', () => {
    habiller();
    for (const i of [8, 9]) for (const [nom, o] of [['avant', { propre: 1 }], ['après', {}]] as [string, Partial<Pose>][]) {
      const c = chiffres(marche(i, 3.2, o)); (lire[nom] ??= [])[i] = c; dire(NOMS[i], nom, Object.entries(c).map(([k, v]) => k + ' ' + v.toFixed(1)).join(' '));
      dire('   gabarit', b.P.gabarit(i)?.pf);
    }
  });
  it('mains hors des hanches', () => {
    for (let i = 0; i < 10; i++) { const { pos, bi, bw } = b.P.maillage(i), nv = pos.length / 3, dom = new Uint8Array(nv), ma: number[] = [], tri: number[] = [], vus = new Set<string>();
      for (let s = 0; s < nv; s++) { let m = 0; for (let j = 0; j < 4; j++) if (bw[s * 4 + j] > m) { m = bw[s * 4 + j]; dom[s] = bi[s * 4 + j]; } }
      b.S.traverse(o => { const me = o as THREE.Mesh; if (tri.length || !me.isMesh || me.geometry.getAttribute('position')?.array !== pos) return; const x = me.geometry.index!.array, D = me.geometry.drawRange, fin = Math.min(x.length, D.start + D.count); for (let k = D.start; k < fin; k += 3) if (![x[k], x[k + 1], x[k + 2]].some(v => BRAS.has(dom[v]))) tri.push(x[k], x[k + 1], x[k + 2]); });
      for (let s = 0; s < nv; s++) if ([8, 9, 12, 13].includes(dom[s])) { const k = [0, 1, 2].map(a => Math.round(pos[s * 3 + a] * 60)).join(); if (!vus.has(k)) { vus.add(k); ma.push(s); } }
      const C = { pos, bi, bw, dom, R: b.P.gabarit(i)!.R, tri: Uint32Array.from(tri), i, m: new Float32Array(pos.length) } as unknown as Corps;
      const r = [{ propre: 1 }, {}].map(o => { let f = 0; marche(i, 3.2, o, V, () => 0, 2, 20, () => { peau(C, b.J, 0, 0, 0); for (const v of ma) f = Math.max(f, profondeur(C.m[v * 3], C.m[v * 3 + 1], C.m[v * 3 + 2], C)[0]); }); return f * 100; });
      dire(NOMS[i], 'mains et avant-bras dans le corps, cm : avant', r[0].toFixed(1), 'après', r[1].toFixed(1));
    }
  });
  it('glissement', () => {
    for (const [nom, pf] of [['h', 0], ['f', 2]] as const) for (const [cas, f] of [['droit', (s: { v: number; h: number }) => { s.v = V; }], ['virage', (s: { v: number; h: number }) => { s.v = V; s.h += 1.6 / 60; }], ['1.0', (s: { v: number }) => { s.v = 1; }], ['2.0', (s: { v: number }) => { s.v = 2; }]] as const) dire(nom, cas, 'glissement m/s (moyenne, 95e)', resume(glissement(b, 10, pf, 400, 60, f as never)).map(x => x.toFixed(3)).join(' '));
  });
});
