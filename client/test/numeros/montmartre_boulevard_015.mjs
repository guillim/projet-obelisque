// T935 : les noms du 15, boulevard Montmartre (« Banque », Mian Fan, « Subwai ») : chaque nom posé une fois, dans sa devanture, à l'endroit, non étiré, net ;
// les deux potences sur leurs deux faces ; de gauche à droite la banque, Mian Fan à droite sur sa banne, Subwai un peu à droite du milieu de son bandeau.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mon15-banque'].__globals__
im = G['images'](); noms = ('mon015-banque', 'mon015-banne', 'mon015-subwai')
poses, lames = [], []
for cle, l in (('mon15-banque', 8.4), ('mon15-restaurant', 6.2), ('mon15-rapide', 5.6)):
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); vu = []; F.R.uv.side_effect = lambda n, *a: vu.append(n) or (0, 1, 0, 1)
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *x, l=l, cle=cle: poses.append((cle, nom, a, b, z0, z1, l)) if nom in noms else None
    N.facades[cle](F, 0.0, l, 4.18)
    lames += [(cle, n) for n in vu if n in ('mon015-carre', 'mon015-lame')]
print(json.dumps([[[*p, list(im[p[1]][0].shape[:2])] for p in poses], lames]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('noms entiers, non étirés, à leur place', () => {
    const [r, lames] = lancer();
    expect(r.map((p) => p[1])).toEqual(['mon015-banque', 'mon015-banne', 'mon015-subwai']);
    for (const [, , a, b, z0, z1, L, [h, l]] of r) {
      tenir([a, b, z0, z1], [l, h], { densite: 33, ecart: 0.16 });
      expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(L + 1e-9);
    }
    expect(lames).toEqual([['mon15-banque', 'mon015-carre'], ['mon15-rapide', 'mon015-lame']]);
    const bandeau = r.find((p) => p[1] === 'mon015-subwai');
    expect((bandeau[2] + bandeau[3]) / 2 / 5.6).toBeGreaterThan(0.5);
  });
};
