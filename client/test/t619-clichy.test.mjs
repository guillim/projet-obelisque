// T619 : place de Clichy. Le monument Moncey fait 14 m (piédestal 7,6 m, groupe 6,4 m). Le marquage de l'anneau n'a pas d'essai (B920).
// Le premier jet (v1) notait le monument à 12 m ; ce fichier n'a pas été rejoué sur v1.
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

// le monument dans le repère du jeu (fiche : pièce `moncey` en (18,5 ; 430) du repère du lieu)
const CENTRE = [-457.7, 2006.7];

describe('place de Clichy (T619)', () => {
  it('le groupe de bronze part du dessus du piédestal (7,6 m) et monte à 14 m', async () => {
    const { paquet: P } = await charger('clichy');
    const m = P.mailles.find(e => /moncey/.test(e.nom)), c = P.inst.find(e => /moncey/.test(e.modele ?? e.niveaux?.[0]?.[0] ?? ''));
    expect(m, 'modèle du groupe').toBeTruthy(); expect(c, 'copie du groupe').toBeTruthy();
    // `bas` : le bord de la calotte de bronze (rayon de plus de 1,85 m), posé sur le piédestal ; son fond bombé descend dans la pierre
    const p = m.att.position.a, pivot = c.poses[1]; let bas = Infinity, haut = -Infinity;
    for (let i = 0; i < p.length; i += 3) { haut = Math.max(haut, p[i + 1]); if (Math.hypot(p[i], p[i + 2]) > 1.85) bas = Math.min(bas, p[i + 1]); }
    expect(Math.hypot(c.poses[0] - CENTRE[0], -c.poses[2] - CENTRE[1])).toBeLessThan(0.5);
    expect(bas + pivot).toBeGreaterThan(7.4); expect(bas + pivot).toBeLessThan(7.7);
    expect(haut + pivot).toBeGreaterThan(13.8); expect(haut + pivot).toBeLessThan(14.2);
  });
});
