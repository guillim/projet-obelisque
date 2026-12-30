// T876 : les lettres du 26-28, boulevard des Italiens : posées une fois, dans leur boutique, non étirées, assez fines ; moins de 200 triangles par clef.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['ita28-restaurant'].__globals__
im = G['images'](); out = []
for cle, w in (('ita28-restaurant', 11.4), ('ita28-restaurant-b', 8.0)):
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: poses.append((nom, a, b, z0, z1))
    N.facades[cle](F, 0.0, w, 4.6)
    tri = 2 * (F.mur.call_count + F.plat.call_count + F.verre.call_count + F.E.rel.call_count + F.E._verser.call_count) + 10 * F.bloc.call_count
    noms = [(n, a, b, z0, z1, list(im[n][0].shape[:2])) for n, a, b, z0, z1 in poses if n.endswith(('-nom', '-angle', '-lambrequin'))]
    out.append([cle, w, tri, noms, F.E._verser.call_count])
print(json.dumps(out))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('lettres entières, non étirées, et triangles sous le plafond', () => {
    const r = lancer();
    const attendus = { 'ita28-restaurant': ['italiens028-pierre-nom'], 'ita28-restaurant-b': ['italiens028-lambrequin'] };
    for (const [cle, w, tri, noms] of r) {
      expect(tri).toBeLessThanOrEqual(200);
      expect(noms.map((n) => n[0]).sort()).toEqual([...attendus[cle]].sort());
      for (const [, a, b, z0, z1, [h, l]] of noms) {
        tenir([a, b, z0, z1], [l, h], { densite: 45, ecart: 0.1 });
        expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(w);
      }
    }
    expect(r[1][4]).toBe(3); // la signature, entre deux pans de toile
  });
};
