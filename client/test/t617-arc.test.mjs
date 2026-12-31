// T617 : l'Arc de triomphe de l'Étoile. Ses pièces sont dans le paquet à ses cotes, on passe à pied sous ses deux arches, les piles arrêtent,
// les quatre groupes ont une vraie saillie, et le tout tient dans son budget (13 000 triangles, deux appels, un atlas de 1024).
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

// centre de l'Arc (docs/details-arc.md) ; demi-largeur, demi-profondeur, demi-ouvertures (tools/lieux/commun/arc_etoile.py)
const CX = -2124.7, CY = -3.5, L2 = 22.41, P2 = 11.105, G2 = 7.31, K2 = 4.22;
// morceaux d'atlas des groupes (arc_etoile_figures.ZONES), en fractions : [u0, u1], v au-dessus de V_BAS ; pile (signe en y du jeu), face (signe en x)
const V_BAS = 1 - 352 / 1024, GROUPES = { depart: [0, 1, 1], triomphe: [1, -1, 1], resistance: [2, -1, -1], paix: [3, 1, -1] };

const lu = charger('etoile').then(({ paquet: P }) => {
  const arc = P.mailles.filter(m => /etoile-arc(-dos)?$/.test(m.nom)), tris = [];
  for (const m of arc) {
    const p = m.att.position.a, t = m.att.uv.a, n = m.att.normal.a;
    for (let i = 0; i + 2 < m.idx.length; i += 3) tris.push([0, 1, 2].map(k => { const j = m.idx[i + k]; return { x: p[3 * j], y: -p[3 * j + 2], z: p[3 * j + 1], u: t[2 * j], v: t[2 * j + 1], n: [n[3 * j], n[3 * j + 1], n[3 * j + 2]], m: m.nom }; }));
  }
  return { P, arc, tris };
});
const dansSolide = (S, x, y, r) => S.some(s => { const ca = s.ca ?? 1, sa = s.sa ?? 0, dx = x - s.x, dy = y - s.y; return Math.abs(dx * ca + dy * sa) < s.hw + r && Math.abs(dy * ca - dx * sa) < s.hh + r; });

