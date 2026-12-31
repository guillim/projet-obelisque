// T903 : le 5, boulevard des Capucines : le nom au milieu à droite et les deux noms des vitrines, posés une fois, non étirés et nets ; moins de 200 triangles ;
// aucune publicité ni nom sur les vitrines.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['cap5-maison'].__globals__
im = G['images']()
F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []
F.mur.side_effect = lambda a, b, z0, z1, d, nom, u=(0, 1), v=(0, 1): poses.append((nom, a, b, z0, z1, u, v))
N.facades['cap5-maison'](F, 0.0, 7.6, 3.73)
tri = 2 * (F.mur.call_count + F.plat.call_count + F.verre.call_count + F.pan.call_count + F.joue.call_count + F.E.rel.call_count + F.E._verser.call_count) + 10 * F.bloc.call_count
noms = [(n, a, b, z0, z1, [(u[1] - u[0]) * im[n][0].shape[1], (v[1] - v[0]) * im[n][0].shape[0]]) for n, a, b, z0, z1, u, v in poses if n.split('-')[1] in ('nom', 'gauche', 'droite')]
print(json.dumps([tri, noms, [p[0] for p in poses if 'baie' in p[0]], [G['NOM'], G['GAUCHE'], G['DROITE']]]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('les trois noms une fois, non étirés et nets, les trois baies différentes, triangles sous le plafond', () => {
    const [tri, noms, baies, mots] = lancer();
    expect(tri).toBeLessThanOrEqual(200);
    expect(mots).toEqual(['VORWERC', 'thermomik', 'koboll']);
    expect(noms.map((n) => n[0])).toEqual(['capucines005-nom', 'capucines005-gauche', 'capucines005-droite']);
    expect(baies).toEqual(['capucines005-baie0', 'capucines005-baie1', 'capucines005-baie2']);
    for (const [, a, b, z0, z1, [l, h]] of noms) tenir([a, b, z0, z1], [l, h], { densite: 80, ecart: 0.04, entre: [0, 7.6] });
  });
};
