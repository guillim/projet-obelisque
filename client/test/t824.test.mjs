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
