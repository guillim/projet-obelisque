// T692 (première moitié) : la place Vendôme prête au raccord. Les îlots peints de la ville lointaine qui tiennent la place et ses deux rues se replient
// avec l'interrupteur `vendome-loin` (et lui seul : lieu fermé, la liste d'indices est celle d'avant) ; le lieu est à voitures : berlines sombres
// garées le long des bords, une sortie devant chacune, et un tour conduit par script dans les deux sens autour de la colonne et dans les deux rues.
import { beforeAll, expect, it } from 'vitest';
import fs from 'node:fs';
import * as THREE from 'three';
import { garer } from '@shared/comportements/vie-zones';
import { boxU, boxV, fermerZone, ouvrirZone, staticGap } from '@shared/world';
import { makeCar, stepCar } from '@shared/car';
import { car as REGLAGE } from '../src/tuning';
import { riveLoin, trianglesRive } from '../src/decor/rive-loin';
import { VENDOME_LOIN, trianglesVendome, vendomeLoin } from '../src/decor/vendome-loin';
import { charger } from './lieu/index.mjs';
import { place } from './lieu/monde.mjs';

const FICHE = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/vendome/fiche.json', import.meta.url), 'utf8')), ST = FICHE.paquet.style;
const [CX, CY, CAP] = ST.repere, A = (CAP - 90) * Math.PI / 180, ca = Math.cos(A), sa = Math.sin(A), DT = 1 / 60;
/** Du repère du lieu (x en travers, y le long de la rue de Castiglione) à celui du jeu. */
const jeu = (x, y) => [CX + x * ca - y * sa, CY + x * sa + y * ca];
let L, sim, garees;
/** Dans l'aire du lieu, à `m` mètres au moins de son bord. */
const dans = (x, y, m = 0) => sim.aire.some(b => Math.abs(boxU(b, x, y)) <= b.hw - m && Math.abs(boxV(b, x, y)) <= b.hh - m);
beforeAll(async () => { L = await charger('vendome'); sim = { ...L.paquet.sim, solides: [...L.paquet.sim.solides] }; garees = garer(sim, L.paquet.vie, L.cat); }, 60_000);

