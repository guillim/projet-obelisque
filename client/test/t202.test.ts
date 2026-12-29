// T202 : personne ne marche ni ne court sur place.
import { describe, expect, it } from 'vitest';
import { hypot } from '@shared/maths';
import { makePeds, stepPeds, zoneAt, type Ped, type PedGo } from '@shared/peds';
import { K_LOOK, makeGoals, stepGoals } from '@shared/but';
import { PED_ZONES } from '@shared/world';
import { COUNTER, inTruck, makeCrepes, stepCrepes, TRUCK, VENDOR_AREA, VENDOR } from '@shared/crepes';
import { barreLaNuit } from '@shared/comportements/groupe';
import { poserFestival } from '@shared/festival';

const DT = 1 / 60;
// la bande de promenade est (x de 19 à 48) : ses deux bords sont libres en y = 27,5
const Z = zoneAt(30, 27.5), BORD = PED_ZONES[Z][0];
function seul(p: Ped, x: number, y: number): void { p.st.x = x; p.st.y = y; p.st.vx = p.st.vy = 0; p.zone = Z; p.tx = x; p.ty = y; p.wait = 0; p.lead = p.grp = -1; }
/** Les autres promeneurs, hors du chemin. */
function monde(): Ped[] { const peds = makePeds(3); for (const p of peds) seul(p, 30, -40 + peds.indexOf(p) * 3); return peds; }

describe('retenu au bord d’une zone', () => {
  it('consigne « keep » au-delà du bord : plus de vitesse, donc plus de jambes', () => {
    const peds = monde(), p = peds[0];
    seul(p, BORD + 1, 27.5);
    const g: PedGo = { dx: -1, dy: 0, speed: 1.15, keep: true };
    for (let n = 0; n < 180; n++) stepPeds(peds, [], DT, [g]);
    expect(p.st.x).toBeCloseTo(BORD, 6);
    expect(p.amp).toBeLessThan(0.01);
  });
  it('en biais, il glisse le long du bord à sa vraie allure', () => {
    const peds = monde(), p = peds[0];
    seul(p, BORD, 27.5);
    const g: PedGo = { dx: -0.8, dy: 0.6, speed: 1.2, keep: true };
    for (let n = 0; n < 59; n++) stepPeds(peds, [], DT, [g]);
    const y = p.st.y; stepPeds(peds, [], DT, [g]);
    expect(p.amp).toBeCloseTo((p.st.y - y) / DT, 6);
    expect(p.amp).toBeGreaterThan(0.6);
  });
  it('un but vers l’autre côté du bord est lâché au bout de quelques secondes', () => {
    const peds = monde(), p = peds[0], goals = makeGoals(1, 5), go: (PedGo | null)[] = [null];
    seul(p, BORD + 1, 27.5);
    goals.kind[0] = K_LOOK; goals.ph[0] = 0; goals.x[0] = goals.fx[0] = BORD - 8; goals.y[0] = goals.fy[0] = 27.5;
    let t = 0;
    for (; t < 30 && goals.kind[0] === K_LOOK; t += DT) { go[0] = null; stepGoals(goals, peds, 1, go, [], DT); stepPeds(peds, [], DT, go); }
    expect(t).toBeGreaterThan(5);
    expect(t).toBeLessThan(9);
  });
  it('un suiveur dont le meneur est hors de la zone s’arrête, tourné vers lui, puis repart', () => {
    const peds = monde(), L = peds[0], p = peds[1];
    seul(L, BORD - 6, 27.5); L.wait = 1e9;
    seul(p, BORD + 2, 27.5); p.lead = 0; p.grp = 0; L.grp = 0; p.slot = 0.8; p.st.h = 0;
    L.st.h = 0;
    for (let n = 0; n < 600; n++) stepPeds(peds, [], DT);
    expect(p.st.x).toBeCloseTo(BORD, 6);
    expect(p.amp).toBeLessThan(0.05);
    const cap = Math.atan2(L.st.y - p.st.y, L.st.x - p.st.x);
    expect(Math.abs(Math.atan2(Math.sin(cap - p.st.h), Math.cos(cap - p.st.h)))).toBeLessThan(0.05);
    L.st.x = BORD + 8;
    for (let n = 0; n < 240; n++) stepPeds(peds, [], DT);
    expect(hypot(L.st.x - p.st.x, L.st.y - p.st.y)).toBeLessThan(1.5);
  });
});

