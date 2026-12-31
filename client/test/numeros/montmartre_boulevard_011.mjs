// T919 : les lettres du 11, boulevard Montmartre (Bobo, « BUBBLE TEA », « BAR ») : chaque mot posé une fois, à l'endroit, non étiré, net ; « BOBO » au milieu,
// « BUBBLE TEA » à gauche et « BAR » à droite, devant le bandeau du store (4 cm : à 5 mm les lettres se mêlaient au bandeau, vu en jeu).
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mon11-the'].__globals__
im = G['images'](); noms = ('mon011-the', 'mon011-nom', 'mon011-bar')
poses, bandes = [], []
F = MagicMock(); F.t, F.jour = (0, 1), (1, 0)
def mur(a, b, z0, z1, d, nom, *x):
    if nom in noms: poses.append((nom, a, b, z0, z1, d, list(im[nom][0].shape[:2])))
    if nom == 'mon011-bande': bandes.append(d)
F.mur.side_effect = mur
N.facades['mon11-the'](F, 0.0, 5.0, 4.18)
print(json.dumps({'poses': poses, 'bandes': bandes}))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('lettres entières, non étirées, à leur place, devant le bandeau', () => {
    const { poses, bandes } = lancer();
    expect(poses.map((p) => p[0])).toEqual(['mon011-the', 'mon011-nom', 'mon011-bar']);
    for (const [, a, b, z0, z1, d, [h, l]] of poses) {
      tenir([a, b, z0, z1], [l, h], { densite: 78, ecart: 0.04, entre: [0, 5] });
      expect(d - bandes[0]).toBeGreaterThan(0.03);
    }
    const [the, nom, bar] = poses.map(([, a, b]) => (a + b) / 2);
    expect(Math.abs(nom - 2.45)).toBeLessThan(0.1);
    expect(the).toBeLessThan(1.5);
    expect(bar).toBeGreaterThan(3.5);
  });
};
