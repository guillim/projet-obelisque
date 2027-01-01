// T1318 : les passants et les policiers qui courent sont freinés par les heurts, à la règle du joueur (T1316). Vraie simulation, sans rendu.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { makeBody, makePeds, stepPeds, type Autre, type Ped, type PedGo } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { BOUSCULE, bousculeNeuf } from '@shared/bousculade';
import { COURSE_PNJ, heurtsCoureur, type Heurts } from '@shared/comportements/bousculade-pnj';
import { flee } from '@shared/comportements/esprit';
import { CYCLISTE } from '@shared/comportements/caracteres/postes';
import { EN_SELLE, SANS_VELO } from '@shared/comportements/caracteres/velo';
import { stepCrowd } from '@shared/concert';
import { GLISSES } from '@shared/glisse';
import * as W from '@shared/world';
import { boiteAire } from '@shared/zones';
import { PIED_BUTTE } from '@shared/comportements/police-butte';
import { makeCrepes } from '@shared/comportements/file-crepes';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import { donnerCaracteres, makeMinds, type Mind } from '@shared/npc';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient, type AmbCrowd } from '@shared/ambiance';
import { makeGoals } from '@shared/but';
import { reserver } from '@shared/comportements/vie-zones';
import { makeProps } from '@shared/world';
import { makeGrimpe } from '@shared/escalade';
import { setNowMs } from '../src/jeu/etat';

const M = vi.hoisted(() => { const v = () => {}; return { allCarStates: [], world: { props: [] }, PED_N: 42, PED_AMB: 36, PROMO_N: 6, SLOT_REMOTE: 50, SLOT_MAX: 60, DT: 1 / 60, PARK: [-190, -190], el2: () => ({ classList: { add: v, remove: v, toggle: v } }) } as Record<string, any>; });
const H = vi.hoisted(() => ({ auto: false, x: 0, y: 0, dits: [] as [number, number][], remotes: [] as Record<string, number>[], net: { online: false, id: 1, roster: new Map() } as Record<string, unknown> }));
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', async () => (await import('./module-souple')).souple(M));
vi.mock('../src/jeu/voiture', () => ({ get mode() { return H.auto ? 'car' : 'foot'; }, get driving() { return H.auto ? 0 : -1; }, carFree: () => true, knockPropBy: rien, myState: () => ({}) }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false, entreLooping: rien, looping: () => false }));
vi.mock('../src/jeu/explosions', () => ({ crash: rien, derive: () => 0, enVrille: () => false, horsService: () => false, obstacle: rien, parkedHit: () => -1, reglages: () => M.cfg, stepEpaves: rien, tonneau: rien, vrille: rien, heurt: {}, FIXE: 0, MOBILIER: 1 }));
vi.mock('../src/jeu/reseau', () => ({ get remotes() { return H.remotes; }, simulated: () => true }));
vi.mock('../src/jeu/vie-zones', () => ({ seLever: rien, vieLa: () => false, pasVieZone: rien, fouleDort: () => false }));
vi.mock('../src/jeu/actions', () => ({ touchesActions: rien, pasActions: rien }));
vi.mock('../src/jeu/passage', () => ({ stepPassage: () => false }));
vi.mock('../src/jeu/elephants', () => ({ placerElephants: rien, stepElephants: rien }));
vi.mock('../src/jeu/noel', async () => { const { foot } = await import('../src/tuning'); return { garerCirculation: rien, gelee: () => false, marche: () => foot, pasGlisse: rien, patiner: rien, retenir: rien }; });
vi.mock('../src/jeu/police-habits', () => ({ HABIT: 0, cacherHabits: () => {}, dessinerHabits: () => {}, montrerCarton: () => {}, noircir: () => {}, preparerHabits: () => {}, retirerCarton: () => {} }));
vi.stubGlobal('document', { body: { classList: { toggle: () => {}, remove: () => {}, add: () => {} } } });
vi.mock('../src/jeu/biathlon', () => ({ enTir: () => false, stepBiathlon: rien }));
vi.mock('../src/jeu/stade', () => ({ guider: () => false, pasStade: rien }));
vi.mock('../src/jeu/emoticones', () => ({ npcReact: rien, npcDit: (k: number, e: number) => H.dits.push([k, e]) }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => false }));
vi.mock('../src/densite', () => ({ fleeBonus: () => 0 }));
vi.mock('../src/personnages/eclaircie', () => ({ eclaircir: rien }));
vi.mock('../src/personnages/sosies', () => ({ sosieFile: () => false, sosieGroupe: () => false }));
vi.mock('../src/people', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'actDuration' ? () => 1 : 1) }));
vi.mock('../src/input', () => ({ readCarInput: () => ({}), readStick: () => ({ x: H.x, y: H.y }), releaseAll: () => { H.x = H.y = 0; }, el: rien }));
vi.mock('../src/audio', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : rien) }));
vi.mock('../src/net', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'net' ? H.net : rien) }));
type Pose = import('../src/people').Pose;
vi.stubGlobal('requestAnimationFrame', () => 0);
// T1228 : les places des personnages complets de la foule ; la vue du concert, ici, ne fait que les garder
const PRES = new Int16Array(24).fill(-1);

