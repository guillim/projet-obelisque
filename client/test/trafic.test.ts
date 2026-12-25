// Trafic de passage (T121) : entrées et sorties par la rue Royale, le pont et les Champs-Élysées, rien ne se traverse,
// pas de bouchon permanent. Chaque mesure a son témoin.
import { describe, it, expect } from 'vitest';
import { followAi, makeTraffic, restoreAi, stepTraffic, type AiCar } from '@shared/traffic';
import { AI_CARS } from '@shared/proto';
import { GATE, GATE_LIFT, GATES, inWorld, LANE_END, lanePoint, LANES, makeProps, PARKED, PARKED_R, setGate, staticGap, STATICS, stepClosures, WORLD } from '@shared/world';
import { CAR_CIRCLE_OFF, CAR_CIRCLE_R, DEFAULT_CAR, makeCar, stepCar } from '@shared/car';
import { conducteurCirculation } from '../src/cars-conducteur';

const DT = 1 / 60, HL = 2.25, HW = 0.95;
const at = { x: 0, y: 0, h: 0, v: 0 };
// Distance au-delà de l'aire de jeu (0 dedans)
const out = (x: number, y: number) => Math.max(0, Math.abs(x) - WORLD.halfW, Math.abs(y) - WORLD.halfH);
// Deux carrosseries (rectangles orientés) se recouvrent-elles ? Axes séparateurs.
function overlap(a: AiCar['st'], b: AiCar['st']): boolean {
  for (const h of [a.h, a.h + Math.PI / 2, b.h, b.h + Math.PI / 2]) {
    const ux = Math.cos(h), uy = Math.sin(h), r = (c: AiCar['st']) => HL * Math.abs(Math.cos(c.h - h)) + HW * Math.abs(Math.sin(c.h - h));
    if (Math.abs((b.x - a.x) * ux + (b.y - a.y) * uy) > r(a) + r(b)) return false;
  }
  return true;
}

