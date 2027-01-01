// T1431 : collisions des corps et des rayons, parcours des bots de l'Assaut des Invalides.
import { describe, expect, it } from 'vitest';
import { DEPARTS } from '../../shared/assaut/carte';
import { type Corps, HAUT_ACCROUPI, HAUT_DEBOUT, RAYON, type Marche, bouger, chevauche, creerCorps, creerImpact, creerMonde, mondeAssaut, piloter, rayon, visible } from '../../shared/assaut/collision';
import { Navigation, creerChemin, navigation } from '../../shared/assaut/chemins';
import { POINTS } from '../../shared/assaut/points';
import { atan2 } from '../../shared/maths';
import type { Boite } from '../../shared/assaut/types';

const DT = 1 / 60;
const boite = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, fine = false): Boite => ({ x0, y0, z0, x1, y1, z1, matiere: 'bois', genre: 'caisse', fine });
const q = (p: Partial<Marche> = {}): Marche => ({ avant: 1, cote: 0, yaw: 0, saut: false, accroupi: false, marche: false, ...p });
function marcher(m: ReturnType<typeof creerMonde>, c: Corps, cmd: Marche, s: number) {
  for (let i = 0; i < s * 60; i++) piloter(m, c, cmd, DT);
}

describe('collisions de l\'Assaut', () => {
  it('le mur arrête, on glisse le long, rien ne traverse à grande vitesse', () => {
    const m = creerMonde([boite(3, -20, 0, 3.2, 20, 3)]);
    const c = creerCorps(0, 0);
    marcher(m, c, q({ yaw: 0.5 }), 2);
    expect(c.x).toBeCloseTo(3 - RAYON, 3);
    expect(c.y).toBeGreaterThan(3);
    const vite = creerCorps(0, 0);
    vite.vx = 200;
    bouger(m, vite, DT);
    expect(vite.x).toBeLessThanOrEqual(3 - RAYON + 1e-6);
    const libre = creerCorps(0, 0);
    marcher(creerMonde([]), libre, q(), 2);
    expect(libre.x).toBeGreaterThan(9);
  });

  it('monte une marche de 0,45 m, pas de 0,5 m', () => {
    for (const [h, passe] of [[0.45, true], [0.5, false]] as const) {
      const c = creerCorps(0, 0);
      marcher(creerMonde([boite(2, -2, 0, 8, 2, h)]), c, q(), 1);
      expect(c.x > 3).toBe(passe);
      expect(c.z).toBeCloseTo(passe ? h : 0, 3);
    }
  });

  it('une caisse de 1 m se gagne au saut accroupi seulement', () => {
    for (const accroupi of [false, true]) {
      const m = creerMonde([boite(1.6, -2, 0, 12, 2, 1)]), c = creerCorps(0, 0);
      marcher(m, c, q(), 0.15);
      for (let i = 0; i < 60; i++) piloter(m, c, q({ saut: i === 0, accroupi: accroupi && i > 6 }), DT);
      expect(c.z > 0.99).toBe(accroupi);
    }
  });

  it('plafond : le saut bute, et l\'on ne se relève pas sous 1,5 m', () => {
    const haut = creerMonde([boite(-2, -2, 2, 2, 2, 3)]), c = creerCorps(0, 0);
    let max = 0;
    for (let i = 0; i < 60; i++) { piloter(haut, c, q({ avant: 0, saut: i === 0 }), DT); max = Math.max(max, c.z + c.hauteur); }
    expect(max).toBeCloseTo(2, 3);
    const bas = creerMonde([boite(1, -2, 1.5, 6, 2, 3)]), d = creerCorps(0, 0);
    marcher(bas, d, q({ accroupi: true }), 1.2);
    expect(d.x).toBeGreaterThan(1.5);
    piloter(bas, d, q({ avant: 0 }), DT);
    expect(d.hauteur).toBe(HAUT_ACCROUPI);
    const e = creerCorps(-3, 0);
    marcher(bas, e, q(), 1.2);
    expect(e.x).toBeCloseTo(1 - RAYON, 3);
    expect(e.hauteur).toBe(HAUT_DEBOUT);
  });

  it('rayon : distance, normale, boîte mince traversée par les balles, pas par la vue', () => {
    const m = creerMonde([boite(5, -1, 0, 5.1, 1, 3, true), boite(9, -1, 0, 10, 1, 3)]), out = creerImpact();
    const o = { x: 0, y: 0, z: 1.6 }, est = { x: 1, y: 0, z: 0 };
    expect(rayon(m, o, est, 100, out)).toBeCloseTo(5, 6);
    expect([out.boite, out.nx, out.ny, out.nz]).toEqual([0, -1, 0, 0]);
    expect(rayon(m, o, est, 100, out, false)).toBeCloseTo(9, 6);
    expect(out.boite).toBe(1);
    expect(rayon(m, o, est, 4, out)).toBe(-1);
    expect(rayon(m, o, { x: 0, y: 0, z: -1 }, 10, out)).toBeCloseTo(1.6, 6);
    expect([out.boite, out.nz]).toEqual([-1, 1]);
    expect(visible(m, o, { x: 7, y: 0, z: 1.6 })).toBe(false);
    expect(visible(m, o, { x: 4, y: 0, z: 1.6 })).toBe(true);
  });
});

