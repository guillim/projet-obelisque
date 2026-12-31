// T905 : le 9, boulevard des Capucines (`numeros/capucines_009.py`) : le nom sur la pierre au-dessus de chaque vitrine, non étiré et net, la porte en retrait
// entre les deux, sous 200 triangles.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['cap9-telephonie'].__globals__
im = G['images']()
F = MagicMock(); F.t = (0, 1)
F.R.uv.return_value = (0, 1, 0, 1)
N.facades['cap9-telephonie'](F, 10.0, 17.8, 4.4)
m = [c.args for c in F.mur.call_args_list]
tri = 2 * (F.mur.call_count + F.verre.call_count + F.joue.call_count + F.plat.call_count) + 10 * F.bloc.call_count
px = lambda n: list(im[n][0].shape[1::-1])
print(json.dumps(dict(tri=tri, noms=[[*a[:4], px(a[5])] for a in m if a[5].endswith('-nom')], porte=[a[4] for a in m if a[5].endswith('-fond')],
                      collages=[[a[0], a[1], a[5]] for a in m if '-collage-' in a[5]], plaques=sum(q[0].shape[0] * q[0].shape[1] for q in im.values()))))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('le nom au-dessus de chaque vitrine, à l’endroit, non étiré et net', () => {
    const { noms } = lancer();
    expect(noms.length).toBe(2);
    for (const [a, b, z0, z1, px] of noms) tenir([a, b, z0, z1], px, { densite: 90, ecart: 0.03, entre: [10, 17.8] });
    expect(noms[0][1]).toBeLessThan(noms[1][0]);
  });
  it('porte en retrait entre deux vitrines tapissées différentes, triangles et plaques sous le plafond', () => {
    const { tri, porte, collages, plaques } = lancer();
    expect(porte).toEqual([-0.4]);
    expect(new Set(collages.map((c) => c[2])).size).toBe(2);
    expect(tri).toBeLessThanOrEqual(200);
    expect(plaques * 4 * 4 / 3).toBeLessThan(0.1 * 1048576);
  });
};
