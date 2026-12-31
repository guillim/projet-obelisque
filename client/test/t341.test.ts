// T341 : gens assis sur une margelle (voiture, joueur qui arrive, lever), initiatives du public (calme, places réservées), places
// du public ; avec le vrai jeu (pas, pnj, foule, coups), rendu, son, réseau et interface remplacés par des vides.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { makeBody, makePeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeCrepes } from '@shared/comportements/file-crepes';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import { makeMinds, type Mind } from '@shared/npc';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient, type AmbCrowd } from '@shared/ambiance';
import { collideStatics } from '@shared/walker';
import { makeGoals } from '@shared/but';
import { reserver } from '@shared/comportements/vie-zones';
import { makeProps } from '@shared/world';
import { makeGrimpe } from '@shared/escalade';
import { asseoirPlace, GENS_MARGELLES } from '@shared/comportements/margelles';
import { chemin, placeLevee } from '@shared/comportements/lever';
import { descente, descenteCote, leveeAssise, ASSISE_Z } from '@shared/siege';
import { spontanePublic, PUBLIC_RESERVE } from '@shared/comportements/public-spontane';
import { carVsCircle } from '@shared/car';
import { CONCERT } from '@shared/comportements/concert-public';
import type { Debut } from '@shared/comportements/etat';
import { STAGE, STAGE_FRONT } from '@shared/concert';
import { OSM_FOUNTAINS } from '@shared/map-data';
import { setNowMs } from '../src/jeu/etat';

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
const { step } = await import('../src/jeu/pas');
const { impacts } = await import('../src/jeu/coups');
const { hugged, posing } = await import('../src/jeu/calins');
const { duos } = await import('../src/jeu/plaquage');
const { promote, deboutDe } = await import('../src/jeu/foule');
const { setNearPlayer } = await import('../src/jeu/etat');
const { grimpeurs, maGrimpe } = await import('../src/jeu/escalade');
const { temoins } = await import('../src/jeu/temoins');
beforeEach(() => {
  peds = makePeds(TOUT); me = makeBody(makeWalker(-60, -100, 0)); minds = makeMinds(TOUT);
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: -150, vx: 0, vy: 0 }); p.grp = p.lead = -1; p.wait = 1e6; });
  crowd = reserver(asseoirPlace(addAmbient(makeCrowd(), world.props)));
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
const assis = () => GENS_MARGELLES.map((_, k) => BASE.n + k);
const bassin = (x: number, y: number) => Math.min(...OSM_FOUNTAINS.map(([fx, fy, r]) => Math.hypot(x - fx, y - fy) - r));
/** Les rangs d'assis : un seul au nord (0), un seul au sud (3), la paire du nord (1, 2). */
const SEULS = [0, 3, 4];

describe('T341 : une voiture contre quelqu\'un d\'assis sur une margelle', () => {
  for (const k of SEULS) for (const v of [14, 7, 3, 1.2]) it(`assis ${k}, ${v} m/s`, () => {
    const i = assis()[k], s = crowd.assis![i]!, c = Math.cos(s.h), n = Math.sin(s.h), car = (M.cars as { s: CarState }[])[0].s;
    Object.assign(car, { x: s.x + c * 3.4, y: s.y + n * 3.4, h: s.h + Math.PI, vx: -c * v, vy: -n * v }); V.mode = 'car'; V.driving = 0; moiA(-60, -100);
    let p = -1, tombe = false, dedans = 0, pierre = 9;
    for (let t = 0; t < 60 * 7; t++) {
      // à petite allure on avance au pas jusqu'à lui
      if (v < 2 && t < 60 * 6 && p < 0) { car.vx = -c * v; car.vy = -n * v; }
      un();
      if (p < 0 && sortis().includes(i)) p = placeDe(i);
      if (p < 0 || !sortis().includes(i)) continue;
      const q = peds[p]; tombe ||= q.down > 0;
      if (carVsCircle(car, DEFAULT_CAR, q.st.x, q.st.y, 0.05, false) >= 0) dedans++;
      pierre = Math.min(pierre, bassin(q.st.x, q.st.y));
    }
    expect(p, 'il quitte sa place').toBeGreaterThanOrEqual(0);
    expect(tombe).toBe(v > 1.6);
    expect(dedans, 'pas sous la voiture').toBe(0);
    expect(pierre, 'hors du bassin').toBeGreaterThan(0.2);
  });
});

