// T62b : la densité (T39) sans navigateur — pigeons, marcheurs d'ambiance, voitures garées ; remplace les contrôles de comportement
// de test/densite.mjs (liste dans PROGRESS.md, T62b).
// Même règle que le client : someoneNear (jeu/pnj.ts) donne les autres personnes, stepFlocks (shared/pigeons.ts) décide.
import { describe, expect, it } from 'vitest';
import { CALME, fleeBonus, makeFlocks, stepFlocks, type Flock, type Mover, type Near } from '@shared/pigeons';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { makeCrowd, specX, specY } from '@shared/concert';
import { makeProps, PARKED, PARKED_OFF, PARKED_R } from '@shared/world';
import { collideStatics, DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';

const DT = 1 / 60, LOIN = { x: -200, y: -200, vx: 0, vy: 0 };
const crowd = addAmbient(makeCrowd(), makeProps());
// personnes d'ambiance debout (les marcheurs vont au pas : rayon inchangé, comme dans someoneNear)
const debout: { x: number; y: number }[] = [];
for (let i = crowd.n0; i < crowd.n; i++) if (!crowd.amb.kind[i]) debout.push({ x: crowd.hx[i], y: crowd.hy[i] });
type Gens = { x: number; y: number; vx: number; vy: number }[];
const proches = (peds: Gens, foule = true): Near => (x, y, r, vite = false) =>
  peds.some(q => Math.hypot(q.x - x, q.y - y) < (vite ? r + fleeBonus(Math.hypot(q.vx, q.vy)) : r)) || (foule && debout.some(q => Math.hypot(q.x - x, q.y - y) < r));
const at = (f: Flock) => (f.at ? f.b : f.a);
const flying = (f: Flock, t: number) => t - f.t0 < 3.2 * 1.1 + 0.5;
/** Simule n pas à partir de t ; move(t) déplace qui bouge avant chaque pas. */
function run(fl: Flock[], t: number, n: number, foc: Mover, peds: Gens, cars: { st: Mover }[] = [], drive = false, move?: (t: number) => void, sons?: number[]): number {
  for (let k = 0; k < n; k++) { move?.(t); stepFlocks(fl, t, foc, cars, proches(peds), drive, sons ? d => sons.push(d) : null); t += DT; }
  return t;
}
function fresh(): { fl: Flock[]; t: number } { const { flocks } = makeFlocks(); return { fl: flocks, t: run(flocks, 0, 1, LOIN, []) }; }

describe('pigeons (T39), sans navigateur', () => {
  it('six volées ; une volée créée près d\'une personne debout change de place sans voler, aucune posée à moins de 4,7 m', () => {
    const { flocks } = makeFlocks();
    // le cas à coup sûr, quel que soit le tirage de la foule (T433) : quelqu'un debout à 3 m de la place de la troisième volée
    const la = at(flocks[2]); debout.push({ x: la[0] + 3, y: la[1] });
    const avant = flocks.map(f => Math.min(...debout.map(q => Math.hypot(q.x - at(f)[0], q.y - at(f)[1]))));
    run(flocks, 0, 1, LOIN, []);
    const apres = flocks.map(f => Math.min(...debout.map(q => Math.hypot(q.x - at(f)[0], q.y - at(f)[1]))));
    expect(flocks.length).toBe(6);
    debout.pop();
    expect(Math.min(...avant)).toBeLessThan(CALME);
    expect(Math.min(...apres)).toBeGreaterThanOrEqual(CALME);
    expect(flocks.every(f => !flying(f, 1 / 60))).toBe(true);
  });
  it('un promeneur à 8 m ne dérange pas ; à 2 m la volée part et se repose à plus de 4,7 m de toute personne debout', () => {
    const { fl, t: t0 } = fresh(), f = fl[1], [x, y] = at(f), ped = { x: x - 8, y, vx: 0, vy: 0 };
    let t = run(fl, t0, 12, LOIN, [ped]); expect(flying(f, t)).toBe(false);
    ped.x = x - 2; t = run(fl, t, 12, LOIN, [ped]); expect(flying(f, t)).toBe(true);
    t = run(fl, t, 300, LOIN, [ped]); expect(flying(f, t)).toBe(false);
    const p = at(f), min = Math.min(...[...debout, ped].map(q => Math.hypot(q.x - p[0], q.y - p[1])));
    expect(Math.hypot(p[0] - x, p[1] - y)).toBeGreaterThan(6); expect(min).toBeGreaterThanOrEqual(CALME);
  });
  it('l\'autre point d\'appui occupé par un promeneur : la volée part se poser à plus de 4,7 m de lui', () => {
    const { fl, t: t0 } = fresh(), f = fl[2], [x, y] = at(f), o = f.at ? f.a : f.b;
    const peds = [{ x: o[0], y: o[1], vx: 0, vy: 0 }, { x: x + 2, y, vx: 0, vy: 0 }];
    const t = run(fl, t0, 3, LOIN, peds); expect(flying(f, t)).toBe(true);
    expect(Math.hypot(at(f)[0] - o[0], at(f)[1] - o[1])).toBeGreaterThanOrEqual(CALME);
  });
  it('à 8 m : le joueur au pas ne dérange pas, en courant si ; de même un promeneur ; un bruit d\'ailes par envol', () => {
    const essai = (v: number, ped: boolean) => {
      const { fl, t: t0 } = fresh(), f = fl[3], [x, y] = at(f), sons: number[] = [], q = { x: x - 8, y, vx: v, vy: 0 };
      const t = run(fl, t0, 6, ped ? LOIN : q, ped ? [q] : [], [], false, undefined, sons);
      return { vol: flying(f, t), envols: fl.filter(g => flying(g, t)).length, sons: sons.length };
    };
    const pas = essai(1.4, false), course = essai(5.5, false), pedPas = essai(1.4, true), pedCourse = essai(5.5, true);
    expect([pas.vol, course.vol, pedPas.vol, pedCourse.vol]).toEqual([false, true, false, true]);
    expect(course.sons).toBe(course.envols); expect(pedCourse.sons).toBe(pedCourse.envols); expect(course.sons).toBeGreaterThan(0);
  });
  it('posés à 9 m du joueur, envolés à 2,5 m, reposés 5 s plus tard à plus de 8 m du point quitté et de 6,2 m du joueur', () => {
    const { fl, t: t0 } = fresh(), f = fl[0], [x, y] = at(f), me = { x: x - 9, y, vx: 0, vy: 0 };
    let t = run(fl, t0, 30, me, []); expect(flying(f, t)).toBe(false);
    me.x = x - 2.5; t = run(fl, t, 40, me, []); expect(flying(f, t)).toBe(true);
    t = run(fl, t, 300, me, []); expect(flying(f, t)).toBe(false);
    expect(Math.hypot(at(f)[0] - x, at(f)[1] - y)).toBeGreaterThan(8); expect(Math.hypot(at(f)[0] - me.x, at(f)[1] - me.y)).toBeGreaterThan(6.2);
  });
  it('au volant à 15 m : la volée reste si la voiture est arrêtée ou passe à 9 m au large à 12 m/s, et part si elle fonce droit sur elle', () => {
    const essai = (v: number, dy: number) => {
      const { fl, t: t0 } = fresh(), f = fl[5], [x, y] = at(f), car = { x: x - 15, y: y + dy, vx: v, vy: 0 };
      let vol = false, t = t0;
      for (let k = 0; k < 20; k++) { t = run(fl, t, 1, car, [], [], true); vol ||= flying(f, t); }
      return vol;
    };
    expect([essai(0, 0), essai(12, 9), essai(12, 0)]).toEqual([false, false, true]);
  });
});

describe('marcheurs d\'ambiance et voitures garées (T39), sans navigateur', () => {
  it('un marcheur avance de 2,3 m en 2 s ; une personne debout reste à sa place', () => {
    const c = addAmbient(makeCrowd(), makeProps());
    // le premier marcheur en route, à plus de 3 m du bout de son segment (à moins, il ralentit et fait demi-tour)
    const a = c.amb, w = Array.from({ length: c.n - c.n0 }, (_, k) => c.n0 + k).find(i => a.kind[i] && !a.st[i] && (a.dir[i] > 0 ? a.len[i] - a.s[i] : a.s[i]) > 3), d = Array.from({ length: c.n - c.n0 }, (_, k) => c.n0 + k).find(i => !c.amb.kind[i]);
    let x = specX(c, w!), y = specY(c, w!), path = 0; const dx0 = specX(c, d!), dy0 = specY(c, d!);
    for (let n = 0; n < 120; n++) { stepAmbient(c, DT); path += Math.hypot(specX(c, w!) - x, specY(c, w!) - y); x = specX(c, w!); y = specY(c, w!); }
    // T304 : chacun son allure
    expect(path).toBeGreaterThan(2 * a.v[w!] - 0.05); expect(path).toBeLessThan(2 * a.v[w!] + 0.05);
    expect(Math.hypot(specX(c, d!) - dx0, specY(c, d!) - dy0)).toBeLessThan(1e-6);
  });
  it('à pied contre une voiture garée : arrêté au flanc, de son côté (axe à ≥ 0,95 m + rayon du joueur), après 2,5 m de marche au moins', () => {
    let essais = 0;
    for (const c of PARKED) for (const sd of [1, -1]) {
      const nx = -Math.sin(c.h) * sd, ny = Math.cos(c.h) * sd, w = makeWalker(c.x + nx * 4.5, c.y + ny * 4.5, 0), x0 = w.x, y0 = w.y;
      collideStatics(w); if (Math.hypot(w.x - x0, w.y - y0) > 1e-3) continue;
      for (let n = 0; n < 480; n++) stepWalker(w, -nx, -ny, DEFAULT_WALKER, [], DT);
      const axe = (w.x - c.x) * nx + (w.y - c.y) * ny, long = Math.abs((w.x - c.x) * ny - (w.y - c.y) * nx);
      if (long > PARKED_OFF) continue;
      essais++; expect(Math.hypot(w.x - x0, w.y - y0)).toBeGreaterThanOrEqual(2.5); expect(axe).toBeGreaterThanOrEqual(PARKED_R + WALKER_R - 0.02);
    }
    expect(essais).toBeGreaterThanOrEqual(5);
  });
});
