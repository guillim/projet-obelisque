// T883 : les noms du 11, boulevard des Italiens : posés dans leur boutique, non étirés, assez fins ; à 120 triangles près par clef, sans rien qu'on traverse au genou.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mita11-cafe'].__globals__
im = G['images'](); out = []
for cle, w in (('mita11-cafe', 9.0), ('mita11-caviste', 4.4), ('mita11-boulangerie', 8.0)):
    F = MagicMock(); F.n, F.t, F.jour = (1, 0), (0, 1), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: poses.append((nom, a, b, z0, z1, d))
    N.facades[cle](F, 0.0, w, 3.73)
    tri = 2 * (F.mur.call_count + F.plat.call_count + F.verre.call_count + F.joue.call_count + F.E.rel.call_count + F.E._verser.call_count) + 10 * F.bloc.call_count
    noms = [(n, a, b, z0, z1, list(im[n][0].shape[:2])) for n, a, b, z0, z1, d in poses if n.split('-')[1] in ('nom', 'lambrequin', 'cartouche', 'bavette', 'jerome')]
    out.append([cle, w, tri, noms, max([d for n, a, b, z0, z1, d in poses if z0 < 0.6] or [0])])
print(json.dumps(out))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('noms entiers, non étirés, et triangles sous le plafond', () => {
    const attendus = { 'mita11-cafe': ['nom', 'lambrequin'], 'mita11-caviste': ['cartouche', 'bavette'], 'mita11-boulangerie': ['jerome'] };
    for (const [cle, w, tri, noms, saillie] of lancer()) {
      expect(tri).toBeLessThanOrEqual(120);
      expect(saillie).toBeLessThanOrEqual(0.35);
      expect(noms.map((n) => n[0].split('-')[1]).sort()).toEqual([...attendus[cle]].sort());
      for (const [n, a, b, z0, z1, [h, l]] of noms) {
        tenir([a, b, z0, z1], [l, h], { densite: n.endsWith('lambrequin') ? 29 : 32, ecart: 0.05 });
        expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(w);
        if (n.endsWith('-nom')) { expect((b - a) / w).toBeGreaterThan(0.38); expect((a + b) / 2 / w).toBeGreaterThan(0.45); expect((a + b) / 2 / w).toBeLessThan(0.65); }
        if (n.endsWith('jerome')) expect((a + b) / 2 / w).toBeGreaterThan(0.6);
      }
    }
  });
};
