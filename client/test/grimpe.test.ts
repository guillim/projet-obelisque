// T56b : les piétons et les amis franchissent les obstacles ; le geste d'un autre joueur relu depuis son message.
import { describe, expect, it } from 'vitest';
import { ageGrimpe, APPUI, AUCUN, GRIMPER, lireGrimpe, makeGrimpe, msgGrimpe, type Entour } from '../../shared/escalade';
import { conduitGrimpe, enHauteur, makeGrimpeurs, type Grimpeurs } from '../../shared/comportements/grimpe';
import { ordreLaHaut } from '../../shared/comportements/ami';
import { chase, flee, grimpant, makeMind, A_HUG, A_PUNCH, NPC_WALK } from '../../shared/comportements/esprit';
import { knockPed, makePeds, stepPeds, type Ped, type PedGo } from '../../shared/peds';
import { makeProps, PED_ZONES, STATICS, WORLD } from '../../shared/world';
import { STAGE } from '../../shared/concert';
import { WALKER_R } from '../../shared/walker';
import * as det from '../../shared/maths';

const DT = 1 / 60;
const entour = (o: Partial<Entour> = {}): Entour => ({ voitures: [], cars: [], props: [], gens: [], ...o });
const cours = (dx: number, dy: number, grimpe = true): PedGo => ({ dx, dy, speed: 3.6, grimpe });
function seul(x: number, y: number): { peds: Ped[]; G: Grimpeurs } {
  const peds = makePeds(1); Object.assign(peds[0].st, { x, y, h: 0, vx: 0, vy: 0 }); peds[0].wait = 0;
  return { peds, G: makeGrimpeurs(1, entour()) };
}
function va(a: { peds: Ped[]; G?: Grimpeurs }, go: PedGo | null, s: number, chaque?: () => void): void {
  for (let i = 0; i < Math.round(s / DT); i++) { stepPeds(a.peds, [], DT, [go], undefined, 1, [], a.G); chaque?.(); }
}
const heras = () => seul(102.8, 90);

describe('piétons et escalade', () => {
  it('seuls la fuite en courant et la poursuite pour frapper donnent le droit de grimper', () => {
    const m = makeMind(1);
    expect(grimpant(m)).toBe(false);
    flee(m, 1, 0); expect(grimpant(m)).toBe(true);
    flee(m, 1, 0, NPC_WALK); expect(grimpant(m)).toBe(false);
    chase(m, A_PUNCH, 3); expect(grimpant(m)).toBe(true);
    chase(m, A_HUG, 3); expect(grimpant(m)).toBe(false);
  });
  it('en fuite, il passe la ligne Heras ; calme, ou sans l’escalade, il bute dessus', () => {
    const a = heras(); let haut = 0;
    va(a, cours(1, 0), 3, () => { haut = Math.max(haut, a.peds[0].fly.alt); });
    expect(a.peds[0].st.x).toBeGreaterThan(105);
    expect(haut).toBeGreaterThan(1.9);
    expect(a.peds[0].fly.alt).toBe(0);
    const calme = heras(); va(calme, cours(1, 0, false), 3);
    expect(calme.peds[0].st.x).toBeLessThan(104.3);
    const sans = { peds: heras().peds }; va(sans, cours(1, 0), 3);
    expect(sans.peds[0].st.x).toBeLessThan(104.3);
  });
  it('calme mais de l’autre côté de ce qu’il a franchi, il repasse pour rentrer dans sa zone', () => {
    const a = heras(); va(a, cours(1, 0), 1.5);
    expect(a.G.passe[0]).toBe(true);
    const p = a.peds[0]; p.tx = 100; p.ty = 90; a.G.x[0] = p.st.x;
    const dehors = () => { const z = PED_ZONES[p.zone]; return p.st.x < z[0] - 0.5 || p.st.x > z[1] + 0.5 || p.st.y < z[2] - 0.5 || p.st.y > z[3] + 0.5; };
    expect(dehors()).toBe(true);
    va(a, null, 3);
    expect(p.st.x).toBeLessThan(103);
  });
  it('monté sur la scène en fuyant, il n’y reste pas, même sans consigne', () => {
    const a = seul(STAGE.x - STAGE.hw - 2, STAGE.y); let haut = 0;
    va(a, cours(1, 0), 1.4, () => { haut = Math.max(haut, a.peds[0].fly.alt); });
    expect(haut).toBeCloseTo(STAGE.z, 2);
    va(a, null, 14);
    expect(a.peds[0].fly.alt).toBe(0);
    expect(a.G.g[0].mv).toBe(AUCUN);
  });
  it('un ami monte me rejoindre, attend à côté de moi, puis redescend avec moi', () => {
    const a = seul(STAGE.x - STAGE.hw - 2, STAGE.y), p = a.peds[0];
    const moi = { x: STAGE.x - 1, y: STAGE.y, h: 0, v: 0, car: false, z: STAGE.z };
    const suit = (s: number) => { for (let i = 0; i < s / DT; i++) va(a, p.fly.alt > 0 ? ordreLaHaut(p.st, p.fly.alt, moi) : cours(moi.x > p.st.x ? 1 : -1, 0), DT); };
    suit(12);
    expect(p.fly.alt).toBeCloseTo(STAGE.z, 2);
    expect(Math.abs(p.st.x - moi.x)).toBeLessThan(1.7);
    moi.x = STAGE.x - STAGE.hw - 4; moi.z = 0;
    suit(4);
    expect(p.fly.alt).toBe(0);
    expect(p.st.x).toBeLessThan(STAGE.x - STAGE.hw);
  });
  it('renversé en plein geste : le geste cesse, il retombe hors de l’obstacle', () => {
    const a = heras(), p = a.peds[0]; let n = 0;
    while (a.G.g[0].mv === AUCUN && n++ < 200) va(a, cours(1, 0), DT);
    expect([APPUI, GRIMPER]).toContain(a.G.g[0].mv);
    va(a, cours(1, 0), 0.3);
    knockPed(p, 2, 0); va(a, null, 0.05);
    expect(a.G.g[0].mv).toBe(AUCUN);
    expect(p.fly.alt).toBe(0);
    va(a, null, 7);
    expect(p.down).toBe(0); expect(p.z).toBe(0);
    expect(enHauteur(a.G, 0, p)).toBe(false);
    expect(conduitGrimpe(a.G, 0, p, null, DT)).toBe(false);
  });
});

