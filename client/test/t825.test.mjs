// T825 : `orfevres` : du Pont-Neuf au parvis entre le parapet et le Palais ; ni la Seine, ni la berge, ni la cour du Mai derrière sa grille ne se foulent ; Sainte-Chapelle à sa hauteur.
import { describe, expect, it } from 'vitest';
import { charger, marcher, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('orfevres'), k = preparer(cat, paquet);
const pris = (x, y, g = k.g) => g[k.G.c(x, y)] === 2;
/** Distance d'un point au rectangle d'un solide. */
const ecart = (s, x, y) => { const c = s.ca ?? 1, n = s.sa ?? 0, u = x - s.x, v = y - s.y; return Math.hypot(Math.max(0, Math.abs(u * c + v * n) - s.hw), Math.max(0, Math.abs(v * c - u * n) - s.hh)); };
const ferme = (tag, x, y) => Math.min(...k.monde.statics.filter(s => s.tag === tag).map(s => ecart(s, x, y)));
const sans = tag => marcher(k.G, k.cat, k.monde.sim, k.monde.statics.filter(s => s.tag !== tag));
/** Le pied intérieur des parapets (relevé), et de quel côté est l'eau (droite de la ligne). */
const QUAIS = { orfevres: [[1852, -279.2], [1943.2, -326.4]], 'aval du pont': [[1983, -343.3], [2086, -359.1]], 'marche-neuf': [[2130, -365.4], [2266, -372.5]], 'pont, aval': [[2091.9, -371.6], [2086.9, -405.3]], 'pont, amont': [[2116.7, -409.7], [2121.7, -376.1]] };
const points = ([a, b], d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return Array.from({ length: Math.floor(l / 4) + 1 }, (_, i) => [a[0] + u[0] * i * 4 + u[1] * d, a[1] + u[1] * i * 4 - u[0] * d]); };
const BAS = { 'petit bras, aval': [1900, -345], 'petit bras, sous le pont': [2060, -390], 'petit bras, amont': [2200, -395], 'berge basse': [2030, -353], 'cour du Mai': [2095, -215], 'Sainte-Chapelle': [2065, -246], 'place Saint-Michel': [2095, -435] };

describe('orfevres (T825)', () => {
  it.each(Object.entries(QUAIS))('%s : un parapet solide au bord, et personne derrière', (_, l) => {
    for (const [x, y] of points(l, 0.35)) { expect(ferme('zone-parapet', x, y), `${x} ; ${y}`).toBeLessThan(0.5); expect(pris(x, y), `${x} ; ${y}`).toBe(false); }
    for (const [x, y] of points(l, 1.2)) expect(pris(x, y), `au-delà ${x} ; ${y}`).toBe(false);
  });
  it('le pont Saint-Michel : 27 à 30 m praticables entre ses parapets', () => {
    for (const y of [-375, -385, -395, -405]) {
      const m = 2108 + (y + 365.95) * 8 / 53.4, X = []; for (let d = -18; d <= 18; d += 0.1) if (pris(m + d, y)) X.push(d);
      expect(X.at(-1) - X[0], `largeur ${y}`).toBeGreaterThan(27); expect(X.at(-1) - X[0], `largeur ${y}`).toBeLessThan(30.6);
    }
  });
  it('les deux portes, le boulevard et le pont sont d\'un seul tenant', () => { for (const [x, y] of [[1856, -272], [2264, -362], [2126, -200], [2104, -405]]) expect(pris(x, y), `${x} ; ${y}`).toBe(true); });
  it.each(Object.entries(BAS))('hors d\'atteinte : %s', (_, [x, y]) => expect(pris(x, y)).toBe(false));
  it('la grille de la cour du Mai : un solide tout du long, portail compris', () => {
    for (let y = -230; y <= -195; y += 1) expect(ferme('zone-grille', 2111.1, y), `grille ${y}`).toBeLessThan(1.3);
  });
  it('contrôle : sans les solides du parapet, ou de la grille, on les franchit', () => {
    const p = sans('zone-parapet'), g = sans('zone-grille');
    for (const l of Object.values(QUAIS)) { const q = points(l, -0.15); expect(q.some(([x, y]) => pris(x, y)), `avec ${l[0]}`).toBe(false); expect(q.some(([x, y]) => pris(x, y, p)), `sans ${l[0]}`).toBe(true); }
    expect(pris(2111.4, -215)).toBe(false); expect(pris(2111.4, -215, g)).toBe(true);
  });
  it('la Seine, la pierre à joints (`aLocal`) et la flèche à 75,75 m sont dans le paquet', () => {
    const de = nom => paquet.mailles.find(m => m.nom === nom);
    expect(de('orfevres-seine').tri).toBeGreaterThan(0); expect(Object.keys(de('orfevres-quais').att)).toContain('aLocal');
    // la flèche est le point le plus haut à 30 m autour de la chapelle, comble des voisins compris
    let haut = 0; for (const m of paquet.mailles.filter(m => /^orfevres-(volumes|chapelle)/.test(m.nom))) { const q = m.att.position.a; for (let i = 0; i < q.length; i += 3) if (Math.hypot(q[i] - 2070, -q[i + 2] + 246) < 30) haut = Math.max(haut, q[i + 1]); }
    expect(haut).toBeCloseTo(75.75, 1);
  });
});
