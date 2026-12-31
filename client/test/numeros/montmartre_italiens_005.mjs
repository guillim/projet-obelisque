// T916 : les lettres du 5, boulevard des Italiens (l'entrée du passage et la baie voisine) : chaque texte posé une fois, à l'endroit, non étiré, net ; le nom du
// passage dans la moitié gauche, « les années 2000 » sur la baie de droite ; la devanture tient ses 120 triangles.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mita5-palissade'].__globals__
im = G['images'](); noms = ('mon005it-nom', 'mon005it-annees', 'mon005it-cinq')
poses, tri = [], [0]
def plus(n): tri[0] += n
F = MagicMock()
def mur(a, b, z0, z1, d, nom, *x):
    plus(2)
    if nom in noms: poses.append([nom, a, b, z0, z1, d, list(im[nom][0].shape[:2])])
F.mur.side_effect = mur
F.joue.side_effect = lambda *a, **k: plus(2)
F.plat.side_effect = lambda *a, **k: plus(2)
F.bloc.side_effect = lambda *a, **k: plus(2 * len(a[7]))
N.facades['mita5-palissade'](F, 0.0, 13.6, 3.73)
print(json.dumps([poses, tri[0]]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('lettres entières, non étirées, à leur place, et 120 triangles au plus', () => {
    const [r, tri] = lancer();
    expect(r.map((p) => p[0]).sort()).toEqual(['mon005it-annees', 'mon005it-cinq', 'mon005it-nom']);
    for (const [nom, a, b, z0, z1, , [h, l]] of r) {
      tenir([a, b, z0, z1], [l, h], { densite: nom === 'mon005it-nom' ? 39 : 45, ecart: 0.06 });
      expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(13.6);
    }
    const de = (nom) => r.find((p) => p[0] === nom);
    expect(de('mon005it-nom')[2]).toBeLessThan(6.66);       // sur l'entrée du passage, à gauche
    expect(de('mon005it-nom')[5]).toBeGreaterThan(0.45);    // en avant de son auvent
    expect(de('mon005it-annees')[1]).toBeGreaterThan(7.22); // sur la baie
    expect(tri).toBeLessThanOrEqual(120);
  });
};
