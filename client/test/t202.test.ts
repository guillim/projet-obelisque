// T202 : personne ne marche ni ne court sur place.
import { describe, expect, it } from 'vitest';
import { hypot } from '@shared/maths';
import { makePeds, stepPeds, zoneAt, type Ped, type PedGo } from '@shared/peds';
import { K_LOOK, makeGoals, stepGoals } from '@shared/but';
import { PED_ZONES } from '@shared/world';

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
