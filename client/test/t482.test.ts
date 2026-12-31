// T482 : les enfants devant les vitrines et leurs parents, avec le vrai jeu (pas, pnj, foule, coups) et la vraie simulation du boulevard ; rendu,
// son, réseau et interface remplacés par des vides. Un poing, un pied et une voiture les atteignent, ils se relèvent et reprennent
// leur place ; ni prise, ni câlin, ni coup au sol sur un enfant, qui ne frappe personne. Le dessin : enfants-dessin.test.ts.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { ENF_V, makeBody, makePeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeCrepes } from '@shared/comportements/file-crepes';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import { makeMinds, type Mind } from '@shared/npc';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient, type AmbCrowd } from '@shared/ambiance';
import { makeGoals } from '@shared/but';
import { accorder, peupler, reserver, tenue } from '@shared/comportements/vie-zones';
import { ACCROUPI, estEnfant, GENS, genVitrine, poserVitrines, VITRINES, type Personne } from '@shared/comportements/enfants';
import { makeProps, ouvrirZone, staticGap, STATICS } from '@shared/world';
import type { ZoneSim } from '@shared/zones';
import { makeGrimpe } from '@shared/escalade';
import { auSol, punchable } from '@shared/punch';
import { takeable } from '@shared/takedown';
import { reachable } from '@shared/cibles';
import { canKick, canPunch, canTake } from '@shared/actor';
import { setNowMs } from '../src/jeu/etat';
// @ts-expect-error : module d'essai sans types
import { boulevard } from './blocs-zone.mjs';

const M = vi.hoisted(() => { const v = () => {}; return { allCarStates: [], world: { props: [] }, PED_N: 42, PED_AMB: 36, PROMO_N: 6, SLOT_REMOTE: 50, SLOT_MAX: 60, DT: 1 / 60, PARK: [-190, -190], el2: () => ({ classList: { add: v, remove: v, toggle: v } }) } as Record<string, any>; });
const H = vi.hoisted(() => ({ x: 0, y: 0, dits: [] as [number, number][], leves: [] as unknown[][], net: { online: false, id: 1, roster: new Map() } as Record<string, unknown> }));
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', async () => (await import('./module-souple')).souple(M));
const V = vi.hoisted(() => ({ mode: 'foot', driving: -1 }));
vi.mock('../src/jeu/voiture', () => ({ get mode() { return V.mode; }, get driving() { return V.driving; }, carFree: () => true, knockPropBy: rien, myState: () => ({}) }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false, entreLooping: rien, looping: () => false }));
vi.mock('../src/jeu/explosions', () => ({ crash: rien, derive: () => 0, enVrille: () => false, horsService: () => false, obstacle: rien, parkedHit: () => -1, reglages: () => M.cfg, stepEpaves: rien, tonneau: rien, vrille: rien, heurt: {}, FIXE: 0, MOBILIER: 1 }));
vi.mock('../src/jeu/reseau', () => ({ get remotes() { return []; }, simulated: () => true }));
vi.mock('../src/jeu/vie-zones', () => ({ seLever: (p: number, s: unknown, ou: unknown) => H.leves.push([p, s, ou]), vieLa: () => false, pasVieZone: rien, fouleDort: () => false }));
vi.mock('../src/jeu/actions', () => ({ touchesActions: rien, pasActions: rien }));
vi.mock('../src/jeu/passage', () => ({ stepPassage: () => false }));
vi.mock('../src/jeu/elephants', () => ({ placerElephants: rien, stepElephants: rien }));
vi.mock('../src/jeu/noel', async () => { const { foot } = await import('../src/tuning'); return { garerCirculation: rien, gelee: () => false, marche: () => foot, pasGlisse: rien, patiner: rien, retenir: rien }; });
vi.mock('../src/jeu/biathlon', () => ({ enTir: () => false, stepBiathlon: rien }));
vi.mock('../src/jeu/stade', () => ({ guider: () => false, pasStade: rien }));
vi.mock('../src/jeu/emoticones', () => ({ npcReact: rien, npcDit: (k: number, e: number) => H.dits.push([k, e]) }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => false }));
vi.mock('../src/densite', () => ({ fleeBonus: () => 0 }));
vi.mock('../src/personnages/eclaircie', () => ({ eclaircir: rien }));
vi.mock('../src/personnages/sosies', () => ({ sosieFile: () => false, sosieGroupe: () => false }));
vi.mock('../src/people', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'actDuration' ? () => 1 : 1) }));
vi.mock('../src/input', () => ({ readCarInput: () => ({ throttle: 0, brake: 0, steer: 0, handbrake: false }), readStick: () => ({ x: H.x, y: H.y }), releaseAll: () => { H.x = H.y = 0; }, el: rien }));
vi.mock('../src/audio', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : rien) }));
vi.mock('../src/net', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'net' ? H.net : rien) }));
vi.stubGlobal('requestAnimationFrame', () => 0);

