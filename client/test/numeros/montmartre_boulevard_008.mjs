// T910 : les lettres du 6-8, boulevard Montmartre (« Café Ox ») : chaque nom posé une fois, à l'endroit, non étiré, net, dans la devanture ; aucun recouvrement
// avec la guirlande ; le nom à gauche, « THE AUSTRALIAN BAR » à droite ; au plus 150 triangles posés (le net au paquet reste sous le plafond) et le budget de texels d'une clef (18 000).
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mon8-bar'].__globals__
im = G['images'](); noms = ('mon008-nom', 'mon008-bar', 'mon008-auv', 'mon008-panneau')
poses, fanions, tris = [], [], [0]
F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda n, *a: (0, 1, 0, 1)
def mur(a, b, z0, z1, d, nom, *x):
    tris[0] += 2
    if nom in noms: poses.append((nom, a, b, z0, z1))
F.mur.side_effect = mur
def verser(M, P, *x, **k):
    tris[0] += len(P) - 2
    if len(P) == 3: fanions.append((min(p[0] for p in P), max(p[0] for p in P), min(p[2] for p in P), max(p[2] for p in P)))
F.E._verser.side_effect = verser
def plat(*a, **k): tris[0] += 2
def bloc(*a): tris[0] += 2 * len(a[-1])
def rel(*a): tris[0] += 1
F.plat.side_effect = F.joue.side_effect = plat; F.bloc.side_effect = bloc; F.E.rel.side_effect = rel
N.facades['mon8-bar'](F, 0.0, 13.0, 4.18)
print(json.dumps(dict(poses=[[*p, list(im[p[0]][0].shape[:2])] for p in poses], fanions=fanions, tris=tris[0], texels=sum(v[0].shape[0] * v[0].shape[1] for v in im.values()))))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('lettres entières, non étirées, à leur place, sans fanion dessus ; sobre', () => {
    const { poses, fanions, tris, texels } = lancer();
    expect(poses.map((p) => p[0]).sort()).toEqual(['mon008-auv', 'mon008-bar', 'mon008-nom', 'mon008-panneau']);
    for (const [nom, a, b, z0, z1, [h, l]] of poses) {
      tenir([a, b, z0, z1], [l, h], { densite: 35.8, ecart: 0.05, entre: [0, 13] });
      for (const [fa, fb, f0, f1] of fanions) if (nom === 'mon008-nom' || nom === 'mon008-bar') expect(Math.min(b, fb) - Math.max(a, fa) > 0 && Math.min(z1, f1) - Math.max(z0, f0) > 0).toBe(false);
    }
    const de = (nom) => poses.find((p) => p[0] === nom);
    expect(de('mon008-nom')[2]).toBeLessThan(de('mon008-bar')[1]);
    expect(fanions.length).toBeGreaterThanOrEqual(5);
    expect(tris).toBeLessThanOrEqual(150);   // l'ordinaire remplacée en comptait davantage : le paquet perd des triangles
    expect(texels).toBeLessThan(18000);
  });
};