/** Plus grande perte de vitesse en un pas, sur n pas. */
function freinage(peds: Ped[], p: Ped, n: number, go?: (PedGo | null)[]): number {
  let pire = 0;
  for (let k = 0; k < n; k++) { const v = hypot(p.st.vx, p.st.vy); stepPeds(peds, [], DT, go); pire = Math.max(pire, v - hypot(p.st.vx, p.st.vy)); }
  return pire;
}
// l’accélération d’un corps : 7 m/s², soit 0,117 m/s par pas
const PAS = 7 * DT + 1e-6;

describe('il freine avant le bord, à l’allure ordinaire', () => {
  it.each([1.2, 1.55, 2.6, 3.6])('consigne « keep » à %d m/s, droit sur le bord : au repos sur le bord, sans arrêt net ni attente', v => {
    const peds = monde(), p = peds[0];
    seul(p, BORD + 4, 27.5);
    const g: PedGo = { dx: -1, dy: 0, speed: v, keep: true };
    let pire = 0, vite = 0, t = 0;
    for (; t < 10 && p.st.x > BORD + 0.01; t += DT) { pire = Math.max(pire, freinage(peds, p, 1, [g])); vite = Math.max(vite, p.amp); }
    expect(vite).toBeCloseTo(v, 6);
    expect(pire).toBeLessThan(PAS);
    expect(t).toBeLessThan(4 / v + 1);
    expect(freinage(peds, p, 60, [g])).toBeLessThan(PAS);
    expect(p.st.x).toBeCloseTo(BORD, 6);
    expect(p.amp).toBeLessThan(0.01);
  });
  it('un suiveur dont le meneur sort de la zone freine de même', () => {
    const peds = monde(), L = peds[0], p = peds[1];
    seul(L, BORD - 6, 27.5); L.wait = 1e9;
    seul(p, BORD + 5, 27.5); p.lead = 0; p.grp = L.grp = 0; p.slot = 0.8;
    expect(freinage(peds, p, 600)).toBeLessThan(PAS);
    expect(p.st.x).toBeCloseTo(BORD, 6);
  });
  it('qui rentre dans sa zone ne s’arrête pas en passant le bord', () => {
    const peds = monde(), p = peds[0];
    seul(p, BORD - 3, 27.5); p.tx = BORD + 8;
    expect(freinage(peds, p, 210)).toBeLessThan(0.01);
    expect(p.st.x).toBeGreaterThan(BORD + 0.5);
  });
});

describe('à sa place dans le groupe', () => {
  it.each([0.3, 0.5, 1.3])('meneur à %d m/s : le suiveur marche avec lui, sans s’arrêter et repartir', v => {
    const peds = monde(), L = peds[0], p = peds[1];
    seul(L, BORD + 3, 27.5); L.st.h = 0; L.grp = 0;
    seul(p, BORD + 2, 28.3); p.lead = p.grp = 0; p.slot = 0.8;
    const go: (PedGo | null)[] = [{ dx: 1, dy: 0, speed: v }, null, null];
    for (let n = 0; n < 240; n++) stepPeds(peds, [], DT, go);
    let min = 9;
    for (let n = 0; n < 600; n++) { stepPeds(peds, [], DT, go); min = Math.min(min, p.amp); }
    expect(min).toBeGreaterThan(v * 0.8);
    expect(hypot(p.st.x - L.st.x, p.st.y - L.st.y)).toBeLessThan(1.3);
    go[0] = null; L.wait = 1e9;
    for (let n = 0; n < 120; n++) stepPeds(peds, [], DT, go);
    expect(p.amp).toBeLessThan(0.01);
  });
});

/** Le promeneur i en chemin vers la file ; personne d’autre n’est attiré. */
function versLaFile(x: number, y: number) {
  const peds = makePeds(3), q = makeCrepes(3), i = 0;
  for (const p of peds) seul(p, 0, peds.indexOf(p) * 3);
  seul(peds[i], x, y); peds[i].zone = zoneAt(x, y); q.attract = 1e9;
  q.line.push(i); q.arr[i] = -1; q.pres[i] = Infinity;
  const go: (PedGo | null)[] = [null, null, null];
  const pas = () => { go.fill(null); stepCrepes(q, peds, 3, go, null, DT); stepPeds(peds, [], DT, go); };
  return { peds, q, pas, dans: () => q.line.includes(i) };
}