const N = 36, TOUT = 42;
let horloge = 1e6, me: Ped, peds: Ped[], minds: Mind[], crowd: AmbCrowd;
const world = { props: makeProps() }, BASE = addAmbient(makeCrowd(), world.props);
// foule.ts lit l'emprise de la foule et le mobilier à son chargement
Object.assign(M, { crowd: BASE, world });
const { paquet, ouest, est } = await boulevard();
ouvrirZone(paquet.sim as ZoneSim, -1);
const { step } = await import('../src/jeu/pas');
const { impacts, punch, kick } = await import('../src/jeu/coups');
const { hugged, posing } = await import('../src/jeu/calins');
const { duos, findTake } = await import('../src/jeu/plaquage');
const { specSkipEnf } = await import('../src/jeu/foule');
const { setNearPlayer } = await import('../src/jeu/etat');
const { grimpeurs, maGrimpe } = await import('../src/jeu/escalade');
const { temoins } = await import('../src/jeu/temoins');
beforeEach(() => {
  peds = makePeds(TOUT); me = makeBody(makeWalker(-60, -100, 0)); minds = makeMinds(TOUT);
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: -150, vx: 0, vy: 0 }); p.grp = p.lead = -1; p.wait = 1e6; });
  crowd = reserver(addAmbient(makeCrowd(), world.props)); for (const z of ['haussmann', 'opera']) poserVitrines(crowd, z, true); accorder(crowd, tenue(crowd));
  temoins.auteurs.clear(); temoins.peds.clear(); temoins.foule.clear();
  H.x = H.y = 0; H.dits.length = 0; H.leves.length = 0; V.mode = 'foot'; V.driving = -1; impacts.length = duos.length = 0; hugged.clear(); posing.clear();
  horloge += 1e6; setNowMs(horloge); setNearPlayer(-1);
  const voitures: CarState[] = [makeCar(-60, -180, 0)]; M.allCarStates.length = 0; M.allCarStates.push(voitures[0]);
  const promo = new Int16Array(6).fill(-1), pedOn = new Uint8Array(TOUT);
  const refreshPedOn = () => { for (let i = 0; i < TOUT; i++) pedOn[i] = i < N || promo[i - N] >= 0 ? 1 : 0; }; refreshPedOn();
  Object.assign(M, {
    fx: { puff: rien }, npcTrace: {}, parked: [], cfg: DEFAULT_CAR, ai: [], AI_N: 0, avoid: [], balloons: makeBalloons(), fleetModels: [0],
    cars: voitures.map(s => ({ s, px: s.x, py: s.y, ph: s.h, touched: 0, remote: false, rvx: 0, rvy: 0, cabre: { a: 0 }, drift: { t: 0 }, patine: { on: false, k: 0, w: 0 }, tour: null, pose: { z: 0 } })),
    crowd, folk: [], honkAt: [], lap: makeLap(), meBody: me, minds, coinGot: [], coins: { show: rien }, promo, promoCalm: new Float32Array(6), pedOn, refreshPedOn, shown: (i: number) => pedOn[i] === 1,
    obstacles: [], pedCars: [], pedFlyIn: new Map(), pedGo: peds.map(() => null), peds, pedSt: peds.map(p => p.st), crowdShown: N, pedVus: N, cands: [], movers: [], crepes: makeCrepes(N), goals: makeGoals(N),
    people: { silhouette: (k: number) => k, entree: rien }, concertView: { montre: () => true, look: rien, sortir: rien, pas: () => 0 },
    spontRng: { r: 1, me: 1e9 }, SLOT_ME: 99, SLOT_PED: 0, specPos: Array.from({ length: crowd.n }, (_, i) => ({ x: specX(crowd, i), y: specY(crowd, i) })), TOUCH_MS: 500, walker: me.st, wPrev: { x: 0, y: 0, h: 0 },
  });
  for (const g of [maGrimpe, ...grimpeurs.g]) Object.assign(g, makeGrimpe());
  grimpeurs.haut.fill(0); grimpeurs.bloq.fill(0);
});
const moiA = (x: number, y: number) => { Object.assign(me.st, { x, y, vx: 0, vy: 0 }); me.sur = me.fly.alt = 0; };
const sortis = () => [...M.promo as Int16Array].filter(i => i >= 0);
const placeDe = (i: number) => N + (M.promo as Int16Array).indexOf(i);

