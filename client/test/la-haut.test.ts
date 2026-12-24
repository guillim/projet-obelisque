// B247 : les gestes entre personnes debout à la même hauteur, avec le vrai jeu (pas, coups, câlins, plaquage, pnj, escalade) ;
// rendu, son, réseau et interface remplacés par des vides.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { knockPed, makeBody, makePeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import { M_HOLD, makeMind } from '@shared/npc';
import { SINGER, STAGE } from '@shared/concert';
import { boitesCube, CUBE, CUBE_H, poserCube } from '@shared/cube';
import { libreAuSol, makeGrimpe, type Entour } from '@shared/escalade';
import { setNowMs } from '../src/jeu/etat';
import * as det from '@shared/maths';

// ce que les modules lisent une fois, à leur chargement
const M = vi.hoisted(() => { const v = () => {}; return { allCarStates: [], world: { props: [] }, PED_N: 6, PED_AMB: 6, SLOT_REMOTE: 50, SLOT_MAX: 60, el2: () => ({ classList: { add: v, remove: v, toggle: v } }) } as Record<string, any>; });
const H = vi.hoisted(() => ({ x: 0, y: 0, remotes: [] as Record<string, number>[], net: { online: false, id: 1, roster: new Map() } as Record<string, unknown>, envois: [] as unknown[][] }));
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', () => new Proxy(M, { has: () => true, get: (o, k) => (k === 'then' ? undefined : o[k as string]) }));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: -1, carFree: () => true, knockPropBy: rien, myState: () => ({}) }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false, entreLooping: rien, looping: () => false }));
vi.mock('../src/jeu/explosions', () => ({ crash: rien, derive: () => 0, enVrille: () => false, horsService: () => false, obstacle: rien, parkedHit: () => -1, reglages: () => M.cfg, stepEpaves: rien, tonneau: rien, vrille: rien, heurt: {}, FIXE: 0, MOBILIER: 1 }));
vi.mock('../src/jeu/reseau', () => ({ get remotes() { return H.remotes; }, simulated: () => true }));
vi.mock('../src/jeu/foule', () => ({ promote: () => -1, promoteFor: rien, promoGo: rien, specSkip: () => true, stepConcert: rien }));
vi.mock('../src/jeu/actions', () => ({ touchesActions: rien, pasActions: rien }));
vi.mock('../src/jeu/passage', () => ({ stepPassage: () => false }));
vi.mock('../src/jeu/elephants', () => ({ placerElephants: rien, stepElephants: rien }));
vi.mock('../src/jeu/noel', async () => { const { foot } = await import('../src/tuning'); return { garerCirculation: rien, gelee: () => false, marche: () => foot, pasGlisse: rien, patiner: rien, retenir: rien }; });
vi.mock('../src/jeu/biathlon', () => ({ enTir: () => false, stepBiathlon: rien }));
vi.mock('../src/jeu/emoticones', () => ({ npcReact: rien }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => true }));
vi.mock('../src/personnages/sosies', () => ({ sosieFile: () => false }));
vi.mock('@shared/crepes', async o => ({ ...await o<object>(), stepCrepes: () => false }));
vi.mock('../src/people', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'actDuration' ? () => 1 : 1) }));
vi.mock('../src/input', () => ({ readCarInput: () => ({}), readStick: () => ({ x: H.x, y: H.y }), releaseAll: rien, el: rien }));
vi.mock('../src/audio', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : rien) }));
vi.mock('../src/net', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'net' ? H.net : (...a: unknown[]) => H.envois.push([k, ...a])) }));
vi.stubGlobal('requestAnimationFrame', () => 0);

import { step } from '../src/jeu/pas';
import { impacts, kick, K_ME, kickBy, punch, strike } from '../src/jeu/coups';
import { hug, hugged, posing } from '../src/jeu/calins';
import { duos, findTake, npcDuo, takedown } from '../src/jeu/plaquage';
import { setNearPlayer } from '../src/jeu/etat';
import { grimpeurs, maGrimpe } from '../src/jeu/escalade';

