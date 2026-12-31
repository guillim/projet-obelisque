// T894 : le 32, boulevard des Italiens : hôtel (bandeau en pierre, marquise, deux drapeaux) et cinéma (nom en étage) ; noms non étirés, triangles sous 200.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['ita32-hotel'].__globals__
im = G['images'](); out = []
for cle, w in (('ita32-hotel', 6.4), ('ita32-cinema', 12.6)):
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: poses.append((nom, a, b, z0, z1))
    N.facades[cle](F, 0.0, w, 3.73)
    tri = 2 * (F.mur.call_count + F.plat.call_count + F.verre.call_count + F.E.rel.call_count + F.E._verser.call_count) + 10 * F.bloc.call_count
    noms = [(n, a, b, z0, z1, list(im[n][0].shape[:2])) for n, a, b, z0, z1 in poses if n.endswith(('-pierre-nom', '-marquise', '-ciname'))]
    drapeaux = sorted({c.args[0] for c in F.R.uv.call_args_list if c.args[0].endswith(('-vertical', '-london'))})
    out.append([cle, w, tri, noms, drapeaux])
print(json.dumps(out))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('chaque nom posé une fois, non étiré, dans sa boutique, les drapeaux à l’hôtel seul', () => {
    const attendus = { 'ita32-hotel': [['italiens032-marquise', 'italiens032-pierre-nom'], ['italiens032-london', 'italiens032-vertical']], 'ita32-cinema': [['italiens032-ciname'], []] };
    for (const [cle, w, tri, noms, drapeaux] of lancer()) {
      expect(tri).toBeLessThanOrEqual(200);
      expect(noms.map((n) => n[0]).sort()).toEqual(attendus[cle][0]);
      expect(drapeaux).toEqual(attendus[cle][1]);
      // 38 texels/m : l'atlas du lieu grandit peu (cible de 0,1 Mio par boutique), les lettres restent lisibles de la chaussée
      for (const [, a, b, z0, z1, [h, l]] of noms) tenir([a, b, z0, z1], [l, h], { densite: 38, ecart: 0.03, entre: [0, w] });
    }
  });
};
