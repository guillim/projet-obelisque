// Les chiens de la course (decor/levrier.ts) : un corps d'une seule surface, un squelette, des pieds qui se posent sans glisser, des
// mouvements sans saut ; et la course lue sans à-coup (shared/levriers.ts).
import { describe, expect, it } from 'vitest';
import * as L from '@shared/levriers';
import { animer, APPUIS, creerMeute, foulee, poseNeuve, sculpture, surface, TAILLE, type PoseChien } from '../src/decor/levrier';

const { corps, numeros } = sculpture();
/** Où un os emmène un point au repos. */
const mene = (M: Float64Array, o: number, x: number, y: number, z: number): number[] => [0, 4, 8].map(k => M[o * 12 + k] * x + M[o * 12 + k + 1] * y + M[o * 12 + k + 2] * z + M[o * 12 + k + 3]);
const DOIGTS: readonly (readonly [number, number, number, number, number])[] = [[15, 0.236, 0.03, -0.07, 0], [19, 0.236, 0.03, 0.07, 1], [23, -0.4, 0.03, -0.08, 0], [27, -0.4, 0.03, 0.08, 1]];
const pose = (o: Partial<PoseChien>): PoseChien => Object.assign(poseNeuve(), { visible: true }, o);

describe('le chien sculpté', () => {
  it('au repos, la peau est sur la surface lisse, et chaque sommet a ses parts d’os', () => {
    let loin = 0, peau = 0; for (let i = 0; i < corps.quoi.length; i++) { const s = corps.part.slice(4 * i, 4 * i + 4).reduce((a, b) => a + b, 0); expect(Math.abs(s - 1)).toBeLessThan(1e-6); if (corps.quoi[i] !== 0) continue; peau++; const d = surface(corps.p[3 * i], corps.p[3 * i + 1], corps.p[3 * i + 2]); if (d > 0.006) loin++; }
    expect(peau).toBeGreaterThan(1500); expect(loin / peau).toBeLessThan(0.01);
  });
  it('dix chiens en un appel : 55 000 triangles au plus, rien qui ne soit un nombre', () => {
    const m = creerMeute(), g = m.maille.geometry; expect(g.drawRange.count / 3).toBeLessThan(55000); m.habiller(L.ECURIE.slice(0, 10).map(c => c.robe)); m.poser(Array.from({ length: 10 }, (_, i) => pose({ galop: 1, phase: i, x: i })), 0); m.leurre(0, 0, 0, 1, 2); m.finir();
    for (const a of ['position', 'normal', 'color', 'aPart']) expect((g.attributes[a].array as Float32Array).every(Number.isFinite), a).toBe(true); expect(numeros).toHaveLength(10);
  });
});
describe('le chien vu de loin', () => {
  it('la même silhouette, moitié moins de triangles, et le leurre dans les deux vues', () => {
    const { loin } = sculpture(), borne = (s: typeof corps): number[] => [0, 1, 2].flatMap(a => { const l = s.p.filter((_, i) => i % 3 === a); return [Math.min(...l), Math.max(...l)]; }), A = borne(corps), B = borne(loin);
    A.forEach((v, i) => expect(Math.abs(v - B[i])).toBeLessThan(0.02)); const m = creerMeute(), g = m.maille.geometry, pres = g.drawRange.count; m.deLoin(true); const la = { ...g.drawRange };
    expect(la.count / pres).toBeLessThan(0.55); expect(la.start + la.count).toBe(g.index!.count); expect(la.start).toBeLessThan(pres); m.deLoin(false); expect(g.drawRange).toMatchObject({ start: 0, count: pres });
  });
});
describe('le mouvement', () => {
  it('au galop et au pas, le pied posé reste où il est, à deux centimètres près', () => {
    for (const [nom, o, ap] of [['galop', { galop: 1 }, APPUIS.galop], ['pas', { pas: 1 }, APPUIS.pas]] as const) for (const [os, x, y, z, e] of DOIGTS) {
      const pas = foulee(nom === 'galop' ? 1 : 0) / TAILLE, debut = (os < 20 ? ap.avant : ap.arriere)[e]; let mi = 9, ma = -9, bas = 9, haut = -9;
      for (let k = 0; k <= 30; k++) { const f = debut + ap.d * k / 30 * 0.999, q = mene(animer(pose({ ...o, phase: f * 2 * Math.PI })), os, x, y, z), sol = q[0] + f * pas; mi = Math.min(mi, sol); ma = Math.max(ma, sol); bas = Math.min(bas, q[1]); haut = Math.max(haut, q[1]); }
      expect((ma - mi) * TAILLE, `${nom} ${os} glisse`).toBeLessThan(0.02); expect(haut - 0.03, `${nom} ${os} décolle`).toBeLessThan(0.02); expect(bas, `${nom} ${os} s'enfonce`).toBeGreaterThan(0.02);
    }
  });
  // (0,035 : le pied qui se pose change de vitesse d'un coup, comme un vrai ; un os qui saute ferait dix fois plus)
  it('aucun os ne saute : d’une image à la suivante, à toute allure et en changeant d’allure', () => {
    for (const o of [{ galop: 1 }, { pas: 1 }, { galop: 0.5, pas: 0.5 }, { mou: 1 }, { pipi: 1 }, { assis: 1 }]) { let A: number[] = [], V: number[] = []; for (let k = 0; k <= 400; k++) { const M = animer(pose({ ...o, phase: k / 200 * 2 * Math.PI })), B = [5, 9, 15, 19, 23, 27, 12, 20].flatMap(b => mene(M, b, corps.p[0], 0.3, 0)); const W = B.map((v, i) => v - (A[i] ?? v)); if (k > 1) W.forEach((v, i) => { if (Math.abs(v - V[i]) > 0.035) throw new Error(`${JSON.stringify(o)} image ${k}, ${i} : ${V[i]} puis ${v}`); }); A = B; V = W; } }
    for (const cle of ['galop', 'pas', 'assis', 'pipi', 'mou'] as const) { let A: number[] = []; for (let k = 0; k <= 200; k++) { const M = animer(pose({ phase: 1, [cle]: k / 200 })), B = [5, 15, 19, 23, 27].flatMap(b => mene(M, b, 0, 0.3, 0)); if (k) B.forEach((v, i) => { if (Math.abs(v - A[i]) > 0.03) throw new Error(`${cle} ${k}, ${i} : ${v - A[i]}`); }); A = B; } }
  });
  it('la course se lit sans à-coup : à 60 images par seconde, la vitesse ne change jamais d’un cran', () => {
    const o = L.etatNeuf(); for (const n of [17000003, 17000014, 17000017]) { const c = L.ecrireCourse(n); for (let d = 0; d < 10; d++) { let s0 = 0, v0 = 0, l0 = 0, w0 = 0; for (let k = 0; k < 40 * 60; k++) { L.etatChien(c, d, L.HORAIRE.depart + k / 60, o); const t = L.tempsCourse(L.HORAIRE.depart + k / 60); if (t > L.T_LIGNE - 1) break; const v = (o.s - s0) * 60, w = (o.lat - l0) * 60; if (k > 2 && Math.abs(v - v0) > 1.4) throw new Error(`course ${n}, chien ${d}, ${t.toFixed(2)} s : ${v0} puis ${v}`); if (k > 2 && Math.abs(w - w0) > 0.6) throw new Error(`course ${n}, chien ${d}, ${t.toFixed(2)} s, de côté : ${w0} puis ${w}`); s0 = o.s; v0 = v; l0 = o.lat; w0 = w; } } }
  });
});
