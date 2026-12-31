// T875 : les deux devantures du 30 boulevard des Italiens. Noms nets et non étirés, au-dessus des vitres, rien de la marque, plafonds par devanture tenus.
export const python = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.italiens_030 as n

img = n.images()
r = {}
for cle, l in (('ita30-restaurant1', 9.4), ('ita30-restaurant2', 7.6)):
    F = MagicMock()
    F.t = (1.0, 0.0)
    F.n = (0.0, 1.0)
    F.R.uv.return_value = (0.0, 0.0, 1.0, 1.0)
    n.FACADES[cle](F, 0.0, l, 4.18)
    murs = [c.args for c in F.mur.call_args_list]
    noms = [[a[5], a[1] - a[0], a[3] - a[2], img[a[5]][0].shape[1], img[a[5]][0].shape[0], a[2]] for a in murs if a[5] in ('italiens030-shinko', 'italiens030-paradis')]
    tri = 2 * (len(murs) + F.verre.call_count + F.plat.call_count) + F.E._verser.call_count * 2 + F.E.rel.call_count
    utilisees = {a[5] for a in murs} | {c.args[0] for c in F.R.uv.call_args_list}
    r[cle] = {'noms': noms, 'tri': tri, 'octets': sum(img[u][0].shape[0] * img[u][0].shape[1] * 4 for u in utilisees)}
print(json.dumps({'cles': r, 'loin': sorted(n.LOIN), 'facades': sorted(n.FACADES)}))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('donne les deux façades et leurs vues lointaines', () => {
    const { loin, facades } = lancer();
    expect(facades).toEqual(['ita30-restaurant1', 'ita30-restaurant2']);
    expect(loin).toEqual(facades);
  });
  it('écrit chaque nom une fois, net, non étiré, au-dessus des vitres, dans le plafond', () => {
    for (const { noms, tri, octets } of Object.values(lancer().cles)) {
      expect(noms).toHaveLength(1);
      const [, l, h, px, py, z0] = noms[0];
      tenir([0, l, z0, z0 + h], [px, py], { densite: 79, ecart: 0.03 });
      expect(z0).toBeGreaterThan(2.6);
      expect(tri).toBeLessThanOrEqual(200);
      expect(octets).toBeLessThanOrEqual(0.1 * 1024 * 1024);
    }
  });
};
