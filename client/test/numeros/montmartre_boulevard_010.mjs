// T917 : les lettres du 10, boulevard Montmartre (« Kilo Chop », nom de jeu) : « VINTAGE » en arc au milieu de chaque vitrine, ses petites lignes dessous,
// « KILO CHOP » dans la baie du milieu de l'étage, « LONDON » en affichette ; à l'endroit, non étirés, nets.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mon10-vetements'].__globals__
im = G['images'](); noms = ('mon010-arc', 'mon010-sous', 'mon010-wear', 'mon010-nom', 'mon010-affiche')
poses = []
F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z)
F.mur.side_effect = lambda a, b, z0, z1, d, nom, *x: poses.append((nom, a, b, z0, z1)) if nom in noms else None
N.facades['mon10-vetements'](F, 0.0, 7.0, 3.98)
print(json.dumps([[*p, list(im[p[0]][0].shape[:2])] for p in poses]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('lettres entières, non étirées, à leur place', () => {
    const r = lancer();
    expect(r.map((p) => p[0]).sort()).toEqual(['mon010-affiche', 'mon010-arc', 'mon010-arc', 'mon010-nom', 'mon010-sous', 'mon010-wear']);
    for (const [nom, a, b, z0, z1, [h, l]] of r) {
      // l'affichette est une plaque tournée d'un quart de tour : ses texels aussi
      tenir([a, b, z0, z1], [l, h], { densite: { 'mon010-nom': 25.5, 'mon010-affiche': 33 }[nom] ?? 35.5, ecart: 0.08, entre: [0, 7] });
    }
    const milieux = (nom) => r.filter((p) => p[0] === nom).map(([, a, b]) => (a + b) / 2);
    const [g, d] = milieux('mon010-arc').sort((x, y) => x - y);
    expect(g).toBeCloseTo(1.11, 1); expect(d).toBeCloseTo(5.64, 1);
    expect(milieux('mon010-sous')[0]).toBeCloseTo(g, 1);
    expect(milieux('mon010-nom')[0]).toBeCloseTo(3.5, 1);
  });
};