const N = 36, TOUT = 42;
let horloge = 1e6, me: Ped, peds: Ped[], minds: Mind[], crowd: AmbCrowd;
const world = { props: makeProps() }, BASE = addAmbient(makeCrowd(), world.props);
// foule.ts lit l'emprise de la foule et le mobilier à son chargement
// le jeu retient la liste des personnes à éviter à son chargement
const AVOID: Autre[] = [];
Object.assign(M, { crowd: BASE, world, NEAR_SPEC: 24, concertView: { near: PRES, reactions: rien }, avoid: AVOID });
const { step } = await import('../src/jeu/pas');
const { impacts, K_ME } = await import('../src/jeu/coups');
const { hugged, PEDK, posing } = await import('../src/jeu/calins');
const { duos } = await import('../src/jeu/plaquage');
const { setNearPlayer } = await import('../src/jeu/etat');
const { grimpeurs, maGrimpe } = await import('../src/jeu/escalade');
const { temoins } = await import('../src/jeu/temoins');
const { rixe } = await import('../src/jeu/rixe');
const foule = await import('../src/jeu/foule');
function beforeEachJeu() {
  peds = makePeds(TOUT); me = makeBody(makeWalker(-60, -100, 0)); minds = makeMinds(TOUT); donnerCaracteres(minds, N);
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: -150, vx: 0, vy: 0 }); p.grp = p.lead = -1; p.wait = 1e6; });
  crowd = reserver(addAmbient(makeCrowd(), world.props));
  temoins.auteurs.clear(); temoins.peds.clear(); temoins.foule.clear();
  // pas de bagarre spontanée entre passants (T401) : ce fichier juge les souvenirs, et une bagarre sortirait un passant de la foule
  rixe().a = -1; rixe().attente = 1e9;
  H.x = H.y = 0; H.remotes.length = H.dits.length = 0; impacts.length = duos.length = 0; hugged.clear(); posing.clear();
  horloge += 1e6; setNowMs(horloge); setNearPlayer(-1);
  const voitures: CarState[] = [makeCar(-60, -180, 0)]; M.allCarStates.length = 0; M.allCarStates.push(voitures[0]);
  const promo = new Int16Array(6).fill(-1), pedOn = new Uint8Array(TOUT);
  const refreshPedOn = () => { for (let i = 0; i < TOUT; i++) pedOn[i] = i < N || promo[i - N] >= 0 ? 1 : 0; }; refreshPedOn();
  Object.assign(M, {
    fx: { puff: rien }, npcTrace: {}, parked: [], cfg: DEFAULT_CAR, ai: [], AI_N: 0, avoid: [], balloons: makeBalloons(), fleetModels: [0],
    cars: voitures.map(s => ({ s, px: s.x, py: s.y, ph: s.h, touched: 0, remote: false, rvx: 0, rvy: 0, cabre: { a: 0 }, drift: { t: 0 }, patine: { on: false, k: 0, w: 0 }, tour: null, pose: { z: 0 } })),
    crowd, folk: [], honkAt: [], lap: makeLap(), meBody: me, minds, coinGot: [], coins: { show: rien }, promo, promoCalm: new Float32Array(6), pedOn, refreshPedOn, shown: (i: number) => pedOn[i] === 1,
    obstacles: [], pedCars: [], pedFlyIn: new Map(), pedGo: peds.map(() => null), peds, pedSt: peds.map(p => p.st), crowdShown: N, pedVus: N, cands: [], movers: [], crepes: makeCrepes(N), goals: makeGoals(N),
    people: { silhouette: (k: number) => k, entree: rien }, NEAR_SPEC: 24, concertView: { montre: () => true, look: rien, sortir: rien, pas: () => 0, near: PRES },
    spontRng: { r: 1, me: 1e9 }, SLOT_ME: 99, SLOT_PED: 0, specPos: Array.from({ length: crowd.n }, (_, i) => ({ x: specX(crowd, i), y: specY(crowd, i) })), TOUCH_MS: 500, walker: me.st, wPrev: { x: 0, y: 0, h: 0 },
  });
  for (const g of [maGrimpe, ...grimpeurs.g]) Object.assign(g, makeGrimpe());
  grimpeurs.haut.fill(0); grimpeurs.bloq.fill(0);
}
beforeEach(beforeEachJeu);