const un = () => { setNowMs(horloge += 1000 / 60); step(); };
const place = (p: Personne) => crowd.vitr! + p.n;
const pas = (s: number) => { for (let k = 0; k < s * 60; k++) un(); };
/** Distance (m) au solide le plus proche. */
const jeuDe = (x: number, y: number) => STATICS.reduce((m, q) => Math.min(m, staticGap(q, x, y)), 99);
/** Un enfant que rien ne sépare de la rue : personne derrière lui à moins de 1,1 m dans son dos. */
const degage = (p: Personne) => GENS.every(q => q === p || q.v !== p.v || q.b >= p.b - 0.1 || Math.abs(q.a - p.a) > 1);
const ENFANTS = GENS.filter(p => estEnfant(p) && degage(p)), PARENTS = GENS.filter(p => !estEnfant(p) && degage(p));
const derriere = (p: Personne, d: number) => { const c = Math.cos(VITRINES[p.v].h), n = Math.sin(VITRINES[p.v].h); moiA(p.x - c * d, p.y - n * d); me.st.h = Math.atan2(p.y - me.st.y, p.x - me.st.x); };
const corps = (i: number): Ped | null => sortis().includes(i) ? peds[placeDe(i)] : null;
const ecart = (i: number) => { const p = GENS[i - crowd.vitr!], q = corps(i); return q ? Math.hypot(q.st.x - p.x, q.st.y - p.y) : Math.hypot(crowd.ox[i], crowd.oy[i]); };
/** Attend qu'il soit rentré dans la foule, à sa place et tourné vers sa vitrine ; rend le temps (s), 99 sinon. */
const rentre = (i: number, max = 25) => { for (let k = 0; k < max * 60; k++) { un(); if (!sortis().includes(i) && ecart(i) < 0.03) return k / 60; } return 99; };