const N = 6;
let horloge = 1e6, me: Ped, peds: Ped[], voitures: CarState[];
beforeEach(() => {
  peds = makePeds(N); me = makeBody(makeWalker(-60, -100, 0)); voitures = [makeCar(-60, -120, 0)];
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: 40, vx: 0, vy: 0 }); p.grp = p.lead = -1; p.wait = 1e3; });
  H.x = H.y = 0; H.remotes.length = H.envois.length = 0; H.net.online = false; impacts.length = duos.length = 0; hugged.clear(); posing.clear();
  horloge += 60_000; setNowMs(horloge); setNearPlayer(-1);
  M.allCarStates.length = 0; M.allCarStates.push(voitures[0]);
  Object.assign(M, {
    fx: { puff: rien }, npcTrace: {}, cfg: DEFAULT_CAR, ai: [], AI_N: 0, avoid: [], balloons: makeBalloons(), fleetModels: [0],
    cars: voitures.map(s => ({ s, px: s.x, py: s.y, ph: s.h, touched: 0, remote: false, rvx: 0, rvy: 0, cabre: { a: 0 }, drift: { t: 0 }, patine: { on: false, k: 0, w: 0 }, tour: null, pose: { z: 0 } })),
    crowd: { n: 0, box: [1e6, 1e6, 1e6, 1e6] }, DT: 1 / 60, folk: [], honkAt: [], lap: makeLap(), meBody: me, minds: peds.map((_, i) => makeMind(i)), coinGot: [], coins: { show: rien },
    obstacles: [], pedCars: [], pedFlyIn: new Map(), pedGo: peds.map(() => null), peds, pedSt: peds.map(p => p.st), crowdShown: N, cands: [], movers: [], crepes: { line: [], arr: [] }, goals: {}, promo: [],
    people: { silhouette: () => 0 }, spontRng: { r: 1 }, SLOT_ME: 99, SLOT_PED: 0, shown: () => true, specPos: [], TOUCH_MS: 500, walker: me.st, wPrev: { x: 0, y: 0, h: 0 },
  });
  // (un état par promeneur, gardé d'un essai à l'autre par le module)
  for (const g of [maGrimpe, ...grimpeurs.g]) Object.assign(g, makeGrimpe());
  grimpeurs.haut.fill(0); grimpeurs.bloq.fill(0);
});
const pose = (p: Ped, x: number, y: number, z: number, h = 0) => {
  Object.assign(p.st, { x, y, h, vx: 0, vy: 0 }); p.fly.alt = p.sur = z;
  const g = p === me ? maGrimpe : grimpeurs.g[peds.indexOf(p)]; g.lx = x; g.ly = y;
};
/** Suit un corps à chaque pas : jamais un bond, jamais dans la scène. */
let saut = 0, dansScene = 0;
const un = () => {
  const av = [me, ...peds].map(p => [p.st.x, p.st.y]);
  setNowMs(horloge += 1000 / 60); step();
  [me, ...peds].forEach((p, i) => {
    saut = Math.max(saut, det.hypot(p.st.x - av[i][0], p.st.y - av[i][1]));
    const pieds = p.fly.alt + p.z;
    if (pieds < STAGE.z - 0.3 && Math.abs(p.st.x - STAGE.x) < STAGE.hw + 0.1 && Math.abs(p.st.y - STAGE.y) < STAGE.hh + 0.1) dansScene++;
  });
};
const pas = (s: number, each?: () => void) => { for (let n = Math.round(s * 60); n > 0; n--) { un(); each?.(); } };
beforeEach(() => { saut = dansScene = 0; });
const sol = (p: Ped) => libreAuSol(p.st.x, p.st.y, { voitures: [], cars: voitures, props: [], gens: [] } as Entour);
/** Il reste où il est, sans quoi un promeneur calme marche vers le bord et redescend. */
const reste = (i: number) => Object.assign(M.minds[i], { mode: M_HOLD, t: 99, n: 0 });
const SX = STAGE.x - 2.5, SY = STAGE.y - 0.8, Z = STAGE.z;

