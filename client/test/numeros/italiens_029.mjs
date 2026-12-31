// T878 : les noms du 29, boulevard des Italiens : posés une fois, dans leur boutique, non étirés, assez fins ; moins de 200 triangles par clef, rien qu'on traverse au genou.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['ita29-brasserie'].__globals__
im = G['images'](); out = []
for cle, w in (('ita29-brasserie', 12.8), ('ita29-restaurant', 13.0)):
    F = MagicMock(); F.n, F.t, F.jour = (1, 0), (0, 1), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []; bas = []
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: poses.append((nom, a, b, z0, z1, d))
    N.facades[cle](F, 0.0, w, 4.6)
    tri = 2 * (F.mur.call_count + F.plat.call_count + F.verre.call_count + F.E.rel.call_count + F.E._verser.call_count) + 10 * F.bloc.call_count
    noms = [(n, a, b, z0, z1, list(im[n][0].shape[:2])) for n, a, b, z0, z1, d in poses if n.split('-')[1] in ('nom', 'lambrequin', 'porche', 'bandeau', 'panneau', 'hauts')]
    out.append([cle, w, tri, noms, max([d for n, a, b, z0, z1, d in poses if z0 < 0.6] or [0])])
print(json.dumps(out))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('noms entiers, non étirés, et triangles sous le plafond', () => {
    const attendus = { 'ita29-brasserie': ['nom', 'lambrequin', 'porche'], 'ita29-restaurant': ['bandeau', 'panneau', 'hauts'] };
    for (const [cle, w, tri, noms, saillie] of lancer()) {
      expect(tri).toBeLessThanOrEqual(200);
      expect(saillie).toBeLessThanOrEqual(0.14); // la terrasse n'a pas de volume
      expect(noms.map((n) => n[0].split('-')[1]).sort()).toEqual([...attendus[cle]].sort());
      for (const [n, a, b, z0, z1, [h, l]] of noms) {
        tenir([a, b, z0, z1], [l, h], { densite: n.endsWith('lambrequin') ? 20 : 27, ecart: 0.1 });
        expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(w);
        if (n.endsWith('lambrequin')) expect(z1 - z0).toBeGreaterThanOrEqual(0.5); // les arches tiennent toute sa hauteur
        if (n.endsWith('-nom')) { expect((a + b) / 2 / w).toBeCloseTo(0.43, 1); expect((b - a) / w).toBeLessThan(0.29); }
      }
    }
  });
};
