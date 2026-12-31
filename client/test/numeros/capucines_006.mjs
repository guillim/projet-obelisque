// T874 : le 6, boulevard des Capucines (`numeros/capucines_006.py`). Les noms tiennent dans leur boutique, à l’endroit, non étirés et nets ; le vêtement a ses six
// baies aux largeurs de la photo, ses deux portes ouvertes et sa propre pièce, close de tous côtés.
export const python = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.capucines_006 as N
N.BO = MagicMock()
N.BO.garnir.return_value = ('f', 's', 'm', ['p'])
N.BO.BOUTIQUES = {k: dict(bas=0.16, porte=0.5, rang='T', rang0=0) for k in N.FACADES}
N.BO.PROF = {'T': 0.6}
vus = []
N.peint = lambda F, Q, n, nom, u, v: vus.append([Q, list(n), nom])
im = N.images(); r = {}
for cle, H, s in ((N.NOCI, 3.98, (10.0, 23.6)), (N.MANG, 3.73, (40.0, 52.6))):
    F = MagicMock(); vus.clear(); F.t = (1.0, 0.0); F.n = F.jour = (0.0, 1.0); F.etaler.return_value = 0; N.FACADES[cle](F, *s, H)
    r[cle] = dict(s=s, H=H, murs=[[*c.args[:4], c.args[5], list(c.args[6:]), list(im[c.args[5]][0].shape[1::-1])] for c in F.mur.call_args_list],
                  porte=F.porte.call_args.args[:2] if F.porte.called else None, pieces=F.etaler.call_count, verres=[c.args[:2] for c in F.verre.call_args_list], joues=list(vus), loin=len(N.LOIN[cle]))
print(json.dumps(r))`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('chaque nom est entier sur sa boutique, à l’endroit, sans étirement, net', () => {
    const r = lancer();
    for (const [cle, plaque, fois] of [['cap6-parfumerie', 'cap006-nocibay', 1], ['cap6-parfumerie', 'cap006-institut', 1], ['cap6-vetements', 'cap006-mangue', 2]]) {
      const { s, murs } = r[cle], M = murs.filter(m => m[4] === plaque);
      expect(M.length).toBe(fois);
      M.forEach(([a, b, z0, z1, , uv, px], i) => {
        tenir([a, b, z0, z1], px, { densite: 39, ecart: 0.05, entre: s });
        if (i) expect(a).toBeGreaterThan(M[i - 1][1]);
        expect(uv).toEqual([]);                                   // toute la plaque, de gauche à droite
      });
    }
  });
  it('la porte du parfumeur est à droite ; le vêtement a six baies hautes et étroites, un nom au-dessus de chaque porte ouverte, un grand pan entre ses travées', () => {
    const r = lancer(), n = r['cap6-parfumerie'], m = r['cap6-vetements'];
    expect((n.porte[0] + n.porte[1]) / 2).toBeGreaterThan((n.s[0] + n.s[1]) / 2);
    expect([m.porte, m.pieces, n.verres.length]).toEqual([null, 0, 0]);
    const baies = m.murs.filter(q => q[4] === 'cap006-dedans'), portes = baies.filter(([a]) => !m.verres.some(v => Math.abs(v[0] - a) < 1e-6));
    expect([baies.length, portes.length]).toEqual([6, 2]);
    const noms = m.murs.filter(q => q[4] === 'cap006-mangue');
    portes.forEach(([a, b, z0, z1], i) => {
      expect(z0).toBe(0);
      expect((z1 - z0) / (b - a)).toBeGreaterThan(2);
      expect((noms[i][0] + noms[i][1]) / 2).toBeCloseTo((a + b) / 2, 5);
    });
    const pleins = baies.slice(1).map((q, i) => q[0] - baies[i][1]);
    expect(pleins.indexOf(Math.max(...pleins))).toBe(2);
    expect(pleins[2]).toBeGreaterThan(1.8 * pleins[1]);
  });
  it('les côtés de chaque baie regardent le milieu de la baie, du nu au fond : sans eux, on voyait la ville au travers', () => {
    const m = lancer()['cap6-vetements'], baies = m.murs.filter(q => q[4] === 'cap006-dedans');
    expect(m.joues.length).toBe(12);
    baies.forEach(([a, b], i) => [[a, 1], [b, -1]].forEach(([x, sens], k) => {
      const [Q, n] = m.joues[2 * i + k], d = Q.map(q => q[1]);
      expect(n[0]).toBe(sens);
      for (const q of Q) expect(q[0]).toBeCloseTo(x, 6);
      expect([Math.min(...d), Math.max(...d)]).toEqual([-0.6, 0.09]);
    }));
  });
};
