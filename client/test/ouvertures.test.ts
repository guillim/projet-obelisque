// Ouvertures fermées (T33a) : rue Royale, pont, grille des Tuileries, avenue. Chaque essai de collision est rejoué sans les
// fermetures (retirées de STATICS le temps de l'essai) : il doit alors échouer, c'est bien l'obstacle qui arrête.
import { describe, it, expect } from 'vitest';
import { DEFAULT_CAR, makeCar, stepCar, CAR_CIRCLE_OFF, CAR_CIRCLE_R } from '@shared/car';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { makeTraffic, retireAi, stepTraffic } from '@shared/traffic';
import { CAR_SLOTS, CAR_SPAWNS, COINS, spareHidden, spawnPoint } from '@shared/proto';
import { BALLOON_SPOTS, CLOSURE_BOXES, EDGE, GATE, GATE_LIFT, gateTarget, isClosure, laneDist, LANES, makeProps, PED_ZONES, setGate, STATICS, stepClosures, WORLD } from '@shared/world';

const DT = 1 / 60;
// [nom, axe de sortie (dx, dy), demi-largeur de l'ouverture, face côté place la plus proche et la plus reculée le long de l'axe, bord du monde]
// rue Royale : îlot 169,75, emprises 169,9, lisses 170,2 ; avenue : autocar 103,8, séparateurs 104,0, camionnette 104,15.
const ENDS: [string, number, number, number, number, number, number][] = [
  ['rue Royale', 0, 1, EDGE.royaleHalf, 169.75, 170.2, WORLD.halfH], ['pont', 0, -1, EDGE.bridgeHalf, 168.6, 170.2, WORLD.halfH],
  ['grille des Tuileries', 1, 0, EDGE.gateHalf, 106.11, 106.11, WORLD.halfW], ['avenue', -1, 0, EDGE.avenueHalf, 103.8, 105.9, WORLD.halfW],
];
const closures = () => STATICS.filter(s => isClosure(s.tag));
// T280 : les bornes du portail des Tuileries, devant la grille, arrêtent les voitures avant elle (zones-moteur.test.mjs les vérifie)
function sansBornes<T>(run: () => T): T {
  const kept = STATICS.slice(), rest = STATICS.filter(s => s.tag !== 'borne-grille'); STATICS.length = 0; STATICS.push(...rest);
  try { return run(); } finally { STATICS.length = 0; STATICS.push(...kept); }
}
function without<T>(run: () => T): T {
  const kept = STATICS.slice(), rest = STATICS.filter(s => !isClosure(s.tag)); STATICS.length = 0; STATICS.push(...rest);
  try { return run(); } finally { STATICS.length = 0; STATICS.push(...kept); }
}
// Plus loin atteint le long de l'axe de sortie par un marcheur parti à 8 m de la face, décalé de t en travers, en 4 s.
function walk(dx: number, dy: number, face: number, t: number): number {
  const s = makeWalker(dx * (face - 8) - dy * t, dy * (face - 8) + dx * t, Math.atan2(dy, dx));
  for (let i = 0; i < 240; i++) stepWalker(s, dx, dy, DEFAULT_WALKER, [], DT);
  return s.x * dx + s.y * dy;
}
// Voiture lancée à 16 m/s, pied au plancher : avancée du nez le long de l'axe, et choc ressenti (s.hit) le plus fort.
function drive(dx: number, dy: number, face: number, t: number): { nose: number; hit: number; v: number } {
  const s = makeCar(dx * (face - 14) - dy * t, dy * (face - 14) + dx * t, Math.atan2(dy, dx)); s.vx = dx * 16; s.vy = dy * 16; s.vf = 16;
  let hit = 0;
  for (let i = 0; i < 180; i++) { stepCar(s, { steer: 0, throttle: 1, brake: 0, handbrake: false }, DEFAULT_CAR, DT); hit = Math.max(hit, s.hit); }
  return { nose: s.x * dx + s.y * dy + CAR_CIRCLE_OFF + CAR_CIRCLE_R, hit, v: Math.hypot(s.vx, s.vy) };
}

