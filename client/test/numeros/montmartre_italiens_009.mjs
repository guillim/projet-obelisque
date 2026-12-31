// T911 : les lettres du 9, boulevard des Italiens (« Banque » et « Villa Maasaï ») : chaque nom posé une fois, à l'endroit, non étiré, net ; la banque au-dessus
// de sa porte, le nom du restaurant sur le lambrequin, après la place de la figure de gauche ; chaque devanture tient sous 120 triangles.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mita9-banque'].__globals__
im = G['images'](); noms = ('mit009-plaque', 'mit009-nom')
poses, triangles = [], {}
for cle, l in (('mita9-banque', 8.4), ('mita9-restaurant', 5.4)):
    vu, n = [], [0]
    def compte(k): n[0] += k
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda nom, *a: vu.append(nom) or (0, 1, 0, 1)
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *x, l=l: (compte(2), poses.append((nom, a, b, z0, z1, l)) if nom in noms else None)
    F.joue.side_effect = F.plat.side_effect = F.pan.side_effect = lambda *a, **k: compte(2)
    F.bloc.side_effect = lambda s0, s1, d0, d1, z0, z1, c, faces='fgd', *x: compte(2 * len(faces))
    F.E.rel.side_effect = lambda P, *x: compte(len(P) - 2)
    F.E._verser.side_effect = lambda M, P, *x, l=l, **k: (compte(2), poses.append((vu[-1], P[0][0], P[1][0], P[0][2], P[2][2], l)) if vu[-1] in noms else None)
    N.facades[cle](F, 0.0, l, 3.73); triangles[cle] = n[0]
print(json.dumps([[[*p, list(im[p[0]][0].shape[:2])] for p in poses], triangles]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('noms entiers, non étirés, à leur place', () => {
    const [r] = lancer();
    expect(r.map((p) => p[0]).sort()).toEqual(['mit009-nom', 'mit009-plaque']);
    for (const [nom, a, b, z0, z1, L, [h, l]] of r) {
      // le lambrequin penche : sa hauteur vue est celle du pan ; la densité de la plaque de la banque est plus basse (lettres grasses et grandes)
      tenir([a, b, z0, z1], [l, h], { densite: nom === 'mit009-nom' ? 75 : 58, ecart: 0.15, entre: [0, L] });
    }
    const [, a, b] = r.find((p) => p[0] === 'mit009-nom');
    // le nom remplit le bandeau (0,5 à 4,9 m) après le premier cinquième
    expect(a).toBeGreaterThan(1.1); expect(b - a).toBeGreaterThan(3);
  });
  it('sous le plafond de triangles', () => {
    const [, t] = lancer();
    for (const n of Object.values(t)) expect(n).toBeLessThanOrEqual(120);
  });
};
