// T1389 : les dessins à plat du lointain, vus du haut de l'Arc (tools/lieux/commun/etoile_paris.py), tiennent chacun dans un seul plan. Deux
// triangles de teintes différentes qui s'y recouvrent ont la même profondeur : l'arrondi choisit l'un ou l'autre, et le bord change de teinte à chaque
// image quand la caméra tourne.
import { describe, expect, it } from 'vitest';
import { paquetArc } from './arc-place';

type P3 = [number, number, number];
const moins = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const point = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Écart (m) sous lequel deux plans se confondent en profondeur à 700 m, et aire commune (m²) en dessous de laquelle ce n'est qu'un arrondi du paquet. */
const MEME_PLAN = 0.05, ARRONDI = 0.05;

/** Aire commune de deux triangles du même plan, de normale unitaire `n` : le premier, coupé par les trois côtés du second. */
function aireCommune(a: P3[], b: P3[], n: P3): number {
  let s = a;
  for (let i = 0; i < 3 && s.length; i++) {
    const o = b[i], dedans = croix(n, moins(b[(i + 1) % 3], o)), d = s.map(p => point(dedans, moins(p, o))), r: P3[] = [];
    s.forEach((p, k) => {
      const q = s[(k + 1) % s.length], e = d[(k + 1) % s.length];
      if (d[k] >= 0) r.push(p);
      if (d[k] * e < 0) { const t = d[k] / (d[k] - e); r.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]); }
    });
    s = r;
  }
  let aire = 0; for (let i = 2; i < s.length; i++) aire += point(croix(moins(s[i - 1], s[0]), moins(s[i], s[0])), n) / 2;
  return aire;
}
describe('T1389, le lointain vu du haut de l’Arc', async () => {
  const mailles = (await paquetArc()).mailles.filter(m => m.nom.startsWith('etoile-horizon-'));
  it('l’aire commune est juste : la moitié d’un carré, rien entre voisins', () => {
    const c: P3[] = [[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 2, 0]], n: P3 = [0, 0, 1];
    expect(aireCommune([c[0], c[1], c[2]], [c[0], c[1], c[3]], n)).toBeCloseTo(1, 9); expect(aireCommune([c[0], c[1], c[2]], [c[0], c[2], c[3]], n)).toBeCloseTo(0, 9);
  });
  it('les deux horizons sont là', () => expect(mailles.map(m => m.nom).sort()).toEqual(['etoile-horizon-est', 'etoile-horizon-ouest']));
  for (const m of mailles) it(`${m.nom} : aucun recouvrement de deux teintes dans un même plan`, () => {
    const pos = m.att.position.a, col = m.att.color.a, T: { p: P3[]; n: P3; teinte: string }[] = [], vus: string[] = [];
    for (let i = 0; i < m.idx.length; i += 3) {
      const s = [0, 1, 2].map(k => m.idx[i + k] * 3), p = s.map(v => [pos[v], pos[v + 1], pos[v + 2]] as P3), w = croix(moins(p[1], p[0]), moins(p[2], p[0])), l = Math.sqrt(point(w, w));
      if (l > 1e-6) T.push({ p, n: [w[0] / l, w[1] / l, w[2] / l], teinte: [0, 1, 2].map(k => col[s[0] + k].toFixed(3)).join(' ') });
    }
    T.forEach((a, i) => { for (let j = i + 1; j < T.length; j++) {
      const b = T[j]; if (a.teinte === b.teinte || point(a.n, b.n) < 0.999 || b.p.some(q => Math.abs(point(a.n, moins(q, a.p[0]))) > MEME_PLAN)) continue;
      const aire = aireCommune(a.p, b.p, a.n); if (aire > ARRONDI) vus.push(`triangles ${i} et ${j} : ${aire.toFixed(1)} m²`);
    } });
    expect(vus).toEqual([]);
  });
});