describe('parcours des bots de l\'Assaut', () => {
  const m = mondeAssaut(), nav = navigation();

  it('chaque point tactique est libre et se gagne à pied en suivant le chemin', () => {
    const ch = creerChemin();
    const departs = [...DEPARTS.attaque, ...DEPARTS.defense];
    POINTS.forEach((p, n) => {
      expect(chevauche(m, p.x, p.y, p.z, HAUT_DEBOUT), p.nom).toBe(false);
      const d = departs[n % departs.length], c = creerCorps(d.x, d.y);
      expect(nav.chemin(c, p, ch), p.nom).toBe(true);
      let i = 0;
      for (let pas = 0; pas < 60 * 45 && i < ch.n; pas++) {
        const dx = ch.pts[i * 3] - c.x, dy = ch.pts[i * 3 + 1] - c.y;
        if (dx * dx + dy * dy < 0.04) { i++; continue; }
        piloter(m, c, q({ yaw: atan2(dy, dx) }), DT);
      }
      expect(Math.sqrt((c.x - p.x) ** 2 + (c.y - p.y) ** 2), p.nom).toBeLessThan(0.8);
      expect(Math.abs(c.z - p.z), p.nom).toBeLessThan(0.1);
    });
  });

  it('même graphe, mêmes chemins, mêmes pas d\'une fois sur l\'autre', () => {
    const autre = new Navigation(creerMonde(m.boites));
    expect(autre.haut).toEqual(nav.haut);
    const a = creerChemin(), b = creerChemin(), de = { x: 0, y: -51, z: 0 }, vers = { x: -29.5, y: 55, z: 3 };
    expect(nav.chemin(de, vers, a) && autre.chemin(de, vers, b)).toBe(true);
    expect(a.pts).toEqual(b.pts);
    const jouer = () => {
      const c = creerCorps(0, -51);
      for (let i = 0; i < 900; i++) piloter(m, c, q({ yaw: 1.5 + (i % 200) / 100, saut: i % 90 === 0, accroupi: i % 250 > 200 }), DT);
      return [c.x, c.y, c.z];
    };
    expect(jouer()).toEqual(jouer());
  });

  it('coût d\'un pas (8 soldats), d\'un rayon et d\'un chemin', () => {
    const corps = [...DEPARTS.attaque.slice(0, 4), ...DEPARTS.defense.slice(0, 4)].map(d => creerCorps(d.x, d.y));
    const N = 3000, t0 = performance.now();
    for (let i = 0; i < N; i++) corps.forEach((c, k) => piloter(m, c, q({ yaw: k + i / 120 }), DT));
    const pas = (performance.now() - t0) * 1000 / N, o = { x: 0, y: 0, z: 1.65 }, dir = { x: 0, y: 0, z: 0 }, out = creerImpact(), t1 = performance.now();
    for (let i = 0; i < 20000; i++) { const a = i * 0.0137; dir.x = Math.cos(a); dir.y = Math.sin(a); rayon(m, o, dir, 120, out); }
    const tir = (performance.now() - t1) * 1000 / 20000, ch = creerChemin(), t2 = performance.now();
    for (let i = 0; i < 40; i++) nav.chemin({ x: 0, y: -51, z: 0 }, POINTS[i % POINTS.length], ch);
    const chemin = (performance.now() - t2) / 40;
    console.log(`pas de 8 corps ${pas.toFixed(1)} µs, rayon ${tir.toFixed(1)} µs, chemin ${chemin.toFixed(1)} ms`);
    expect(pas).toBeLessThan(2000);
  });
});
