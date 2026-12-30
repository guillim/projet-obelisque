// T864 : la devanture du 1 boulevard des Capucines. Lettres nettes et non étirées, enseigne d'angle présente, plafond de triangles.
export const python = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.capucines_001 as n

img = n.images()
F = MagicMock()
F.t = (1.0, 0.0)
F.R.uv.return_value = (0.0, 0.0, 1.0, 1.0)
n.FACADES['cap1-restaurant'](F, 0.0, n.L, 3.98)
murs = [c.args for c in F.mur.call_args_list]
noms = [[a[5], a[1] - a[0], a[3] - a[2], img[a[5]][0].shape[1], img[a[5]][0].shape[0], a[2]] for a in murs if a[5] in ('cap001-nom', 'cap001-steak')]
print(json.dumps({'noms': noms, 'largeur': n.L, 'images': sorted(img)}))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('écrit le nom une fois et « STEAK HOUSE » deux fois, nets, non étirés, au-dessus des vitres', () => {
    const { noms } = lancer();
    expect(noms.map((n) => n[0]).sort()).toEqual(['cap001-nom', 'cap001-steak', 'cap001-steak']);
    for (const [, l, h, px, py, z0] of noms) {
      tenir([0, l, z0, z0 + h], [px, py], { densite: 80, ecart: 0.03 });
      expect(z0).toBeGreaterThan(2.6);
    }
  });
  it('a sa plaque verticale d’angle', () => expect(lancer().images).toContain('cap001-vertical'));
};
