// T899 : le 34, boulevard des Italiens : le M jaune et le nom sur le store, non étirés et nets ; la borne et les deux stores ; moins de 200 triangles.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['ita34-rapide'].__globals__
im = G['images']()
F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []
F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: poses.append((nom, a, b, z0, z1))
N.facades['ita34-rapide'](F, 0.0, 6.6, 4.16)
tri = 2 * (F.mur.call_count + F.plat.call_count + F.verre.call_count + F.E.rel.call_count + F.E._verser.call_count) + 10 * F.bloc.call_count
noms = [(n, a, b, z0, z1, list(im[n][0].shape[:2])) for n, a, b, z0, z1 in poses if n in ('italiens034-nom', 'italiens034-tete')]
t = im['italiens034-tete'][0]; jaunes = int(((t[..., 0] > 180) & (t[..., 1] > 130) & (t[..., 2] < 100)).sum())
print(json.dumps([tri, noms, F.E._verser.call_count, jaunes]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('le nom sur la borne et sur le bandeau, non étiré, sans lettre isolée ni jaune (T940) ; deux stores ; triangles sous le plafond', () => {
    const [tri, noms, stores, jaunes] = lancer();
    expect(jaunes).toBe(0);
    expect(tri).toBeLessThanOrEqual(200);
    expect(stores).toBe(2);
    expect(noms.map((n) => n[0]).sort()).toEqual(['italiens034-nom', 'italiens034-tete']);
    for (const [n, a, b, z0, z1, [h, l]] of noms) {
      tenir([a, b, z0, z1], [l, h], { densite: 80, ecart: 0.02, entre: [0, 6.6] });
      if (n === 'italiens034-tete') expect(z1 - z0).toBeGreaterThanOrEqual(0.8);
    }
  });
};
