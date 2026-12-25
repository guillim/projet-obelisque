// T46 — sol vivant : les dalles teintées et les taches peintes ne touchent jamais la couronne de pavés en rangs droits autour des
// fontaines (rayon du bassin + 0,1 à + 4,9 m) ; elles se posent bien ailleurs sur les dallages.
import { describe, expect, it } from 'vitest';
import { OSM_FOUNTAINS } from '@shared/map-data';
import { DALLES_TEINTEES, tirerDalles, tirerTaches } from '../src/sol-vie';

const dans = (x0: number, y0: number, x1: number, y1: number) => OSM_FOUNTAINS.some(([fx, fy, fr]) => {
  const dx = Math.max(x0 - fx, 0, fx - x1), dy = Math.max(y0 - fy, 0, fy - y1), dmin = Math.hypot(dx, dy);
  const dmax = Math.hypot(Math.max(Math.abs(x0 - fx), Math.abs(x1 - fx)), Math.max(Math.abs(y0 - fy), Math.abs(y1 - fy)));
  return dmin < fr + 4.9 && dmax > fr + 0.1; });

describe('T46 sol vivant', () => {
  it('aucune dalle teintée sur la couronne de pavés des fontaines', () => {
    const d = tirerDalles();
    // T291 : 1 400 tirages (7 000 avant), un tiers en grappes de deux à quatre dalles
    expect(d.length).toBeGreaterThan(DALLES_TEINTEES * 0.85); expect(d.length).toBeLessThan(DALLES_TEINTEES * 2);
    expect(d.filter(([x, y]) => dans(x, y, x + 1.2, y + 0.6)).length).toBe(0);
    // des dalles teintées tout près, hors de la couronne : l'exclusion ne vide pas les abords
    expect(d.filter(([x, y]) => OSM_FOUNTAINS.some(([fx, fy, fr]) => Math.hypot(x + 0.6 - fx, y + 0.3 - fy) < fr + 9)).length).toBeGreaterThan(10);
  });
  it('aucune tache sur la couronne de pavés des fontaines', () => {
    const t = tirerTaches();
    expect(t.length).toBe(2600);
    // étendue d'une coulure : m gouttes espacées de 0,9 rayon, gouttes jusqu'à 115 % du rayon
    const bad = t.filter(([x, y, r, , , a, m]) => { const e = r * 1.15, ex = x + Math.cos(a) * m * r * 0.9, ey = y + Math.sin(a) * m * r * 0.9;
      return dans(Math.min(x, ex) - e, Math.min(y, ey) - e, Math.max(x, ex) + e, Math.max(y, ey) + e); });
    expect(bad.length).toBe(0);
  });
});
