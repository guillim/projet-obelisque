// T920 : le nom du 5, boulevard Montmartre (« Maisons du Ronde ») : posé une fois, sur la vitre de la baie du milieu, à l'endroit, non étiré, net ; la lame
// en potence ne porte aucun texte ; la porte d'immeuble du « 5 » reste hors de la clef.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mon5-maison'].__globals__
im = G['images']()
poses = []
F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda n, *a: (0, 1, 0, 1)
F.mur.side_effect = lambda a, b, z0, z1, d, nom, *x: poses.append((nom, a, b, z0, z1)) if nom == 'mon005-nom' else None
N.facades['mon5-maison'](F, 0.0, 9.0, 3.58)
print(json.dumps([[*p, list(im[p[0]][0].shape[:2])] for p in poses]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('nom entier, non étiré, au milieu de sa baie', () => {
    const r = lancer();
    expect(r.map((p) => p[0])).toEqual(['mon005-nom']);
    const [, a, b, z0, z1, [h, l]] = r[0];
    tenir([a, b, z0, z1], [l, h], { densite: 37, ecart: 0.05 });
    expect((a + b) / 2).toBeCloseTo(4.85, 1);
    expect(z1).toBeLessThan(3.58);
  });
};