describe('sur la scène, comme au sol', () => {
  beforeEach(() => { pose(me, SX, SY, Z); pose(peds[0], SX + 1, SY, Z, Math.PI); });
  for (const [nom, fait] of [['poing', () => punch(0)], ['pied', () => kick(0)], ['poing reçu', () => strike(0, K_ME)], ['pied reçu', () => kickBy(0, K_ME)]] as const) it(`${nom} : la cible titube, tout le monde reste là-haut`, () => {
    const cible = nom.endsWith('reçu') ? me : peds[0], x0 = cible.st.x;
    fait(); let titube = false, recul = 0; pas(1.5, () => { titube ||= cible.stag > 0; recul = Math.max(recul, Math.abs(cible.st.x - x0)); expect(cible.fly.alt).toBe(Z); });
    expect(titube).toBe(true); expect(recul).toBeGreaterThan(0.85);
    expect(saut).toBeLessThan(0.2); expect(dansScene).toBe(0);
  });
  it('renversé au milieu : il reste couché sur la scène, tête et pieds dessus, et se relève là-haut', () => {
    strike(K_ME, 0); peds[0].pc.n = 2; peds[0].pc.t = horloge / 1000;
    let couche = 0; pas(3, () => { if (peds[0].tilt > 1.5) { couche++; for (const k of [-0.8, 0.65]) { expect(Math.abs(peds[0].st.x + Math.cos(peds[0].st.h) * k - STAGE.x)).toBeLessThan(STAGE.hw + 0.02); expect(Math.abs(peds[0].st.y + Math.sin(peds[0].st.h) * k - STAGE.y)).toBeLessThan(STAGE.hh + 0.02); } } });
    expect(couche).toBeGreaterThan(60); expect([peds[0].fly.alt, peds[0].z]).toEqual([Z, 0]);
    pas(3, () => { if (peds[0].tilt > 0) expect(peds[0].fly.alt).toBe(Z); });
    expect(peds[0].tilt).toBe(0); expect(dansScene).toBe(0);
  });
  it('câlin : ils se rejoignent sans quitter la scène, puis s’écartent', () => {
    pose(peds[0], SX + 1.6, SY, Z, 0); setNearPlayer(-1000); hug();
    let mini = 9; pas(1.4, () => { mini = Math.min(mini, det.hypot(peds[0].st.x - me.st.x, peds[0].st.y - me.st.y)); });
    expect(mini).toBeLessThan(0.4); expect(me.fly.alt).toBe(Z); expect(peds[0].fly.alt).toBe(Z);
    pas(2); expect(det.hypot(peds[0].st.x - me.st.x, peds[0].st.y - me.st.y)).toBeGreaterThan(0.7);
    expect(me.fly.alt).toBe(Z); expect(saut).toBeLessThan(0.2); expect(dansScene).toBe(0);
  });
  it('plaquage, par moi et par lui : la prise se joue là-haut et chacun s’y relève', () => {
    for (const parMoi of [true, false]) {
      pose(me, STAGE.x - 4.4, STAGE.y + 0.5, Z); pose(peds[0], STAGE.x - 3.4, STAGE.y + 0.5, Z, Math.PI); if (!parMoi) { const q = { ...me.st }; Object.assign(me.st, peds[0].st); Object.assign(peds[0].st, q); } me.safe = peds[0].safe = me.tcd = peds[0].tcd = 0;
      if (parMoi) takedown(); else expect(npcDuo(0, K_ME)).toBe(true);
      expect(duos.length).toBe(1); const tenu = parMoi ? peds[0] : me;
      let t = 0; while (duos.length && t < 12) { un(); t += 1 / 60; expect(me.fly.alt).toBe(Z); expect(peds[0].fly.alt).toBe(Z); }
      expect(t).toBeLessThan(12); let n = 0; while (tenu.tilt > 0 && n < 180) { un(); n++; } expect(tenu.tilt).toBe(0); expect(tenu.fly.alt).toBe(Z);
    }
    expect(dansScene).toBe(0);
  });
  it('près de la chanteuse ou du bord : pas la place, la prise est refusée', () => {
    pose(me, SINGER.x - 1.4, SINGER.y, Z); pose(peds[0], SINGER.x - 0.6, SINGER.y, Z, Math.PI); takedown(); expect(duos.length).toBe(0);
  });
});

describe('au bord, il tombe dehors et se relève', () => {
  for (const [nom, k] of [['titube par-dessus bord', 1], ['renversé par-dessus bord', 3]] as const) it(nom, () => {
    const x = STAGE.x - STAGE.hw; pose(me, x + 1.15, STAGE.y, Z, Math.PI); pose(peds[0], x + 0.2, STAGE.y, Z, 0); reste(0);
    peds[0].pc.n = k - 1; peds[0].pc.t = horloge / 1000 + 0.2; punch(0);
    let bas = -1, t = 0, leve = false;
    while (!leve && t < 7) {
      un(); t += 1 / 60;
      if (bas < 0 && peds[0].fly.alt + peds[0].z === 0) { bas = t; expect(peds[0].down).toBeGreaterThan(0); }
      leve = bas > 0 && peds[0].down <= 0 && peds[0].tilt === 0; if (bas > 0) expect(peds[0].fly.alt).toBe(0);
    }
    expect(leve).toBe(true); expect(bas).toBeLessThan(1.5); expect(peds[0].st.x).toBeLessThan(x - 0.3);
    expect(sol(peds[0])).toBe(true); expect(me.fly.alt).toBe(Z); expect(saut).toBeLessThan(0.2); expect(dansScene).toBe(0);
  });
  it('projeté dans toutes les directions, de partout sur la scène : jamais dedans, debout en moins de 9 s', () => {
    for (let i = 0; i < 48; i++) {
      const a = i * 2.4, v = 2 + (i % 4) * 2; pose(peds[0], STAGE.x + (i % 2 ? 1 : -1) * (0.9 + (i * 0.37) % 4), STAGE.y - 1.2 + (i * 0.29) % 3.6, Z, i);   // à côté de la chanteuse et de la toile de fond
      Object.assign(peds[0], { z: 0, vz: 0, stag: 0, tilt: 0, down: 0 }); knockPed(peds[0], Math.cos(a) * v, Math.sin(a) * v);
      let n = 0; do { un(); n++; } while ((peds[0].down > 0 || peds[0].tilt > 0 || peds[0].z > 0) && n < 540);
      expect(n, `essai ${i}`).toBeLessThan(540); expect(peds[0].fly.alt === Z || sol(peds[0]), `essai ${i}`).toBe(true);
    }
    // à 8 m/s il glisse déjà de 0,14 m par pas ; le décor en corrige 0,1 au plus (gisant.ts)
    expect(dansScene).toBe(0); expect(saut).toBeLessThan(0.25);
  });
});

