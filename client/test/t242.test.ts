// T242 : personne n'a l'air bloqué. B433 : nul n'est envoyé (file, but, flânerie) là où il resterait contre quelque chose ;
// B457 : les suiveurs accompagnent leur meneur à la file au lieu de l'attendre au bord de leur zone, et marchent d'un seul tenant.
import { afterAll, describe, expect, it } from 'vitest';
import { hypot } from '@shared/maths';
import { makePeds, stepPeds, type Ped, type PedGo } from '@shared/peds';
import { K_CROSS, K_LOOK, makeGoals, stepGoals } from '@shared/but';
import { BUTE, COUNTER, GENS_MAX, makeCrepes, seedCrepes, stepCrepes, TRUCK, VENDOR } from '@shared/crepes';
import { makeGrimpeurs } from '@shared/comportements/grimpe';
import { suitMeneur } from '@shared/comportements/groupe';
import { REGARDER } from '@shared/comportements/regarder';
import { TRAVERSER } from '@shared/comportements/traverser';
import { marcheLibre } from '@shared/comportements/voie';
import { makeProps, PED_ZONES, propNearest, STATICS, staticGap } from '@shared/world';
import { poserFestival } from '@shared/festival';
import { poserCube } from '@shared/cube';

const DT = 1 / 60, AMB = 36, props = makeProps();
const place = (p: Ped, x: number, y: number) => { p.st.x = p.tx = x; p.st.y = p.ty = y; p.st.vx = p.st.vy = 0; p.wait = 0; };
const nuit = (on: boolean) => { poserFestival(on); poserCube(on); };
afterAll(() => nuit(false));

describe('marche à blanc (B433)', () => {
  it('la balustrade de x = 85,5 arrête, l’espace libre à côté non', () => {
    expect(marcheLibre(90, 20, 80, 20, props, null)).toBe(false);
    expect(marcheLibre(75, 20, 65, 20, props, null)).toBe(true);
  });
  it('un mât se contourne ; l’obélisque abordé pile en face, non', () => {
    const mat = STATICS.find(s => s.tag === 'edgelamp')!;
    expect(marcheLibre(mat.x - 4, mat.y + 0.15, mat.x + 4, mat.y + 0.15, props, null)).toBe(true);
    expect(marcheLibre(-8, 0, 8, 0, props, null)).toBe(false);
  });
  it.each([[-11.7, 33.1, false], [-11.7, 33.1, true]])('du camion au passage de (%d ; %d), nuit : %s', (x, y, n) => {
    nuit(n);
    expect(marcheLibre(50.43, -39.31, x, y, props, null)).toBe(!n);
    nuit(false);
  });
  it('la file n’appelle pas qui resterait derrière la balustrade, mais appelle qui a la voie libre', () => {
    const appelle = (x: number, y: number) => {
      const peds = makePeds(9), q = makeCrepes(9), go: (PedGo | null)[] = new Array(9).fill(null);
      for (let n = 0; n < 600; n++) {
        for (const [i, p] of peds.entries()) { p.lead = p.grp = -1; if (i !== VENDOR) { place(p, i ? 0 : x, i ? 150 : y); p.amp = i ? 0 : 1; } }
        go.fill(null); stepCrepes(q, peds, 9, go, null, DT, undefined, props);
        if (q.line.includes(0)) return true;
      }
      return false;
    };
    expect(appelle(88, 20)).toBe(false);
    expect(appelle(70, -20)).toBe(true);
  });
});

