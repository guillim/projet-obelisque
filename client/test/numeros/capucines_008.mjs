// T861 : le 8, boulevard des Capucines (`numeros/capucines_008.py`). Les noms tiennent dans leur boutique, non étirés, nets et à l'endroit ; chaque devanture reste sous 200 triangles.
//
export const python = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.capucines_008 as N
images, r = N.images(), {}
for cle, l, H in (('cap8-magasin', 17.6, 4.18), ('cap8-vetements1', 7.4, 3.58), ('cap8-vetements2', 8.6, 3.58)):
    F = MagicMock(); F.R.uv.return_value = (0, 1, 0, 1); F.jour = (0, 1)
    N.FACADES[cle](F, 10.0, 10.0 + l, H)
    # triangles : un quadrilatère par pièce, six faces au plus pour un bloc
    tri = 2 * sum(len(f.call_args_list) for f in (F.mur, F.pan, F.plat, F.joue, F.verre, F.E._verser)) + 12 * len(F.bloc.call_args_list)
    r[cle] = dict(l=l, H=H, tri=tri, pans=[[*c.args[:4], c.args[5]] for c in F.mur.call_args_list], noms=[(*c.args[:4], c.args[5], images[c.args[5]][0].shape[1::-1]) for c in F.mur.call_args_list if len(c.args) == 6
                  if c.args[5].split('-')[1] in ('lancelot', 'paris', 'birma', 'lambrequin', 'zaza')])
print(json.dumps(r))`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('chaque nom tient dans sa boutique, à l’endroit, sans étirement et à 80 texels par mètre au moins', () => {
    const r = lancer();
    expect(Object.values(r).map((q) => q.noms.length)).toEqual([2, 4, 1]);
    for (const { l: large, H, noms } of Object.values(r)) {
      for (const [a, b, z0, z1, , px] of noms) {
        tenir([a, b, z0, z1], px, { densite: 80, ecart: 0.05, entre: [10, 10 + large] });
        expect(z0).toBeGreaterThan(1.7); expect(z1).toBeLessThan(H);
      }
    }
  });
  it('Birma : un nom de moins des trois quarts de sa glace, trois fois sur l’étage haut, et la redite sous le store de gauche ; Zaza : une plaque large comme la porte, au ras de son linteau', () => {
    const r = lancer(), birma = r['cap8-vetements1'], cle = (n) => n[4].split('-')[1];
    const glaces = birma.pans.filter((q) => cle(q) === 'glace'), grands = birma.noms.filter((q) => cle(q) === 'birma'), petit = birma.noms.find((q) => cle(q) === 'lambrequin');
    expect([glaces.length, grands.length]).toEqual([3, 3]);
    for (const [i, [a, b, z0, z1]] of glaces.entries()) {
      const [u, v, w0, w1] = grands[i];
      expect(u).toBeGreaterThan(a); expect(v).toBeLessThan(b); expect((v - u) / (b - a)).toBeLessThan(0.8); expect(w0).toBeGreaterThan(z0); expect(w1).toBeLessThan(z1); expect((w1 - w0) / (z1 - z0)).toBeLessThan(0.2);
      expect((z1 - z0) / z1).toBeGreaterThan(0.3);
    }
    expect(petit[1]).toBeLessThan(glaces[0][1]); expect(petit[3]).toBeLessThan(glaces[0][2]);
    const zaza = r['cap8-vetements2'].noms[0]; expect(zaza[1] - zaza[0]).toBeCloseTo(1.5, 5); expect(zaza[2]).toBeCloseTo(2, 5);
  });
  it('« PARIS 1876 » est centré sous « NC », comme sur la photo', () => {
    const [nom, paris] = ['lancelot', 'paris'].map((c) => lancer()['cap8-magasin'].noms.find((q) => q[4].endsWith(c)));
    // milieu de l'encre, mesuré sur les plaques : « NC » à 1,91 m du bord de la sienne, « PARIS 1876 » à 1,175 m
    expect(Math.abs(paris[0] + 1.175 - (nom[0] + 1.91))).toBeLessThan(0.03);
    expect(paris[1] - paris[0]).toBeCloseTo(2.3, 5); expect(paris[3]).toBeLessThan(nom[2]);
  });
  it('200 triangles au plus par devanture', () => {
    for (const { tri } of Object.values(lancer())) expect(tri).toBeLessThanOrEqual(200);
  });
};
