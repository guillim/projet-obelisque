// T896 : le 25, boulevard des Italiens : les trois textes du retombant, une fois chacun, non étirés et nets, le nom plus haut que les deux autres ; moins de 200 triangles.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); im = N.facades['ita25-restaurant'].__globals__['images']()
F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []
F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: poses.append((nom, a, b, z0, z1, d))
N.facades['ita25-restaurant'](F, 0.0, 8.6, 4.6)
tri = 2 * (F.mur.call_count + F.plat.call_count + F.verre.call_count + F.E.rel.call_count + F.E._verser.call_count) + 10 * F.bloc.call_count
noms = [(n, a, b, z0, z1, d, list(im[n][0].shape[:2])) for n, a, b, z0, z1, d in poses if n.split('-')[1] in ('gauche', 'nom', 'droite')]
baies = [[a, b - a] for n, a, b, *_ in poses if n.split('-')[1] in ('orange', 'vive', 'blanche')]
print(json.dumps([tri, noms, baies]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('trois textes à même le retombant, le nom le plus haut, des ampoules toutes à des places différentes, sous le plafond de triangles', () => {
    const [tri, noms, baies] = lancer();
    expect(tri).toBeLessThanOrEqual(200);
    expect(baies.length).toBeGreaterThanOrEqual(15);
    expect(new Set(baies.map(([, l]) => l.toFixed(5))).size).toBeGreaterThan(baies.length - 3);
    expect(noms.map((n) => n[0])).toEqual(['italiens025-gauche', 'italiens025-nom', 'italiens025-droite']);
    for (const [, a, b, z0, z1, d, [h, l]] of noms) {
      tenir([a, b, z0, z1], [l, h], { densite: 80, ecart: 0.02, entre: [0, 8.6] });
      expect(d).toBeGreaterThan(1.3); // devant le retombant du store, qui avance sur le trottoir
    }
    expect(noms[1][4] - noms[1][3]).toBeGreaterThan(noms[0][4] - noms[0][3]);
  });
};