describe("T617 : l'Arc de triomphe", () => {
  it('deux maillages sur un atlas de 1024, moins de 13 000 triangles', async () => {
    const { P, arc, tris } = await lu;
    expect(arc.map(m => m.mat).sort()).toEqual(['z-arc', 'z-arc-dos']);
    expect(tris.length).toBeGreaterThan(5000); expect(tris.length).toBeLessThanOrEqual(13000);
    const t = P.tex.find(q => q.nom === 'arc'); expect([t.l, t.h]).toEqual([1024, 1024]);
    expect(P.inst.filter(c => /arc/.test(c.nom))).toHaveLength(0);
  });
  it('silhouette aux cotes : 49,54 m de haut, corniche comprise 47,8 m sur 25,2 m, piédestaux devant', async () => {
    const { tris } = await lu, S = tris.flat(), haut = S.filter(q => q.z > 30);
    expect(Math.max(...S.map(q => q.z))).toBeCloseTo(49.54, 1);
    expect(Math.max(...haut.map(q => Math.abs(q.y - CY)))).toBeCloseTo(L2 + 1.5, 1);
    expect(Math.max(...haut.map(q => Math.abs(q.x - CX)))).toBeCloseTo(P2 + 1.5, 1);
    expect(Math.max(...S.filter(q => q.z < 5).map(q => Math.abs(q.x - CX)))).toBeCloseTo(P2 + 2.0 + 0.16, 1);
  });
  // T683 : morceaux de l'atlas (arc_etoile_figures.ZONES, en texels de 1024) ; cotes lues sur photo (docs/details-etoile-photos.md §2).
  // Sur le paquet v6 : architrave à 31,9 m, attique de 37,05 à 45,9 m (8,85 m pour une pièce de 7 : étirée d'un quart).
  it('haut de l\'Arc aux cotes des photos : entablement de 33,3 à 41 m, attique à boucliers de 41 à 48 m, sans étirement', async () => {
    const { tris } = await lu, morceau = ([x, y, l, h]) => tris.filter(T => T.every(q => q.u >= x / 1024 && q.u <= (x + l) / 1024 && q.v >= 1 - (y + h) / 1024 && q.v <= 1 - y / 1024));
    const z = T => T.flatMap(t => t.map(q => q.z)), bornes = T => [Math.min(...z(T)), Math.max(...z(T))];
    const architrave = bornes(morceau([768, 324, 256, 28])), frise = bornes(morceau([0, 352, 1024, 96])), attique = morceau([896, 448, 128, 196]);
    expect(architrave[0]).toBeCloseTo(33.3, 2); expect(frise[0]).toBeCloseTo(34.9, 2); expect(frise[1]).toBeCloseTo(37.1, 2);
    expect(bornes(attique)[0]).toBeCloseTo(41.0, 2); expect(bornes(attique)[1]).toBeCloseTo(48.0, 2);
    // trente boucliers : chaque pièce (4,4 m sur 7) couvre 7 m de haut et 4,3 à 4,5 m de large
    expect(attique.length).toBe(60);
    for (const T of attique) { const l = Math.max(...T.map(q => Math.hypot(q.x - T[0].x, q.y - T[0].y))); expect(l).toBeGreaterThan(4.25); expect(l).toBeLessThan(4.5); }
    // la saillie de la grande corniche finit sous 41 m ; au-dessus de l'attique, une bande de 1,54 m
    const saillie = tris.flat().filter(q => Math.abs(q.y - CY) > L2 + 1.0);
    expect(Math.min(...saillie.map(q => q.z))).toBeGreaterThan(38.7); expect(Math.max(...saillie.map(q => q.z))).toBeLessThan(41.0);
  });
  it('les deux arches sont ouvertes : aucun triangle ne barre les passages sous les naissances', async () => {
    const { tris } = await lu;
    // grande arche le long de x, passage transversal le long de y : rien à moins de 0,3 m du nu des piles, sous 14 m
    const barre = tris.filter(T => T.every(q => q.z < 14) && (T.every(q => Math.abs(q.y - CY) < G2 - 0.5) || T.every(q => Math.abs(q.x - CX) < K2 - 0.3)));
    expect(barre).toHaveLength(0);
    // le haut des cintres : 29,19 m et 18,68 m sur les axes
    const sous = (f, z) => tris.flat().filter(q => f(q) && q.z < z);
    expect(Math.max(...sous(q => Math.abs(q.y - CY) < 0.6 && Math.abs(q.x - CX) < P2 - 0.2, 31).map(q => q.z))).toBeCloseTo(29.19, 0);
    expect(Math.max(...sous(q => Math.abs(q.x - CX) < 0.5 && Math.abs(q.y - CY) > G2 + 0.5 && Math.abs(q.y - CY) < L2 - 0.5, 21).map(q => q.z))).toBeCloseTo(18.68, 0);
  });
  it('à pied : on traverse sous les deux arches, les quatre piles et les piédestaux arrêtent, la caméra n’y entre pas', async () => {
    const { P } = await lu, S = P.sim.solides.filter(s => Math.abs(s.x - CX) < 20 && Math.abs(s.y - CY) < 30 && s.z >= 2);
    expect(S).toHaveLength(8); expect(S.every(s => s.tag === 'zone-palais')).toBe(true);
    for (let d = -24; d <= 24; d += 0.25) { expect(dansSolide(P.sim.solides, CX + d, CY, 0.4), `axe des Champs, ${d} m`).toBe(false); expect(dansSolide(P.sim.solides, CX, CY + d * 1.2, 0.4), `passage transversal, ${d * 1.2} m`).toBe(false); }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      expect(dansSolide(S, CX + sx * (K2 + P2) / 2, CY + sy * (G2 + L2) / 2, 0), 'milieu de pile').toBe(true);
      // bords des piles, à 0,2 m près, et piédestal devant
      expect(dansSolide(S, CX + sx * (K2 + 0.2), CY + sy * (G2 + 0.2), 0)).toBe(true); expect(dansSolide(S, CX + sx * (P2 - 0.2), CY + sy * (L2 - 0.2), 0)).toBe(true);
      expect(dansSolide(S, CX + sx * (P2 + 1.5), CY + sy * (G2 + L2) / 2, 0), 'piédestal').toBe(true); expect(dansSolide(S, CX + sx * (P2 + 3.2), CY + sy * (G2 + L2) / 2, 0), 'devant le piédestal').toBe(false);
    }
  });
  it.each(Object.entries(GROUPES))('groupe %s : plus de 1 000 triangles lissés, plus de 1,2 m de vraie saillie, au pied de sa pile', async (nom, [rang, sy, sx]) => {
    const { tris } = await lu, T = tris.filter(t => t.every(q => q.v > V_BAS && q.u > rang * 0.1875 && q.u < (rang + 1) * 0.1875));
    expect(T.length).toBeGreaterThan(1000); expect(T.length).toBeLessThan(2200);
    const S = T.flat(), saillie = S.map(q => (q.x - CX) * sx - P2);
    expect(Math.max(...saillie)).toBeGreaterThan(1.2); expect(Math.max(...saillie)).toBeLessThan(1.9); expect(Math.min(...saillie)).toBeGreaterThan(-0.01);
    expect(S.every(q => (q.y - CY) * sy > G2 && (q.y - CY) * sy < L2 && q.z > 5.8 && q.z < 17.8)).toBe(true);
    // lissés : dans un même maillage, un point partagé par plusieurs triangles y a la même normale (à 8° près), et elle n'est pas celle du mur partout
    const vus = new Map(); let pareils = 0, autres = 0;
    for (const q of S) { const k = q.m + ' ' + [q.x, q.y, q.z].map(c => c.toFixed(3)).join(' '), a = vus.get(k); if (!a) { vus.set(k, q.n); continue; } if (a[0] * q.n[0] + a[1] * q.n[1] + a[2] * q.n[2] > 0.99) pareils++; else autres++; }
    expect(pareils).toBeGreaterThan(1500); expect(autres).toBeLessThan(pareils * 0.02);
    expect(new Set(S.map(q => q.n.map(c => c.toFixed(1)).join(' '))).size).toBeGreaterThan(40);
  });
});