describe('ouvertures fermées (T33a)', () => {
  it('vingt-quatre volumes fixes et dix lisses, dans les quatre ouvertures et les deux sorties est (T501), loin des files, des zones de promenade et des points de jeu', () => {
    expect(CLOSURE_BOXES.length).toBe(24); expect(closures().length).toBe(34);
    const pts: [number, number][] = [...CAR_SPAWNS.map(c => [c[0], c[1]] as [number, number]), ...Array.from({ length: 18 }, (_, i) => spawnPoint(i).slice(0, 2) as [number, number]), ...COINS, ...BALLOON_SPOTS];
    for (const s of closures()) {
      if (s.kind !== 'box') throw new Error('boîte attendue');
      const arm = s.tag === 'ouv-lisse';
      // dans une ouverture, au-delà de la ligne des trottoirs ; dans l'aire de jeu (le volume d'une lisse déborde exprès au nord)
      const inN = s.y > EDGE.north && Math.abs(s.x) + s.hw <= EDGE.royaleHalf + 1e-6, inS = s.y < EDGE.south && Math.abs(s.x) + s.hw <= EDGE.bridgeHalf + 1e-6;
      const inE = s.x > EDGE.east && Math.abs(s.y) + s.hh <= EDGE.gateHalf + 1e-6, inW = s.x < EDGE.west && Math.abs(s.y) + s.hh <= EDGE.avenueHalf + 0.5 + 1e-6;   // les lignes de séparateurs et leurs bouchons dépassent l'avenue de 0,5 m
      const angle = s.x > EDGE.east && Math.abs(s.y) - s.hh >= 158.4 && Math.abs(s.y) + s.hh <= WORLD.halfH + 1e-6;
      expect([inN, inS, inE, inW, angle].filter(Boolean).length, s.tag).toBe(1);
      if (!arm) expect(Math.abs(s.x) + s.hw).toBeLessThanOrEqual(WORLD.halfW + 1e-6);
      if (!arm) expect(Math.abs(s.y) + s.hh).toBeLessThanOrEqual(WORLD.halfH + 1e-6);
      for (const [px, py] of pts) expect(Math.abs(px - s.x) > s.hw + 3 || Math.abs(py - s.y) > s.hh + 3).toBe(true);
      for (const [x0, x1, y0, y1] of PED_ZONES) expect(s.x + s.hw < x0 || s.x - s.hw > x1 || s.y + s.hh < y0 || s.y - s.hh > y1).toBe(true);
      // aucune file automatique à moins de 1,25 m d'un volume fixe (demi-largeur d'une voiture 0,95 m) ; les lisses, elles, sont sur les files
      if (!arm) for (let x = s.x - s.hw; x <= s.x + s.hw + 1e-6; x += Math.max(0.2, s.hw / 6)) for (let y = s.y - s.hh; y <= s.y + s.hh + 1e-6; y += Math.max(0.2, s.hh / 6))
        for (const l of LANES) expect(laneDist(l, x, y), `${s.tag} (${x.toFixed(1)}, ${y.toFixed(1)})`).toBeGreaterThan(1.2);
    }
    // aucun mobilier renversable dans un volume, et la liste du mobilier est la même qu'avant les fermetures (index du réseau inchangés)
    const props = makeProps(), bare = without(makeProps);
    expect(props.map(p => [p.kind, p.x, p.y])).toEqual(bare.map(p => [p.kind, p.x, p.y]));
    for (const p of props) for (const s of closures()) if (s.kind === 'box') expect(Math.abs(p.x - s.x) > s.hw + p.r || Math.abs(p.y - s.y) > s.hh + p.r).toBe(true);
  });

  for (const [name, dx, dy, half, near, face, edge] of ENDS) {
    it(`${name} : un marcheur s'arrête sur l'obstacle sur toute la largeur ; sans l'obstacle il va au bord du monde`, () => {
      setGate(0, 0); setGate(1, 0);
      let n = 0;
      for (let t = -half + WALKER_R; t <= half - WALKER_R + 1e-6; t += 0.25, n++) {
        const far = walk(dx, dy, face, t);
        expect(far, `en travers ${t.toFixed(2)}`).toBeLessThan(face - WALKER_R + 0.02);
        expect(far, `en travers ${t.toFixed(2)}`).toBeGreaterThan(near - WALKER_R - 0.02);   // au contact : pas arrêté avant la face la plus proche
      }
      expect(n).toBeGreaterThan(80);
      const free = without(() => walk(dx, dy, face, 0.5));
      expect(free).toBeGreaterThan(edge - WALKER_R - 0.01);
    });
    it(`${name} : une voiture à 16 m/s s'arrête sur l'obstacle avec le choc habituel ; sans l'obstacle elle va au bord du monde`, () => {
      setGate(0, 0); setGate(1, 0);
      const ref = (() => { const s = makeCar(19.5, -70, Math.PI / 2); s.vy = 16; s.vf = 16; let hit = 0;   // même choc que sur un décor fixe connu : la margelle d'une fontaine
        const f = STATICS.find(q => q.tag === 'fountain' && q.y < 0)!; s.x = f.x; s.y = f.y - 30;
        for (let i = 0; i < 180; i++) { stepCar(s, { steer: 0, throttle: 1, brake: 0, handbrake: false }, DEFAULT_CAR, DT); hit = Math.max(hit, s.hit); } return hit; })();
      expect(ref).toBeGreaterThan(0);
      for (let t = -half + 1.2; t <= half - 1.2 + 1e-6; t += 0.5) {
        const r = sansBornes(() => drive(dx, dy, face, t));
        expect(r.nose, `en travers ${t.toFixed(1)}`).toBeLessThan(face + 0.05);
        expect(r.hit, `en travers ${t.toFixed(1)}`).toBeGreaterThan(ref * 0.5);
        expect(r.v).toBeLessThan(3);
      }
      const free = sansBornes(() => without(() => drive(dx, dy, face, 0.7)));
      expect(free.nose).toBeGreaterThan(edge - 0.05);
    });
  }

  it('la barrière ne se lève que pour une voiture automatique en circulation, du bon côté, et retombe en repoussant ce qui est dessous', () => {
    const ai = (x: number, y: number, gone = 0) => ({ gone, st: { x, y } });
    expect(gateTarget(1, [ai(1.6, GATE.y - 30)])).toBe(0);
    expect(gateTarget(1, [ai(1.6, GATE.y - 9)])).toBe(1);
    expect(gateTarget(1, [ai(4.8, GATE.y + 4)])).toBe(1);
    expect(gateTarget(1, [ai(4.8, GATE.y + 14.5)])).toBe(0);
    expect(gateTarget(0, [ai(1.6, GATE.y - 9)])).toBe(0);                 // l'autre lisse ne bouge pas
    expect(gateTarget(0, [ai(-1.6, GATE.y + 9)])).toBe(1);                // file qui rentre : elle arrive par le nord
    expect(gateTarget(0, [ai(-1.6, GATE.y - 14.5)])).toBe(0);
    expect(gateTarget(1, [ai(1.6, GATE.y - 9, 20)])).toBe(0);             // voiture prise ou partie : ce n'est plus la circulation
    expect(gateTarget(1, [ai(9, GATE.y - 9)])).toBe(0);                   // hors des files
    // Lisse est levée : un marcheur et une voiture avancent dessous jusqu'au bord du monde ; l'autre côté reste fermé.
    setGate(0, 0); setGate(1, 1);
    const w = makeWalker(3, GATE.y - 4, Math.PI / 2), c = makeCar(4.8, GATE.y - 8, Math.PI / 2);
    for (let i = 0; i < 180; i++) { stepWalker(w, 0, 1, DEFAULT_WALKER, [], DT); stepCar(c, { steer: 0, throttle: 0.6, brake: 0, handbrake: false }, DEFAULT_CAR, DT); }
    expect(w.y).toBeGreaterThan(WORLD.halfH - WALKER_R - 0.01); expect(c.y + CAR_CIRCLE_OFF).toBeGreaterThan(WORLD.halfH - CAR_CIRCLE_R - 0.05);
    expect(walk(0, 1, 169.9, 3)).toBeLessThan(GATE.y - GATE.thick / 2 - WALKER_R + 0.02);
    // La voiture automatique a disparu d'un coup (prise) : la lisse met `drop` s à retomber et ramène les deux devant elle, sans saut.
    let jump = 0, steps = 0;
    for (; GATE_LIFT[1] > 0 && steps < 600; steps++) { const y0 = w.y, c0 = c.y; stepClosures([], DT); stepWalker(w, 0, 0, DEFAULT_WALKER, [], DT); stepCar(c, { steer: 0, throttle: 0, brake: 0, handbrake: false }, DEFAULT_CAR, DT);
      jump = Math.max(jump, Math.abs(w.y - y0), Math.abs(c.y - c0)); }
    expect(steps).toBeGreaterThanOrEqual(Math.floor(GATE.drop / DT)); expect(steps).toBeLessThanOrEqual(Math.ceil(GATE.drop / DT) + 1);
    for (let i = 0; i < 30; i++) { stepClosures([], DT); stepWalker(w, 0, 0, DEFAULT_WALKER, [], DT); stepCar(c, { steer: 0, throttle: 0, brake: 0, handbrake: false }, DEFAULT_CAR, DT); }
    const face = GATE.y - GATE.thick / 2;
    expect(w.y).toBeLessThan(face - WALKER_R + 0.02); expect(w.y).toBeGreaterThan(face - WALKER_R - 0.3); expect(Math.abs(w.x - 3)).toBeLessThan(0.05);
    expect(c.y + CAR_CIRCLE_OFF).toBeLessThan(face - CAR_CIRCLE_R + 0.05); expect(Math.abs(c.x - 4.8)).toBeLessThan(0.3);
    expect(jump).toBeLessThan(0.12);   // au plus 12 cm par pas (7 m/s) : poussé, pas téléporté
  });

  it('5 min de circulation : aucune voiture automatique ne touche une fermeture, la lisse est levée quand une voiture est dessous', () => {
    setGate(0, 0); setGate(1, 0);
    const cars = makeTraffic(12), HL = 2.25, HW = 0.95, cross = [0, 0], up = [0, 0]; let minLift = 1, steps = 0;
    const prevY = cars.map(c => c.st.y);
    for (; steps < 300 * 60; steps++) {
      stepTraffic(cars, [], DT); stepClosures(cars, DT);
      for (const side of [0, 1]) if (GATE_LIFT[side] > 0.5) up[side]++;
      cars.forEach((c, i) => {
        // la première seconde, les lisses n'ont pas fini de monter
        if (c.gone !== 0 || steps < 60) return;
        const cx = Math.cos(c.st.h), cy = Math.sin(c.st.h);
        if ((prevY[i] - GATE.y) * (c.st.y - GATE.y) < 0 && Math.abs(c.st.x) < GATE.x1) cross[c.st.x > 0 ? 1 : 0]++;
        prevY[i] = c.st.y;
        if (Math.abs(c.st.y) > 160 || Math.abs(c.st.x) > 98) for (const a of [-1, -0.5, 0, 0.5, 1]) for (const b of [-1, 0, 1]) {   // près d'une ouverture seulement (durée de l'essai)
          const px = c.st.x + cx * a * HL - cy * b * HW, py = c.st.y + cy * a * HL + cx * b * HW;
          if (Math.abs(py) <= WORLD.halfH && Math.abs(px) <= WORLD.halfW) for (const s of STATICS) if (isClosure(s.tag) && s.kind === 'box' && Math.abs(px - s.x) < s.hw && Math.abs(py - s.y) < s.hh) throw new Error(`voiture ${i} dans ${s.tag} à (${px.toFixed(2)}, ${py.toFixed(2)}), pas ${steps}`);
        }
        if (Math.abs(c.st.x) < GATE.x1 && Math.abs(c.st.y - GATE.y) < HL + 0.5) minLift = Math.min(minLift, GATE_LIFT[c.st.x > 0 ? 1 : 0]);
      });
    }
    expect(minLift).toBe(1);                       // lisse entièrement levée tant qu'une carrosserie est à moins de 0,5 m
    expect(cross[0]).toBeGreaterThan(15); expect(cross[1]).toBeGreaterThan(15);
    console.log(`T33a circulation 5 min : passages ouest ${cross[0]}, est ${cross[1]} ; lisse levée à plus de moitié ${(100 * up[0] / steps).toFixed(0)} % (ouest) et ${(100 * up[1] / steps).toFixed(0)} % (est) du temps`);
    // Sans la mise à jour des barrières, le même essai échoue : une voiture se retrouve dans le volume d'une lisse baissée.
    setGate(0, 0); setGate(1, 0);
    const again = makeTraffic(12); let inside = false;
    for (let k = 0; k < 120 * 60 && !inside; k++) { stepTraffic(again, [], DT);
      for (const c of again) for (const s of STATICS) if (s.tag === 'ouv-lisse' && s.kind === 'box' && c.st.y <= WORLD.halfH && Math.abs(c.st.x - s.x) < s.hw && Math.abs(c.st.y - s.y) < s.hh) inside = true; }
    expect(inside).toBe(true);
    // Une voiture prise (retirée de la circulation) ne lève plus rien.
    const one = makeTraffic(12); for (let i = 0; i < one.length; i++) retireAi(one, i, Infinity);
    for (const c of one) { c.st.x = 1.6; c.st.y = GATE.y - 9; }
    expect(gateTarget(1, one)).toBe(0);
  });

  // Relecture T33a : on ne contourne pas une fermeture par le bord du monde ni par l'arrière des séparateurs.
  for (const [name, dx, dy, half, near, face, edge] of ENDS) {
    it(`${name} : un marcheur qui longe le bord du monde ou le trottoir ne passe pas derrière l'obstacle`, () => {
      setGate(0, 0); setGate(1, 0);
      const lx = -dy, ly = dx, clamp = edge - WALKER_R;   // lx, ly : axe en travers
      let n = 0;
      for (const side of [-1, 1]) for (let k = 0; k <= 12; k++, n++) {
        const a = face + (clamp - face) * k / 12;   // profondeur : de la face au bord du monde
        const s = makeWalker(dx * a + lx * side * (half + 4), dy * a + ly * side * (half + 4), Math.atan2(ly * -side, lx * -side));
        let breach = '';   // entré dans la largeur de l'ouverture derrière la face : un corps frôlant la face est repoussé devant (côté place), c'est permis
        for (let i = 0; i < 60 * 14; i++) {
          stepWalker(s, -lx * side, -ly * side, DEFAULT_WALKER, [], DT);
          const t = Math.abs(s.x * lx + s.y * ly), axe = s.x * dx + s.y * dy;
          if (!breach && t < half - 0.3 && axe > near + 0.02) breach = `en travers ${t.toFixed(2)}, le long ${axe.toFixed(2)}`;
        }
        expect(breach, `${side > 0 ? '+' : '-'} départ à ${a.toFixed(2)} m`).toBe('');
      }
      expect(n).toBe(26);
    });
  }
  it("l'avenue : rien dans les poches derrière les bouts des séparateurs, depuis le trottoir", () => {
    for (const side of [-1, 1]) for (const x of [-106.08, -105.6, -105.0]) {
      const s = makeWalker(x, side * (EDGE.avenueHalf + 4), 0);
      for (let i = 0; i < 60 * 8; i++) stepWalker(s, 0, -side, DEFAULT_WALKER, [], DT);
      expect(s.y * side, `x ${x}`).toBeGreaterThanOrEqual(EDGE.avenueHalf - 0.02);
    }
  });
  it("une voiture de réserve cachée n'est pas ramenée dans le monde par la limite (pas derrière le pont)", () => {
    const hidden = CAR_SLOTS.filter(c => spareHidden(c[1]));
    expect(hidden.length).toBe(4);
    for (const [x, y, h] of hidden) {
      const s = makeCar(x, y, h);
      for (let i = 0; i < 120; i++) stepCar(s, { steer: 0, throttle: 0, brake: 0, handbrake: true }, DEFAULT_CAR, DT);
      expect(s.y).toBe(y); expect(spareHidden(s.y)).toBe(true);
    }
    const sorti = makeCar(0, -100, 0);   // une voiture réelle, elle, reste simulée
    stepCar(sorti, { steer: 0, throttle: 1, brake: 0, handbrake: false }, DEFAULT_CAR, DT); expect(sorti.vx).not.toBe(0);
  });
});
