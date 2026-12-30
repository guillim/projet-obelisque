// T824, étape 3 : le Pont Neuf et la statue vus de près. Une tête par console, un candélabre à chaque coin de demi-lune, un banc où l'on s'assoit, une statue à ses proportions, le quai dégagé.
import { describe, expect, it } from 'vitest';
import { charger, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('pontneuf'), k = preparer(cat, paquet);
const pris = (x, y) => k.g[k.G.c(x, y)] === 2;
const de = nom => paquet.mailles.find(m => m.nom === nom);
/** Les triangles d'un maillage, chacun de trois points (x, y vers le nord, hauteur). */
const triangles = nom => {
  const m = de(nom); if (!m) return [];
  const p = m.att.position.a, v = i => [p[3 * i], -p[3 * i + 2], p[3 * i + 1]], T = [];
  for (let i = 0; i < m.idx.length; i += 3) T.push([v(m.idx[i]), v(m.idx[i + 1]), v(m.idx[i + 2])]);
  return T;
};
/** Une console et sa tête : deux pans de face, deux joues. */
const PAR_TETE = 8, STATUE = [1714.5, -201];
const consoles = triangles('pontneuf-sculpture').filter(t => t.every(p => p[2] < 0));
const lampes = paquet.inst.find(i => i.nom === 'i-candelabre-pn')?.poses ?? [];
const bancs = paquet.vie.mobilier.filter(m => m[0] === 'banc' && m[4] === 'pierre');

describe('pontneuf, le pont et la statue de près (T824, étape 3)', () => {
  it('381 mascarons, 244 au grand bras et 137 au petit', () => {
    expect(consoles.length).toBe(381 * PAR_TETE);
    expect(consoles.filter(t => t[0][1] > -200).length).toBe(244 * PAR_TETE);
  });
  it('des têtes rapprochées : jamais plus de 2 m d\'une console à la suivante, le long de chaque rive', () => {
    const C = []; for (let i = 0; i < consoles.length; i += PAR_TETE) { const P = consoles.slice(i, i + PAR_TETE).flat(); C.push([0, 1].map(a => P.reduce((s, p) => s + p[a], 0) / P.length)); }
    const seules = C.filter(([x, y], i) => { const d = C.map(([u, v], j) => j === i ? 1e9 : Math.hypot(u - x, v - y)).sort((a, b) => a - b); return d[0] > 2; });
    expect(C.length).toBe(381); expect(seules).toEqual([]);
  });
  it('deux candélabres par demi-lune, chacun sur un dé plein, et aucune lampe de rue en double', () => {
    expect(lampes.length / 5).toBe(40);
    // étape 4 : les lampes de rue sont cuites dans les blocs, leur solide dit où elles sont
    const pied = (s, i) => Math.hypot(s.x - lampes[i], s.y + lampes[i + 2]);
    const rue = k.monde.statics.filter(s => { if (s.tag !== 'zone-reverbere') return false; for (let i = 0; i < lampes.length; i += 5) if (pied(s, i) < 0.05) return false; return true; });
    expect(rue.length).toBeGreaterThan(0);
    for (let i = 0; i < lampes.length; i += 5) {
      const [x, , z] = lampes.slice(i, i + 3);
      expect(k.monde.statics.some(s => s.tag === 'zone-reverbere' && Math.hypot(s.x - x, s.y + z) < 0.05), `dé ${i / 5}`).toBe(true);
      for (const s of rue) expect(pied(s, i), `double ${i / 5}`).toBeGreaterThan(8);
    }
  });
  it('un banc de pierre de chaque côté des vingt demi-lunes, le devant libre', () => {
    expect(bancs.length).toBe(40);
    for (const [, x, y, h] of bancs) expect(pris(x + 0.9 * Math.cos(h), y + 0.9 * Math.sin(h)), `devant ${x} ; ${y}`).toBe(true);
  });
  it('la statue : 4,1 m de bronze sur 3,8 m de marbre, au pas vers l\'est, l\'antérieur gauche levé', () => {
    const P = triangles('pontneuf-bronze').flat(), z = P.map(p => p[2]), bas = Math.min(...z), haut = Math.max(...z);
    expect(haut - bas).toBeGreaterThan(3.95); expect(haut - bas).toBeLessThan(4.35);
    // le socle repose sur quatre marches de 16 cm
    expect(bas - 0.69).toBeGreaterThan(3.7); expect(bas - 0.69).toBeLessThan(3.9);
    // la plinthe de bronze (12 cm) ne compte pas : le premier point de chaque antérieur au-dessus d'elle
    const sabot = cote => Math.min(...P.filter(p => p[0] > STATUE[0] + 0.75 && Math.sign(p[1] - STATUE[1]) === cote && p[2] > bas + 0.13).map(p => p[2])) - bas;
    expect(sabot(-1)).toBeLessThan(0.25); expect(sabot(1) - sabot(-1)).toBeGreaterThan(0.3);
  });
  it('du quai, le pont se voit : une seule voiture garée côté fleuve entre x 1605 et l\'entrée du pont', () => {
    // la file du fleuve suit le quai, qui monte de 17,5 cm par mètre vers l'est ; celle des immeubles est 10 m plus au nord
    const fleuve = k.monde.garees.filter(g => g.x > 1605 && g.x < 1735 && Math.abs(g.y - (-50.5 + 0.175 * (g.x - 1602.6))) < 5);
    expect(fleuve.map(g => Math.round(g.x))).toEqual([1698]);
  });
});
