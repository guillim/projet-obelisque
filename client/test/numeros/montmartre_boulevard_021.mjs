// T913 : les lettres du 21, boulevard Montmartre (Taqueria Nomás et la banque) : chaque nom posé dans sa devanture, à l'endroit, non étiré, net ;
// « TAQUERIA NOMÁS » sur son bandeau, « BANQUE » sur ses deux plaques ; au plus 120 triangles par devanture.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mon21-rapide'].__globals__
im = G['images'](); noms = ('mon021-nom', 'mon021-plaque')
poses, tri = [], {}
for cle, l in (('mon21-rapide', 6.0), ('mon21-banque', 9.0)):
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda n, *a: (0, 1, 0, 1)
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *x, l=l: poses.append((nom, a, b, z0, z1, l)) if nom in noms else None
    N.facades[cle](F, 0.0, l, 4.18)
    n = 2 * (F.mur.call_count + F.pan.call_count + F.joue.call_count + F.plat.call_count + F.E._verser.call_count)
    tri[cle] = n + sum(2 * len(c.args[7] if len(c.args) > 7 else 'fgd') for c in F.bloc.call_args_list)
print(json.dumps([[[*p, list(im[p[0]][0].shape[:2])] for p in poses], tri]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('lettres entières, non étirées, à leur place', () => {
    const [r] = lancer();
    expect(r.map((p) => p[0]).sort()).toEqual(['mon021-nom', 'mon021-plaque', 'mon021-plaque']);
    for (const [nom, a, b, z0, z1, L, [h, l]] of r) {
      tenir([a, b, z0, z1], [l, h], { densite: 25, ecart: 0.06 });
      expect(a, nom).toBeGreaterThanOrEqual(0); expect(b, nom).toBeLessThanOrEqual(L);
    }
    const [, a, b] = r.find((p) => p[0] === 'mon021-nom');
    expect(Math.abs((a + b) / 2 - 3.0)).toBeLessThan(0.1);
  });
  it('au plus 120 triangles par devanture', () => {
    const [, tri] = lancer();
    for (const n of Object.values(tri)) expect(n).toBeLessThanOrEqual(120);
  });
};
