// T571 : un pignon de pierre nu ne recouvre jamais la façade d'un voisin, dans un lieu et entre deux lieux qu'on voit ensemble.
// Sur `tronchet` v14 et `madeleine` v4, de grands aplats beiges cachaient les étages à l'angle nord-est de la Madeleine.
import { describe, expect, it } from 'vitest';
import { charger, ZONES } from './lieu/index.mjs';

const lus = new Map();
/** Triangles debout d'un lieu, dans le repère du jeu : `nus`, de pierre sans dessin (un pignon) ; `faces`, qui portent une façade peinte. */
async function pans(nom) {
  if (lus.has(nom)) return lus.get(nom);
  const { cat, paquet: P } = await charger(nom), mats = new Map(P.mats.map(m => [m.nom, m])), r = { cat, nus: [], faces: [] };
  for (const m of P.mailles) {
    const tex = mats.get(m.mat)?.tex?.map ?? '', face = m.att.uv && /^facade/.test(tex), nu = m.att.color && !m.att.uv; if (!face && !nu) continue;
    const p = m.att.position.a, V = i => [p[3 * i], -p[3 * i + 2], p[3 * i + 1]];
    for (let i = 0; i + 2 < m.idx.length; i += 3) {
      const [a, b, c] = [V(m.idx[i]), V(m.idx[i + 1]), V(m.idx[i + 2])];
      const h = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])], L = Math.hypot(...h);
      // un pignon : au moins 6 m² d'un seul triangle, debout, au-dessus des boutiques
      if (L < 0.1 || Math.abs(h[2]) > 0.02 * L || nu && (L < 12 || Math.max(a[2], b[2], c[2]) < 8)) continue;
      const n = [h[0] / L, h[1] / L], u = q => q[1] * n[0] - q[0] * n[1], T = [a, b, c].map(q => [u(q), q[2]]);
      (nu ? r.nus : r.faces).push({ nom: m.nom, n, P: [a, b, c], T, s: [Math.min(...T.map(q => q[0])), Math.max(...T.map(q => q[0]))], z: [Math.min(...T.map(q => q[1])), Math.max(...T.map(q => q[1]))] });
    }
  }
  lus.set(nom, r); return r;
}
const dans = (T, x, y) => { let p = 0, m = 0; for (let k = 0; k < 3; k++) { const a = T[k], b = T[(k + 1) % 3], v = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (v > 1e-6) p++; if (v < -1e-6) m++; } return !(p && m); };
/** Mètres carrés de façades de `F` cachés par les pignons de `N` : même sens, le pignon devant (à 3 cm près) et à moins de 1 m. */
function caches(N, F) {
  const r = [];
  for (const g of N) {
    // tout se mesure dans le plan du pignon : à 1 000 m de l'origine, un degré d'écart entre deux murs déplacerait le voisin de 17 m
    const u = q => q[1] * g.n[0] - q[0] * g.n[1], devant = f => (g.P[0][0] - f.P[0][0]) * g.n[0] + (g.P[0][1] - f.P[0][1]) * g.n[1], pres = [];
    for (const f of F) {
      if (f.n[0] * g.n[0] + f.n[1] * g.n[1] < 0.998 || devant(f) < -0.03 || devant(f) > 1) continue;
      const T = f.P.map(q => [u(q), q[2]]); if (Math.min(...T.map(q => q[0])) < g.s[1] && Math.max(...T.map(q => q[0])) > g.s[0]) pres.push({ T, nom: f.nom });
    }
    let vu = 0; if (pres.length) for (let x = g.s[0] + 0.25; x < g.s[1]; x += 0.5) for (let z = g.z[0] + 0.25; z < g.z[1]; z += 0.5) if (dans(g.T, x, z) && pres.some(f => dans(f.T, x, z))) vu += 0.25;
    if (vu > 1) r.push({ m2: vu, pignon: g.nom, facade: pres[0].nom, x: Math.round(g.P[0][0]), y: Math.round(g.P[0][1]) });
  }
  return r;
}
/** Les vues lointaines et replis d'un lieu ne sont pas dessinés quand le voisin qu'ils imitent est là. */
const vrais = L => L.filter(q => !/^(loin|repli)-/.test(q.nom));

describe('T571 : pignons et façades', () => {
  it('aucun pignon nu sur une façade, dans chaque lieu et sur chaque paire de lieux voisins', async () => {
    const paires = ZONES.flatMap(z => [z.nom, ...[z.parent, ...(z.liens ?? []).map(l => l.avec)].filter(Boolean)].map(v => [z.nom, v])), L = [];
    for (const [a, b] of paires) {
      const A = await pans(a), B = await pans(b);
      for (const [g, f] of a === b ? [[A, A]] : [[A, B], [B, A]]) L.push(...a === b ? caches(g.nus, f.faces) : caches(vrais(g.nus), vrais(f.faces)));
    }
    expect(paires.length).toBeGreaterThan(ZONES.length);
    expect(L.map(q => `${q.pignon} (${q.x}, ${q.y}) : ${q.m2} m² de ${q.facade}`)).toEqual([]);
  }, 60000);
  it('témoin : un pan de pierre posé 2 cm devant une façade de Tronchet se voit, 20 cm derrière non', async () => {
    const { faces } = await pans('tronchet'), f = faces.filter(q => !/^loin/.test(q.nom)).sort((a, b) => (b.z[1] - b.z[0]) * (b.s[1] - b.s[0]) - (a.z[1] - a.z[0]) * (a.s[1] - a.s[0]))[0], pan = d => [{ ...f, nom: 'pan', P: f.P.map(([x, y, z]) => [x + f.n[0] * d, y + f.n[1] * d, z]) }];
    expect(caches(pan(0.02), faces)[0]?.m2).toBeGreaterThan(5); expect(caches(pan(-0.2), [f])).toEqual([]);
  });
});