// T1318 : qui court et percute quelqu'un perd de l'allure, comme moi (T1316).
const C = await import('../src/jeu/police-chasse');
const B = await import('@shared/comportements/bousculade-pnj');
type Hote = import('../src/jeu/police-chasse').Hote;
const { HEURTS, HEURTS_POLICE, hugPair } = await import('../src/jeu/calins');
const { poseBouscule } = await import('../src/jeu/bousculade');
const { caracteres } = await import('../src/jeu/caracteres');
// @ts-expect-error process et node:fs : modules Node, absents des types du client
const MESURE = !!process.env.T1318_MESURE, { readFileSync } = await import('node:fs');
const dire = (...a: unknown[]) => { if (MESURE) console.error(a.join(' ')); };
const DT = 1 / 60, SEUIL = BOUSCULE.seuil;
const sansRegle = () => { BOUSCULE.seuil = 1e9; };
afterEach(() => { BOUSCULE.seuil = SEUIL; hugPair.clear(); for (const c of caracteres.c) { c.rang = -1; c.assis = 0; c.velo = SANS_VELO; } });
const TOUS: Heurts = { coureur: () => true, entre: () => false };
// sans la règle : personne ne court (ne rien donner reprendrait le réglage du jeu, posé par calins.ts)
const RIEN: Heurts = { coureur: () => false, entre: () => false };
const v = (p: Ped) => Math.hypot(p.st.vx, p.st.vy);
const go = (speed: number): PedGo => ({ dx: 0, dy: 1, speed });
const FIXE: PedGo = { dx: 0, dy: 0, speed: 0 };
/** Des corps seuls dans la demi-place est : le coureur (rang 0) en (33, -8), les autres où on les pose ([à côté, devant]). */
function piste(...autres: [number, number][]): Ped[] {
  return [[0, -8] as [number, number], ...autres].map(([l, a]) => { const p = makeBody(makeWalker(33 + l, a, Math.PI / 2)); p.zone = 13; p.tx = p.st.x; p.ty = p.st.y; p.wait = 1e6; return p; });
}
/** `s` secondes de course vers +y : allure gardée au plus bas après la lancée, temps pour retrouver 95 %, plus fort geste, chemin fait. */
function courir(peds: Ped[], speed: number, h: Heurts | null = TOUS, avoid: Autre[] = [], s = 5) {
  const p = peds[0], ordres = peds.map((_, i) => i ? FIXE : go(speed));
  let lance = 0, bas = 1e9, tBas = 0, retour = -1, fort = 0;
  for (let k = 0; k < s * 60 && p.st.y < 3; k++) {
    stepPeds(peds, avoid, DT, ordres, undefined, peds.length, [], undefined, h ?? RIEN);
    const t = k * DT, w = v(p); fort = Math.max(fort, p.bo.genre);
    // la lancée : avant d'arriver à portée du passant (en y = -3)
    if (p.st.y < -3.8) { lance = Math.max(lance, w); continue; }
    if (w < bas - 1e-9) { bas = w; tBas = t; retour = -1; } else if (retour < 0 && bas < 0.95 * lance && w >= 0.95 * lance) retour = t - tBas;
  }
  return { part: bas / lance, bas, retour, fort, y: p.st.y, x: p.st.x };
}
/** Un passant immobile à 0,1 m à côté de l'axe, 5 m devant. */
const PASSANT: [number, number] = [0.1, -3];

