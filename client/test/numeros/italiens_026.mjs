// T879 : le 26, boulevard des Italiens : le nom lumineux posé une fois, au café seul, non étiré et net ; moins de 200 triangles par clef ; la suite du restaurant sans nom.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('capucines'); G = N.facades['ita26-restaurant'].__globals__
im = G['images'](); out = []
for cle, w in (('ita26-restaurant', 4.3), ('ita26-cafe', 10.0)):
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.R.uv.return_value = (0, 1, 0, 1); poses = []
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: poses.append((nom, a, b, z0, z1))
    N.facades[cle](F, 0.0, w, 4.6)
    tri = 2 * (F.mur.call_count + F.plat.call_count + F.verre.call_count + F.E.rel.call_count + F.E._verser.call_count) + 10 * F.bloc.call_count
    noms = [(n, a, b, z0, z1, list(im[n][0].shape[:2])) for n, a, b, z0, z1 in poses if n.endswith('-nom')]
    fonds = sorted({c.args[5] for c in F.mur.call_args_list + F.plat.call_args_list if len(c.args) > 5 and isinstance(c.args[5], str)})
    coffres = [(a, b) for n, a, b, z0, z1 in poses if n == 'italiens028-angle']
    out.append([cle, w, tri, noms, fonds, coffres])
print(json.dumps(out))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('le nom entier au café, aucun sur la suite du restaurant, triangles sous le plafond', () => {
    const attendus = { 'ita26-restaurant': ['italiens026-nom'], 'ita26-cafe': [] };
    for (const [cle, w, tri, noms, fonds, coffres] of lancer()) {
      // T912 : le coffre d'angle est au coin de la rue des Italiens (bord ouest du café), pas 11 m plus loin
      expect(coffres.length).toBe(cle === 'ita26-cafe' ? 1 : 0);
      if (cle === 'ita26-cafe') expect(coffres[0][0]).toBeLessThanOrEqual(0.1);
      if (cle === 'ita26-restaurant') {
        // les globes remplacent les lampes jaunes en rectangles ; T940 : plus de lettres floues sur la pierre
        expect(fonds).toEqual(expect.arrayContaining(['italiens026-globe', 'italiens026-vif']));
        expect(fonds).not.toContain('italiens026-lueur');
        expect(fonds).not.toContain('italiens026-cartouche');
        const [, , , z0, z1] = noms[0]; expect(z1 - z0).toBeGreaterThanOrEqual(0.4);
      }
      expect(tri).toBeLessThanOrEqual(200);
      expect(noms.map((n) => n[0])).toEqual(attendus[cle]);
      for (const [, a, b, z0, z1, [h, l]] of noms) tenir([a, b, z0, z1], [l, h], { densite: 80, ecart: 0.02, entre: [0, w] });
    }
  });
};