// Longue simulation : 36 promeneurs qui fuient dans des directions tirées au sort, puis se calment.
const enfonce = (x: number, y: number) => STATICS.some(o => (o.kind === 'circle' ? det.hypot(x - o.x, y - o.y) - o.r
  : det.hypot(x - Math.max(o.x - o.hw, Math.min(x, o.x + o.hw)), y - Math.max(o.y - o.hh, Math.min(y, o.y + o.hh)))) < WALKER_R - 0.08);
function longue(graine: number, escalade: boolean) {
  const N = 36, peds = makePeds(N, 77 + graine), props = makeProps(), G = escalade ? makeGrimpeurs(N, entour({ props, gens: peds.map(p => p.st) })) : undefined;
  let r = graine * 977 + 1; const tire = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296;
  const go: (PedGo | null)[] = new Array(N).fill(null);
  let gestes = 0, hors = 0, long = 0; const avant = new Array(N).fill(AUCUN), duree = new Array(N).fill(0);
  for (let n = 0; n < 300 / DT; n++) {
    if (n % 180 === 0) for (let i = 0; i < N; i++) { const a = tire() * 2 * Math.PI; go[i] = n < 120 / DT && tire() < 0.6 ? cours(det.cos(a), det.sin(a)) : null; }
    stepPeds(peds, [], DT, go, props, N, [], G);
    if (!G) continue;
    for (let i = 0; i < N; i++) {
      const mv = G.g[i].mv; if (mv !== AUCUN && avant[i] === AUCUN) gestes++; avant[i] = mv;
      duree[i] = enHauteur(G, i, peds[i]) ? duree[i] + DT : 0; long = Math.max(long, duree[i]);
      if (Math.abs(peds[i].st.x) > WORLD.halfW || Math.abs(peds[i].st.y) > WORLD.halfH) hors++;
    }
  }
  const coinces = peds.filter((p, i) => i !== 6 && enfonce(p.st.x, p.st.y)).length;
  const loin = peds.filter(p => { const z = PED_ZONES[p.zone]; return p.st.x < z[0] - 1 || p.st.x > z[1] + 1 || p.st.y < z[2] - 1 || p.st.y > z[3] + 1; }).length;
  return { gestes, hors, long, coinces, loin, enLAir: G ? peds.filter((p, i) => enHauteur(G, i, p)).length : 0 };
}
describe('longue simulation', () => {
  for (const graine of [0, 1, 2]) it(`graine ${graine} : personne dans le décor, hors carte, resté là-haut ou enfermé`, () => {
    const a = longue(graine, true), sans = longue(graine, false);
    expect(a.gestes).toBeGreaterThan(5);
    expect(a.hors).toBe(0);
    expect(a.coinces).toBeLessThanOrEqual(sans.coinces);
    expect(a.enLAir).toBe(0);
    expect(a.long).toBeLessThan(13);
    expect(a.loin).toBeLessThanOrEqual(sans.loin);
  }, 60000);
});

describe('geste d’un autre joueur', () => {
  it('le message se relit à l’identique, avance, finit ; les valeurs hors bornes sont refusées', () => {
    const g = makeGrimpe(); Object.assign(g, { mv: GRIMPER, dur: 1, h: 1.7, z1: 1.7, ex: 12.34, ey: -5, dx: 1, dy: 0 });
    const lu = makeGrimpe();
    expect(lireGrimpe(lu, msgGrimpe(g))).toBe(true);
    expect(lu.z1).toBe(1.7);
    expect([lu.mv, lu.dur, lu.h, lu.ex, lu.ey, lu.dx, lu.dy, lu.t]).toEqual([GRIMPER, 1, 1.7, 12.34, -5, 1, 0, 0]);
    ageGrimpe(lu, 0.25); expect(lu.t).toBe(0.25);
    ageGrimpe(lu, 1); expect(lu.mv).toBe(AUCUN);
    for (const faux of [{ mv: 9 }, { mv: 1.5 }, { h: 6 }, { d: 0 }, { x: 'a' }, { dx: 4 }]) expect(lireGrimpe(makeGrimpe(), { ...msgGrimpe(g), ...faux }), JSON.stringify(faux)).toBe(false);
  });
});