describe('en chemin vers la file', () => {
  it('tenu sur place (pris contre une voiture), il renonce au bout de quelques secondes', () => {
    const m = versLaFile(30, -20), p = m.peds[0];
    let t = 0;
    for (; t < 60 && m.dans(); t += DT) { m.pas(); p.st.x = 30; p.st.y = -20; }
    expect(t).toBeGreaterThan(7);
    expect(t).toBeLessThan(9);
  });
  it('contre l’emprise de chantier, un pas de côté le dégage et il arrive à la file (T242)', () => {
    const m = versLaFile(11.3, -45.2);
    for (let t = 0; t < 50 && m.q.arr[0] < 0 && m.dans(); t += DT) m.pas();
    expect(m.q.arr[0]).toBeGreaterThan(0);
  });
  it('par un chemin libre, long, il va jusqu’à sa place', () => {
    const m = versLaFile(45, 20);
    for (let t = 0; t < 70 && m.q.arr[0] < 0 && m.dans(); t += DT) m.pas();
    expect(m.dans()).toBe(true);
    expect(m.q.arr[0]).toBeGreaterThan(0);
  });
  it('à 0,55 m/s, il approche moins vite que les autres mais ne renonce pas', () => {
    const m = versLaFile(45, -39); m.peds[0].speed = 0.55;
    for (let t = 0; t < 30 && m.q.arr[0] < 0 && m.dans(); t += DT) m.pas();
    expect(m.q.arr[0]).toBeGreaterThan(9);
  });
  it('la nuit, qui a une pièce du festival en travers n’est pas appelé ; de jour, si', () => {
    const appele = () => {
      const peds = makePeds(3), q = makeCrepes(3);
      for (const p of peds) seul(p, 30, -17);
      peds[0].amp = 1.2; peds[1].amp = peds[2].amp = 0; q.attract = 0;
      stepCrepes(q, peds, 3, [null, null, null], null, DT);
      return q.line.includes(0);
    };
    expect(appele()).toBe(true);
    poserFestival(true);
    try {
      expect(barreLaNuit(30, -17, COUNTER.x, COUNTER.y)).toBe(true);
      expect(appele()).toBe(false);
    } finally { poserFestival(false); }
  });
});

