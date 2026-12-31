// T907 : le 19, boulevard Montmartre (« Dindin' ») : le nom posé deux fois, au milieu de chaque travée, à l'endroit, non étiré, net, peint dans le bandeau
// (aucun panneau) ; 120 triangles au plus pour la devanture.
export const python = `
import json
import numpy as np
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mon19-cafe'].__globals__
im = G['images']()
poses, tri = [], [0]
F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda *a: (0, 1, 0, 1)
def mur(a, b, z0, z1, d, nom, *x): tri[0] += 2; poses.append((nom, a, b, z0, z1, d))
F.mur.side_effect = mur
for m, n in ((F.joue, 2), (F.plat, 2)): m.side_effect = lambda *a, n=n: tri.__setitem__(0, tri[0] + n)
F.bloc.side_effect = lambda *a: tri.__setitem__(0, tri[0] + 2 * len(a[-1]))
F.E._verser.side_effect = lambda *a, **k: tri.__setitem__(0, tri[0] + 2)
N.facades['mon19-cafe'](F, 0.0, 9.4, 4.3)
a = im['mon019-bandeau'][0].astype(int); h, l = a.shape[:2]
x = np.nonzero(((a[..., 0] > 200) & (a[..., 2] < 80)).any(0))[0]; g, d = x[x < l / 2], x[x >= l / 2]
print(json.dumps(dict(plaques=[[*p[1:], [l, h]] for p in poses if p[0] == 'mon019-bandeau'], tri=tri[0],
                      noms=[[int(q.min()) * 9.4 / l, int(q.max()) * 9.4 / l] for q in (g, d)])))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('lettres entières, non étirées, au milieu de leur travée, sans panneau visible', () => {
    const { plaques, noms, tri } = lancer();
    expect(plaques.length).toBe(1);                       // les noms sont peints dans le bandeau : aucun panneau autour d'eux
    const [s0, s1, z0, z1, d, px] = plaques[0];
    tenir([s0, s1, z0, z1], px, { densite: 46, ecart: 0.03 });
    expect(d).toBeGreaterThan(0.12);
    [2.4, 7.1].forEach((milieu, i) => {
      const [a, b] = noms[i];
      expect((a + b) / 2).toBeCloseTo(milieu, 1); expect(b - a).toBeGreaterThan(1.5); expect(b - a).toBeLessThan(1.75);
    });
    expect(tri).toBeLessThanOrEqual(120);
  });
};
