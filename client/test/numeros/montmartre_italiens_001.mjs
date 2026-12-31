// T877 : les lettres du 1, boulevard des Italiens (Le Cardinal) : le nom posé une fois, à l'endroit, non étiré, net, sa plaque finissant à 4,94 m du bout droit (le mot à 5 m) ;
// le mot du lambrequin entiers, dans la devanture et sans se recouvrir.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mita1-cafe'].__globals__
im = G['images'](); noms, poses, vu = ('mita001-nom', 'mita001-cocktails'), [], []
F = MagicMock(); F.t, F.jour, F.n = (0, 1), (1, 0), (-1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda n, *a: vu.append(n) or (0, 1, 0, 1)
F.mur.side_effect = lambda a, b, z0, z1, d, nom, *x: poses.append((nom, a, b, z0, z1)) if nom in noms else None
F.E._verser.side_effect = lambda M, P, *x, **k: poses.append((vu[-1], P[0][0], P[1][0], P[0][2], P[2][2])) if vu[-1] in noms else None
N.facades['mita1-cafe'](F, 0.0, 20.4, 3.98)
print(json.dumps([[*p, list(im[p[0]][0].shape[:2])] for p in poses]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('lettres entières, non étirées, à leur place', () => {
    const r = lancer();
    expect(r.map((p) => p[0]).sort()).toEqual(['mita001-cocktails', 'mita001-nom']);
    for (const [nom, a, b, z0, z1, [h, l]] of r) {
      tenir([a, b, z0, z1], [l, h], { densite: nom === 'mita001-nom' ? 79.9 : 24.9, ecart: 0.05 });
      expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(20.4);
    }
    expect(20.4 - r.find((p) => p[0] === 'mita001-nom')[2]).toBeCloseTo(4.94, 1);
    const mots = r.filter((p) => p[0] !== 'mita001-nom').sort((p, q) => p[1] - q[1]);
    for (let i = 1; i < mots.length; i++) expect(mots[i][1]).toBeGreaterThanOrEqual(mots[i - 1][2]);
  });
};
