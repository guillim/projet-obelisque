// T936 : les lettres du 18, boulevard Montmartre (Novettino, Starbocks, Indiano) : chaque mot à l'endroit, non étiré, net, dans la largeur de sa boutique ;
// le nom du café sur 64 % de sa façade ; aucun vrai nom de chaîne. Rendu du fichier du numéro seul, sans paquet.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mon18-cafe'].__globals__
im = G['images'](); noms = ('mon018-nov', 'mon018-novpetit', 'mon018-star', 'mon018-ind', 'mon018-cartouche')
poses = {}
for cle, l in (('mon18-rapide', 5.4), ('mon18-cafe', 6.6), ('mon18-indiano', 11.8)):
    F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda n, *a: (0, 1, 0, 1)
    N.facades[cle](F, 0.0, l, 3.6)
    poses[cle] = [[c.args[5], c.args[0], c.args[1], c.args[2], c.args[3], list(im[c.args[5]][0].shape[:2]), l] for c in F.mur.call_args_list if c.args[5] in noms]
print(json.dumps([poses, sorted(im)]))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('noms entiers, non étirés, dans leur boutique', () => {
    const [poses] = lancer();
    expect(Object.values(poses).map((p) => p.map((q) => q[0]))).toEqual([['mon018-nov', 'mon018-novpetit'], ['mon018-star'], ['mon018-ind', 'mon018-cartouche']]);
    for (const p of Object.values(poses)) for (const [, a, b, z0, z1, [h, l], large] of p) {
      tenir([a, b, z0, z1], [l, h], { densite: 35, ecart: 0.06 });
      expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(large); expect(z1).toBeLessThanOrEqual(3.6);
    }
    const [, a, b] = poses['mon18-cafe'][0];
    expect((b - a) / 6.6).toBeGreaterThan(0.6); expect((b - a) / 6.6).toBeLessThan(0.67);
  });
};
