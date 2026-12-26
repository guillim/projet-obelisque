// T490 : le bas des Champs-Élysées (docs/lieux/champs.md) : on y entre et on y roule en voiture, jusqu'à la place Clemenceau et entre
// les deux palais ; silhouettes des palais ; le pont doré dans l'axe de l'avenue Winston-Churchill.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fermerZone, ouvrirZone, stepClosures } from '@shared/world';
import { DEFAULT_CAR, IDLE_INPUT, makeCar, stepCar } from '@shared/car';
import { CHAMPS_ZONE, PONT_OR } from '../src/lointain';
import { charger, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('champs'), k = preparer(cat, paquet), DT = 1 / 60;
/** Le plus haut sommet (m) des volumes de pierre à moins de `r` m d'un point du jeu. */
function sommet(x, y, r) {
  let h = 0;
  for (const m of paquet.mailles) if (m.nom.startsWith('champs-pierre')) { const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) if (Math.hypot(p[i] - x, -p[i + 2] - y) < r) h = Math.max(h, p[i + 1]); }
  return h;
}
/** Conduit de `x, y` vers des points de passage, au volant : rend le dernier point atteint et la plus grande vitesse. */
function conduire(x, y, cap, points) {
  const c = makeCar(x, y, cap); let i = 0, vmax = 0;
  for (let t = 0; t < 120 / DT && i < points.length; t++) {
    const [px, py] = points[i], d = Math.atan2(Math.sin(Math.atan2(py - c.y, px - c.x) - c.h), Math.cos(Math.atan2(py - c.y, px - c.x) - c.h)), v = Math.hypot(c.vx, c.vy); vmax = Math.max(vmax, v);
    stepCar(c, { ...IDLE_INPUT, handbrake: false, steer: Math.max(-1, Math.min(1, d * 2.5)), throttle: v < (Math.abs(d) > 0.3 ? 6 : 16) ? 1 : 0, brake: 0 }, DEFAULT_CAR, DT);
    if (Math.hypot(px - c.x, py - c.y) < 5) i++;
  }
  return { i, x: Math.round(c.x), y: Math.round(c.y), vmax };
}

describe('bas des Champs-Élysées', () => {
  beforeAll(() => { ouvrirZone({ nom: cat.nom, pietons: !!cat.pietons, ...paquet.sim }, cat.porte); for (let i = 0; i < 4 / DT; i++) stepClosures([], DT); });
  afterAll(() => fermerZone(cat.nom, cat.porte));
  it('en voiture : de la place à la place Clemenceau, puis entre les deux palais, et retour', () => {
    const aller = [[-125, -3], [-300, -5], [-500, -3], [-560, -4], [-573, -20], [-556, -62], [-526, -138]];
    const a = conduire(-90, -3.3, Math.PI, aller); expect(a, JSON.stringify(a)).toMatchObject({ i: aller.length }); expect(a.vmax).toBeGreaterThan(12);
    const retour = [[-300, 3], [-125, -2], [-92, -3]], b = conduire(-450, 3, 0, retour); expect(b, JSON.stringify(b)).toMatchObject({ i: retour.length });
  });
  it('à pied : les gazons, les allées et le pied des perrons sont atteints, pas l\'intérieur des palais', () => {
    const atteint = (x, y) => k.g[k.G.c(x, y)] === 2;
    for (const [x, y] of [[-300, 60], [-250, -60], [-520, -130], [-560, 20], [-480, -40]]) expect([x, y, atteint(x, y)]).toEqual([x, y, true]);
    for (const [x, y] of [[-440, -140], [-590, -150]]) expect([x, y, atteint(x, y)]).toEqual([x, y, false]);
  });
  it('silhouettes : dôme du Petit Palais vers 37 m, dôme de verre du Grand Palais vers 55 m', () => {
    expect(Math.abs(sommet(-468.5, -156.5, 6) - 37.2)).toBeLessThan(1); expect(Math.abs(sommet(-600.5, -205.9, 6) - 55.4)).toBeLessThan(1);
  });
  it('le pont à pylônes dorés est dans l\'axe de l\'avenue Winston-Churchill, entre les deux façades', () => {
    expect(PONT_OR).toBeGreaterThan(-520); expect(PONT_OR).toBeLessThan(-500); expect(CHAMPS_ZONE).toBe(-606);
  });
});
