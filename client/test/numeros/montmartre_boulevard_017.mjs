// T908 : les noms du 17, boulevard Montmartre (« Au P'tit Paname », « La Tabatière », « Ohayō ») : chaque nom posé une fois, dans sa devanture, à l'endroit,
// non étiré, net ; les deux lames en drapeau dessinées sur leurs deux faces ; Ohayō, la Tabatière et le Paname dans cet ordre, de gauche à droite.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mon17-restaurant'].__globals__
im = G['images'](); noms = ('mon017-pan', 'mon017-lamb', 'mon017-cave', 'mon017-ban')
poses, lames = [], []
for cle, l in (('mon17-japonais', 5.6), ('mon17-tabac', 4.0), ('mon17-restaurant', 8.2)):
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); vu = []; F.R.uv.side_effect = lambda n, *a: vu.append(n) or (0, 1, 0, 1)
    F.mur.side_effect = lambda a, b, z0, z1, d, nom, *x, l=l, cle=cle: poses.append((cle, nom, a, b, z0, z1, l)) if nom in noms else None
    N.facades[cle](F, 0.0, l, 3.98)
    lames += [(cle, n) for n in vu if n in ('mon017-tabac', 'mon017-lame')]
print(json.dumps([[[*p, list(im[p[1]][0].shape[:2])] for p in poses], lames]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('noms entiers, non étirés, à leur place', () => {
    const [r, lames] = lancer();
    expect(r.map((p) => p[1]).sort()).toEqual(['mon017-ban', 'mon017-cave', 'mon017-lamb', 'mon017-pan']);
    for (const [, , a, b, z0, z1, L, [h, l]] of r) {
      tenir([a, b, z0, z1], [l, h], { densite: 39, ecart: 0.16 });
      expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(L + 1e-9);
    }
    expect(lames).toEqual([['mon17-tabac', 'mon017-tabac'], ['mon17-japonais', 'mon017-lame']].sort((x, y) => (x[0] < y[0] ? -1 : 1)));
    const pan = r.find((p) => p[1] === 'mon017-pan');
    expect((pan[3] - pan[2]) / 8.2).toBeGreaterThan(0.45); expect((pan[3] - pan[2]) / 8.2).toBeLessThan(0.55);
  });
};