describe('T1318 : qui court paie ses heurts', () => {
  it('fuite, poursuite, ami qui fonce : allure perdue, geste, reprise ; le témoin sans la règle ne perd rien', () => {
    for (const [nom, speed] of [['trot', 2.6], ['fuite', 3.6], ['poursuite', 5], ['ami', 4.6], ['ami vite', 6.4]] as const) {
      const avec = courir(piste(PASSANT), speed), sans = courir(piste(PASSANT), speed, null);
      dire(nom, speed, 'm/s : gardé', (100 * avec.part).toFixed(0), '% reprise', avec.retour.toFixed(2), 's geste', avec.fort, '| sans', (100 * sans.part).toFixed(0), '%');
      expect(sans.part, nom).toBeGreaterThan(0.97); expect(sans.fort, nom).toBe(0);
      expect(avec.part, nom).toBeLessThan(0.85); expect(avec.fort, nom).toBeGreaterThan(0);
      expect(avec.retour, nom).toBeGreaterThan(0); expect(avec.retour, nom).toBeLessThan(1.6);
      expect(avec.bas, nom).toBeGreaterThan(Math.min(BOUSCULE.plancher, speed) - 0.05);
    }
  });

  it('en marchant (sous le seuil de course), rien ne change ; en glissant sur la glace non plus', () => {
    for (const speed of [1.4, COURSE_PNJ - 0.1]) { const a = courir(piste(PASSANT), speed), t = courir(piste(PASSANT), speed, null); expect([a.x, a.y, a.fort]).toEqual([t.x, t.y, 0]); }
    const glace = (h?: Heurts) => { const p = piste(PASSANT), o: PedGo[] = [{ dx: 0, dy: 1, speed: 5, glisse: GLISSES[2].g }, FIXE]; for (let k = 0; k < 180; k++) stepPeds(p, [], DT, o, undefined, 2, [], undefined, h); return [p[0].st.y, p[0].bo.genre, p[0].cvy]; };
    expect(glace(TOUS)).toEqual(glace(RIEN));
  });

  it('jamais coincé : serré dans les gens, il garde le plancher et avance ; personne ne tombe ni ne se fâche', () => {
    const rang: [number, number][] = []; for (let k = 0; k < 15; k++) rang.push([(k % 3 - 1) * 0.5, -6 + 0.9 * Math.floor(k / 3)]);
    const peds = piste(...rang), r = courir(peds, 5, TOUS, [], 8);
    expect(r.y).toBeGreaterThan(0); expect(peds.every(p => p.down === 0 && p.stag === 0)).toBe(true);
  });

  it('un joueur (moi ou un autre) percuté coûte de même ; une voiture ou un joueur à terre, non', () => {
    const a = (o: Partial<Autre>) => courir(piste(), 5, TOUS, [{ x: 33.1, y: -3, fast: false, ...o }]);
    expect(a({}).part).toBeLessThan(0.85); expect(a({}).fort).toBeGreaterThan(0);
    expect(a({ gisant: true }).fort).toBe(0); expect(a({ fast: true }).fort).toBe(0);
    // qui s'en va devant, aussi vite que le coureur : on ne le rattrape pas, rien
    const s = piste(); expect(courir(s, 3, TOUS, [{ x: 33, y: -7.3, fast: false, vx: 0, vy: 3 }], 1.5).fort).toBe(0);
  });

  it('une fuite de groupe ne se freine pas elle-même', () => {
    const groupe = (h?: Heurts) => {
      const p = piste(...[[0.6, -8], [-0.6, -8], [0, -7.35], [0.6, -7.35], [-0.6, -7.35], [0, -8.65], [0.6, -8.65]] as [number, number][]), o = p.map(() => go(3.6));
      let gestes = 0; for (let k = 0; k < 360; k++) { stepPeds(p, [], DT, o, undefined, p.length, [], undefined, h); for (const q of p) gestes += q.bo.genre; }
      return { y: p.reduce((s, q) => s + q.st.y, 0) / p.length, gestes };
    };
    const avec = groupe(TOUS), sans = groupe(RIEN);
    dire('groupe de 8 en fuite, 6 s : ', avec.y.toFixed(2), 'contre', sans.y.toFixed(2), 'gestes', avec.gestes);
    expect(sans.y - avec.y).toBeLessThan(0.3); expect(avec.gestes).toBe(0);
  });

  it('qui ne tient pas ses jambes ne bouscule pas et ne se fait pas bousculer', () => {
    const etats: [string, (p: Ped) => void][] = [['absent', p => { p.absent = true; }], ['au sol', p => { p.down = 2; p.tilt = 1.5; }], ['titube', p => { p.stag = 9; }], ['penché', p => { p.tilt = 0.4; }],
      ['sur un toit', p => { p.sur = 2; }], ['en selle', p => { p.enSelle = true; }], ['en geste', p => { p.duo = 2; }], ['à un autre niveau', p => { p.fly.alt = 3; }]];
    for (const [nom, f] of etats) {
      const autre = piste([0, -7.5]); f(autre[1]); autre[0].cvy = 5; autre[0].st.vy = 5;
      heurtsCoureur(autre, 0, [], TOUS); expect(autre[0].bo.genre, `autre ${nom}`).toBe(0);
    }
    for (const [nom, f] of etats.filter(e => !['absent', 'à un autre niveau', 'au sol'].includes(e[0]))) {
      const p = piste(); Object.assign(p[0].bo, { genre: 1, d: 0.5, plaf: 2 }); f(p[0]);
      stepPeds(p, [], DT, [go(5)], undefined, 1, [], undefined, TOUS); expect([p[0].bo.genre, p[0].bo.plaf, p[0].cvy], `coureur ${nom}`).toEqual([0, 1000, 0]);
    }
  });

  it('arrêté en plein geste, le geste se termine et le frein se relâche ; qui n\'a pas ses jambes ici n\'est pas touché', () => {
    const p = piste(); Object.assign(p[0].bo, { genre: 1, d: 0.55, plaf: 2 });
    for (let k = 0; k < 60; k++) stepPeds(p, [], DT, [FIXE], undefined, 1, [], undefined, TOUS);
    expect(p[0].bo.genre).toBe(0); expect(p[0].bo.plaf).toBeGreaterThan(4);
    const q = piste(); Object.assign(q[0].bo, { genre: 1, d: 0.55 }); q[0].cvy = 3;
    stepPeds(q, [], DT, [go(5)], undefined, 1, [], undefined, { coureur: () => false, entre: () => false });
    expect([q[0].bo.genre, q[0].bo.t, q[0].cvy]).toEqual([1, 0, 3]);
  });

  it('le coup de frein est celui du joueur, pas la mollesse du promeneur', () => {
    const p = piste(); for (let k = 0; k < 120; k++) stepPeds(p, [], DT, [go(5)], undefined, 1, [], undefined, TOUS);
    const avant = v(p[0]); Object.assign(p[0].bo, { plaf: 1.5, sep: 0 });
    stepPeds(p, [], DT, [go(5)], undefined, 1, [], undefined, TOUS); expect(avant - v(p[0])).toBeGreaterThan(20 * DT);
  });

  it('les liens donnés par le jeu, la voiture lancée, le pas de côté et l\'élan remis à zéro', () => {
    const non: Heurts = { coureur: () => true, entre: () => true }, p = piste([0, -7.5]); p[0].cvy = 5;
    heurtsCoureur(p, 0, [{ x: 33, y: -7.5, fast: false }], non); expect(p[0].bo.genre).toBe(0);
    heurtsCoureur(p, 0, [{ x: 33, y: -7.5, fast: true }], TOUS); heurtsCoureur(piste(), 0, [], TOUS); const q = piste(); q[0].cvy = 5; heurtsCoureur(q, 0, [{ x: 33, y: -7.5, fast: true }], TOUS); expect(q[0].bo.genre).toBe(0);
    // le choc écarte sa course
    const d = piste(); Object.assign(d[0].bo, { genre: 1, d: 0.55, w: 1 }); for (let k = 0; k < 12; k++) stepPeds(d, [], DT, [go(5)], undefined, 1, [], undefined, TOUS);
    expect(Math.abs(d[0].st.x - 33)).toBeGreaterThan(0.005);
    // arrêté, il n'a plus d'élan à donner à la foule
    d[0].cvy = 5; stepPeds(d, [], DT, [FIXE], undefined, 1, [], undefined, TOUS); expect([d[0].cvx, d[0].cvy]).toEqual([0, 0]);
  });

  it('dans la foule : le corps d\'un coureur la fait céder et y laisse son allure', () => {
    const coup = (avec: boolean) => {
      const c = reserver(addAmbient(makeCrowd(), world.props)), i = c.out.findIndex((o, k) => !o && !c.assis?.[k]), bo = bousculeNeuf();
      const x = specX(c, i), y = specY(c, i);
      stepCrowd(c, [{ x, y: y - 0.4, r: 0.36, coureur: avec ? { bo, cvx: 0, cvy: 5 } : null }], DT);
      return { plaf: bo.plaf, cede: specY(c, i) - y };
    };
    expect(coup(true).plaf).toBeLessThan(4); expect(coup(false).plaf).toBe(1000); expect(coup(true).cede).toBe(coup(false).cede); expect(coup(true).cede).toBeGreaterThan(0);
  });
});

