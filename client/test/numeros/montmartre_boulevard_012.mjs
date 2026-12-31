// T909 : les lettres du 12, boulevard Montmartre (Le Café Zéphyr) : chaque mot posé une fois, à l'endroit, non étiré, net ; le nom sur le bandeau (45 % de sa
// largeur, un peu à gauche du milieu ; bandeau de 3,25 à 10,75 m sur les 11,6 m de la clef), puis un rond, « BILLARD », le nom, « BRASSERIE » et un rond dans cet ordre sur le lambrequin du store, sans se toucher.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mon12-cafe'].__globals__
im = G['images'](); noms = ('mon012-nom', 'mon012-lamb', 'mon012-billard', 'mon012-brasserie', 'mon012-medaillon')
poses = []
F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda n, *a: (0, 1, 0, 1)
F.mur.side_effect = lambda a, b, z0, z1, d, nom, *x: poses.append((nom, a, b, z0, z1, d)) if nom in noms else None
N.facades['mon12-cafe'](F, 0.0, 11.6, 4.2)
print(json.dumps([[*p, list(im[p[0]][0].shape[:2])] for p in poses]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('lettres entières, non étirées, à leur place', () => {
    const r = lancer();
    expect(r.map((p) => p[0]).sort()).toEqual(['mon012-billard', 'mon012-brasserie', 'mon012-lamb', 'mon012-medaillon', 'mon012-medaillon', 'mon012-nom']);
    for (const [, a, b, z0, z1, , [h, l]] of r) {
      tenir([a, b, z0, z1], [l, h], { densite: 31.5, ecart: 0.06 });
      expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(11.6);
    }
    const de = (nom) => r.find((p) => p[0] === nom);
    const [, a, b] = de('mon012-nom');
    expect((b - a) / 7.5).toBeGreaterThan(0.43); expect((b - a) / 7.5).toBeLessThan(0.47);
    expect(((a + b) / 2 - 3.25) / 7.5).toBeCloseTo(0.47, 2);
    const [bi, la, br] = ['mon012-billard', 'mon012-lamb', 'mon012-brasserie'].map(de);
    const [g, d] = r.filter((p) => p[0] === 'mon012-medaillon');
    const rang = [g, bi, la, br, d];
    for (let i = 1; i < rang.length; i++) expect(rang[i - 1][2]).toBeLessThan(rang[i][1]);
  });
};
