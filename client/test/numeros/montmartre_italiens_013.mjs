// T915 : la banque du 13, boulevard des Italiens : « BANQUE » posé une seule fois, au milieu du bandeau de la grande arche de droite, à l'endroit, non étiré et net ;
// les trois arches tiennent dans la boutique, la plus étroite au milieu.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mita13-banque'].__globals__
im = G['images']()
F = MagicMock(); F.t, F.jour = (0, 1), (1, 0)
poses = []
F.mur.side_effect = lambda a, b, z0, z1, d, nom, *x: poses.append((nom, a, b, z0, z1, d, bool(x) and x[0] != (0, 1))) if nom.startswith('italiens013-') else None
N.facades['mita13-banque'](F, 0.0, 11.0, 4.18)
clair = im['italiens013-nom'][0].mean(axis=2) > 150
ys, xs = clair.nonzero()
mot = [float(xs.max() - xs.min() + 1) / clair.shape[1], float(ys.max() - ys.min() + 1) / clair.shape[0]]
print(json.dumps([[*p, list(im[p[0]][0].shape[:2])] for p in poses] + [['mot', *mot]]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('« BANQUE » net, non étiré, au milieu de l\'arche de droite, devant son bandeau', () => {
    const r = lancer(), noms = r.filter((p) => p[0] === 'italiens013-nom' && !p[6]);
    expect(noms).toHaveLength(1);
    const [, a, b, z0, z1, d, , [h, l]] = noms[0];
    tenir([a, b, z0, z1], [l, h], { densite: 55, ecart: 0.05, entre: [6.5, 10.8] });
    expect((a + b) / 2).toBeCloseTo(8.62, 1);
    const fond = r.filter((p) => p[0] === 'italiens013-nom' && p[6] && p[1] < b && p[2] > a && p[3] < z1 && p[4] > z0);
    expect(fond.length).toBeGreaterThan(0);
    for (const p of fond) expect(p[5]).toBeLessThan(d);
  });
  it('le mot : petites capitales (un tiers du bandeau), larges (55 à 60 % de la baie)', () => {
    const r = lancer(), [, a, b, z0, z1] = r.find((p) => p[0] === 'italiens013-nom' && !p[6]), [, fl, fh] = r.find((p) => p[0] === 'mot');
    const baie = r.filter((p) => p[0] === 'italiens013-haut').sort((x, y) => y[1] - x[1])[0], bandeau = (320 - 243) / 600 * (4.18 - 0.02);
    const part = fl * (b - a) / (baie[2] - baie[1]), haut = fh * (z1 - z0) / bandeau;
    expect(part).toBeGreaterThan(0.54); expect(part).toBeLessThan(0.61);
    expect(haut).toBeGreaterThan(0.27); expect(haut).toBeLessThan(0.4);
  });
  it('trois arches dans la boutique, la plus étroite au milieu', () => {
    const r = lancer(), hauts = r.filter((p) => /-(haut|etroit)$/.test(p[0])).sort((x, y) => x[1] - y[1]);
    expect(hauts.map((p) => p[0].split('-')[1])).toEqual(['haut', 'etroit', 'haut']);
    for (const [, a, b] of hauts) { expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(11); }
    expect(hauts[1][2] - hauts[1][1]).toBeLessThan(0.5 * (hauts[0][2] - hauts[0][1]));
  });
};
