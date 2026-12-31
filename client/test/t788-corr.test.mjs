// T788, corrections de relecture : la caméra ne passe plus derrière les grilles du quai, le bassin de l'hôtel de Lassay a son relief.
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/monde.mjs';
import { dansBoite, suivi, TAGS_MUR, tenirCamera } from '../src/zones/camera-mur';
import { foot } from '../src/tuning';

let sim, paquet;
beforeAll(async () => { ({ paquet } = await charger('bourbon', true)); sim = paquet.sim; }, 60_000);

/** Où finit la caméra d'un joueur immobile en (x, y) qui regarde vers `cap` degrés. */
function camera(x, y, cap, solides = sim.solides) {
  const h = cap * Math.PI / 180, cx = Math.cos(h), cy = Math.sin(h), m = suivi(), cam = {}, tenir = () => {
    Object.assign(cam, { x: x - cx * foot.camDist, y: foot.camHeight, z: -(y - cy * foot.camDist) });
    return tenirCamera(m, solides, TAGS_MUR, sim.aire, sim.pietons === true, cam, { x: x + cx * 2, y: 1.5, z: -(y + cy * 2) }, x, y, cx, cy, 1 / 60);
  };
  let tenue; for (let i = 0; i < 120; i++) tenue = tenir();
  return { x: cam.x, y: -cam.z, tenue };
}

describe('caméra devant la grille du palais', () => {
  const GRILLE = -379.75;
  it('dos à la grille, elle reste du côté du joueur ; sans les solides de la grille elle passe derrière (témoin)', () => {
    const sans = sim.solides.filter(s => !TAGS_MUR.has(s.tag));
    for (const [x, y] of [[-0.1, -379], [-10, -379], [10, -378]]) {
      const c = camera(x, y, 90); expect(c.tenue).toBe(true); expect(c.y, `${x} ; ${y}`).toBeGreaterThan(GRILLE + 0.42);
      expect(sim.solides.some(s => TAGS_MUR.has(s.tag) && dansBoite(s, c.x, c.y))).toBe(false);
      expect(camera(x, y, 90, sans).y).toBeLessThan(GRILLE);
    }
  });
  it('au large de la grille, rien ne bouge', () => expect(camera(0, -368, 90).tenue).toBe(false));
});

it('le bassin a une margelle à 0,58 m, une eau à 0,40 m et un jet de plus de 3 m', () => {
  const hauts = nom => { const g = paquet.mailles.find(m => m.nom === nom).att.position.a, r = []; for (let i = 0; i < g.length; i += 3) if (Math.hypot(g[i] + 102.86, -g[i + 2] + 421.7) < 4.6) r.push(g[i + 1]); return r; };
  const pierre = hauts('bourbon-palais'), eau = hauts('bourbon-seine');
  expect(pierre.some(z => Math.abs(z - 0.58) < 0.02)).toBe(true); expect(Math.max(...pierre)).toBeGreaterThan(3); expect(Math.max(...pierre)).toBeLessThan(4);
  expect(eau.length).toBeGreaterThan(20); for (const z of eau) expect(z).toBeCloseTo(0.4, 1);
});
