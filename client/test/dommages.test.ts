// Ce qui casse sur une voiture (shared/dommages.ts) : obstacles, batte, conduite abîmée.
import { describe, expect, it } from 'vitest';
import { aPlat, AV_D, AV_G, BATTE_POIDS, batte, BRAISE, bride, CAISSE_L, CAISSE_l, carrosserie, casse, casseDe, FIXE, FL_G, FL_D, faussee, heurte, LUNETTE, MOBILIER, PARE_BRISE, retro, tirage, tole, union, V_D, V_G, visible, vitre, VOITURE } from '@shared/dommages';
import { type Degats, estHS, IMPACTS_HS, suitDegats } from '@shared/explosion';
import { DEFAULT_CAR, F1_CAR, heurt, IDLE_INPUT, makeCar, stepCar } from '@shared/car';
import { F1_SLOT } from '@shared/proto';

const hasards = Array.from({ length: 200 }, (_, k) => k / 200);
const roues = (m: number) => [0, 1, 2, 3].filter(k => aPlat(m, k)).length + (faussee(m) ? 1 : 0);

describe('obstacles', () => {
  it('effleuré : de la tôle, rien qui gêne la conduite ; il en faut douze pour une épave', () => {
    for (const r of hasards) for (const g of [FIXE, MOBILIER]) { const m = casse(0, 1, 0, 5, g, r); expect(roues(m)).toBe(0); expect(tole(m, AV_G) + tole(m, AV_D)).toBeGreaterThan(0); }
    const d: Degats = new Map(); let k = 0; while (!estHS(d, 0)) { heurte(d, 0, 1, 0, 5, FIXE, k++); } expect(k).toBe(12);
  });
  it('à partir de 8 m/s contre un obstacle fixe : un pneu ou la direction, du côté touché ; trois font une épave', () => {
    let pneu = 0, dir = 0;
    for (const r of hasards) { const m = casse(0, 0.8, 0.6, 12, FIXE, r); expect(roues(m)).toBe(1); if (aPlat(m, 0)) pneu++; if (faussee(m) === 1) dir++; }
    expect(pneu + dir).toBe(200); expect(pneu).toBeGreaterThan(80); expect(dir).toBeGreaterThan(40);
    expect(aPlat(casse(0, -0.8, -0.6, 12, FIXE, 0.3), 3)).toBe(true);
    const d: Degats = new Map(); heurte(d, 0, 1, 0, 12, FIXE, 0); heurte(d, 0, 1, 0, 12, FIXE, 1); expect(estHS(d, 0)).toBe(false); expect(heurte(d, 0, 1, 0, 12, FIXE, 2)).toBe(true);
    const e: Degats = new Map(); expect(heurte(e, 0, 1, 0, 30, FIXE, 0)).toBe(true);
  });
  it('un objet couché n\'use qu\'un peu, même très vite, et crève parfois un pneu ; une autre voiture, jamais', () => {
    const d: Degats = new Map(); expect(heurte(d, 0, 1, 0, 34, MOBILIER, 0)).toBe(false); expect(d.get(0)!.n).toBe(0.5);
    const n = hasards.filter(r => roues(casse(0, 1, 0, 15, MOBILIER, r))).length; expect(n).toBeGreaterThan(60); expect(n).toBeLessThan(120);
    for (const r of hasards) expect(roues(casse(0, 1, 0, 25, VOITURE, r))).toBe(0);
  });
  it('un choc de flanc brise la vitre et arrache le rétroviseur de ce côté, pas de l\'autre', () => {
    const m = casse(0, 0.1, 1, 10, VOITURE, 0.5); expect([vitre(m, V_G), vitre(m, V_D), retro(m, 0), retro(m, 1), tole(m, FL_D)]).toEqual([2, 0, true, false, 0]); expect(tole(m, FL_G)).toBeGreaterThan(0);
  });
  // (la direction faussée, bits 26 et 27, n'a pas d'effet à elle : elle se sent au volant et se voit à la roue)
  it('rien ne se répare : chaque élément ne fait que s\'aggraver ; `union` et `casseDe` suivent élément par élément', () => {
    let m = 0; for (let k = 0; k < 400; k++) {
      const a = k * 2.4, n = casse(m, Math.cos(a), Math.sin(a), 3 + k % 25, k % 3, tirage(k % 7, m, k)); expect(union(m, n)).toBe(n); expect(casseDe(n, m).length).toBe(0); if ((n ^ m) & 0x3ffffff) expect(casseDe(m, n).length).toBeGreaterThan(0); m = n; if (k % 40 === 39) m = 0;
    }
    expect(tirage(3, 12, 8.4)).toBe(tirage(3, 12, 8.4));
  });
  it('stepCar donne le point et le sens du choc', () => {
    const s = makeCar(0, -20, Math.PI / 2); s.vf = s.vy = 15; let n = 0; while (!(s.hit > 0) && n++ < 400) stepCar(s, { ...IDLE_INPUT, throttle: 1 }, DEFAULT_CAR, 1 / 60);
    expect(s.hit).toBeGreaterThan(3); expect(Math.hypot(heurt.nx, heurt.ny)).toBeCloseTo(1); expect(Math.hypot(heurt.x - s.x, heurt.y - s.y)).toBeLessThan(3); expect(heurt.ny).toBeLessThan(0);
  });
});

