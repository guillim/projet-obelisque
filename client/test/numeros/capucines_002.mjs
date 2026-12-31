// T922 : le cinéma du 2 boulevard des Capucines. Nom altéré et linteaux nets, non étirés, lisibles de la rue ; marquise ; plafond de 200 triangles ; la marche qui borde l'aire.
export const python = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.capucines_002 as n

img = n.images()
F = MagicMock()
F.t = (1.0, 0.0)
n.FACADES['cap2-cinema'](F, 0.0, n.L, 3.98)
murs = [c.args for c in F.mur.call_args_list]
noms = [[a[5], a[1] - a[0], a[3] - a[2], img[a[5]][0].shape[1], img[a[5]][0].shape[0], a[2]] for a in murs if a[5] in ('cap002-nom', 'cap002-cinema', 'cap002-bar')]
quads = sum(len(getattr(F, f).call_args_list) for f in ('mur', 'pan', 'plat', 'joue', 'verre')) + sum(len(c.args[7]) for c in F.bloc.call_args_list)
saillie = max(c.args[3] for c in F.plat.call_args_list)
marche = [list(c.args[:6]) for c in F.bloc.call_args_list]
print(json.dumps({'noms': noms, 'triangles': 2 * quads, 'saillie': saillie, 'marche': marche, 'largeur': n.L}))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('écrit le nom, « CINÉMA » et « BAR » une fois chacun, nets, non étirés, au-dessus des portes', () => {
    const { noms, largeur } = lancer();
    expect(noms.map((n) => n[0]).sort()).toEqual(['cap002-bar', 'cap002-cinema', 'cap002-nom']);
    for (const [, l, h, px, py, z0] of noms) {
      tenir([0, l, z0, z0 + h], [px, py], { densite: 80, ecart: 0.03 });
      expect(z0).toBeGreaterThan(2.25);
      expect(l).toBeLessThan(largeur);
    }
  });
  it('a sa marquise, sa marche et tient sous 200 triangles', () => {
    const { triangles, saillie, marche } = lancer();
    expect(saillie).toBeGreaterThan(1);
    expect(marche).toContainEqual([0, 4.6, 0, 0.35, 0, 0.16]);
    expect(triangles).toBeLessThanOrEqual(200);
  });
};
