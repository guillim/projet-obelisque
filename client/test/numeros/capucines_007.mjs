// T904 : le 7, boulevard des Capucines : le nom lumineux posé une fois au-dessus de la porte, non étiré et net ; la porte en retrait ; les plafonds de la clef.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['cap7-telephonie'].__globals__
im = G['images']()
F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []
F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: poses.append((nom, a, b, z0, z1, d))
N.facades['cap7-telephonie'](F, 0.0, 6.2, 4.3)
tri = 2 * (F.mur.call_count + F.plat.call_count + F.joue.call_count + F.verre.call_count + F.E.rel.call_count + F.E._verser.call_count) + 6 * F.bloc.call_count
nom = [(a, b, z0, z1, list(im[n][0].shape[:2])) for n, a, b, z0, z1, d in poses if n == 'capucines007-nom']
porte = [(a, b, z0, d) for n, a, b, z0, z1, d in poses if n == 'capucines007-entree']
texels = sum(v[0].shape[0] * v[0].shape[1] for v in im.values())
print(json.dumps([tri, nom, porte, texels]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('un nom non étiré et net, la porte en retrait, triangles et textures sous les plafonds', () => {
    const [tri, nom, porte, texels] = lancer();
    expect(nom).toHaveLength(1);
    // la plaque est rognée de 4 % en haut et en bas (liseré de l'atlas)
    const [a, b, z0, z1, [h, l]] = nom[0];
    tenir([a, b, z0, z1], [l, h * 0.92], { densite: 80, ecart: 0.02, entre: [0, 6.2] });
    expect(porte).toHaveLength(1);
    expect(porte[0][2]).toBe(0);
    expect(porte[0][3]).toBeLessThanOrEqual(-0.3);
    expect(tri).toBeLessThanOrEqual(200);
    expect(texels * 4 * 4 / 3).toBeLessThanOrEqual(0.1 * 1048576);
  });
};
