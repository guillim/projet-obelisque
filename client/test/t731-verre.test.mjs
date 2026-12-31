// T731 : le reflet posé derrière les verrières de la gare (`havre-verre`, tools/lieux/commun/vitrage.py) reste dans le bâtiment. Il dépassait
// de 15 m et dessinait une façade en travers de la rue d'Amsterdam, qu'on traversait (B1028).
import { expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { chemin, controlerPorte, enTravers, monterDuo, portesEntre } from './lieu/passage.mjs';

const [P] = portesEntre('havre', 'amsterdam'), A = await charger('havre'), B = await charger('amsterdam'), sims = monterDuo(A, B);
const verre = A.paquet.mailles.find(m => m.nom === 'havre-verre');
/** Repère de la façade de la gare (raccord_lazare.py) : `s` le long d'elle, `d` derrière elle, `z` ; et son inverse. */
const c = Math.cos(34.7 * Math.PI / 180), n = Math.sin(34.7 * Math.PI / 180), cb = Math.cos(1.84 * Math.PI / 180), sb = Math.sin(1.84 * Math.PI / 180);
const local = (x, y) => { const X = (x + 43) * c + (y - 1063) * n - 0.5, Y = (y - 1063) * c - (x + 43) * n - 214.4; return [X * cb + Y * sb, Y * cb - X * sb]; };
const T = (m => { const p = m.att.position.a, r = []; for (let k = 0; k < m.idx.length; k += 3) r.push([0, 1, 2].map(j => { const i = 3 * m.idx[k + j]; return [...local(p[i], -p[i + 2]), p[i + 1]]; })); return r; })(verre);
/** Les faces du reflet du pavillon est : derrière la façade, pied au sol, hautes de plus de 3 m, du bon côté. */
const fond = T.filter(t => t.every(q => q[1] > 0.9 && q[1] < 40.2 && q[0] > -46.5) && Math.max(...t.map(q => q[2])) > 3 && Math.min(...t.map(q => q[2])) < 0.1);

it('aucune façade en travers de la rue d\'Amsterdam, à hauteur de tête comme à 3 m', () => {
  const C = chemin(P, sims); expect(C.length).toBeGreaterThan(100);
  for (const h of [1.5, 3, 8]) expect(enTravers(A.paquet, C, h, nom => nom === 'havre-verre'), `${h} m`).toEqual([]);
  expect(controlerPorte(P, A, B, sims).r.facade.points ?? []).toEqual([]);
});

it('le reflet du pavillon est s\'arrête avant le flanc de la gare, qui va de (24,3 ; 0) à (31 ; 36)', () => {
  expect(fond.length).toBeGreaterThan(1);
  for (const t of fond) for (const [s, d] of t) expect(s, `d = ${d.toFixed(1)}`).toBeLessThan(24.3 + d * 6.7 / 36 - 0.5);
});

it('vu de biais à travers une verrière de l\'est, le reflet est toujours là : le rayon le touche avant de sortir par le flanc', () => {
  const touche = (s0, d0, s1, d1) => fond.some(t => t.some((a, i) => {
    const b = t[(i + 1) % 3], u = q => (s1 - s0) * (q[1] - d0) - (d1 - d0) * (q[0] - s0), v = (b[0] - a[0]) * (d0 - a[1]) - (b[1] - a[1]) * (s0 - a[0]), w = (b[0] - a[0]) * (d1 - a[1]) - (b[1] - a[1]) * (s1 - a[0]);
    return u(a) * u(b) < 0 && v * w < 0;
  }));
  // l'œil 14 m devant, le centre de chaque baie du pavillon, de face et jusqu'à 60° de biais
  for (const baie of [-20, -10, 0, 10, 20]) for (const deg of [0, 20, 40, 60]) { const k = Math.tan(deg * Math.PI / 180); expect(touche(baie - 14 * k, -14, baie + 41 * k, 41), `baie ${baie}, ${deg}°`).toBe(true); }
});
