// T88 : les couronnes des arbres d'alignement sont taillées autour des lampadaires (une couronne adulte, dessous à 4,5 m,
// avalait la lanterne d'un lampadaire de 5 m planté à son pied, à la grille des jardins).
import { describe, expect, it } from 'vitest';
import { EDGE_LAMPS, SCENERY_LAMPS } from '@shared/world';
import { TREES } from '../src/decor/arbres';

// rayon du profil de la couronne à la hauteur d'une lanterne, par unité d'échelle (4,3 m au plus large, à 6,2 m)
const RAYON = 4.5, MARGE = 0.9;
const paires = TREES.filter(t => t.sc >= 0.8).flatMap(t => [...EDGE_LAMPS, ...SCENERY_LAMPS].map(([x, y]) => ({ t, d: Math.hypot(x - t.x, y - t.y) })));

describe('arbres et lampadaires (T88)', () => {
  it('aucune couronne adulte ne recouvre un lampadaire planté à plus de 3,8 m de son tronc', () => {
    // 3,8 m : en deçà, la taille est bornée à 45 % de la largeur (0,9 + 0,45 × 4,5 × 1,43, la plus grande échelle tirée)
    const loin = paires.filter(p => p.d >= 3.8);
    expect(loin.length).toBeGreaterThan(1000);
    for (const { t, d } of loin) expect(RAYON * Math.max(t.sx, t.sz) + MARGE).toBeLessThanOrEqual(d + 1e-9);
  });
  it('la taille sert : des couronnes sont réduites, sans jamais passer sous 45 % de la largeur tirée', () => {
    // largeur tirée : 0,9 à 1,1 fois l'échelle ; une couronne réduite est sous 0,9
    const reduites = TREES.filter(t => t.sc >= 0.8 && Math.max(t.sx, t.sz) < 0.9 * t.sc - 1e-9);
    console.log(`couronnes taillées : ${reduites.length} sur ${TREES.length} ; lampadaires à moins de 3,8 m d'un tronc : ${paires.filter(p => p.d < 3.8).length}`);
    expect(reduites.length).toBeGreaterThan(0);
    for (const t of TREES) expect(Math.min(t.sx, t.sz)).toBeGreaterThanOrEqual(0.45 * 0.9 * t.sc - 1e-9);
  });
});