/** La vie ordinaire (file, buts, groupes), sans joueur ni voitures. */
function vie(seed: number, s: number) {
  const N = 36, peds = makePeds(N, 77 + seed), goals = makeGoals(AMB, 5151 + seed), q = makeCrepes(AMB, 1337 + seed), go: (PedGo | null)[] = new Array(N).fill(null);
  const esc = makeGrimpeurs(N, { voitures: [], cars: [], props, gens: peds.map(p => p.st) }), o = { x: 0, y: 0 };
  const ax = new Float64Array(N), ay = new Float64Array(N), at = new Float64Array(N), mt = new Float64Array(N);
  const R = { pris: 0, attente: 0, courts: 0, servis: 0, gens: 0 };
  seedCrepes(q, peds, AMB);
  const contre = (x: number, y: number) => STATICS.some(t => staticGap(t, x, y) < 0.5) || props.some(t => { propNearest(t, x, y, o); return hypot(o.x - x, o.y - y) - t.r < 0.5; });
  for (let n = 0; n < s / DT; n++) {
    go.fill(null);
    stepCrepes(q, peds, AMB, go, null, DT, undefined, props);
    stepGoals(goals, peds, AMB, go, [], DT, i => q.arr[i] >= 0, props);
    stepPeds(peds, [], DT, go, props, AMB, [], esc);
    let un = false, gens = 0;
    for (let i = 0; i < N; i++) {
      if (i === VENDOR) continue;
      const p = peds[i], st = p.st;
      if (hypot(st.x - 49, st.y - COUNTER.y) < 7) gens++;
      // sous une consigne, il marche et reste dans un rond de 1 m pendant 5 s, contre un objet
      if (!go[i] || go[i]!.speed <= 0 || hypot(st.x - ax[i], st.y - ay[i]) > 1) { ax[i] = st.x; ay[i] = st.y; at[i] = 0; }
      else { const t = at[i]; at[i] += DT; if (t <= 5 && at[i] > 5 && contre(st.x, st.y)) R.pris++; }
      if (p.lead < 0) continue;
      const L = peds[p.lead].st, z = PED_ZONES[p.zone];
      if ((L.x < z[0] || L.x > z[1] || L.y < z[2] || L.y > z[3]) && p.amp < 0.2 && hypot(L.x - st.x, L.y - st.y) > 2) un = true;
      if (p.amp > 0.2) mt[i] += DT; else { if (mt[i] > 0 && mt[i] < 0.75) R.courts++; mt[i] = 0; }
    }
    if (un) R.attente += DT / s;
    R.gens = Math.max(R.gens, gens);
  }
  R.servis = q.served;
  return R;
}

describe('vie ordinaire, quatre graines de cinq minutes', () => {
  it.each([false, true])('nuit : %s', n => {
    nuit(n);
    const L = [101, 104, 108, 203].map(g => vie(g, 300));
    nuit(false);
    const somme = (k: keyof (typeof L)[0]) => L.reduce((a, r) => a + r[k], 0);
    expect(somme('pris')).toBeLessThanOrEqual(2);
    expect(somme('attente') / L.length).toBeLessThan(0.1);
    expect(somme('courts')).toBeLessThan(80);
    expect(somme('servis')).toBeGreaterThan(40);
    expect(Math.max(...L.map(r => r.gens))).toBeLessThanOrEqual(GENS_MAX + 2);
  });
});

describe('un but n’est pris que si l’on y arrive (B433)', () => {
  it.each([['regarder', REGARDER, K_LOOK], ['traverser', TRAVERSER, K_CROSS]] as const)('%s', (_nom, but, kind) => {
    let pris = 0, refus = 0;
    for (let g = 0; g < 150; g++) {
      const peds = makePeds(AMB), goals = makeGoals(AMB, 900 + g);
      for (let i = 0; i < AMB; i++) {
        if (i === VENDOR || peds[i].lead >= 0) continue;
        // sorti de sa zone (la file, une poursuite), jusqu'à 25 m : une balustrade ou un socle peut l'en séparer
        const s = peds[i].st, z = PED_ZONES[peds[i].zone];
        s.x = z[0] - 25 + (g * 7919 + i * 104729) % 10007 / 10007 * (z[1] - z[0] + 50); s.y = z[2] - 25 + (g * 6151 + i * 3571) % 9973 / 9973 * (z[3] - z[2] + 50);
        but.debut!({ g: goals, peds, i, u: 0.9, props, shown: peds.length, go: [], variante: () => false });
        if (goals.kind[i] !== kind) { refus++; continue; }
        pris++;
        expect(marcheLibre(s.x, s.y, goals.x[i], goals.y[i], props, z), `graine ${g}, promeneur ${i}`).toBe(true);
      }
    }
    expect(pris).toBeGreaterThan(100); expect(refus).toBeGreaterThan(0);
  });
});

