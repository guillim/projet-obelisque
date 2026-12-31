// T898 : le 38, boulevard des Italiens : les noms (trois baies d'habillement, fanion du musée, front noir), non étirés et nets ; au plus 200 triangles par clef ; une ligne
// par clef, aucune à cheval sur la maison qui change à y 146.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['ita38-musee'].__globals__
im = G['images'](); out = []
largeurs = {cle: q[2] for cle, (_, q) in N.lignes.items() if cle.startswith('ita38')}
places = {cle: (q[1] - q[2] / 2, q[1] + q[2] / 2) for cle, (_, q) in N.lignes.items() if cle.startswith('ita38')}
for cle, w in largeurs.items():
    F = MagicMock(); F.t, F.n, F.jour = (0, 1), (1, 0), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []; tris = [0]
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: (poses.append((nom, a, b, z0, z1)), tris.__setitem__(0, tris[0] + 2))
    F.E.rel.side_effect = lambda P, *a, **k: tris.__setitem__(0, tris[0] + len(P) - 2)
    F.E._verser.side_effect = lambda M, P, *a, **k: tris.__setitem__(0, tris[0] + len(P) - 2)
    N.facades[cle](F, 0.0, w, 3.58)
    noms = [(n, a, b, z0, z1, list(im[n][0].shape[:2])) for n, a, b, z0, z1 in poses if n.split('-')[1] in ('bogi', 'musee', 'calz')]
    out.append([cle, w, tris[0], noms, places[cle]])
print(json.dumps(out))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('les noms à leur place, les triangles sous le plafond, aucune baie à cheval sur deux maisons', () => {
    const attendus = { 'ita38-vetements': ['bogi', 'bogi', 'bogi'], 'ita38-musee': ['musee', 'calz'] };
    const vues = lancer();
    expect(vues.map((v) => v[0]).sort()).toEqual(Object.keys(attendus).sort());
    for (const [cle, w, tri, noms, [y0, y1]] of vues) {
      expect(tri).toBeLessThanOrEqual(200);
      expect(y1 <= 146 || y0 >= 146).toBe(true);
      expect(noms.map((n) => n[0].split('-')[1])).toEqual(attendus[cle]);
      for (const [, a, b, z0, z1, [h, l]] of noms) tenir([a, b, z0, z1], [l, h], { densite: 80, ecart: 0.04, entre: [0, w] });
    }
  });
};
