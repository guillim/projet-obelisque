// T530 : les vitrines des grands magasins sont de vraies boîtes garnies, vues à travers une glace ; lues dans le paquet du boulevard.
import { beforeAll, describe, expect, it } from 'vitest';
import { GENS, VITRINES } from '@shared/comportements/enfants';
import { boulevard } from './blocs-zone.mjs';

/** Où se tiennent les enfants (T482) devant les dix belles vitrines, face au magasin. */
const PLACES = VITRINES.map(v => [v.x, v.y]);
const CAP = 14.2 * Math.PI / 180, LONG = [Math.cos(CAP), Math.sin(CAP)], DEDANS = [-Math.sin(CAP), Math.cos(CAP)];
let P;
beforeAll(async () => { P = (await boulevard()).paquet; });

/** Les triangles d'un maillage qui passent à moins de 6 m d'une place, dans son repère : s le long du front, d vers le magasin, z la hauteur ; `uv` du premier sommet. */
function pres(m, [X, Y]) {
  const p = m.att.position.a, u = m.att.uv?.a, r = [];
  for (let i = 0; i < m.idx.length; i += 3) {
    const t = [0, 1, 2].map(k => { const v = m.idx[i + k], x = p[3 * v] - X, y = -p[3 * v + 2] - Y; return [x * LONG[0] + y * LONG[1], x * DEDANS[0] + y * DEDANS[1], p[3 * v + 1]]; });
    if ([0, 1].every(k => Math.min(...t.map(v => v[k])) < 6 && Math.max(...t.map(v => v[k])) > -6)) r.push({ t, uv: u ? `${u[2 * m.idx[i]].toFixed(3)} ${u[2 * m.idx[i] + 1].toFixed(3)}` : '' });
  }
  return r;
}
/** Première coordonnée touchée le long de l'axe `k`, au point (a, b) des deux autres, après `de`. */
function touche(T, k, a, b, de = 0) {
  const [i, j] = [0, 1, 2].filter(v => v !== k); let r = Infinity;
  for (const { t: [A, B, C] } of T) {
    const D = (B[i] - A[i]) * (C[j] - A[j]) - (C[i] - A[i]) * (B[j] - A[j]); if (Math.abs(D) < 1e-9) continue;
    const u = ((a - A[i]) * (C[j] - A[j]) - (C[i] - A[i]) * (b - A[j])) / D, v = ((B[i] - A[i]) * (b - A[j]) - (a - A[i]) * (B[j] - A[j])) / D, q = A[k] + u * (B[k] - A[k]) + v * (C[k] - A[k]);
    if (u >= 0 && v >= 0 && u + v <= 1 && q > de) r = Math.min(r, q);
  }
  return r;
}
const opaques = q => P.mailles.filter(m => /-(volumes|magasins)$/.test(m.nom)).flatMap(m => pres(m, q));

describe('T530 : vitrines des grands magasins', () => {
  it('une glace par vitrine, sur une matière de la place : aucun programme de plus', () => {
    // T625 : la vue lointaine du tour de l'Opéra (`loin-garnier-*`) a sa glace à part, sur la même matière
    const verre = P.mailles.filter(m => !m.nom.startsWith('loin-garnier-') && P.mats.find(k => k.nom === m.mat)?.base === 'nappe-eau'); expect(verre.length).toBe(1);
    for (const q of PLACES) expect(touche(pres(verre[0], q), 1, 0, 1.7)).toBeLessThan(1.8);
  });
  it('chaque groupe d’enfants a une glace devant lui, à moins de 2 m (témoin : 3 m plus loin le long du mur, un groupe au moins n’en a pas)', () => {
    const verre = P.mailles.find(m => m.nom.endsWith('-verre')), devant = (g, ds) => { const [x, y] = [0, 1].map(k => (k ? g.y : g.x) + ds * LONG[k]); return touche(pres(verre, [x, y]), 1, 0, 1.2) < 2; };
    const enfants = GENS.filter(g => g.genre < 2); expect(enfants.length).toBeGreaterThan(15);
    for (const g of enfants) expect([0, 0.4, -0.4].some(d => devant(g, d)), `enfant ${g.n} de la vitrine ${g.v}`).toBe(true);
    expect(enfants.every(g => devant(g, 3))).toBe(false);
  });
  it('derrière chaque glace, au moins quatre profondeurs jusqu’à 1,3 m et plus', () => {
    for (const q of PLACES) {
      const T = opaques(q), front = touche(T, 1, 0, 0.3), D = [];
      for (let s = -1.6; s <= 1.6; s += 0.1) for (let z = 0.75; z < 2.8; z += 0.1) D.push(touche(T, 1, s, z) - front);
      expect(Math.max(...D), `fond à ${q}`).toBeGreaterThan(1.3); expect(Math.max(...D), `fond à ${q}`).toBeLessThan(2);
      expect(new Set(D.map(d => Math.round(d / 0.15))).size, `plans à ${q}`).toBeGreaterThanOrEqual(4);
      expect(D.filter(d => d > 1.3).length / D.length, `fond visible à ${q}`).toBeGreaterThan(0.12);
    }
  });
  it('six décors, et jamais le même chez deux voisines', () => {
    const m = P.mailles.filter(k => /-magasins$/.test(k.nom)), sig = q => [...new Set(m.flatMap(k => pres(k, q)).filter(({ t }) => t.every(v => Math.abs(v[0]) < 1.79 && v[1] > 0.5 && v[2] > 0.4 && v[2] < 2.95)).map(k => k.uv))].sort().join();
    const S = PLACES.map(sig); // T559 : `opera` a son rangement de l'atlas ; les six décors se comptent à l'ouest, où ils sont tous, et les quatre de l'est entre eux
    const ouest = S.filter((_, i) => VITRINES[i].zone === 'haussmann'), est = S.filter((_, i) => VITRINES[i].zone === 'opera'); expect([ouest.length, new Set(ouest).size, est.length, new Set(est).size]).toEqual([6, 6, 4, 4]); for (let i = 1; i < S.length; i++) expect(S[i]).not.toBe(S[i - 1]);
  });
  // à 1 m à gauche de la place : devant la dernière vitrine de l'est, le store s'arrête en biais contre la tour
  it('la place d’un enfant est libre, et rien ne pend plus bas que 2,9 m entre elle et la chaussée', () => {
    for (const q of PLACES) {
      for (const s of P.sim.solides) expect(Math.hypot(Math.max(0, Math.abs(s.x - q[0]) - s.hw), Math.max(0, Math.abs(s.y - q[1]) - s.hh)), `${s.tag} à ${q}`).toBeGreaterThan(0.5);
      const T = opaques(q); for (const d of [0, -1, -2]) { const z = touche(T, 2, -1, d, 0.1); expect(z).toBeGreaterThan(2.9); expect(z).toBeLessThan(5.2); }
    }
  });
});