/** Neuf personnes rangées au loin, le vendeur à son poste ; à chacun de placer les siennes. */
function scene(n = 9) {
  const peds = makePeds(n), q = makeCrepes(n), go: (PedGo | null)[] = new Array(n).fill(null);
  for (const [i, p] of peds.entries()) if (i !== VENDOR) { place(p, 0, 140 + i); p.wait = 1e9; p.lead = p.grp = -1; }
  const pas = () => { go.fill(null); stepCrepes(q, peds, n, go, null, DT, undefined, props); stepPeds(peds, [], DT, go, props, n); };
  const suit = (i: number, L: number) => { peds[i].lead = peds[i].grp = peds[L].grp = L; peds[i].slot = 0.8; peds[i].wait = 0; };
  const attend = (i: number, s = 1e6) => { q.line.push(i); q.arr[i] = q.clock; q.leave[i] = q.clock + s; };
  return { peds, q, go, pas, suit, attend };
}

describe('suiveurs (B457)', () => {
  it.each([true, false])('le camion entre lui et son meneur : il en fait le tour (meneur dans la file : %s)', file => {
    const { peds, pas, suit, attend } = scene();
    // le meneur au comptoir, ou arrêté contre le flanc ouest ; le suiveur de l'autre côté
    place(peds[0], file ? COUNTER.x : TRUCK.x0 - 0.8, file ? COUNTER.y : TRUCK.y); peds[0].wait = 1e9; suit(1, 0);
    place(peds[1], TRUCK.x1 + (file ? 0.2 : 0.8), TRUCK.y + (file ? 4 : 0)); if (file) attend(0);
    let n = 0; while (n < 900 && hypot(peds[1].st.x - peds[0].st.x, peds[1].st.y - peds[0].st.y) > 1.5) { pas(); n++; }
    // dans la file : 6 s, 11 en butant contre le camion
    expect(n * DT).toBeLessThan(file ? 8 : 12);
  });
  it('tenu sur place, il renonce à accompagner son meneur au bout de BUTE s, pas avant', () => {
    const { peds, q, go, pas, suit, attend } = scene();
    place(peds[0], COUNTER.x, COUNTER.y); suit(1, 0); attend(0);
    let t = 0; do { place(peds[1], 30, -20); pas(); t += DT; } while (go[1] && t < 20);
    expect(t).toBeGreaterThan(BUTE - 0.1); expect(t).toBeLessThan(BUTE + 0.2); expect(q.cd[1]).toBeGreaterThan(60);
  });
  it.each([[1, true], [2, false]])('deux trios dans la file : un meneur et %d suiveur(s) appelés : %s (GENS_MAX)', (k, appele) => {
    const { peds, q, pas, suit, attend } = scene(18);
    for (const [L, m] of [[0, 0], [3, 1]]) { place(peds[L], COUNTER.x - m, COUNTER.y); for (const j of [1, 2]) { suit(L + j, L); place(peds[L + j], COUNTER.x - m, COUNTER.y + j); } attend(L, 20 + 6 * m); }
    for (let j = 1; j <= k; j++) suit(12 + j, 12);
    peds[12].grp = 12;
    for (let n = 0; n < 900; n++) { for (let j = 0; j <= k; j++) { place(peds[12 + j], 30, -30 + j); peds[12 + j].amp = 1; } pas(); if (q.line.includes(12)) break; }
    expect(q.line.includes(12)).toBe(appele); expect(6 + 1 + k > GENS_MAX).toBe(!appele);
  });
  it('un meneur dans la file a les siens à côté de lui, hors de leur zone', () => {
    const peds = makePeds(9), q = makeCrepes(9), go: (PedGo | null)[] = new Array(9).fill(null);
    for (const [i, p] of peds.entries()) if (i > 2 && i !== VENDOR) { place(p, 0, 140 + i); p.wait = 1e9; p.lead = p.grp = -1; }
    for (const i of [0, 1, 2]) { place(peds[i], 12, -38 + i); peds[i].st.h = 0; }
    q.line.push(0); q.arr[0] = -1; q.pres[0] = Infinity;
    let loin = 0;
    for (let n = 0; n < 2700; n++) {
      go.fill(null); stepCrepes(q, peds, 9, go, null, DT, undefined, props); stepPeds(peds, [], DT, go, props, 9);
      if (n > 300) for (const i of [1, 2]) loin = Math.max(loin, hypot(peds[i].st.x - peds[0].st.x, peds[i].st.y - peds[0].st.y));
    }
    expect(q.arr[0]).toBeGreaterThan(0);
    expect(peds[0].st.x).toBeGreaterThan(PED_ZONES[peds[1].zone][1] + 5);
    expect(loin).toBeLessThan(2.5);
    for (const i of [1, 2]) { expect(peds[i].amp).toBeLessThan(0.05); expect(Math.cos(peds[i].st.h)).toBeGreaterThan(0.8); }
  });
  it('à côté d’un meneur qui marche, la consigne ne saute pas quand la place passe à 25 cm', () => {
    const peds = makePeds(2), [L, p] = peds;
    L.st.x = L.st.y = 0; L.st.h = 0; L.st.vx = 0.6; L.st.vy = 0; p.lead = 0; p.slot = 0.8;
    const v = (e: number) => { p.st.x = -0.15; p.st.y = 0.8 + e; const f = suitMeneur(peds, p, 1.2); return [f.dx * f.speed, f.dy * f.speed]; };
    const a = v(0.249), b = v(0.251);
    expect(hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.01);
  });
  it.each([2, 3])('groupe de %d : le meneur fait demi-tour, personne ne passe à travers lui ni à travers l’autre', n => {
    const peds = makePeds(3), L = peds[0];
    for (const [i, p] of peds.entries()) { place(p, 30, i < n ? 20 + i * 0.01 : 60); p.grp = 0; p.lead = i && i < n ? 0 : -1; p.slot = i === 2 ? -0.8 : 0.8; p.speed = 1.3; }
    L.tx = 30; L.ty = 40; L.st.h = Math.PI / 2;
    peds[1].st.x = 29.2; peds[2].st.x = n > 2 ? 30.8 : 60;
    let pres = 9;
    for (let k = 0; k < 600; k++) {
      if (k === 200) L.ty = 10;
      stepPeds(peds, [], DT);
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) pres = Math.min(pres, hypot(peds[a].st.x - peds[b].st.x, peds[a].st.y - peds[b].st.y));
    }
    expect(L.st.y).toBeLessThan(25);
    expect(pres).toBeGreaterThan(0.6);
    for (let i = 1; i < n; i++) expect(hypot(peds[i].st.x - L.st.x, peds[i].st.y - L.st.y)).toBeLessThan(1.2);
  });
});

