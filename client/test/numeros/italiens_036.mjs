// T899 : le 36, boulevard des Italiens : le nom sur la retombée (non étiré, net) et deux panneaux carrés ; la marquise ; moins de 200 triangles.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['ita36-rapide'].__globals__
im = G['images']()
F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []
F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: poses.append((nom, a, b, z0, z1))
N.facades['ita36-rapide'](F, 0.0, 9.0, 4.16)
tri = 2 * (F.mur.call_count + F.plat.call_count + F.verre.call_count + F.E.rel.call_count + F.E._verser.call_count) + 10 * F.bloc.call_count
noms = [(n, a, b, z0, z1, list(im[n][0].shape[:2])) for n, a, b, z0, z1 in poses if n in ('italiens036-nom',)]
carres = [p for p in poses if p[0] == 'italiens036-rouge']
print(json.dumps([tri, noms, F.E._verser.call_count, len(carres)]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('le nom une fois, deux carrés, non étiré ; la marquise ; triangles sous le plafond', () => {
    const [tri, noms, verre, carres] = lancer();
    expect(carres).toBe(2);
    expect(tri).toBeLessThanOrEqual(200);
    expect(verre).toBe(1);
    expect(noms.map((n) => n[0]).sort()).toEqual(['italiens036-nom']);
    for (const [, a, b, z0, z1, [h, l]] of noms) tenir([a, b, z0, z1], [l, h], { densite: 70, ecart: 0.1, entre: [0, 9.0] });
  });
};