describe('T1318 : dans le jeu', () => {
  const pas1 = () => { setNowMs(horloge += 1000 / 60); step(); };
  /** Le rang 0 fuit vers +y depuis (33, -8), moi loin. */
  function fuite() {
    beforeEachJeu(); for (let i = 0; i < crowd.n; i++) crowd.out[i] = 1;
    Object.assign(me.st, { x: 60, y: 60 }); Object.assign(peds[0].st, { x: 33, y: -8, h: Math.PI / 2 }); peds[0].zone = 13; flee(minds[0], 0, 1, 3.6, 30);
  }
  const debout = (i: number, x: number, y: number) => { Object.assign(peds[i].st, { x, y }); peds[i].tx = x; peds[i].ty = y; peds[i].zone = 13; };
  function traverser(gens: [number, number][]) {
    fuite(); gens.forEach(([x, y], k) => debout(k + 1, x, y));
    let t = 0, fort = 0; while (peds[0].st.y < 2 && t < 20) { pas1(); t += DT; fort = Math.max(fort, peds[0].bo.genre); }
    return { t, fort };
  }

  it('le pas du jeu le branche : un passant au milieu le retarde et lui fait montrer le geste', () => {
    const avec = traverser([[33.1, -3]]); const q = poseBouscule({} as Pose, { ...bousculeNeuf(), genre: 2, d: 0.95, w: 1 });
    sansRegle(); const sans = traverser([[33.1, -3]]);
    expect(avec.fort).toBeGreaterThan(0); expect(sans.fort).toBe(0); expect(avec.t).toBeGreaterThan(sans.t + 0.05); expect(q.reac).toBe(16);
    expect(readFileSync('src/jeu/rendu.ts', 'utf8')).toContain('duoPose(i, poseBouscule(q, peds[i].bo))');
  });

  it('traverser une foule en fuyant : plus long avec la règle, jamais bloqué', () => {
    const gens: [number, number][] = []; for (let k = 0; k < 24; k++) gens.push([33 + (k % 3 - 1) * 0.9 + 0.1, -5 + 0.8 * Math.floor(k / 3)]);
    const avec = traverser(gens); sansRegle(); const sans = traverser(gens);
    dire('foule de 24, 10 m en fuite : avec', avec.t.toFixed(2), 's, sans', sans.t.toFixed(2), 's');
    expect(avec.t).toBeGreaterThan(1.1 * sans.t); expect(avec.t).toBeLessThan(10);
  });

  it('un coureur envoie son corps à la foule ; un marcheur non', () => {
    const essai = (vite: boolean) => {
      beforeEachJeu(); Object.assign(me.st, { x: 60, y: 60 });
      const i = crowd.out.findIndex((o, k) => !o && !crowd.assis?.[k]), x = specX(crowd, i), y = specY(crowd, i);
      Object.assign(peds[0].st, { x, y: y - 0.4 }); peds[0].cvy = vite ? 5 : 0;
      foule.stepConcert(true); return peds[0].bo.plaf;
    };
    expect(essai(true)).toBeLessThan(4); expect(essai(false)).toBe(1000);
    // la même case resservie au pas suivant à un autre corps ne garde pas le coureur
    essai(true); const bo = peds[0].bo; bo.rep = 0; bo.plaf = 1000; M.pedOn[0] = 0;
    const i = crowd.out.findIndex((o, k) => !o && !crowd.assis?.[k]); Object.assign(peds[1].st, { x: specX(crowd, i), y: specY(crowd, i) - 0.4 });
    foule.stepConcert(true); expect(bo.plaf).toBe(1000);
  });

  it('les exceptions du jeu : chacune laisse passer sans heurt', () => {
    const cas: [string, () => void][] = [
      ['caché', () => { M.pedOn[1] = 0; }],
      ['je le poursuis… il me poursuit', () => { minds[0].mode = 1; minds[0].to = 1; }], ['il est poursuivi par lui', () => { minds[1].mode = 4; minds[1].to = 0; }], ['agira', () => { minds[0].mode = 3; minds[0].to = 1; }],
      ['sa cible de bagarre', () => { minds[0].bg = { cible: 1 } as Mind['bg']; }], ['même bagarre', () => { minds[0].bg = minds[1].bg = { cible: 9 } as Mind['bg']; }], ['cible de la bagarre de l\'autre', () => { minds[1].bg = { cible: 0 } as Mind['bg']; }],
      ['son meneur', () => { minds[0].fr = 5; minds[0].fl = 1; }], ['son ami', () => { minds[1].fr = 5; minds[1].fl = 0; }], ['amis du même', () => { minds[0].fr = minds[1].fr = 5; minds[0].fl = minds[1].fl = 9; }],
      ['même groupe de marche', () => { minds[0].g = minds[1].g = 3; }], ['même groupe', () => { peds[0].grp = peds[1].grp = 7; }], ['mon meneur', () => { peds[0].lead = 1; }], ['mon suiveur', () => { peds[1].lead = 0; }],
      ['câlin', () => { hugPair.set(PEDK(0), PEDK(1)); }], ['rixe', () => { rixe().a = 0; rixe().b = 1; }], ['file', () => { M.crepes.line.push(0, 1); }], ['assis', () => { caracteres.c[5].rang = 1; caracteres.c[5].assis = 1; }],
    ];
    for (const [nom, f] of cas) { beforeEachJeu(); hugPair.clear(); expect(HEURTS.entre(0, 1), `avant ${nom}`).toBe(false); f(); expect(HEURTS.entre(0, 1), nom).toBe(true); caracteres.c[5].rang = -1; }
  });

  it('les exceptions avec les joueurs : moi et un autre', () => {
    const autre = () => { const r: Record<string, number> = { id: 7, m: 0, x: 0, y: 0, h: 0, car: -1, tilt: 0, z: 0, fy: 0, bh: 0, vx: 0, vy: 0 }; H.remotes.push(r); return r; };
    const moi: [string, () => void][] = [
      ['je saute', () => { me.z = 1.5; }], ['autre hauteur', () => { peds[0].fly.alt = 3; }], ['sur un toit', () => { me.sur = 3; }],
      ['mon ami', () => { minds[0].fr = 5; minds[0].fl = K_ME; }], ['sa bagarre', () => { minds[0].bg = { cible: K_ME } as Mind['bg']; }], ['il me court après', () => { minds[0].mode = 1; minds[0].to = K_ME; }], ['la file avec moi', () => { M.crepes.line.push(M.crepes.n, 0); }],
    ];
    for (const [nom, f] of moi) { beforeEachJeu(); me.z = 0; expect(HEURTS.entre(0, -1), `avant ${nom}`).toBe(false); f(); expect(HEURTS.entre(0, -1), nom).toBe(true); me.z = 0; }
    const lui: [string, (r: Record<string, number>) => void][] = [
      ['à terre', r => { r.tilt = 1.2; }], ['en l\'air', r => { r.fy = 3; }], ['câlin', () => { hugPair.set(PEDK(0), 7); }], ['il lui court après', () => { minds[0].mode = 1; minds[0].to = -107; }],
    ];
    for (const [nom, f] of lui) { beforeEachJeu(); hugPair.clear(); const r = autre(); expect(HEURTS.entre(0, -2), `avant ${nom}`).toBe(false); f(r); expect(HEURTS.entre(0, -2), nom).toBe(true); }
  });

  it('qui a ses jambes : ni caché, ni policier, ni cycliste en selle', () => {
    beforeEachJeu(); expect(HEURTS.coureur(0)).toBe(true);
    M.pedOn[0] = 0; expect(HEURTS.coureur(0)).toBe(false); M.pedOn[0] = 1;
    C.pretes[0] = 1; expect(HEURTS.coureur(0)).toBe(false); C.pretes[0] = 0;
    const c = caracteres.c[CYCLISTE]; c.rang = 0; expect(HEURTS.coureur(0)).toBe(true); c.velo = EN_SELLE; expect(HEURTS.coureur(0)).toBe(false);
  });
});

