// T897 : le 23, boulevard des Italiens : chaque nom posé une fois, non étiré et net ; moins de 200 triangles par clef.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['ita23-bar'].__globals__
im = G['images'](); out = []
for cle, w in (('ita23-bar', 5.0), ('ita23-restaurant', 3.6)):
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: poses.append((nom, a, b, z0, z1))
    N.facades[cle](F, 0.0, w, 4.2)
    tri = 2 * (F.mur.call_count + F.plat.call_count + F.verre.call_count + F.E.rel.call_count + F.E._verser.call_count) + sum(2 * len(c.args[7] if len(c.args) > 7 else 'fgdhb') for c in F.bloc.call_args_list)
    noms = [(n, a, b, z0, z1, list(im[n][0].shape[:2])) for n, a, b, z0, z1 in poses if '-nom-' in n]
    out.append([cle, w, tri, noms])
print(json.dumps(out))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('les noms du bar et du restaurant, non étirés et nets, triangles sous le plafond', () => {
    const attendus = { 'ita23-bar': ['italiens023-nom-bar', 'italiens023-nom-lambrequin'], 'ita23-restaurant': ['italiens023-nom-nouilles', 'italiens023-nom-caisson'] };
    for (const [cle, w, tri, noms] of lancer()) {
      expect(tri).toBeLessThanOrEqual(200);
      expect(noms.map((n) => n[0])).toEqual(attendus[cle]);
      for (const [, a, b, z0, z1, [h, l]] of noms) tenir([a, b, z0, z1], [l, h], { densite: 79, ecart: 0.02, entre: [0, w] });
    }
  });
};
