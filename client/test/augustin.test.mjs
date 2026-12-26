// T456 : les monuments du lieu `augustin` (docs/lieux/augustin.md) : silhouette de l'église, statue et son changement de niveau,
// cour de la chapelle où l'on entre par le passage du pavillon et par là seulement.
import { describe, expect, it } from 'vitest';
import { charger, marcher, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('augustin'), k = preparer(cat, paquet);
const maille = n => { const m = paquet.mailles.find(q => q.nom === n); expect(m, n).toBeTruthy(); return m; };
// repère du lieu (`style.repere` de la fiche) puis d'une pièce : x, y, cap en degrés
const tourne = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const jeu = ([px, py, cap], x, y) => { const [u, v] = tourne(x, y, cap * Math.PI / 180), [a, b] = tourne(px + u, py + v, (194.2 - 90) * Math.PI / 180); return [a - 79.08, b + 1002.41]; };
const CHAPELLE = [-57.5, 190.7, 17.5], EGLISE = [106.3, 541.2, -53.13];
/** Le plus haut sommet (m) des maillages `noms` à moins de `r` m d'un point du jeu. */
function sommet(noms, [x, y], r) {
  let h = 0;
  for (const n of noms) { const p = maille(n).att.position.a; for (let i = 0; i < p.length; i += 3) if (Math.hypot(p[i] - x, -p[i + 2] - y) < r) h = Math.max(h, p[i + 1]); }
  return h;
}

describe('monuments d\'augustin', () => {
  it('église : croix du fronton à 43 m, celle de la lanterne à 84 m', () => {
    const M = ['augustin-monuments', 'augustin-monuments-dos'];
    expect(Math.abs(sommet(M, jeu(EGLISE, 0, 0), 4) - 43)).toBeLessThan(1);
    expect(Math.abs(sommet(M, jeu(EGLISE, 0, 70), 4) - 84)).toBeLessThan(1.5);
    // la chapelle expiatoire : coupole basse à 18,4 m, puis son paratonnerre
    expect(Math.abs(sommet(M, jeu(CHAPELLE, 0, 50), 8) - 21.5)).toBeLessThan(0.5);
  });
  it('statue : une copie à deux niveaux de même silhouette, le lointain au tiers des triangles', () => {
    const c = paquet.inst.find(i => i.modele === 'cavaliere');
    expect(c.poses.length).toBe(5);
    expect(c.niveaux.map(n => [n.modele ?? n[0], n.d ?? n[1]])).toEqual([['cavaliere-loin', 32]]);
    const boite = n => { const p = maille(n).att.position.a, b = [9, 9, 9, -9, -9, -9]; for (let i = 0; i < p.length; i++) { b[i % 3] = Math.min(b[i % 3], p[i]); b[3 + i % 3] = Math.max(b[3 + i % 3], p[i]); } return b; };
    const A = boite('cavaliere'), B = boite('cavaliere-loin');
    // le même corps, à 5 cm près sur chaque bord : le passage de l'un à l'autre ne se voit pas
    A.forEach((v, i) => expect(Math.abs(v - B[i]) * c.poses[4]).toBeLessThan(0.05));
    expect(maille('cavaliere-loin').idx.length / maille('cavaliere').idx.length).toBeLessThan(0.36);
  });
  it('cour de la chapelle : on y entre du square par le passage, et par là seulement', () => {
    const cour = jeu(CHAPELLE, 0, 12), square = jeu(CHAPELLE, 0, -8), passage = jeu(CHAPELLE, 0, 3);
    expect([k.g[k.G.c(...square)], k.g[k.G.c(...cour)]]).toEqual([2, 2]);
    const mure = [...k.monde.statics, { kind: 'circle', x: passage[0], y: passage[1], r: 1.3, tag: 'essai', z: 4 }], g = marcher(k.G, cat, k.monde.sim, mure);
    expect([g[k.G.c(...square)], g[k.G.c(...cour)]]).toEqual([2, 1]);
  });
});