describe('un coup, une voiture atteignent un enfant ; il se relève et reprend sa place', () => {
  it('trois poings : il recule, puis tombe, puis revient', () => {
    const p = ENFANTS[0], i = place(p); derriere(p, 1.05); let titube = 0, tombe = 0;
    for (let c = 0; c < 3; c++) { punch(); for (let k = 0; k < 50; k++) { un(); const q = corps(i); if (q) { titube = Math.max(titube, q.stag); tombe = Math.max(tombe, q.down); } } const q = corps(i); if (q) { moiA(q.st.x - Math.cos(p.h) * 1.05, q.st.y - Math.sin(p.h) * 1.05); me.st.h = p.h; } }
    expect(titube, 'il titube').toBeGreaterThan(0.5); expect(tombe, 'il tombe').toBeGreaterThan(2);
    moiA(p.x - 9, p.y - 9); expect(rentre(i), 'il se relève et revient').toBeLessThan(15); expect(crowd.out[i]).toBe(0);
  });
  it('un pied : il recule, puis revient', () => {
    const p = ENFANTS[1], i = place(p); derriere(p, 1.1); kick(); let titube = 0; for (let k = 0; k < 60; k++) { un(); titube = Math.max(titube, corps(i)?.stag ?? 0); }
    expect(titube).toBeGreaterThan(0.5); moiA(p.x - 9, p.y - 9); expect(rentre(i)).toBeLessThan(15);
  });
  it('témoin : le même poing deux mètres trop loin ne sort personne de la foule', () => { derriere(ENFANTS[0], 4); punch(); pas(0.6); expect(sortis()).toEqual([]); });
  for (const v of [14, 6]) it(`une voiture à ${v} m/s : il tombe près du sol, sans traverser la façade, puis revient`, () => {
    const p = ENFANTS[0], i = place(p), car = (M.cars as { s: CarState }[])[0].s, w = VITRINES[p.v], c = Math.cos(w.h), n = Math.sin(w.h);
    Object.assign(car, { x: p.x - c * 4, y: p.y - n * 4, h: w.h, vx: c * v, vy: n * v }); V.mode = 'car'; V.driving = 0; moiA(-60, -100);
    let tombe = 0, haut = 0, vite = 0, jeu = 9;
    for (let k = 0; k < 150; k++) { un(); const q = corps(i); if (!q) continue; tombe = Math.max(tombe, q.down); haut = Math.max(haut, q.z); vite = Math.max(vite, Math.hypot(q.st.vx, q.st.vy)); jeu = Math.min(jeu, jeuDe(q.st.x, q.st.y)); }
    expect(tombe).toBeGreaterThan(2); expect(haut).toBeLessThan(0.2); expect(vite).toBeLessThan(ENF_V * 1.06); expect(jeu, 'hors de la façade').toBeGreaterThan(0.25);
    Object.assign(car, { x: -60, y: -180, vx: 0, vy: 0 }); expect(rentre(i)).toBeLessThan(20);
  });
  it('un parent suit la règle commune : renversé, il revient lui aussi', () => {
    const p = PARENTS.find(q => q.role !== ACCROUPI)!, i = place(p); derriere(p, 1.05); punch(); pas(0.5); expect(corps(i)?.stag).toBeGreaterThan(0); moiA(p.x - 9, p.y - 9); minds[placeDe(i)].calm = true; expect(rentre(i)).toBeLessThan(20);
  });
});

describe('ce qu\'un enfant ne subit ni ne fait', () => {
  it('ni prise, ni câlin : ses places sont sautées, sorti de la foule aussi ; témoin, un parent est prenable', () => {
    for (const p of GENS) expect(specSkipEnf(place(p)), `personne ${p.n}`).toBe(estEnfant(p));
    const e = ENFANTS[1]; derriere(e, 1.0); kick(); pas(1.6); const q = corps(place(e))!; expect(q.enf).toBe(true); expect(punchable(q), 'debout de nouveau').toBe(true); expect(takeable(q)).toBe(false); expect(reachable(q, false)).toBe(false);
    expect([canPunch(q), canKick(q), canTake(q)]).toEqual([false, false, false]);
    const t = { ...q, enf: false }; expect([takeable(t), reachable(t, false), canPunch(t), canKick(t), canTake(t)]).toEqual([true, true, true, true, true]);
    const p = PARENTS[0]; derriere(p, 0.9); const f = findTake(); expect(f?.ped).toBe(-2 - place(p));
  });
  it('à terre, un coup ne l\'atteint pas ; témoin, un adulte si', () => {
    const p = ENFANTS[0], i = place(p); derriere(p, 1.05); kick(); pas(0.6); const q = corps(i)!; Object.assign(q, { stag: 0, down: 4, tilt: Math.PI / 2, z: 0 }); q.st.vx = q.st.vy = 0;
    expect(auSol(q)).toBe(false); expect(auSol({ ...q, enf: false })).toBe(true);
    pas(1.2); const x = q.st.x, y = q.st.y; moiA(x - Math.cos(p.h), y - Math.sin(p.h)); me.st.h = p.h; punch(); expect(impacts.some(t => t.to === placeDe(i))).toBe(false); pas(0.5); expect(Math.hypot(q.st.x - x, q.st.y - y)).toBeLessThan(0.02);
  });
  it('sa place de réserve rendue, la personne suivante n\'est pas un enfant', () => {
    const p = ENFANTS[1], i = place(p); derriere(p, 1.1); kick(); pas(0.6); const k = placeDe(i); moiA(p.x - 9, p.y - 9); rentre(i);
    const a = PARENTS[0]; derriere(a, 1.05); punch(); pas(0.5); expect(placeDe(place(a))).toBe(k); expect(peds[k].enf).toBe(false); expect(minds[k].calm).toBe(false);
  });
});

