// T433 — la première minute : ce qu'on voit et ce qu'on peut faire depuis chaque place de départ, avec les voitures d'aujourd'hui et
// avec celles qu'annonce un serveur pas encore redéployé (CAR_SPAWNS_AVANT).
import { describe, expect, it } from 'vitest';
import { CAR_SPAWNS, CAR_SPAWNS_AVANT, MAX_PLAYERS, spawnPoint } from '@shared/proto';
import { addAmbient } from '@shared/ambiance';
import { makeCrowd } from '@shared/concert';
import { makeProps, STATICS, staticGap } from '@shared/world';
import { DEFAULT_WALKER } from '@shared/walker';
import { foot } from '../src/tuning';
import monde from '@shared/world.ts?raw';

const N = CAR_SPAWNS.length, PORTIERE = 3.8;   // m : portée de MONTER (jeu/pas.ts)
const props = makeProps(), places = Array.from({ length: MAX_PLAYERS }, (_, id) => spawnPoint(id));
const decor = (x: number, y: number) => Math.min(...STATICS.map(s => staticGap(s, x, y)), ...props.map(p => Math.hypot(p.x - x, p.y - y) - p.r));
/** Vide (m) entre (x, y) et une voiture au cap ±π/2 : 4,6 m sur 1,9 m. */
const caisse = (c: readonly number[], x: number, y: number) => Math.hypot(Math.max(0, Math.abs(x - c[0]) - 0.95), Math.max(0, Math.abs(y - c[1]) - 2.3));

describe('T433 : la première minute', () => {
  for (const [nom, voitures] of [['voitures à leurs places', CAR_SPAWNS], ['serveur pas encore redéployé', CAR_SPAWNS_AVANT]] as const) {
    it(`${nom} : de chacune des 48 places, 14 m libres droit devant`, () => {
      places.forEach(([x, y, h], id) => { for (let d = 0; d <= 14; d += 0.25) { const X = x + Math.cos(h) * d, Y = y + Math.sin(h) * d;
        expect(decor(X, Y), `place ${id} à ${d} m, décor`).toBeGreaterThan(0.6);
        for (const c of voitures) expect(caisse(c, X, Y), `place ${id} à ${d} m, voiture`).toBeGreaterThan(0.4); } });
    });
  }
  it('en marchant tout droit, la voiture de son groupe est à portée de MONTER en moins de 2,5 s', () => {
    for (let id = 0; id < N; id++) { const [x, y, h] = places[id], [cx, cy] = CAR_SPAWNS[id];
      let t = 0; while (t < 9 && Math.hypot(x + Math.cos(h) * DEFAULT_WALKER.speed * t - cx, y + Math.sin(h) * DEFAULT_WALKER.speed * t - cy) >= PORTIERE) t += 0.05;
      expect(t, `place ${id}`).toBeLessThan(2.5); expect(t, `place ${id}`).toBeGreaterThan(1); }
  });
  it('l\'obélisque est dans la première image de chaque place, à côté du joueur et non derrière lui', () => {
    places.forEach(([x, y, h], id) => {
      const ex = -(x - Math.cos(h) * foot.camDist), ey = -(y - Math.sin(h) * foot.camDist), f = ex * Math.cos(h) + ey * Math.sin(h), g = Math.abs(ey * Math.cos(h) - ex * Math.sin(h));
      expect(f, `place ${id}`).toBeGreaterThan(40);
      // 667 × 297, 60° de haut : le bord de l'image est à g/f = 1,297
      expect(g / f, `place ${id}`).toBeLessThan(1); expect(g / f, `place ${id}`).toBeGreaterThan(0.15); });
  });
  it('voiture, monoplace et moto ont 40 m libres devant elles, sans autre voiture sur leur ligne', () => {
    for (const i of [0, 6, 7]) { const [x, y, h] = CAR_SPAWNS[i]; expect(h).toBe(Math.PI / 2);
      for (let d = 0; d <= 42; d += 0.5) expect(decor(x, y + d), `voiture ${i} à ${d} m`).toBeGreaterThan(1.3);
      CAR_SPAWNS.forEach((c, j) => { if (j !== i && c[1] > y - 3 && c[1] < y + 45) expect(Math.abs(c[0] - x), `voitures ${i} et ${j}`).toBeGreaterThan(3); }); }
    // témoin : l'ancienne file, l'une derrière l'autre
    expect(CAR_SPAWNS_AVANT[6][0]).toBe(CAR_SPAWNS_AVANT[0][0]);
  });
  it('personne d\'arrêté devant la première voiture sur 90 m, ni sur les 14 premiers mètres de la première place', () => {
    const c = addAmbient(makeCrowd(), props), [vx, vy] = CAR_SPAWNS[0], [x, y, h] = places[0], ux = Math.cos(h), uy = Math.sin(h);
    for (let i = c.n0; i < c.n; i++) { if (c.amb.kind[i] === 1) continue;
      const px = c.hx[i], py = c.hy[i], d = (px - x) * ux + (py - y) * uy, cote = Math.abs((py - y) * ux - (px - x) * uy);
      expect(py > vy && py < vy + 90 && Math.abs(px - vx) < 1.3, `n° ${i} en ${px.toFixed(1)}, ${py.toFixed(1)}`).toBe(false);
      expect(d > -5 && d < 14 && cote < 1, `n° ${i}, devant le joueur`).toBe(false); }
  });
  it('le mobilier ne dépend pas des départs : les rangs des objets renversables passent sur le réseau', () => {
    expect(monde).not.toMatch(/\bspawnPoint\(|\bCAR_SPAWNS\b/);
  });
});
