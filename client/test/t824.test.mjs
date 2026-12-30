// T824 : `pontneuf` : on traverse les deux bras entre leurs parapets et on entre dans les demi-lunes ; ni l'eau, ni le square en contrebas, ni les escaliers, ni la statue ne se foulent.
import { describe, expect, it } from 'vitest';
import { charger, marcher, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('pontneuf'), k = preparer(cat, paquet);
const pris = (x, y, g = k.g) => g[k.G.c(x, y)] === 2;
/** Distance d'un point au rectangle d'un solide. */
const ecart = (s, x, y) => { const c = s.ca ?? 1, n = s.sa ?? 0, u = x - s.x, v = y - s.y; return Math.hypot(Math.max(0, Math.abs(u * c + v * n) - s.hw), Math.max(0, Math.abs(v * c - u * n) - s.hh)); };
const ferme = (tag, x, y) => Math.min(...k.monde.statics.filter(s => s.tag === tag).map(s => ecart(s, x, y)));
/** Les deux axes de la fiche : bas, haut, et des y de plein tablier, loin des demi-lunes. */
const BRAS = { grand: [[1741, -178.2], [1746.9, -38], [-154, -132, -109, -86, -63]], petit: [[1732.5, -304.4], [1736.9, -225], [-281, -262, -244]] };
const axe = (b, y) => b[0][0] + (y - b[0][1]) * (b[1][0] - b[0][0]) / (b[1][1] - b[0][1]);
/** Le milieu de chaque demi-lune (relevé OSM : les deux côtés d'une pile sont décalés de 3 à 5 m). */
const LUNES = [[1729, -165.8], [1729.9, -144.5], [1730.8, -122.3], [1731.8, -98.6], [1732.8, -75.8], [1733.8, -52.7], [1754.2, -162.5], [1755.1, -141.6], [1756, -119.6], [1757, -95.9], [1757.9, -73], [1758.9, -50.9],
  [1721, -289.8], [1722, -270.8], [1723.1, -251.3], [1724.1, -233.3], [1745.4, -294.3], [1746.4, -276.4], [1747.4, -257.5], [1748.4, -239.8]];
/** Ce qui est en contrebas : le grand bras, le petit bras, le square, les deux escaliers. */
const BAS = { 'grand bras': [1560, -120], 'aval du grand bras': [1700, -100], 'amont du grand bras': [1800, -100], 'petit bras': [1650, -245], 'amont du petit bras': [1790, -290], square: [1650, -196], 'escalier nord': [1703.8, -190], 'escalier sud': [1702.9, -210] };

describe('pontneuf (T824)', () => {
  it.each(Object.entries(BRAS))('le %s bras : 21 à 23 m praticables, le parapet juste au bord', (_, b) => {
    for (const y of b[2]) {
      const X = []; for (let d = -16; d <= 16; d += 0.1) if (pris(axe(b, y) + d, y)) X.push(d);
      expect(X.at(-1) - X[0], `largeur ${y}`).toBeGreaterThan(20.5); expect(X.at(-1) - X[0], `largeur ${y}`).toBeLessThan(23);
      for (const d of [X[0], X.at(-1)]) expect(ferme('zone-parapet', axe(b, y) + d, y), `bord ${y}`).toBeLessThan(1);
    }
  });
  it('on entre dans les vingt demi-lunes', () => { for (const [x, y] of LUNES) expect(pris(x, y), `${x} ; ${y}`).toBe(true); });
  it('la terrasse au-dessus du square et des escaliers : un mur au bord', () => {
    for (let y = -215; y <= -186; y += 1) {
      let x = 1690; while (x < 1715 && !pris(x, y)) x += 0.1;
      expect(ferme('zone-parapet', x, y), `bord ouest ${y}`).toBeLessThan(1.4);
    }
  });
  it('la statue porte un solide', () => { expect(ferme('zone-statue', 1714.5, -201)).toBe(0); expect(pris(1714.5, -201)).toBe(false); });
  it.each(Object.entries(BAS))('en contrebas, hors d\'atteinte : %s', (_, [x, y]) => expect(pris(x, y)).toBe(false));
  it('l\'eau, la pierre à joints (`aLocal`) et la statue sont dans le paquet', () => {
    const de = nom => paquet.mailles.find(m => m.nom === nom);
    expect(de('pontneuf-seine').tri).toBeGreaterThan(0); expect(Object.keys(de('pontneuf-quais').att)).toContain('aLocal');
  });
  it('contrôle : sans les solides du lieu, on traverse la statue', () => {
    expect(pris(1714.5, -201, marcher(k.G, k.cat, k.monde.sim, []))).toBe(true);
  });
});

describe('la porte arts – pontneuf (T824, raccord iii)', async () => {
  const [arts, voisin] = [await charger('arts'), { cat, paquet }], sol = (q, nom) => q.mailles.filter(m => m.nom === nom);
  const dans = (aire, x, y, bord) => aire.some(([bx, by, hw, hh, a = 0]) => ecart({ x: bx, y: by, hw: hw - bord, hh: hh - bord, ca: Math.cos(a * Math.PI / 180), sa: Math.sin(a * Math.PI / 180) }, x, y) === 0);
  // à plus de 50 cm du bord : les boîtes des bouquinistes d'`arts` sont sur le parapet, au bord même ; un banc dans les deux aires est à `arts`
  const chez = (x, y) => dans(cat.aire, x, y, 0.5) && !dans(arts.cat.aire, x, y, 0);
  /** Les triangles d'un maillage : trois sommets [x, y du jeu, hauteur]. */
  const triangles = m => { const p = m.att.position.a, T = []; for (let i = 0; i < m.idx.length; i += 3) T.push([0, 1, 2].map(e => { const j = 3 * m.idx[i + e]; return [p[j], -p[j + 2], p[j + 1]]; })); return T; };
  it('`arts` ne laisse aucun meuble chez `pontneuf`, pas même les pieds d\'une barrière (B1396)', () => {
    const T = arts.paquet.mailles.filter(m => m.nom.includes('-mobilier') && !m.modele).flatMap(triangles), milieu = t => [0, 1].map(c => (t[0][c] + t[1][c] + t[2][c]) / 3);
    expect(T.length).toBeGreaterThan(300);
    expect(T.filter(t => Math.max(...t.map(p => p[2])) > 0.03 && [milieu(t), ...t].some(p => chez(p[0], p[1])))).toHaveLength(0);
  });
  it('la chaussée a le même ton des deux côtés de la ligne commune, et s\'y rend peu à peu', () => {
    // clarté et couleur (rouge) de la feuille de sol, médiane en travers de la chaussée, à `d` mètres de la ligne (est positif)
    const ton = (q, nom, d) => {
      const m = sol(q, nom)[0], uv = m.att.uv.a, tex = n => q.tex.find(t => t.nom === n), V = [[], []];
      for (let v = -6; v <= 6; v += 0.5) {
        const x = 1514.6 + d * 0.9858 - v * 0.1675, y = -60 + d * 0.1675 + v * 0.9858;
        for (let i = 0; i < m.idx.length; i += 3) {
          const j = [0, 1, 2].map(e => m.idx[i + e]), [a, b, c] = j.map(k => [m.att.position.a[3 * k], -m.att.position.a[3 * k + 2]]), D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
          if (Math.abs(D) < 1e-3) continue;
          const s = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / D, t = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / D; if (s < 0 || t < 0 || s + t > 1) continue;
          const [U, W] = [0, 1].map(k => uv[2 * j[0] + k] * (1 - s - t) + uv[2 * j[1] + k] * s + uv[2 * j[2] + k] * t);
          ['sol', 'sol-c'].forEach((n, k) => { const g = tex(n); V[k].push(g.data[(Math.floor(W * g.h) * g.l + Math.floor(U * g.l)) * g.c]); }); break;
        }
      }
      return V.map(L => { expect(L.length, `${nom} à ${d} m`).toBeGreaterThan(10); return L.sort((a, b) => a - b)[L.length >> 1]; });
    };
    const la = ton(voisin.paquet, 'pontneuf-sol', 3), D = [-75, -60, -45, -30, -15, -3], T = D.map(d => ton(arts.paquet, 'arts-sol', d));
    // une nuance de la feuille vaut 3 : au plus deux à la ligne (l'ancien paquet : 36 et 9)
    expect(Math.abs(T.at(-1)[0] - la[0])).toBeLessThanOrEqual(6); expect(Math.abs(T.at(-1)[1] - la[1])).toBeLessThanOrEqual(3);
    // jamais plus de 18 en 15 m : aucun joint avant la ligne non plus
    for (let i = 1; i < T.length; i++) expect(Math.abs(T[i][0] - T[i - 1][0]), `de ${D[i - 1]} à ${D[i]} m`).toBeLessThanOrEqual(18);
  });
});
