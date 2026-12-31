// T609 : le boulevard Malesherbes fini à ses deux portes (docs/lieux/malesherbes.md). Sur les vrais paquets : la vue lointaine du
// boulevard ne plante plus un tronc sur chacun de ses potelets, et celle de Saint-Augustin a ses platanes.
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/monde.mjs';

/** Triangles d'un maillage qui montent de moins de 0,5 m à plus de 4 m : [x, y] de leur pied (mètres du jeu). Un tronc de vue lointaine fait 5,6 m. */
const futs = m => { const p = m.att.position.a, r = [];
  for (let i = 0; i < m.idx.length; i += 3) { const s = [m.idx[i], m.idx[i + 1], m.idx[i + 2]], z = s.map(k => p[3 * k + 1]), b = s[z.indexOf(Math.min(...z))];
    if (Math.min(...z) < 0.5 && Math.max(...z) > 4) r.push([p[3 * b], -p[3 * b + 2]]); }
  return r; };
/** Poses [x, y] (mètres du jeu) d'un lot de copies. */
const poses = lot => Array.from({ length: lot.poses.length / 5 }, (_, k) => [lot.poses[5 * k], -lot.poses[5 * k + 2]]);
const pres = (L, [x, y], d) => L.some(([a, b]) => Math.hypot(a - x, b - y) < d);

describe('T609 : boulevard Malesherbes, vues lointaines des deux portes', () => {
  it('les potelets du boulevard ne sont pas des arbres : aucun tronc lointain à leur pied, un à chaque platane en vue', async () => {
    const { paquet: rue } = await charger('malesherbes'), { paquet: place } = await charger('madeleine');
    const potelets = poses(rue.inst.find(i => i.nom === 'i-potelet')), platanes = poses(rue.inst.find(i => i.nom === 'platanes'));
    // le lot existe (T706 : 158 copies, 538 avant que les files au pied des vitrines partent) : sans la règle, la vue lointaine comptait un tronc par potelet (5 424 triangles au lieu de moins de 1 000)
    expect(potelets.length).toBeGreaterThan(100);
    const loin = place.mailles.find(m => m.nom.endsWith('loin-malesherbes-volumes')), F = futs(loin);
    const seuls = potelets.filter(q => !pres(platanes, q, 1.5));
    expect(seuls.length).toBeGreaterThan(100);
    expect(seuls.filter(q => pres(F, q, 0.6)).length).toBe(0);
    // les troncs des platanes, eux, y sont toujours (ceux que la zone de l'annexe prend : plus de la moitié du boulevard)
    expect(platanes.filter(q => pres(F, q, 0.6)).length).toBeGreaterThan(platanes.length / 2);
  });

  it('Saint-Augustin : la vue lointaine du boulevard a ses houppiers et ses troncs, plats au-delà de 40 m', async () => {
    const { paquet: rue, cat: boulevard } = await charger('malesherbes'), { paquet, cat } = await charger('augustin');
    const feuilles = paquet.mailles.find(m => m.nom.endsWith('loin-malesherbes-feuilles')), volumes = paquet.mailles.find(m => m.nom.endsWith('loin-malesherbes-volumes'));
    expect(feuilles.idx.length / 3).toBeGreaterThan(50);
    const F = futs(volumes), platanes = poses(rue.inst.find(i => i.nom === 'platanes')), z = cat.annexes.find(a => a.voisin === 'malesherbes');
    expect(z).toBeTruthy();
    const vus = platanes.filter(q => pres(F, q, 0.6));
    expect(vus.length).toBeGreaterThan(20);
    // un tronc plat : deux triangles ; un prisme : huit. Au-delà de 40 m de la porte, pas plus de deux triangles hauts par platane
    const porte = [boulevard.x, boulevard.y], lointains = vus.filter(q => Math.hypot(q[0] - porte[0], q[1] - porte[1]) > 60);
    expect(lointains.length).toBeGreaterThan(10);
    for (const q of lointains) expect(F.filter(([a, b]) => Math.hypot(a - q[0], b - q[1]) < 0.6).length).toBe(2);
  });
});