describe('T341 : se lever sans passer à travers qui arrive', () => {
  for (const k of SEULS) it(`je marche droit sur l'assis ${k}`, () => {
    const i = assis()[k], s = crowd.assis![i]!, c = Math.cos(s.h), n = Math.sin(s.h);
    moiA(s.x + c * 2.5, s.y + n * 2.5); (M.walker as { h: number }).h = s.h + Math.PI;
    let p = -1, plus = 9, saut = 0, avant: { x: number; y: number } | null = null;
    // tout droit vers son siège, comme le stick poussé à fond
    for (let t = 0; t < 240; t++) {
      if (Math.hypot(me.st.x - s.x, me.st.y - s.y) > 0.3) { me.st.vx = -c * 1.4; me.st.vy = -n * 1.4; me.st.x += me.st.vx / 60; me.st.y += me.st.vy / 60; collideStatics(me.st); }
      un();
      if (p < 0 && sortis().includes(i)) p = placeDe(i);
      if (p < 0 || !sortis().includes(i)) continue;
      const q = peds[p].st; plus = Math.min(plus, Math.hypot(q.x - me.st.x, q.y - me.st.y));
      if (avant) saut = Math.max(saut, Math.hypot(q.x - avant.x, q.y - avant.y));
      avant = { x: q.x, y: q.y };
    }
    expect(p).toBeGreaterThanOrEqual(0);
    expect(plus, 'jamais dans mon corps').toBeGreaterThan(0.45);
    expect(saut, 'sans bond').toBeLessThan(0.12);
    const [, siege, ou] = H.leves[0] as [number, { x: number; y: number; h: number }, { x: number; y: number }];
    // le trajet dessiné, du siège à sa place debout, ne me traverse pas non plus
    const moi = { x: s.x + c * 0.45, y: s.y + n * 0.45 }, dx = ou.x - siege.x, dy = ou.y - siege.y, av = dx * c + dy * n, tr = dy * c - dx * n;
    for (let u = 0; u <= 1; u += 0.05) {
      // vérifié par placeLevee (chemin), puis tel qu'il est dessiné sur une margelle (descenteCote)
      const e = chemin(u, Math.abs(tr) > 0.05), q = descenteCote(1.05, u);
      for (const [kr, kt] of [[e.kr, e.kt], [q.recul, q.kt]]) { const a = av * (1 - kr), t = tr * (1 - kt);
        expect(Math.hypot(siege.x + a * c - t * n - moi.x, siege.y + a * n + t * c - moi.y)).toBeGreaterThan(0.35); }
    }
  });
  it('personne devant : droit devant ; encerclé : pas de place', () => {
    const s = crowd.assis![assis()[0]]!;
    expect(placeLevee(s, [], [], DEFAULT_CAR)!.t).toBe(0);
    const mur = Array.from({ length: 41 }, (_, j) => ({ x: s.sx - Math.sin(s.h) * (j - 20) * 0.3, y: s.sy + Math.cos(s.h) * (j - 20) * 0.3 }));
    expect(placeLevee(s, mur, [], DEFAULT_CAR)).toBeNull();
    moiA(s.sx, s.sy);
    const d = deboutDe(assis()[0])!; expect(Math.hypot(d.x - s.sx, d.y - s.sy)).toBeGreaterThan(0.7);
  });
});

