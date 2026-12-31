// T881 : le 24, boulevard des Italiens : aucune plaque écrite (le néon est en tubes, sans panneau derrière), le néon au-dessus du store et dans la boutique, cinq rampes sans recouvrement, moins de 200 triangles.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['ita24-bar'].__globals__
im = G['images']()
F = MagicMock(); F.t, F.n, F.jour = (0, 1), (1, 0), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); F.q.side_effect = lambda s, d, z: (s, d, z); poses = []
F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: poses.append(nom)
N.facades['ita24-bar'](F, 0.0, 9.6, 3.73)
tri = 2 * (F.mur.call_count + F.pan.call_count + F.plat.call_count + F.verre.call_count + F.E.rel.call_count + F.E._verser.call_count) + 10 * F.bloc.call_count
tubes = [p for c in F.E.rel.call_args_list if tuple(c.args[2]) == G['TUBE'] for p in c.args[0]]
neon = [min(p[0] for p in tubes), max(p[0] for p in tubes), min(p[2] for p in tubes), max(p[2] for p in tubes)]
rampes = sorted([c.args[0], c.args[1]] for c in F.mur.call_args_list if c.args[5] == 'italiens024-lampe')
print(json.dumps([tri, poses, neon, rampes]))
`;

export const essais = ({ it, expect, lancer }) => {
  it('néon en tubes sans panneau, cinq rampes, triangles sous le plafond', () => {
    const [tri, poses, [a, b, z0, z1], rampes] = lancer();
    expect(tri).toBeLessThanOrEqual(200);
    expect(poses.filter((n) => /neon|gauche|nom|droite/.test(n))).toHaveLength(0);
    expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(9.6);
    expect(b - a).toBeGreaterThan(3); expect(z0).toBeGreaterThan(3.55); expect(z1).toBeLessThan(4.9);
    expect(rampes).toHaveLength(5);
    for (let i = 1; i < 5; i++) expect(rampes[i][0]).toBeGreaterThanOrEqual(rampes[i - 1][1]);
  });
};