describe('conduite d\'une voiture abîmée', () => {
  const roule = (m: number, n: number, c = DEFAULT_CAR) => { const o = { ...c }, t = bride(c, m, n, o); return { o, t }; };
  it('intacte : rien ne change ; crevée ou faussée : plus lente, elle tire du bon côté, et roule toujours', () => {
    for (const c of [DEFAULT_CAR, F1_CAR]) {
      expect(roule(0, 0, c)).toEqual({ o: c, t: 0 });
      const g = roule(1 << 22, 1, c), d = roule(1 << 23, 1, c), tout = roule((0b1111 << 22) | (1 << 26), 2, c); expect(g.t).toBeGreaterThan(0); expect(d.t).toBe(-g.t); expect(g.o.maxSpeed).toBeLessThan(c.maxSpeed);
      expect(tout.o.maxSpeed).toBeGreaterThan(c.maxSpeed * 0.4); expect(tout.o.accel).toBeGreaterThan(c.accel * 0.4); expect(Math.abs(tout.t)).toBeLessThan(0.6);   // le conducteur peut toujours corriger au volant
    }
  });
});

describe('batte', () => {
  it('vingt-quatre coups pour une voiture intacte, d\'où qu\'on frappe ; elle s\'abîme peu à peu', () => {
    expect(Math.ceil(IMPACTS_HS / BATTE_POIDS)).toBe(24);
    for (const [x, y] of [[0, 0.92], [0, -0.92], [2.15, 0.3], [-2.15, -0.3], [1, 0.92], [-1.8, 0.92], [2.15, 0]]) for (const i of [0, F1_SLOT]) {
      const d: Degats = new Map(); let n = 0, m = 0, hs = false, calme = 0; while (!hs) { hs = batte(d, i, x, y, n++); const a = d.get(i)!.m; calme = casseDe(m, a).length ? 0 : calme + 1; if (n < 11) expect(calme, `${x} ${y} coup ${n}`).toBeLessThan(2); if (n === 15) expect(d.get(i)!.n).toBeLessThan(2); if (n === 20) expect(d.get(i)!.n).toBeLessThanOrEqual(BRAISE); m = a; } expect(n).toBe(24); expect(batte(d, i, x, y, 25)).toBe(false);
      if (i === F1_SLOT) expect([0, 1, 2, 3].map(v => vitre(m, v))).toEqual([0, 0, 0, 0]);
    }
  });
  it('au flanc la vitre d\'abord, près du montant avant le rétroviseur ; à l\'avant le capot puis le pare-brise ; à l\'arrière la lunette', () => {
    const f = (x: number, y: number, k: number) => { const d: Degats = new Map(); for (let n = 0; n < k; n++) batte(d, 0, x, y, n); return d.get(0)!.m; };
    expect(vitre(f(0, 0.92, 1), V_G)).toBe(2); expect(vitre(f(0, 0.92, 1), V_D)).toBe(0); expect(retro(f(0.8, -0.92, 1), 1)).toBe(true); expect(tole(f(2.15, 0.4, 1), AV_G)).toBe(1);
    expect(vitre(f(2.15, 0.4, 2), PARE_BRISE)).toBe(1); expect(vitre(f(2.15, 0.4, 4), PARE_BRISE)).toBe(2); expect(vitre(f(-2.15, 0, 1), LUNETTE)).toBe(2);
  });
  it('point de la carrosserie le plus proche, au flanc comme aux bouts, voiture tournée', () => {
    const o = { x: 0, y: 0 }, p = { x: 10, y: 5, h: Math.PI / 2 };
    expect(carrosserie(p, 10 - 2, 5.5, o)).toBeCloseTo(2 - CAISSE_l); expect(o.y).toBeCloseTo(CAISSE_l); expect(o.x).toBeCloseTo(0.5);
    expect(carrosserie(p, 10, 5 + 3, o)).toBeCloseTo(3 - CAISSE_L); expect(o.x).toBeCloseTo(CAISSE_L); expect(Math.abs(o.y)).toBeLessThan(CAISSE_l);
  });
});

describe('suivi des dégâts', () => {
  it('une épave a tout perdu ; les dégâts suivent une voiture qui change de rang', () => {
    const v = visible(0, true); expect([0, 1, 2, 3].every(k => vitre(v, k) === 2 && aPlat(v, k)) && retro(v, 0) && retro(v, 1) && [0, 1, 2, 3, 4, 5].every(p => tole(v, p) === 2)).toBe(true); expect(visible(5, false)).toBe(5);
    const d: Degats = new Map(); batte(d, 7, 0, 0.92, 0); const { n, m } = d.get(7)!; suitDegats(d, 7, 4); expect(d.get(4)).toMatchObject({ n, m }); expect(d.has(7)).toBe(false);
  });
});
