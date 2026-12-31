// T937 : le 23, boulevard Montmartre (Le Phénix et la boutique de vêtements) : chaque nom posé dans sa devanture, à l'endroit, non étiré, net ;
// « LE PHENIX » à gauche de son bandeau, « FURSAK » au-dessus de la travée de droite ; par devanture au plus 120 triangles et 0,07 Mio de textures ; aucun chiffre de téléphone.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mon23-restaurant'].__globals__
im = G['images'](); noms = ('mon023-nom', 'mon023-traiteur', 'mon023-fursak')
poses, tri, mio = [], {}, {}
for cle, l in (('mon23-restaurant', 5.4), ('mon23-vetements', 12.8)):
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda n, *a: (0, 1, 0, 1)
    vues = set()
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *x, l=l: (vues.add(nom), poses.append((nom, a, b, z0, z1, l)) if nom in noms else None)
    N.facades[cle](F, 0.0, l, 4.18)
    n = 2 * (F.mur.call_count + F.pan.call_count + F.joue.call_count + F.plat.call_count)
    tri[cle] = n + sum(2 * len(c.args[7]) for c in F.bloc.call_args_list)
    mio[cle] = sum(im[v][0].shape[0] * im[v][0].shape[1] for v in vues) * 16 / 3 / 2 ** 20
print(json.dumps([[[*p, list(im[p[0]][0].shape[:2])] for p in poses], tri, mio]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('lettres entières, non étirées, à leur place', () => {
    const [r] = lancer();
    expect(r.map((p) => p[0]).sort()).toEqual(['mon023-fursak', 'mon023-nom', 'mon023-traiteur']);
    for (const [nom, a, b, z0, z1, L, [h, l]] of r) {
      tenir([a, b, z0, z1], [l, h], { densite: 38, ecart: 0.06 });
      expect(a, nom).toBeGreaterThanOrEqual(0); expect(b, nom).toBeLessThanOrEqual(L);
    }
    const milieu = (n) => { const [, a, b] = r.find((p) => p[0] === n); return (a + b) / 2; };
    expect(milieu('mon023-nom')).toBeLessThan(milieu('mon023-traiteur'));
    expect(milieu('mon023-fursak')).toBeGreaterThan(8.45);
  });
  it('au plus 120 triangles et 0,07 Mio par devanture', () => {
    const [, tri, mio] = lancer();
    for (const n of Object.values(tri)) expect(n).toBeLessThanOrEqual(120);
    for (const m of Object.values(mio)) expect(m).toBeLessThanOrEqual(0.07);
  });
};