describe('dans la marge de sa zone (0,5 m), une consigne finie', () => {
  it.each([0, 1, 2, 3])('bord %d : il y rentre à pied, sans être posé d’un coup sur le bord', b => {
    const { peds, pas } = scene(), p = peds[0], z = PED_ZONES[p.zone], cx = (z[0] + z[1]) / 2, cy = (z[2] + z[3]) / 2;
    place(p, b === 0 ? z[0] - 0.45 : b === 1 ? z[1] + 0.45 : cx, b === 2 ? z[2] - 0.45 : b === 3 ? z[3] + 0.45 : cy); if (b > 1) p.st.x += 5; p.wait = 1e9;
    const hors = () => Math.max(z[0] - p.st.x, p.st.x - z[1], z[2] - p.st.y, p.st.y - z[3]);
    expect(hors()).toBeCloseTo(0.45, 5);
    let n = 0, saut = 0, amp = 0;
    while (n < 120 && hors() > 1e-9) { const x = p.st.x, y = p.st.y; pas(); saut = Math.max(saut, hypot(p.st.x - x, p.st.y - y)); amp = Math.max(amp, p.amp); n++; }
    expect(saut).toBeLessThan(0.03); expect(n * DT).toBeGreaterThan(0.2); expect(n * DT).toBeLessThan(0.6); expect(amp).toBeGreaterThan(0.8);
  });
});