describe('trafic de passage (T121)', () => {
  it('les sauts sont au loin : à chaque saut, les deux bouts sont à 120 m au moins de l\'aire de jeu', () => {
    let n = 0; const ends = new Set<string>();
    for (const l of LANES) for (let i = 0; i < l.n; i++) if (l.saut[i]) {
      const j = (i + 1) % l.n; n++;
      for (const k of [i, j]) { expect(out(l.x[k], l.y[k])).toBeGreaterThan(LANE_END - 10); ends.add(l.y[k] > WORLD.halfH ? 'royale' : l.y[k] < -WORLD.halfH ? 'pont' : 'avenue'); }
      // rue Royale (T194) : d'une rue transversale à l'autre, derrière le coin ; ailleurs d'un sens de la rue à l'autre
      if (l.y[i] > WORLD.halfH) for (const k of [i, j]) { expect(Math.abs(l.x[k])).toBeGreaterThan(20); expect(l.y[k]).toBeGreaterThan(345); }
      else expect(Math.hypot(l.x[j] - l.x[i], l.y[j] - l.y[i])).toBeLessThan(11);
    }
    expect(n).toBe(4); expect([...ends].sort()).toEqual(['avenue', 'pont', 'royale']);
    // ailleurs, la file est continue : jamais plus de 1,5 m entre deux points voisins
    for (const l of LANES) for (let i = 0; i < l.n; i++) if (!l.saut[i]) expect(Math.hypot(l.x[(i + 1) % l.n] - l.x[i], l.y[(i + 1) % l.n] - l.y[i])).toBeLessThan(1.5);
  });

  it('pas de demi-tour : au nord, au sud et à l\'ouest la voiture roule tout droit jusqu\'au bout', () => {
    for (const l of LANES) for (let i = 0; i < l.n; i++) if (out(l.x[i], l.y[i]) > 35 && l.y[i] < 344) {
      const d = l.y[i] > WORLD.halfH || l.y[i] < -WORLD.halfH ? Math.abs(Math.cos(l.h[i])) : Math.abs(Math.sin(l.h[i]));
      expect(d, `(${l.x[i].toFixed(0)}, ${l.y[i].toFixed(0)})`).toBeLessThan(0.1);
    }
  });

  it('les files gardent 2,5 m entre elles, elles ne se croisent ni ne se rejoignent', () => {
    const pts = LANES.flatMap((l, li) => Array.from({ length: l.n }, (_, i) => ({ li, s: i * l.L / l.n, L: l.L, x: l.x[i], y: l.y[i] }))).filter(p => out(p.x, p.y) < 40);
    let min = Infinity, where = '';
    for (const a of pts) for (const b of pts) {
      if (a.li === b.li) { const d = Math.abs(a.s - b.s); if (Math.min(d, a.L - d) < 15) continue; }
      const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < min) { min = d; where = `(${a.x.toFixed(1)}, ${a.y.toFixed(1)})`; }
    }
    expect(min, where).toBeGreaterThan(2.5);
  });

  it('une voiture qui suit la file ne touche ni décor fixe, ni mobilier, ni voiture garée', () => {
    const solids = STATICS.filter(s => s.tag !== 'ouv-lisse'), props = makeProps(), hits = new Set<string>();
    for (const l of LANES) for (let s = 0; s < l.L; s += 0.5) {
      lanePoint(l, s, at); if (!inWorld(at.x, at.y)) continue;
      const cx = Math.cos(at.h), cy = Math.sin(at.h);
      for (const a of [-1, -0.5, 0, 0.5, 1]) for (const b of [-1, 0, 1]) {
        const px = at.x + cx * a * HL - cy * b * HW, py = at.y + cy * a * HL + cx * b * HW;
        for (const q of solids) if (staticGap(q, px, py) <= 0) hits.add(`${q.tag} (${px.toFixed(1)}, ${py.toFixed(1)})`);
        for (const q of props) if (Math.hypot(px - q.x, py - q.y) < q.r) hits.add(`mobilier (${q.x.toFixed(1)}, ${q.y.toFixed(1)})`);
        for (const q of PARKED) if (Math.hypot(px - q.x, py - q.y) < PARKED_R) hits.add(`garée (${q.x.toFixed(1)}, ${q.y.toFixed(1)})`);
      }
    }
    expect([...hits].slice(0, 8)).toEqual([]);
  });

  // 30 min à 14 voitures, personne sur la route
  const run = (minutes: number, person?: (k: number) => { x: number; y: number }[]) => {
    const cars = makeTraffic(AI_CARS), still = cars.map(() => 0), dist = cars.map(() => 0);
    let worst = 0, hits = 0, inside = 0, steps = 0, inGate = 0;
    for (let k = 0; k < minutes * 60 * 60; k++, steps++) {
      const s0 = cars.map(c => c.s);
      stepTraffic(cars, [], DT, person?.(k)); stepClosures(cars, DT);
      cars.forEach((c, i) => {
        still[i] = c.v < 0.1 ? still[i] + DT : 0; worst = Math.max(worst, still[i]);
        dist[i] += (c.s - s0[i] + LANES[c.lane].L) % LANES[c.lane].L;
        if (inWorld(c.st.x, c.st.y)) inside++;
        // la première seconde, les lisses n'ont pas fini de monter
        if (k < 60) return;
        for (const q of STATICS) if (q.tag === 'ouv-lisse' && q.kind === 'box' && inWorld(c.st.x, c.st.y) && Math.abs(c.st.x - q.x) < q.hw && Math.abs(c.st.y - q.y) < q.hh) inGate++;
      });
      if (k % 6 === 0) for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) if (out(cars[i].st.x, cars[i].st.y) < 40 && overlap(cars[i].st, cars[j].st)) hits++;
    }
    return { worst, hits, inside: inside / steps, inGate, dist };
  };

  it('30 min de circulation : personne ne se traverse, aucune lisse heurtée, aucun bouchon', () => {
    const r = run(30);
    console.log(`T121 : ${r.inside.toFixed(1)} voitures sur la place en moyenne ; arrêt le plus long ${r.worst.toFixed(1)} s ; chaque voiture parcourt au moins ${(Math.min(...r.dist) / 1000).toFixed(1)} km`);
    expect(r.hits).toBe(0); expect(r.inGate).toBe(0);
    expect(r.worst).toBeLessThan(10);
    expect(Math.min(...r.dist)).toBeGreaterThan(30 * 60 * 5);
    // 7,7 mesurées (8,7 avant T194, perte acceptée par le propriétaire le 25 déc. ; 10,6 avant T121)
    expect(r.inside).toBeGreaterThan(7.4);
  });

  // En ligne (client/src/jeu/pas.ts) : le téléphone avance seul à 60 Hz et se rapproche de l'abscisse du serveur, arrondie à
  // 0,1 m et en retard ; au passage de 0, l'abscisse corrigée peut tomber juste sous 0. Ni la correction ni la conduite ne
  // doivent y perdre une voiture. « brute » : correction sans repli, comme à la première version.
  for (const [name, correct] of [
    ['followAi', followAi],
    ['brute', (c: AiCar, s: number) => { const L = LANES[c.lane].L; let d = (s - c.s) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; c.s += d * 0.06; }],
  ] as const) it(`30 min en ligne autour du passage de 0, correction ${name} : aucune voiture perdue`, () => {
    const srv = makeTraffic(AI_CARS), cli = makeTraffic(AI_CARS), late: number[][] = [];
    let aiS: number[] | null = null, wraps = 0;
    for (let n = 0; n < 30 * 3600; n++) {
      if (n % 4 === 0) { stepTraffic(srv, [], 4 * DT); late.push(srv.map(c => Math.round(c.s * 10) / 10)); if (late.length > 2) aiS = late.shift()!; }
      const before = cli.map(c => c.s);
      stepTraffic(cli, [], DT, [], false);
      if (aiS) cli.forEach((c, i) => correct(c, aiS![i]));
      cli.forEach((c, i) => { if (Math.abs(c.s - before[i]) > LANES[c.lane].L / 2) wraps++; });
      if (n % 600 === 0) for (const c of cli) expect(Number.isFinite(c.s) && Number.isFinite(c.st.x) && Number.isFinite(c.st.h), `à ${(n * DT).toFixed(0)} s`).toBe(true);
    }
    expect(wraps).toBeGreaterThan(50);
    for (const c of cli) expect(Number.isFinite(c.st.x)).toBe(true);
  });

  it('au saut d\'une rue à l\'autre, c\'est la même voiture : même génération, même conducteur (T128), toujours en circulation', () => {
    const cars = makeTraffic(AI_CARS), qui = cars.map((c, i) => conducteurCirculation(i, c, 0, false)); let sauts = 0;
    for (let k = 0; k < 5 * 3600; k++) {
      const x = cars.map(c => c.st.x), y = cars.map(c => c.st.y); stepTraffic(cars, [], DT);
      cars.forEach((c, i) => { if (Math.hypot(c.st.x - x[i], c.st.y - y[i]) < 2) return; sauts++;
        expect(c.gen).toBe(0); expect(c.gone).toBe(0); expect(conducteurCirculation(i, c, 0, false)).toBe(qui[i]); });
    }
    expect(sauts).toBeGreaterThan(20); expect(Math.min(...qui)).toBeGreaterThan(0);
  });

  // T117 (`deloge`) rend sa pose d'avant à une voiture coincée : une lisse qui redescend doit quand même repousser celle qui est dessous
  it('une lisse qui redescend repousse la voiture avancée dessous, aux trois ouvertures, gaz coupés ou à fond', () => {
    for (let arm = 0; arm < GATE_LIFT.length; arm++) for (const throttle of [0, 1]) for (const across of [0.3, 0.5, 0.7]) for (const biais of [-0.3, 0, 0.3]) {
      const g = GATES[arm >> 1], sg = arm & 1 ? 1 : -1, w = sg * g.x1 * across, nom = `lisse ${arm}, gaz ${throttle}, ${across}, ${biais}`;
      const s = makeCar(g.x + g.ny * w - g.nx * 5, g.y - g.nx * w - g.ny * 5, Math.atan2(g.ny, g.nx) + biais);
      const avance = () => (s.x - g.x) * g.nx + (s.y - g.y) * g.ny + CAR_CIRCLE_OFF * Math.cos(s.h - Math.atan2(g.ny, g.nx)) + CAR_CIRCLE_R;
      setGate(arm, 1); for (let k = 0; k < 120; k++) stepCar(s, { throttle: 0.4, steer: 0, brake: 0, handbrake: false }, DEFAULT_CAR, DT);
      const dessous = avance(); if (biais === 0) expect(dessous, nom).toBeGreaterThan(0.4);
      for (let k = 0; k < 180; k++) { stepClosures([], DT); stepCar(s, { throttle, steer: 0, brake: 0, handbrake: false }, DEFAULT_CAR, DT); }
      expect(GATE_LIFT[arm]).toBe(0); expect.soft(avance(), nom).toBeLessThan(-GATE.thick / 2 + 0.06);
    }
  });

  it('une abscisse hors de [0, L[ est lue comme la même, repliée', () => {
    const L = LANES[0].L;
    for (const s of [-0.01, -1e-13, L, L + 0.5, -L - 3]) {
      const cars = makeTraffic(AI_CARS); cars[0].s = s; stepTraffic(cars, [], DT, [{ x: cars[0].st.x + 3, y: cars[0].st.y }]);
      expect(Number.isFinite(cars[0].st.x), `s = ${s}`).toBe(true); expect(cars[0].s).toBeGreaterThanOrEqual(0); expect(cars[0].s).toBeLessThan(L);
      const a = makeTraffic(AI_CARS); restoreAi(a, 0, s); expect(Number.isFinite(a[0].st.x)).toBe(true); expect(a[0].s).toBeLessThan(L);
    }
  });

  it('une personne qui barre la rue arrête la file ; dès qu\'elle part, tout repart (témoin : le bouchon se mesure)', () => {
    const barred = [{ x: -4.8, y: 100 }];
    const l = LANES[0]; let best = Infinity, p = { x: 0, y: 0 };
    for (let i = 0; i < l.n; i++) { const d = Math.hypot(l.x[i] - barred[0].x, l.y[i] - 150); if (d < best) { best = d; p = { x: l.x[i], y: l.y[i] }; } }
    const stuck = run(5, () => [p]);
    expect(stuck.worst).toBeGreaterThan(60); expect(stuck.hits).toBe(0);
    const freed = run(10, k => k < 120 * 60 ? [p] : []);
    expect(freed.worst).toBeGreaterThan(30);
    expect(Math.min(...freed.dist)).toBeGreaterThan(8 * 60 * 4);
  });
});