it('l\'interrupteur replie ses triangles et eux seuls, sans appel de dessin, à côté de celui de la rive gauche', () => {
  const [x, y] = [(VENDOME_LOIN.x[0] + VENDOME_LOIN.x[1]) / 2, (VENDOME_LOIN.y[0] + VENDOME_LOIN.y[1]) / 2];
  // trois triangles : dans le rectangle, à cheval sur son bord (il reste), sur la rive gauche
  const tri = (cx, cy) => [cx, 0, -cy, cx + 4, 0, -cy, cx, 8, -cy], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...tri(x, y), ...tri(VENDOME_LOIN.x[1] - 2, y), ...tri(500, -400)]), 3)); g.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  const scene = new THREE.Scene(), ville = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); ville.name = 'lointain-ville'; scene.add(ville); riveLoin(scene); vendomeLoin(scene);
  const v = scene.getObjectByName('vendome-loin'), r = scene.getObjectByName('rive-loin'), image = () => { ville.onBeforeRender(); return [...g.index.array]; };
  expect(Array.isArray(v.material)).toBe(true); expect(v.geometry.groups.length).toBe(0); expect(v.geometry.index.count).toBe(0);
  expect(image()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  v.visible = false; expect(image()).toEqual([0, 0, 0, 3, 4, 5, 6, 7, 8]);
  r.visible = false; expect(image()).toEqual([0, 0, 0, 3, 4, 5, 6, 6, 6]);
  v.visible = true; expect(image()).toEqual([0, 1, 2, 3, 4, 5, 6, 6, 6]);
  r.visible = true; v.userData.zc = 1; expect(image()).toEqual([0, 0, 0, 3, 4, 5, 6, 7, 8]);
});
it('lieu fermé, la ville lointaine est celle d\'avant ; ouvert, plus rien d\'elle ne tient dans l\'aire', () => {
  const ville = place().find(p => p.nom === 'lointain-ville').geo, a = ville.index.array, p = ville.attributes.position.array, T = new Set(trianglesVendome(ville));
  // quatre îlots de `fond` : chacun une boîte, sa mansarde et ses souches
  expect(T.size).toBeGreaterThan(40); expect(trianglesRive(ville).some(i => T.has(i))).toBe(false);
  let reste = 0, parti = 0;
  for (let i = 0; i < a.length; i += 3) {
    // un triangle touche l'aire si l'un de 28 points pris dessus y tombe (sommets, côtés et intérieur)
    let touche = false;
    for (let u = 0; u <= 6 && !touche; u++) for (let w = 0; u + w <= 6 && !touche; w++) { const k = [u / 6, w / 6, 1 - (u + w) / 6]; touche = dans(k[0] * p[a[i] * 3] + k[1] * p[a[i + 1] * 3] + k[2] * p[a[i + 2] * 3], -(k[0] * p[a[i] * 3 + 2] + k[1] * p[a[i + 1] * 3 + 2] + k[2] * p[a[i + 2] * 3 + 2])); }
    if (touche) T.has(i) ? parti++ : reste++;
  }
  expect(reste).toBe(0); expect(parti).toBeGreaterThan(8);
  expect(L.cat.remplace).toEqual(expect.arrayContaining(['vendome-loin', 'rivoli-loin']));
});
it('lieu à voitures : des berlines sombres le long des bords, de la rue au fond, une sortie devant chacune', () => {
  expect(L.cat.pietons).toBeFalsy(); expect(garees.length).toBeGreaterThanOrEqual(12);
  for (const g of garees) {
    const c = [(g.color >> 16) & 255, (g.color >> 8) & 255, g.color & 255]; expect(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]).toBeLessThan(90);
    // devant elle, à 3,2 et à 5 m de son milieu : l'aire continue, aucun solide du paquet à moins de 1 m, la voiture suivante à 0,5 m au moins
    for (const d of [3.2, 5.0]) { const x = g.x + Math.cos(g.h) * d, y = g.y + Math.sin(g.h) * d; expect(dans(x, y, 1)).toBe(true); for (const s of sim.solides) if (!g.ronds.includes(s)) expect(staticGap(s, x, y), `devant (${g.x.toFixed(1)}, ${g.y.toFixed(1)})`).toBeGreaterThan(s.tag === 'garee' ? 0.5 : 1.0); }
  }
  const [hx, hy] = jeu(-63, 249); expect(garees.filter(g => Math.hypot(g.x - hx, g.y - hy) < 60).length).toBeGreaterThanOrEqual(3);
});
/** Conduit une voiture de point en point (repère du lieu) ; rend '' ou l'endroit où elle n'avance plus. */
function conduire(depart, cap, points, vmax = 8) {
  const [x0, y0] = jeu(...depart), c = makeCar(x0, y0, Math.atan2(cap * ca, -cap * sa)); let pire = 0;
  for (const q of points) {
    const [x, y] = jeu(...q); let ax = c.x, ay = c.y;
    for (let i = 1; Math.hypot(x - c.x, y - c.y) > 3; i++) {
      let e = Math.atan2(y - c.y, x - c.x) - c.h; e = Math.atan2(Math.sin(e), Math.cos(e)); const v = Math.hypot(c.vx, c.vy);
      stepCar(c, { steer: Math.max(-1, Math.min(1, e * 2)), throttle: v < vmax ? 1 : 0, brake: v > vmax * 1.2 ? 0.5 : 0, handbrake: false }, REGLAGE, DT);
      if (i % 60 === 0) { if (Math.hypot(c.x - ax, c.y - ay) < 0.5 && ++pire > 3) return `arrêtée vers (${q[0]}, ${q[1]})`; ax = c.x; ay = c.y; }
      if (i > 60 * 90) return `perdue vers (${q[0]}, ${q[1]})`;
    }
  }
  return '';
}
const SUD = [[-1.2, 150], [-4.6, 178], [-4.6, 196]], EST = [[7.5, 208], [10.6, 225], [7.5, 246], [6.2, 258], [6.0, 270]], OUEST = [[-9, 208], [-12, 225], [-9, 246], [-5.5, 258], [-4.5, 272]], NORD = [[-2.5, 288], [-2.5, 312]];
it('un tour en voiture : les deux rues et les deux chaussées autour de la colonne, dans les deux sens', () => {
  ouvrirZone(sim, -1);
  try {
    const bas = [[-1.2, 30], ...SUD], retour = l => [...l].reverse();
    expect(conduire([-1.2, 6], 1, [...bas, ...EST, ...NORD])).toBe('');
    expect(conduire([-1.2, 6], 1, [...bas, ...OUEST, ...NORD])).toBe('');
    expect(conduire([-2.5, 313], -1, [[-2.5, 288], ...retour(OUEST), ...retour(SUD), [-1.2, 8]])).toBe('');
    expect(conduire([-2.5, 313], -1, [[-2.5, 288], ...retour(EST), ...retour(SUD), [-1.2, 8]])).toBe('');
    // témoin : tout droit dans l'axe, la colonne arrête
    expect(conduire([-1.2, 6], 1, [...bas, [-0.8, 240]])).toMatch(/arrêtée vers \(-0.8, 240\)/);
  } finally { fermerZone(sim.nom, -1); }
}, 120_000);
