// T620 : rue d'Amsterdam, volumes et sol. Échoue sur `amsterdam` v2 (lieu piéton sans voiture garée, bornes de pierre, flanc de gare à croisées).
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

// repère du lieu (fiche) : origine (-127, 1228), y le long de la rue vers la place de Clichy (cap 114,3°), x vers le côté pair
const [OX, OY, CAP] = [-127, 1228, (114.3 - 90) * Math.PI / 180], c = Math.cos(CAP), s = Math.sin(CAP);
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s];
// rangs garés de la fiche : [côté, y0, y1]
const RANGS = [[-1, 45, 128], [-1, 150, 196], [1, 255, 295], [-1, 340, 370]], dansRang = (x, y, m) => RANGS.some(([k, a, b]) => k * x > 0 && y >= a - m && y <= b + m);

describe('T620 : rue d’Amsterdam, volumes et sol', () => {
  it('la rue est ouverte aux voitures, garées dans les rangs vus sur photos, le nez vers la gare', async () => {
    const { cat, paquet: P } = await charger('amsterdam'), G = P.vie.garees;
    expect(cat.pietons).toBeFalsy(); expect(G.length).toBeGreaterThanOrEqual(12);
    for (const [gx, gy, h] of G) {
      const [x, y] = lieu(gx, gy); expect(dansRang(x, y, 0.01), `garée hors rang (${x.toFixed(1)}, ${y.toFixed(1)})`).toBe(true);
      expect(Math.abs(x)).toBeGreaterThan(1.9); expect(Math.abs(x)).toBeLessThan(3.6);
      expect(Math.cos(h) * -cat.nx + Math.sin(h) * -cat.ny).toBeGreaterThan(0.999);
    }
  });
  it('des potelets de fonte bordent les trottoirs, aucun devant un rang garé', async () => {
    const { paquet: P } = await charger('amsterdam'), poses = P.inst.find(i => i.modele === 'potelet').poses, sol = JSON.stringify(P.sim.solides); let n = 0;
    for (let i = 0; i < poses.length; i += 5) { const [x, y] = lieu(poses[i], -poses[i + 2]); if (Math.abs(Math.abs(x) - 3.9) < 0.6 && dansRang(x, y, 1.5)) n++; }
    expect(poses.length / 5).toBeGreaterThan(100); expect(n).toBe(0);
    expect(sol.includes('zone-potelet')).toBe(true);
  });
  it('le flanc de la gare a ses hautes arcades vitrées : un fond à 40 cm derrière le mur, de l’allège à plus de 6,5 m', async () => {
    const { paquet: P } = await charger('amsterdam'); let n = 0, haut = 0, bas = 99;
    // le mur va de (-6,0 ; 31,2) à (-5,8 ; 133,4) ; le flanc de gare de y 31 à 122
    for (const m of P.mailles) {
      const v = m.att.position.a;
      for (let i = 0; i < v.length; i += 3) {
        const [x, y] = lieu(v[i], -v[i + 2]), d = -6.0 + 0.2 * (y - 31.2) / 102.2 - x;
        if (y > 33 && y < 120 && Math.abs(d - 0.4) < 0.04 && v[i + 1] > 1.0 && v[i + 1] < 7.9) { n++; haut = Math.max(haut, v[i + 1]); bas = Math.min(bas, v[i + 1]); }
      }
    }
    expect(n).toBeGreaterThan(150); expect(haut).toBeGreaterThan(6.5); expect(bas).toBeLessThan(1.3);
  });
});
