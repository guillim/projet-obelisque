// T895 : la salle de jeux du 3, boulevard des Italiens : l'écran au nom et l'écusson posés une fois, à l'endroit, non étirés, nets, chacun dans sa baie ;
// le rez-de-chaussée en creux d'au moins 0,3 m.
export const python = `
import json
from unittest.mock import MagicMock
import numeros
N = numeros.charger('montmartre'); G = N.facades['mita3-jeux'].__globals__
im = G['images'](); poses, bas, vu = [], [], []
F = MagicMock(); F.t, F.jour = (0, 1), (1, 0); F.q.side_effect = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda n, *a: vu.append(n) or (0, 1, 0, 1)
def mur(a, b, z0, z1, d, nom, *x):
    if nom == 'mon003-ecran': poses.append((nom, a, b, z0, z1))
    if nom in ('mon003-portes', 'mon003-entree', 'mon003-vitres'): bas.append(d)
F.mur.side_effect = mur
F.E._verser.side_effect = lambda M, P, *x, **k: poses.append((vu[-1], min(p[0] for p in P), max(p[0] for p in P), min(p[2] for p in P), max(p[2] for p in P))) if vu[-1] == 'mon003-ecusson' else None
N.facades['mita3-jeux'](F, 0.0, 24.0, 3.73)
e = [p for p in poses if p[0] == 'mon003-ecusson']
poses = [p for p in poses if p[0] != 'mon003-ecusson'] + [('mon003-ecusson', min(p[1] for p in e), max(p[2] for p in e), min(p[3] for p in e), max(p[4] for p in e))]
print(json.dumps({'poses': [[*p, list(im[p[0]][0].shape[:2])] for p in poses], 'bas': bas}))
`;

export const essais = ({ it, expect, lancer, tenir }) => {
  it('le nom et l’écusson entiers, non étirés, dans leur baie', () => {
    const { poses, bas } = lancer();
    expect(poses.map((p) => p[0])).toEqual(['mon003-ecran', 'mon003-ecusson']);
    const baies = [[8.4, 15.7], [0.5, 7.8]];
    poses.forEach(([, a, b, z0, z1, [h, l]], i) => tenir([a, b, z0, z1], [l, h], { densite: 25, ecart: 0.12, entre: baies[i] }));
    expect(bas.length).toBe(3);
    for (const d of bas) expect(d).toBeLessThanOrEqual(-0.3);
  });
};
