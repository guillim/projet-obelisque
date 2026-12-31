// T906 : les lettres du 20, boulevard Montmartre (« Chipotla » et « KFD ») : chaque nom posé dans sa devanture, à l'endroit, non étiré, net ; le nom de
// Chipotla au-dessus du store et sa plaque rouge à droite ; « KFD » sur la banne rouge puis, plus à droite, sur le noir ; chaque clef tient ses 120 triangles.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mon20-rapide1'].__globals__
im = G['images'](); noms = ('mon020-nom', 'mon020-plaque', 'mon020-kfd', 'mon020-kfd-noir')
poses, tris = [], {}
for cle, l in (('mon20-rapide1', 10.4), ('mon20-rapide2', 6.0)):
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); F.R.uv.return_value = (0, 1, 0, 1)
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *x, l=l: poses.append((nom, a, b, z0, z1, l)) if nom in noms else None
    N.facades[cle](F, 0.0, l, 4.18)
    # deux triangles par pan, joue ou plat ; un par face d'une joue de store ; deux par face d'un bloc
    tris[cle] = 2 * (len(F.mur.call_args_list) + len(F.joue.call_args_list) + len(F.plat.call_args_list) + len(F.E._verser.call_args_list)) + len(F.E.rel.call_args_list) + sum(2 * len(c.args[-1]) for c in F.bloc.call_args_list)
print(json.dumps([[[*p, list(im[p[0]][0].shape[:2])] for p in poses], tris]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('lettres entières, non étirées, à leur place', () => {
    const [r, tris] = lancer();
    expect(r.map((p) => p[0]).sort()).toEqual(['mon020-kfd', 'mon020-kfd-noir', 'mon020-nom', 'mon020-plaque']);
    for (const [, a, b, z0, z1, L, [h, l]] of r) {
      tenir([a, b, z0, z1], [l, h], { densite: 39, ecart: 0.04 });
      expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(L);
    }
    const p = Object.fromEntries(r.map(([n, a, b, z0, z1]) => [n, { a, b, z0, z1 }]));
    expect(p['mon020-nom'].z0).toBeGreaterThan(p['mon020-plaque'].z1);
    expect(p['mon020-plaque'].a).toBeGreaterThan(8);
    expect(p['mon020-kfd-noir'].a).toBeGreaterThan(p['mon020-kfd'].b);
    for (const n of Object.values(tris)) expect(n).toBeLessThanOrEqual(120);
  });
};