describe('les places', () => {
  it('chacun tient debout à sa place : à 40 cm au moins de tout solide, à 0,45 m des autres', () => {
    for (const p of GENS) { expect(jeuDe(p.x, p.y), `personne ${p.n}`).toBeGreaterThan(0.4); for (const q of GENS) if (q.n < p.n) expect(Math.hypot(p.x - q.x, p.y - q.y), `${p.n} et ${q.n}`).toBeGreaterThan(0.45); }
    expect(GENS.filter(estEnfant).length).toBeGreaterThan(GENS.length / 2);
  });
  it('le trottoir reste libre : aucun passant du boulevard ne passe à moins de 55 cm d\'eux, et il reste 2 m entre eux et ce qui borde la chaussée', () => {
    // T559 : chaque lieu peuple le sien
    const marcheurs = [ouest, est].flatMap(z => peupler(z.paquet.sim as ZoneSim, z.paquet.vie, z.cat!).liste.filter(q => q.kind)); expect(marcheurs.length).toBeGreaterThan(50); let pire = 9;
    for (const q of marcheurs) for (const p of GENS) { const s = Math.max(0, Math.min(q.len, (p.x - q.x) * q.ux + (p.y - q.y) * q.uy)); pire = Math.min(pire, Math.hypot(q.x + q.ux * s - p.x, q.y + q.uy * s - p.y)); }
    console.log('passants', marcheurs.length, 'au plus près', pire.toFixed(2)); expect(pire).toBeGreaterThan(0.55);
    for (const p of GENS) { const c = Math.cos(VITRINES[p.v].h), n = Math.sin(VITRINES[p.v].h); for (let d = 0.8; d <= 2.8; d += 0.25) expect(jeuDe(p.x - c * d, p.y - n * d), `derrière ${p.n}, ${d} m`).toBeGreaterThan(0); }
  });
  it('sans personne autour ils ne bougent pas ; un corps qui passe les écarte, ils reviennent ; la zone fermée, ils sont absents', () => {
    pas(5); for (const p of GENS) expect(ecart(place(p))).toBe(0);
    const p = ENFANTS[0], i = place(p); moiA(p.x - Math.cos(p.h) * 0.45, p.y - Math.sin(p.h) * 0.45); pas(0.5); expect(ecart(i)).toBeGreaterThan(0.05); moiA(p.x - 9, p.y - 9); pas(6); expect(ecart(i)).toBeLessThan(0.03);
    for (const z of ['haussmann', 'opera']) poserVitrines(crowd, z, false); for (const q of GENS) { expect(crowd.out[place(q)]).toBe(1); expect(crowd.hx[place(q)]).toBeGreaterThan(3000); }
  });
  it('la personne d\'une place : seulement au bout de la foule', () => { expect(genVitrine(crowd, crowd.vitr! - 1)).toBeUndefined(); expect(genVitrine(crowd, crowd.vitr!)).toBe(GENS[0]); expect(crowd.n).toBe(crowd.vitr! + GENS.length); });
});
