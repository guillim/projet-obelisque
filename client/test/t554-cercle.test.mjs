// T554 : le Cercle national des armées et la caserne voisine, place Saint-Augustin (docs/details-augustin.md, « Édifices notables »). Lu dans le
// paquet livré : volumes, dôme, colonnade, statues, angles arrondis. Tout échoue sur le paquet d'avant, un immeuble courant.
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const { paquet } = await charger('augustin');
// repère du lieu (`style.repere` de la fiche), puis celui de l'avant-corps : x à droite vu de la place, y vers la cour, l'origine au nu des ailes
const A = (194.2 - 90) * Math.PI / 180, lieu = (X, Y) => { const x = X + 79.08, y = Y - 1002.41; return [x * Math.cos(A) + y * Math.sin(A), y * Math.cos(A) - x * Math.sin(A)]; };
const G = [70.5, 475.0], D = [52.8, 465.8], O = [(G[0] + D[0]) / 2, (G[1] + D[1]) / 2], B = Math.atan2(D[1] - G[1], D[0] - G[0]);
const local = ([x, y]) => [(x - O[0]) * Math.cos(B) + (y - O[1]) * Math.sin(B), (y - O[1]) * Math.cos(B) - (x - O[0]) * Math.sin(B)];
const sommets = noms => noms.flatMap(n => { const m = paquet.mailles.find(q => q.nom === n); expect(m, n).toBeTruthy(); const p = m.att.position.a, r = []; for (let i = 0; i < p.length; i += 3) { const L = lieu(p[i], -p[i + 2]); r.push([...local(L), p[i + 1], ...L]); } return r; });
const M = sommets(['augustin-monuments', 'augustin-monuments-dos']);
const haut = (x, y, r) => M.reduce((h, p) => Math.hypot(p[0] - x, p[1] - y) < r ? Math.max(h, p[2]) : h, 0);
/** Les faces du premier plan rencontrées en marchant vers la cour, depuis la place, à la hauteur z (mètres devant le nu des ailes). */
const triangles = ['augustin-monuments', 'augustin-monuments-dos'].flatMap(n => { const m = paquet.mailles.find(q => q.nom === n), V = sommets([n]), r = []; for (let i = 0; i < m.idx.length; i += 3) r.push([V[m.idx[i]], V[m.idx[i + 1]], V[m.idx[i + 2]]]); return r; }).filter(t => t.some(p => Math.abs(p[0]) < 45 && Math.abs(p[1]) < 25));
function rencontre(x, z) {
  let y = Infinity;
  for (const [a, b, c] of triangles) {
    const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (Math.abs(d) < 1e-9) continue;
    const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d, v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d;
    if (u >= 0 && v >= 0 && u + v <= 1) y = Math.min(y, a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]));
  }
  return y;
}

describe('le Cercle national des armées', () => {
  it('un dôme d\'ardoise au milieu : 36 m à sa balustrade, dix de plus que les ailes, et le drapeau au-dessus', () => {
    expect(Math.abs(haut(0, 6.9, 0.8) - 43.7)).toBeLessThan(0.4);
    expect(Math.abs(haut(3.7, 3.8, 0.9) - 37.6)).toBeLessThan(0.3);
    for (const x of [-20, 20]) { const h = haut(x, 4, 4); expect(h).toBeGreaterThan(25); expect(h).toBeLessThan(27.5); }
  });
  it('un avant-corps en saillie, trois portes en creux, six colonnes devant l\'étage', () => {
    expect(rencontre(-2.43 + 0.9, 2)).toBeCloseTo(-1.84, 1);
    for (const x of [-4.87, 0, 4.87]) expect(rencontre(x, 2) - rencontre(x + 1.95, 2)).toBeCloseTo(0.42, 1);
    const plein = Array.from({ length: 400 }, (_, k) => -10 + k * 0.05).map(x => rencontre(x, 12) < -0.6), n = plein.filter((v, k) => v && !plein[k - 1]).length;
    expect(n).toBe(6);
  });
  it('quatre statues sur l\'attique, plus hautes que sa corniche', () => {
    for (const x of [-7.05, -2.43, 2.43, 7.05]) expect(Math.abs(haut(x, -1.47, 0.35) - 26.4)).toBeLessThan(0.3);
    expect(haut(0, -1.47, 0.5)).toBeLessThan(23);
  });
  it('les deux angles de la place sont arrondis, sans façade courante sur l\'emprise', () => {
    for (const c of [[95.64, 487.77], [30.1, 453.3]]) {
      const d = Math.min(...M.filter(p => p[2] > 6.7 && p[2] < 11).map(p => Math.hypot(p[3] - c[0], p[4] - c[1])));
      expect(d).toBeGreaterThan(1.4); expect(d).toBeLessThan(4);
    }
    const murs = sommets(paquet.mailles.filter(m => /^augustin-(murs|pierre)/.test(m.nom)).map(m => m.nom));
    expect(murs.filter(p => Math.abs(p[0]) < 28 && p[1] > -3 && p[1] < 6)).toEqual([]);
  });
  it('la caserne de la Pépinière : trois niveaux et un brisis rue de Laborde, neuf mètres sous le faîte du Cercle', () => {
    const h = M.reduce((m, p) => Math.hypot(p[3] - 111, p[4] - 432) < 6 ? Math.max(m, p[2]) : m, 0);
    expect(h).toBeGreaterThan(17.3); expect(h).toBeLessThan(18.3);
  });
});
