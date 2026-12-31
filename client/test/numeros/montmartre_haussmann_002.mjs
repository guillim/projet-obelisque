// T886 : le 2, boulevard Haussmann : le nom posé une fois, net et non étiré, sur son caisson rouge sans dépasser ; au plus 120 triangles et 0,07 Mio de textures.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mhau2-bazar'].__globals__
im = G['images'](); out = {'octets': sum(v[0].shape[0] * v[0].shape[1] * 4 for v in im.values())}
F = MagicMock(); poses = []
F.mur.side_effect = lambda a, b, z0, z1, d, nom, *_: poses.append((nom, a, b, z0, z1, d))
N.facades['mhau2-bazar'](F, 0.0, 12.6, 4.6)
out['tri'] = 2 * (F.mur.call_count + F.plat.call_count + F.verre.call_count + F.E.rel.call_count + F.E._verser.call_count) + 10 * F.bloc.call_count
out['nom'] = [[a, b, z0, z1, d, list(im[n][0].shape[:2])] for n, a, b, z0, z1, d in poses if n.endswith('-nom')]
out['caisson'] = [[a, b, z0, z1, d] for n, a, b, z0, z1, d in poses if n.endswith('-rouge')]
print(json.dumps(out))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('le nom une fois, devant son caisson rouge et dedans ; triangles et textures sous le plafond', () => {
    const r = lancer();
    expect(r.tri).toBeLessThanOrEqual(120);
    expect(r.octets).toBeLessThanOrEqual(0.07 * 2 ** 20);
    expect(r.nom.length).toBe(1); expect(r.caisson.length).toBe(1);
    const [a, b, z0, z1, d, [h, l]] = r.nom[0], [ca, cb, c0, c1, cd] = r.caisson[0];
    tenir([a, b, z0, z1], [l, h], { densite: 80, ecart: 0.02, entre: [0, 12.6] });
    expect(a).toBeGreaterThan(ca); expect(b).toBeLessThan(cb); expect(z0).toBeGreaterThan(c0); expect(z1).toBeLessThan(c1);
    expect(d).toBeGreaterThan(cd);
  });
};