describe('sur un même toit, une même marche', () => {
  it('voiture : le poing porte ; renversé, il bascule au sol à côté, hors de la voiture', () => {
    voitures[0] = makeCar(40, 0, 0); M.allCarStates[0] = voitures[0]; M.cars[0].s = voitures[0];
    pose(me, 40 - 1.0, 0, 1.59); pose(peds[0], 40 + 0.1, 0, 1.59, Math.PI); reste(0); un(); expect(me.sur).toBe(1.59);
    punch(0); let titube = false; pas(0.3, () => { titube ||= peds[0].stag > 0 || peds[0].down > 0; }); expect(titube).toBe(true);
    let n = 0; do { un(); n++; } while ((peds[0].down > 0 || peds[0].tilt > 0 || peds[0].z > 0) && n < 480);
    expect(n).toBeLessThan(480); expect(peds[0].fly.alt).toBe(0); expect(sol(peds[0])).toBe(true); expect(saut).toBeLessThan(0.2);
  });
  it('cube : même marche oui, marche d’à côté non ; renversé du sommet, il dévale et se relève', () => {
    const cube = boitesCube(); poserCube(true, cube);
    try {
      const y = CUBE.y - 4 + 0.45; pose(me, CUBE.x - 1, y, 1.6); pose(peds[0], CUBE.x, y, 1.6, Math.PI); punch(0); pas(0.3); expect(peds[0].stag).toBeGreaterThan(0);
      pose(peds[1], CUBE.x - 1, y + 0.8, 3.2); me.st.h = Math.PI / 2; me.pcd = 0; punch(0); pas(0.4); expect(peds[1].stag).toBe(0);
      pose(peds[2], CUBE.x + 1, CUBE.y - 0.6, CUBE_H); knockPed(peds[2], 0, -5);
      let n = 0; do { un(); n++; } while ((peds[2].down > 0 || peds[2].tilt > 0 || peds[2].z > 0) && n < 900);
      expect(n).toBeLessThan(900); expect(saut).toBeLessThan(0.25);
    } finally { poserCube(false, cube); }
  });
});

describe('l’un en haut, l’autre au sol : rien', () => {
  const x = STAGE.x - STAGE.hw;
  for (const enHaut of [true, false]) it(enHaut ? 'moi sur la scène' : 'lui sur la scène', () => {
    const haut = enHaut ? me : peds[0], bas = enHaut ? peds[0] : me; pose(haut, x + 0.1, STAGE.y, Z); pose(bas, x - 0.5, STAGE.y, 0);
    me.st.h = enHaut ? Math.PI : 0; punch(0); kick(0); expect(impacts).toEqual([]); expect(findTake()).toBe(null); un();
    strike(0, K_ME); pas(0.5); expect(me.stag).toBe(0); expect(npcDuo(0, K_ME)).toBe(false);
  });
  it('témoin : tous deux au sol, à la même distance, le poing porte', () => {
    pose(me, 40, 30, 0); pose(peds[0], 40.6, 30, 0); punch(0); expect(impacts.length).toBe(1); pas(0.3); expect(peds[0].stag).toBeGreaterThan(0);
  });
});

describe('en ligne, rien que le serveur refuserait', () => {
  const lui = (fy: number, x: number, y: number) => H.remotes.push({ id: 7, m: 0, x, y, h: Math.PI, tilt: 0, z: 0, fy, bh: 0 });
  const vise = () => H.envois.filter(e => (e[0] === 'sendPunch' || e[0] === 'sendKick') && e[1] === 7).length;
  beforeEach(() => { H.net.online = true; });
  it('sur la scène (1,2 m, accepté) : le coup part ; pas de prise', () => { pose(me, SX, SY, Z); lui(1.2, SX + 1, SY); punch(0); expect(vise()).toBe(1); expect(findTake()).toBe(null); });
  it('sur un toit (1,59 m, refusé), ou l’un en haut et l’autre au sol : aucun coup envoyé', () => {
    pose(me, 40, 0, 1.59); lui(1.59, 41, 0); punch(0); expect(vise()).toBe(0);
    H.remotes.length = 0; pose(me, STAGE.x - 4.9, STAGE.y, Z, Math.PI); lui(0, STAGE.x - 5.5, STAGE.y); me.pcd = 0; punch(0); expect(vise()).toBe(0);
  });
});
