// T893 : le 27, boulevard des Italiens : les noms posés une fois, non étirés et nets ; moins de 200 triangles par clef ; la marque déformée.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['ita27-rapide'].__globals__
im = G['images'](); out = []
for cle, w in (('ita27-rapide', 12.6), ('ita27-restaurant', 5.6)):
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: poses.append((nom, a, b, z0, z1))
    N.facades[cle](F, 0.0, w, 3.73)
    tri = 2 * (F.mur.call_count + F.plat.call_count + F.verre.call_count + F.E._verser.call_count) + F.E.rel.call_count + 10 * F.bloc.call_count
    noms = [(n, a, b, z0, z1, list(im[n][0].shape[:2])) for n, a, b, z0, z1 in poses if n.split('-')[1] in ('nom', 'ligne', 'shinko')]
    out.append([cle, w, tri, noms, G['NOM']])
print(json.dumps(out))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('la petite ligne et le nom sur la marquise, « SHINKO » sur le store, triangles sous le plafond', () => {
    const attendus = { 'ita27-rapide': ['italiens027-ligne', 'italiens027-nom'], 'ita27-restaurant': ['italiens027-shinko'] };
    for (const [cle, w, tri, noms, nom] of lancer()) {
      expect(nom).toBe('Quik');
      expect(tri).toBeLessThanOrEqual(200);
      expect(noms.map((n) => n[0])).toEqual(attendus[cle]);
      for (const [, a, b, z0, z1, [h, l]] of noms) tenir([a, b, z0, z1], [l, h], { densite: 50, ecart: 0.02, entre: [0, w] });
    }
  });
};
