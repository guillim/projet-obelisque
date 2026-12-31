// T902 : le 15, boulevard des Italiens : le nom au bandeau et les lignes blanches des retombants, à l'endroit, non étirés et nets ; 200 triangles au plus par clef.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['ita15-cafe'].__globals__
im = G['images'](); out = []
for cle, w in (('ita15-cafe', 10.4), ('ita15-cafe-b', 8.6)):
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, u=(0, 1), v=(0, 1): poses.append((nom, a, b, z0, z1, d, u))
    N.facades[cle](F, 0.0, w, 4.6)
    tri = 2 * (F.mur.call_count + F.plat.call_count + F.verre.call_count + F.joue.call_count + F.E.rel.call_count + F.E._verser.call_count) + 10 * F.bloc.call_count
    noms = [(n, a, b, z0, z1, d, list(u), list(im[n][0].shape[:2])) for n, a, b, z0, z1, d, u in poses if n[len('italiens015-'):] in ('nom', 'petit', 'bar', 'resto', 'num')]
    out.append([cle, w, tri, noms])
print(json.dumps(out))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('noms du bandeau et des retombants, triangles sous le plafond', () => {
    const attendus = { 'ita15-cafe': ['nom', 'resto', 'petit', 'bar'], 'ita15-cafe-b': ['nom', 'petit', 'bar'] };
    for (const [cle, w, tri, noms] of lancer()) {
      expect(tri).toBeLessThanOrEqual(200);
      expect(noms.map((n) => n[0].slice('italiens015-'.length))).toEqual(attendus[cle]);
      for (const [, a, b, z0, z1, d, u, [h, l]] of noms) {
        expect(u).toEqual([0, 1]);
        tenir([a, b, z0, z1], [l, h], { densite: 80, ecart: 0.03, entre: [0, w] });
      }
      // le nom doré au bandeau passe devant la pierre et le bandeau, les lignes blanches devant le retombant
      for (const [n, , , , , d] of noms) expect(d).toBeGreaterThan(n === 'italiens015-nom' ? 0.04 : 1.2);
    }
  });
};
