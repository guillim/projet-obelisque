// T918 : les lettres du 13, boulevard Montmartre (rachat d'or et Bo & Mie) : chaque mot posé une fois, à l'endroit, non étiré, net, entier dans sa boutique ;
// « RACHAT D'OR » au milieu de son bandeau, le nom de Bo & Mie un peu à gauche du milieu entre ses deux tirets ; chaque potence porte son dessin sur ses deux
// faces. Plafond par clef : 120 triangles et 0,07 Mio de textures.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre')
G = N.facades['mon13-or'].__globals__
im = G['images']()
rendu = {}
for cle, l in (('mon13-or', 5.2), ('mon13-boulangerie', 9.2)):
    murs, faces, tri, plats = [], [], [0], []
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); vu = []
    F.R.uv.side_effect = lambda n, *a: vu.append(n) or (0, 1, 0, 1)
    def mur(a, b, z0, z1, d, nom, *x): tri[0] += 2; murs.append((nom, a, b, z0, z1, d))
    F.mur.side_effect = mur
    def compte(*a, **k): tri[0] += 2
    F.joue.side_effect = compte; F.plat.side_effect = compte; F.pan.side_effect = compte
    F.bloc.side_effect = lambda *a: tri.__setitem__(0, tri[0] + 2 * len(a[-1]))
    def verser(M, P, *x, **k): tri[0] += len(P) - 2; faces.append((vu[-1], P[1][0] - P[0][0], P[1][1] - P[0][1], P[2][2] - P[0][2]))
    F.E._verser.side_effect = verser
    N.facades[cle](F, 0.0, l, 4.2)
    noms = sorted({m[0] for m in murs} | {f[0] for f in faces})
    rendu[cle] = dict(tri=tri[0], texels=sum(im[n][0].shape[0] * im[n][0].shape[1] for n in noms if im[n][0].shape[1] > 20),
                      mots=[[*m, list(im[m[0]][0].shape[:2])] for m in murs if m[0] in ('mon013-or', 'mon013-bo')],
                      tirets=[m[1:3] for m in murs if m[0] == 'mon013-blanc' and m[3] > 2.5],
                      potences=[[*f, list(im[f[0]][0].shape[:2])] for f in faces])
print(json.dumps(rendu))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('lettres entières, non étirées, à leur place', () => {
    const r = lancer();
    for (const [cle, nom, L, densite] of [['mon13-or', 'mon013-or', 5.2, 45], ['mon13-boulangerie', 'mon013-bo', 9.2, 70]]) {
      expect(r[cle].mots.map((m) => m[0])).toEqual([nom]);
      const [, a, b, z0, z1, , [h, l]] = r[cle].mots[0];
      tenir([a, b, z0, z1], [l, h], { densite, ecart: 0.04, entre: [0, L] });
    }
    const [, a, b] = r['mon13-or'].mots[0];
    expect((a + b) / 2).toBeCloseTo(2.7, 1);
    expect((b - a) / 5.2).toBeGreaterThan(0.6);
    const [, c, d] = r['mon13-boulangerie'].mots[0];
    expect((c + d) / 2).toBeCloseTo(3.55, 1);
    const [g, dr] = r['mon13-boulangerie'].tirets;
    expect(g[1]).toBeLessThan(c);
    expect(dr[0]).toBeGreaterThan(d);
  });

  it('potences à l’endroit sur leurs deux faces', () => {
    const r = lancer();
    for (const [cle, nom] of [['mon13-or', 'mon013-potence'], ['mon13-boulangerie', 'mon013-carre']]) {
      expect(r[cle].potences.map((p) => p[0])).toEqual([nom, nom]);
      // le bas de la face court vers le mur d’un côté, vers la rue de l’autre (`drapeau`) : lu de gauche à droite des deux côtés
      expect(r[cle].potences.map((p) => Math.sign(p[2]))).toEqual([-1, 1]);
      for (const [, , dd, dz, [h, l]] of r[cle].potences) expect(Math.abs((l / Math.abs(dd)) / (h / dz) - 1)).toBeLessThan(0.08);
    }
  });

  it('dans le plafond', () => {
    for (const q of Object.values(lancer())) {
      expect(q.tri).toBeLessThanOrEqual(120);
      expect((q.texels * 4 * 4) / 3 / 2 ** 20).toBeLessThanOrEqual(0.07);
    }
  });
};
