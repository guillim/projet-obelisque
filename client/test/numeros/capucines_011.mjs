// T863 : le 11, boulevard des Capucines (`numeros/capucines_011.py`). Le nom tient dans la boutique, à l'endroit et non étiré, la boutique derrière la glace
// reste celle de la devanture ordinaire.
export const python = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.capucines_011 as N
N.BO = MagicMock()                       # la pièce (fond, objets) vient du lieu : ici seul le bois compte
N.BO.garnir.return_value = ('f', 's', 'm', ['p'])
N.BO.BOUTIQUES = {N.CLE: dict(bas=0.6, porte=0.5, rang='T', rang0=0)}
N.BO.PROF = {'T': 0.6}
F = MagicMock(); F.etaler.return_value = 0; s = (60.0, 76.4)
N.FACADES[N.CLE](F, *s, 3.58)
im = N.images()
print(json.dumps(dict(s=s, murs=[[*c.args[:4], c.args[5], list(c.args[6:]), list(im[c.args[5]][0].shape[1::-1])] for c in F.mur.call_args_list],
                      porte=F.porte.call_args.args[:2], verres=[c.args[:4] for c in F.verre.call_args_list], pieces=F.etaler.call_count, salles=F.boite.call_count)))`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('trois travées au nom, dans la largeur, à l’endroit, sans étirement', () => {
    const { s, murs } = lancer();
    const travees = murs.filter(m => m[4] === 'cap011-travee');
    expect(travees.length).toBe(3);
    travees.forEach(([a, b, z0, z1, , uv, px], i) => {
      tenir([a, b, z0, z1], px, { densite: 39, ecart: 0.05, entre: s });
      expect(z1).toBeLessThan(3.58);
      if (i) expect(a).toBeGreaterThan(travees[i - 1][1]);
      expect(uv).toEqual([]);                                    // toute la plaque, de gauche à droite
    });
  });
  it('la porte reste au milieu, deux glaces et leur salle de part et d’autre, comme la devanture ordinaire', () => {
    const { s, porte, verres, pieces, salles } = lancer();
    expect((porte[0] + porte[1]) / 2).toBeCloseTo((s[0] + s[1]) / 2, 1);
    expect([verres.length, salles, pieces]).toEqual([2, 2, 2]);
    expect(verres[0][1]).toBeLessThan(porte[0]); expect(verres[1][0]).toBeGreaterThan(porte[1]);
  });
};