describe('T1318 : la police de la Butte', () => {
  const X = PIED_BUTTE.x, Y = PIED_BUTTE.y;
  beforeAll(() => { W.ouvrirZone({ nom: 'essai', aire: [boiteAire([X, Y, 90, 90])], solides: [], trottoirs: [] }, -2); });
  let DU_JEU: typeof import('@shared/comportements/bousculade-pnj').BRANCHE;
  afterAll(() => { W.fermerZone('essai', -2); Object.assign(B.BRANCHE, DU_JEU); });
  /** Le premier policier me poursuit depuis 17 m à l'ouest ; le passant de rang 1 est posé à 5 m de lui. */
  function chasse(heurts: Heurts | undefined, passant = true) {
    const gens: Ped[] = Array.from({ length: 12 }, (_, i) => makeBody(makeWalker(X - 40 + i * 3, Y - 30, 0.3)));
    const moi = makeBody(makeWalker(X, Y, 0)), pris = new Set<number>(), avoid: Autre[] = [{ x: X, y: Y, fast: false }];
    const hote: Hote = { peds: gens, moi, prenable: i => i % 2 === 0, preter: (i, oui) => { if (oui) pris.add(i); else pris.delete(i); }, aPied: () => true, abri: () => true, cars: () => [], discs: () => [],
      plaquer: () => {}, relacher: () => {}, verrouiller: () => {}, replacer: () => {}, effet: () => {} };
    DU_JEU ??= { ...B.BRANCHE }; B.BRANCHE.police = heurts; B.BRANCHE.eviter = avoid;
    const c = C.creerChasse(hote, false, 0)!;
    c.regle.agents.forEach((a, k) => { a.corps.x = X - 40 + k; a.corps.y = Y - 45; a.corps.h = Math.PI; a.pause = 1e9; });
    const a = c.regle.agents[0]; a.corps.x = X - 17; a.corps.y = Y; a.corps.h = 0;
    if (passant) Object.assign(gens[1].st, { x: X - 12, y: Y + 0.1 });
    let lance = 0, bas = 1e9, tBas = 0, retour = -1, fort = 0, t = 0;
    for (; t < 3.2 && a.corps.x < X - 3; t += DT) {
      C.pasChasse(c, false, DT); fort = Math.max(fort, gens[0].bo.genre);
      const w = Math.abs(c.vit[0]); if (a.etat !== 'poursuite') continue;
      if (a.corps.x < X - 13) { lance = Math.max(lance, w); continue; }
      if (w < bas - 1e-9) { bas = w; tBas = t; retour = -1; } else if (retour < 0 && bas < 0.95 * lance && w >= 0.95 * lance) retour = t - tBas;
    }
    return { part: bas / lance, retour, fort, x: a.corps.x, c, a, gens };
  }
  const H1: Heurts = { coureur: () => true, entre: (i, k) => k === -1 };

  it('à 7 m/s contre un passant : allure perdue puis reprise ; piste dégagée, rien ne change', () => {
    const avec = chasse(H1), sans = chasse(undefined);
    dire('police 7 m/s : gardé', (100 * avec.part).toFixed(0), '% reprise', avec.retour.toFixed(2), 's geste', avec.fort, '| sans', (100 * sans.part).toFixed(0), '%');
    expect(sans.part).toBeGreaterThan(0.97); expect(avec.part).toBeLessThan(0.75); expect(avec.fort).toBeGreaterThan(0); expect(avec.retour).toBeGreaterThan(0); expect(avec.retour).toBeLessThan(2);
    const a = chasse(H1, false), b = chasse(undefined, false); expect([a.x, a.fort]).toEqual([b.x, 0]);
  });
  it('un collègue et moi ne comptent pas (HEURTS_POLICE) ; hors de la poursuite tout est oublié ; rendu à la promenade aussi', () => {
    beforeEachJeu(); C.pretes[0] = C.pretes[1] = 1;
    expect(HEURTS_POLICE.entre(0, -1)).toBe(true); expect(HEURTS_POLICE.entre(0, 1)).toBe(true); C.pretes[1] = 0; expect(HEURTS_POLICE.entre(0, 1)).toBe(false); C.pretes[0] = 0;
    const r = chasse(H1); Object.assign(r.gens[0].bo, { genre: 1, d: 9, plaf: 2 }); r.a.etat = 'regarde'; r.c.regle.elance = true; r.c.entree.elance = true;
    C.pasChasse(r.c, true, DT); expect([r.gens[0].bo.genre, r.gens[0].bo.plaf, r.gens[0].cvx]).toEqual([0, 1000, 0]);
    Object.assign(r.gens[0].bo, { genre: 1, plaf: 2 }); r.gens[0].cvx = 4; C.rendreChasse(r.c); expect([r.gens[0].bo.genre, r.gens[0].bo.plaf, r.gens[0].cvx]).toEqual([0, 1000, 0]);
  });
  /** T1332 : le policier 0 court, percute le passant puis s'arrête sans quitter la poursuite. Rend ce qui s'est vu après son arrêt. */
  function arret(preparer: (r: ReturnType<typeof chasse>) => void) {
    const r = chasse(H1, false), b = r.gens[0].bo;
    // `chasse` l'a amené jusqu'à moi : il repart de 8 m, lancé
    Object.assign(r.a.corps, { x: X - 8, y: Y, h: 0 }); r.a.etat = 'poursuite'; r.a.perdu = 0; r.a.replan = 0; r.c.regle.plaqueur = -1; r.c.vit[0] = 7; r.c.vit[1] = 0; preparer(r);
    let heurt = 0, fige = 0, long = 0, avant = { genre: 0, t: 0 };
    for (let k = 0; k < 300; k++) {
      C.pasChasse(r.c, false, DT);
      const immobile = Math.hypot(r.c.vit[0], r.c.vit[1]) < 0.05 && r.a.etat === 'poursuite';
      // le geste avance d'un pas par pas, ni plus ni moins, et ne finit qu'à son terme
      if (avant.genre && b.genre) { if (b.t >= avant.t) expect(b.t - avant.t).toBeCloseTo(DT, 9); }
      if (avant.genre && !b.genre) expect(avant.t).toBeGreaterThan(b.d - 1.5 * DT);
      if (immobile && b.genre) heurt++;
      fige = immobile && (b.genre || poseBouscule({} as Pose, b).reac !== undefined) ? fige + 1 : 0; long = Math.max(long, fige);
      avant = { genre: b.genre, t: b.t };
    }
    return { heurt, long: long * DT, genre: b.genre, reac: poseBouscule({} as Pose, b).reac, plaf: b.plaf, etat: r.a.etat };
  }
  it('T1332 : arrêté dans le cercle pendant qu\'un collègue me tient, son geste se termine', () => {
    const r = arret(({ c, gens }) => {
      Object.assign(gens[1].st, { x: X - 2.4, y: Y + 0.1 });
      const b = c.regle.agents[1]; b.etat = 'tient'; b.corps.x = X; b.corps.y = Y + 0.8; c.regle.plaqueur = 1;
    });
    // le cas est bien joué : il s'arrête en plein geste
    expect(r.heurt).toBeGreaterThan(0); expect(r.etat).toBe('poursuite');
    expect([r.genre, r.reac]).toEqual([0, undefined]); expect(r.long).toBeLessThan(1); expect(r.plaf).toBeGreaterThan(4);
  });
  it('T1332 : arrivé là où il m\'a perdu, son geste se termine', () => {
    // une haie entre nous : il ne me voit plus
    const zone = (solides: object[]) => { W.fermerZone('essai', -2); W.ouvrirZone({ nom: 'essai', aire: [boiteAire([X, Y, 90, 90])], solides: solides as [], trottoirs: [] }, -2); };
    zone([{ kind: 'box', x: X + 8, y: Y, hw: 0.4, hh: 10, tag: 'zone-muret', z: 1.2 }]);
    const r = arret(({ c, a, gens }) => {
      c.hote.moi.st.x = X + 20; Object.assign(gens[1].st, { x: X - 3, y: Y + 0.1 });
      a.vux = X - 2.5; a.vuy = Y;
    });
    zone([]);
    expect(r.heurt).toBeGreaterThan(0); expect(r.etat).toBe('poursuite');
    expect([r.genre, r.reac]).toEqual([0, undefined]); expect(r.long).toBeLessThan(1); expect(r.plaf).toBeGreaterThan(4);
  });
  it('T1332 : qui n\'est plus coureur (en selle, caché) est oublié ; le corps prêté à la police, non', () => {
    const essai = (oter: () => void) => {
      beforeEachJeu(); Object.assign(peds[0].bo, { genre: 1, d: 0.55, plaf: 2 }); peds[0].cvy = 5; oter();
      stepPeds(peds, [], DT, peds.map(() => FIXE), undefined, peds.length, [], undefined, HEURTS);
      const r = [peds[0].bo.genre, peds[0].bo.plaf, peds[0].cvy]; C.pretes[0] = 0; return r;
    };
    expect(essai(() => { const c = caracteres.c[CYCLISTE]; c.rang = 0; c.velo = EN_SELLE; })).toEqual([0, 1000, 0]);
    expect(essai(() => { M.pedOn[0] = 0; })).toEqual([0, 1000, 0]);
    expect(essai(() => { C.pretes[0] = 1; })).toEqual([1, 2, 5]);
  });
  it('le jeu les donne aux promeneurs et à la police', async () => {
    vi.resetModules();
    const { BRANCHE } = await import('@shared/comportements/bousculade-pnj'), calins = await import('../src/jeu/calins');
    expect(BRANCHE.heurts).toBe(calins.HEURTS); expect(BRANCHE.police).toBe(calins.HEURTS_POLICE); expect(BRANCHE.eviter).toBe(M.avoid);
  });
});