describe('T341 : descendre d\'une margelle', () => {
  it('pieds au sol jambes pliées avant de se redresser, sans saut d\'une image à l\'autre', () => {
    let a = descente(1.05, 0);
    expect([a.recul, a.assise, a.mains]).toEqual([1, 1, 0]);
    expect(a.levee).toBeCloseTo(leveeAssise(1.05, 1), 6);
    for (let f = 1; f <= 36; f++) {
      const b = descente(1.05, f / 36);
      for (const [x, y, m] of [[a.recul, b.recul, 0.06], [a.levee, b.levee, 0.06], [a.assise, b.assise, 0.11], [a.mains, b.mains, 0.17]]) expect(Math.abs(x - y)).toBeLessThan(m);
      a = b;
    }
    const sol = descente(1.05, 0.55);
    expect([sol.levee, sol.assise]).toEqual([0, 1]);
    expect(descente(1.05, 0.28).mains).toBeGreaterThan(0.9);
    expect([a.recul, a.assise, a.levee]).toEqual([0, 0, 0]);
    expect(descente(ASSISE_Z, 0.5).haute).toBe(false);
  });
  it('place prise devant : on glisse assis jusqu\'au bout, puis on descend droit devant ; jamais en biais dans l\'air', () => {
    let a = descenteCote(1.05, 0); expect([a.kt, a.recul, a.assise]).toEqual([1, 1, 1]);
    // 1,15 s à 60 images par seconde, la place à 0,7 m de côté
    for (let f = 1; f <= 69; f++) { const b = descenteCote(1.05, f / 69);
      if (a.levee - b.levee > 1e-6 || a.recul - b.recul > 1e-6) expect(b.kt).toBeLessThan(0.01);
      expect(0.7 * (a.kt - b.kt)).toBeLessThan(0.045); expect(a.levee - b.levee).toBeLessThan(0.05); expect(a.recul - b.recul).toBeLessThan(0.05); a = b; }
    expect([a.kt, a.recul, a.assise, a.levee]).toEqual([0, 0, 0, 0]);
  });
  it('la margelle est ronde : on glisse assis dessus, sans la quitter', () => {
    const R = 7.2; for (const tr of [1.05, -2.8]) { let pire = 0;
      for (let u = 0; u <= 0.4; u += 0.02) { const d = descenteCote(1.05, u, tr, R); pire = Math.max(pire, Math.abs(Math.hypot(R - d.creux, tr * (1 - d.kt)) - R)); }
      expect(pire).toBeLessThan(1e-9); expect(descenteCote(1.05, 1, tr, R).creux).toBe(0); }
    expect(descenteCote(1.05, 0.4, -2.8, R).creux).toBeGreaterThan(0.5);
  });
});

describe('T341 : initiatives du public et places du concert', () => {
  const tirer = (libres: number, calme: boolean) => {
    const g = { r: 9 }, attente = {}, esprits = makeMinds(TOUT), sorti: number[] = [];
    if (calme) for (const m of esprits) m.calm = true;
    let reste = libres, pire = libres;
    for (let t = 0; t < 4000; t++) {
      spontanePublic(g, attente, esprits, [], crowd, () => false, reste, i => { sorti.push(i); reste--; pire = Math.min(pire, reste); return N + (sorti.length - 1) % 6; }, 1);
      reste = libres;
    }
    return { n: sorti.length, pire };
  };
  it('les trois places du joueur restent libres, même quand deux voisins sortent', () => {
    expect(tirer(PUBLIC_RESERVE + 1, false).n).toBe(0);
    const r = tirer(PUBLIC_RESERVE + 2, false);
    expect(r.n).toBeGreaterThan(0);
    expect(r.pire).toBe(PUBLIC_RESERVE);
  });
  it('calmés, ils ne sortent pas ; la consigne tient après qu\'un spectateur est sorti et rentré', () => {
    expect(tirer(6, true).n).toBe(0);
    for (const m of minds) m.calm = true;
    const p = promote(3);
    expect(minds[p].calm).toBe(true);
  });
});

describe('T341 : la place du joueur dans le public', () => {
  it('un promeneur qui rejoint le public ne vise pas l’endroit où je me tiens', () => {
    const essai = (autres: { x: number; y: number }[]) => {
      const g = makeGoals(TOUT), p = makePeds(TOUT), out: { x: number; y: number }[] = [];
      g.public = crowd; g.autres = autres;
      for (const q of p) Object.assign(q.st, { x: -150, y: -150 });
      for (let k = 0; k < 60; k++) {
        Object.assign(p[3].st, { x: STAGE.x + 14, y: STAGE_FRONT + 6 }); g.kind[3] = 0; g.t[3] = 0;
        if (CONCERT.debut!({ g, peds: p, i: 3, props: [], shown: TOUT, go: [] } as unknown as Debut)) out.push({ x: g.x[3], y: g.y[3] });
      }
      return out;
    };
    const libres = essai([]);
    expect(libres.length).toBeGreaterThan(10);
    const moi = libres[0], avec = essai([moi]);
    expect(avec.length).toBeGreaterThan(5);
    for (const q of avec) expect(Math.hypot(q.x - moi.x, q.y - moi.y)).toBeGreaterThanOrEqual(0.75);
    expect(libres.filter(q => Math.hypot(q.x - moi.x, q.y - moi.y) < 0.75).length, 'témoin : sans moi, la place est choisie').toBeGreaterThan(0);
  });
});