describe('le vendeur revient pendant que quelqu’un est dans le camion', () => {
  it.each([[50.5, -35], [52.1, -35.5], [52.5, -39]])('vendeur en (%d ; %d) : personne ne reste bloqué à la porte', (vx, vy) => {
    const peds = makePeds(36), q = makeCrepes(36), v = peds[VENDOR], p = peds[15];
    q.attract = 1e9;
    for (const o of peds) { if (o !== v) seul(o, 0, -400); }
    v.st.x = vx; v.st.y = vy; v.wait = 0;
    seul(p, 52.83, -40); p.tx = 30;
    let dehors = false, sert = false;
    for (let t = 0; t < 20 && !(dehors && sert); t += DT) {
      const go: (PedGo | null)[] = new Array(36).fill(null); stepCrepes(q, peds, 36, go, null, DT); stepPeds(peds, [], DT, go);
      dehors ||= !inTruck(p.st.x, p.st.y) && p.st.y > TRUCK.y1;
      sert = q.open;
    }
    expect(dehors).toBe(true);
    expect(sert).toBe(true);
  });
  /** Des promeneurs dans le camion, le vendeur en (vx ; vy) ; tenu : il n’avance pas. */
  function camion(vx: number, vy: number, places: number[][], tenu = false) {
    const peds = makePeds(36), q = makeCrepes(36), v = peds[VENDOR];
    q.attract = 1e9;
    for (const o of peds) { if (o !== v) seul(o, 0, -400); }
    v.st.x = vx; v.st.y = vy; v.wait = 0;
    const gens = places.map(([x, y], k) => { const p = peds[15 + k]; seul(p, x, y); p.tx = 30; return p; });
    const go: (PedGo | null)[] = new Array(36).fill(null);
    const pas = () => { go.fill(null); stepCrepes(q, peds, 36, go, null, DT); stepPeds(peds, [], DT, go); if (tenu) { v.st.x = vx; v.st.y = vy; v.st.vx = v.st.vy = 0; } };
    return { q, gens, pas };
  }
  it('à 3 m de la porte, il passe d’abord : qui est dedans attend, jambes immobiles ; à 6 m, on sort', () => {
    const pres = camion(52.1, -34, [[52.3, -37.8]], true), loin = camion(52.1, -31, [[52.3, -37.8]], true);
    for (let n = 0; n < 180; n++) { pres.pas(); loin.pas(); }
    const p = pres.gens[0];
    expect(inTruck(p.st.x, p.st.y)).toBe(true);
    for (let n = 0; n < 120; n++) { pres.pas(); expect(p.amp).toBeLessThan(0.01); }
    expect(inTruck(loin.gens[0].st.x, loin.gens[0].st.y)).toBe(false);
  });
  it('le meneur dedans, son suiveur sur le seuil : le suiveur s’écarte, tous deux ressortent (B458)', () => {
    let pire = 0, bloques = 0, n = 0;
    for (let a = 0; a < 8; a++) for (let b = 0; b < 6; b++) for (let c = 0; c < 5; c++) for (const dy of [0.05, 0.4]) {
      const lx = TRUCK.x0 + TRUCK.counter + 0.45 + a * (TRUCK.x1 - TRUCK.wall - TRUCK.x0 - TRUCK.counter - 0.9) / 7, ly = TRUCK.cab + 0.45 + b * (TRUCK.y1 - TRUCK.cab - 0.95) / 5;
      const m = camion(VENDOR_AREA[0] + 0.1, (VENDOR_AREA[2] + VENDOR_AREA[3]) / 2, [[lx, ly], [TRUCK.door0 + 0.1 + c * (TRUCK.door1 - TRUCK.door0 - 0.2) / 4, TRUCK.y1 + dy]]), [L, p] = m.gens;
      L.grp = p.grp = 0; p.lead = 15; p.slot = c % 2 ? 0.95 : -0.95;
      let t = 0; for (; t < 25 && (inTruck(L.st.x, L.st.y) || inTruck(p.st.x, p.st.y) || L.st.y < TRUCK.y1 + 0.4 && L.st.x > TRUCK.x0); t += DT) m.pas();
      n++; if (t >= 25) bloques++; else pire = Math.max(pire, t);
    }
    expect(n).toBe(480); expect(bloques).toBe(0); expect(pire).toBeLessThan(14);
  });
  it('un groupe de trois : les deux suiveurs attendent chacun à sa place, sans se gêner (B458)', () => {
    const m = camion(VENDOR_AREA[0] + 0.1, (VENDOR_AREA[2] + VENDOR_AREA[3]) / 2, [[52.3, -37.8], [TRUCK.door0 + 0.3, TRUCK.y1 + 0.4], [0, -400], [TRUCK.door1 - 0.3, TRUCK.y1 + 1.2]]), [L, a, , b] = m.gens;   // (le rang de trop est loin)
    L.grp = a.grp = b.grp = 0; a.lead = b.lead = 15; a.slot = 0.95; b.slot = -0.95;
    // le meneur retenu dedans : ils ont le temps de s'installer
    for (let t = 0; t < 4; t += DT) { m.pas(); L.st.x = 52.3; L.st.y = -37.8; }
    expect(Math.hypot(a.st.x - b.st.x, a.st.y - b.st.y)).toBeGreaterThan(0.5);
    for (const p of [a, b]) { expect(p.st.x).toBeGreaterThan(TRUCK.door1); expect(p.amp).toBeLessThan(0.3); }
  });
  it('deux personnes dedans ne se bloquent pas l’une l’autre', () => {
    const m = camion(50.5, -35, [[52.4, -38.6], [52.2, -37.5]]);
    let t = 0;
    for (; t < 30 && !(m.q.open && m.gens.every(p => !inTruck(p.st.x, p.st.y))); t += DT) m.pas();
    expect(t).toBeLessThan(20);
  });
});
