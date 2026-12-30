// T882 : les lettres du 9, boulevard Montmartre (« Victoria Nation », wagon, et Mezzencore) : chaque nom posé une fois, dans sa devanture, à l'endroit, non
// étiré, net ; « VICTORIA NATION » au milieu de son panneau, Mezzencore au milieu de son bandeau et à gauche sur son store.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mon9-wagon'].__globals__
im = G['images'](); noms = ('mon009-nom', 'mon009-pizza', 'mon009-wagon', 'mon009-entree', 'mon009-mini', 'mon009-mezz', 'mon009-lamb', 'mon009-medaillon')
poses = []
for cle, l in (('mon9-wagon', 7.2), ('mon9-rapide', 5.4)):
    vu = []
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda n, *a: vu.append(n) or (0, 1, 0, 1)
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *x, l=l: poses.append((nom, a, b, z0, z1, l)) if nom in noms else None
    F.E._verser.side_effect = lambda M, P, *x, l=l, **k: poses.append((vu[-1], P[0][0], P[1][0], P[0][2], P[2][2], l)) if vu[-1] in noms and vu[-1] != 'mon009-medaillon' else None
    N.facades[cle](F, 0.0, l, 4.18)
print(json.dumps([[*p, list(im[p[0]][0].shape[:2])] for p in poses]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('lettres entières, non étirées, à leur place', () => {
    const r = lancer();
    expect(r.map((p) => p[0]).sort()).toEqual(['mon009-entree', 'mon009-lamb', 'mon009-mezz', 'mon009-mini', 'mon009-nom', 'mon009-pizza', 'mon009-wagon']);
    for (const [nom, a, b, z0, z1, L, [h, l]] of r) {
      // le bandeau et le caisson suivent la hauteur de la maison (4,75 m de référence) : 15 % d'écart au plus
      tenir([a, b, z0, z1], [l, h], { densite: nom === 'mon009-pizza' ? 21 : 27.9, ecart: 0.16 });
      expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(L);
    }
    const milieu = (nom) => { const [, a, b] = r.find((p) => p[0] === nom); return (a + b) / 2; };
    expect(milieu('mon009-mezz')).toBeCloseTo(2.7, 1);
    expect(milieu('mon009-lamb')).toBeLessThan(1.5);
    expect(Math.abs(milieu('mon009-nom') - 3.87)).toBeLessThan(0.1);
  });
};
