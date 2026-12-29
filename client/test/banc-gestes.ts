// Banc commun de la-haut.test.ts, la-haut-toit, la-haut-scene, la-haut-cube et au-sol.test.ts.
// B247 : les gestes entre personnes debout à la même hauteur, avec le vrai jeu (pas, coups, câlins, plaquage, pnj, escalade) ;
// rendu, son, réseau et interface remplacés par des vides.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CAR, ecartV, makeCar, rayonV, type CarState } from '@shared/car';
import { knockPed, makeBody, makePeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeLap } from '@shared/lap';
import { BALLOON_SPOTS, makeBalloons } from '@shared/balloon';
import { A_PUNCH, chase, M_HOLD, makeMind } from '@shared/npc';
import { staggerPed } from '@shared/punch';
import { SINGER, STAGE } from '@shared/concert';
import { boitesCube, CUBE, CUBE_H, poserCube } from '@shared/cube';
import { libreAuSol, makeGrimpe, placeDuo, PROFILS, tientLaHaut, type Entour } from '@shared/escalade';
import { halfX, halfY, STATICS, staticGap } from '@shared/world';
import { setNowMs } from '../src/jeu/etat';
import * as det from '@shared/maths';

// ce que les modules lisent une fois, à leur chargement
const M = vi.hoisted(() => { const v = () => {}; return { allCarStates: [], carSrc: [] as number[], world: { props: [] }, PED_N: 6, PED_AMB: 6, SLOT_REMOTE: 50, SLOT_MAX: 60, el2: () => ({ classList: { add: v, remove: v, toggle: v } }) } as Record<string, any>; });
const H = vi.hoisted(() => ({ x: 0, y: 0, remotes: [] as Record<string, number>[], net: { online: false, id: 1, roster: new Map() } as Record<string, unknown>, envois: [] as unknown[][] }));
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', async () => (await import('./module-souple')).souple(M));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: -1, carFree: () => true, knockPropBy: rien, myState: () => ({}) }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false, entreLooping: rien, looping: () => false }));
vi.mock('../src/jeu/explosions', () => ({ crash: rien, derive: () => 0, enVrille: () => false, horsService: () => false, obstacle: rien, parkedHit: () => -1, reglages: () => M.cfg, stepEpaves: rien, tonneau: rien, vrille: rien, heurt: {}, FIXE: 0, MOBILIER: 1 }));
vi.mock('../src/jeu/reseau', () => ({ get remotes() { return H.remotes; }, simulated: () => true }));
vi.mock('../src/jeu/foule', () => ({ promote: () => -1, promoteFor: rien, promoGo: rien, specSkip: () => true, specSkipEnf: () => true, stepConcert: rien }));
vi.mock('../src/jeu/actions', () => ({ touchesActions: rien, pasActions: rien }));
vi.mock('../src/jeu/passage', () => ({ stepPassage: () => false }));
vi.mock('../src/jeu/elephants', () => ({ placerElephants: rien, stepElephants: rien }));
vi.mock('../src/jeu/noel', async () => { const { foot } = await import('../src/tuning'); return { garerCirculation: rien, gelee: () => false, marche: () => foot, pasGlisse: rien, patiner: rien, retenir: rien }; });
vi.mock('../src/jeu/biathlon', () => ({ enTir: () => false, stepBiathlon: rien }));
vi.mock('../src/jeu/stade', () => ({ guider: () => false, pasStade: rien }));
vi.mock('../src/jeu/emoticones', () => ({ npcReact: rien }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => true }));
vi.mock('../src/personnages/sosies', () => ({ sosieFile: () => false, sosieGroupe: () => false }));
vi.mock('@shared/crepes', async o => ({ ...await o<object>(), stepCrepes: () => false }));
vi.mock('../src/people', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'actDuration' ? () => 1 : 1) }));
vi.mock('../src/input', () => ({ readCarInput: () => ({}), readStick: () => ({ x: H.x, y: H.y }), releaseAll: rien, el: rien }));
vi.mock('../src/audio', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : rien) }));
vi.mock('../src/net', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'net' ? H.net : (...a: unknown[]) => H.envois.push([k, ...a])) }));
vi.stubGlobal('requestAnimationFrame', () => 0);

import { step } from '../src/jeu/pas';
import { impacts, kick, K_ME, kickBy, punch, strike } from '../src/jeu/coups';
import { hug, hugged, onHug, posing } from '../src/jeu/calins';
import { duos, findTake, npcDuo, peutPlaquer, stepDuos, takedown } from '../src/jeu/plaquage';
import { nearBal, setNearPlayer } from '../src/jeu/etat';
import { batteCible, battePrete, stepBatte } from '../src/jeu/batte';
import { stepContacts } from '../src/jeu/contacts';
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
    fx: { puff: rien }, npcTrace: {}, parked: [], cfg: DEFAULT_CAR, ai: [], AI_N: 0, avoid: [], balloons: makeBalloons(), fleetModels: [0],
    cars: voitures.map(s => ({ s, px: s.x, py: s.y, ph: s.h, touched: 0, remote: false, rvx: 0, rvy: 0, cabre: { a: 0 }, drift: { t: 0 }, patine: { on: false, k: 0, w: 0 }, tour: null, pose: { z: 0 } })),
    crowd: { n: 0, box: [1e6, 1e6, 1e6, 1e6] }, DT: 1 / 60, folk: [], honkAt: [], lap: makeLap(), meBody: me, minds: peds.map((_, i) => makeMind(i)), coinGot: [], coins: { show: rien },
    obstacles: [], pedCars: [], pedFlyIn: new Map(), pedGo: peds.map(() => null), peds, pedSt: peds.map(p => p.st), crowdShown: N, pedVus: N, cands: [], movers: [], crepes: { line: [], arr: [] }, goals: {}, promo: [],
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
const SX = STAGE.x - 2.5, SY = STAGE.y, Z = STAGE.z;

/** Les gestes sur un dessus (la-haut.test.ts). */
export function surUnDessus(): void {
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
      pose(me, STAGE.x - 4.4, STAGE.y + 1.3, Z); pose(peds[0], STAGE.x - 3.4, STAGE.y + 1.3, Z, Math.PI); if (!parMoi) { const q = { ...me.st }; Object.assign(me.st, peds[0].st); Object.assign(peds[0].st, q); } me.safe = peds[0].safe = me.tcd = peds[0].tcd = 0;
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
    let partis = 0;
    for (let i = 0; i < 48; i++) {
      const a = i * 2.4, v = 2 + (i % 4) * 2; pose(peds[0], STAGE.x + (i % 2 ? 1 : -1) * (0.9 + (i * 0.37) % 4), STAGE.y - 1.2 + (i * 0.29) % 3.6, Z, i);   // à côté de la chanteuse et de la toile de fond
      Object.assign(peds[0], { z: 0, vz: 0, stag: 0, tilt: 0, down: 0 });
      // (un départ dans la batterie ou un autre objet du plateau n'existe pas)
      if (!tientLaHaut(peds[0], { voitures: [], cars: voitures, props: [], gens: [] })) continue;
      partis++; knockPed(peds[0], Math.cos(a) * v, Math.sin(a) * v);
      let n = 0; do { un(); n++; } while ((peds[0].down > 0 || peds[0].tilt > 0 || peds[0].z > 0) && n < 540);
      expect(n, `essai ${i}`).toBeLessThan(540); expect(peds[0].fly.alt === Z || sol(peds[0]), `essai ${i}`).toBe(true);
    }
    // à 8 m/s il glisse déjà de 0,14 m par pas ; le décor en corrige 0,1 au plus (gisant.ts)
    expect(partis).toBeGreaterThan(20); expect(dansScene).toBe(0); expect(saut).toBeLessThan(0.25);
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

describe('PLAQUER : le bouton dit vrai (T221)', () => {
  it('de partout sur la scène, un toit et le cube : visible si et seulement si la prise part ; un promeneur, même règle', () => {
    const cube = boitesCube(); poserCube(true, cube); voitures[0] = makeCar(40, 0, 0.7); M.allCarStates[0] = M.cars[0].s = voitures[0];
    try {
      const n = { oui: 0, non: 0 };
      for (let i = 0; i < 400; i++) {
        const a = i * 2.4, d = 0.6 + (i % 5) * 0.15, l = i % 4;
        const [x, y, z] = l < 2 ? [STAGE.x + ((i * 0.37) % 9.6) - 4.8, STAGE.y + ((i * 0.23) % 5) - 2.5, Z] : l === 2 ? [CUBE.x + ((i * 0.31) % 7) - 3.5, CUBE.y - 3.9 + (i % 5) * 0.8, 1.6 * (1 + i % 5)] : [40 - 0.35, 0, 1.59];
        pose(me, x, y, z, a); pose(peds[0], x + Math.cos(a) * d, y + Math.sin(a) * d, z, i); me.tcd = me.safe = peds[0].safe = peds[0].tcd = 0;
        const voit = peutPlaquer(); takedown(); expect(duos.length > 0, `essai ${i}`).toBe(voit); n[voit ? 'oui' : 'non']++;
        duos.length = 0; for (const p of [me, peds[0]]) Object.assign(p, { duo: 0, lock: 0, tcd: 0, lull: 0 }); // lui sur moi, puis moi à sa place : même réponse
        const lui = npcDuo(0, K_ME); duos.length = 0; for (const p of [me, peds[0]]) Object.assign(p, { duo: 0, lock: 0, tcd: 0 });
        pose(me, x + Math.cos(a) * d, y + Math.sin(a) * d, z, a + Math.PI); pose(peds[0], x, y, z); expect(lui, `lui, essai ${i}`).toBe(peutPlaquer());
      }
      // T532 : les instruments, les retours et les barres prennent de la place au plateau (45 départs possibles avant, 12 après, sur ces 400)
      expect(n.oui).toBeGreaterThan(8); expect(n.non).toBeGreaterThan(100);
    } finally { poserCube(false, cube); }
  });
  it('au sol aussi : contre un mur sans place, éteint ; en terrain libre, visible', () => {
    pose(me, 40, 30, 0); pose(peds[0], 41, 30, 0); expect(peutPlaquer()).toBe(true);
    M.allCarStates.push(makeCar(41.2, 32.6, 0), makeCar(41.2, 27.4, 0), makeCar(44, 30, 0)); expect(findTake()).not.toBe(null); expect(peutPlaquer()).toBe(false);
  });
});

describe('ce qui tient ces règles, une à une (T221)', () => {
  const auto = (x: number, y: number, v: number, h = 0) => { const st = makeCar(x, y, h); st.vx = v * Math.cos(h); st.vy = v * Math.sin(h); M.ai = [{ st, v, gone: 0, wait: 0 }]; M.AI_N = 1; return st; };
  it('garde : poussé contre le bord par moi, il reste sur la scène', () => {
    const bord = STAGE.x - STAGE.hw; pose(me, bord + 1.2, SY, Z, Math.PI); pose(peds[0], bord + 0.03, SY, Z); reste(0);
    let mini = 9; pas(1.2, () => { me.st.vx = -1.4; me.st.x = Math.max(bord + 0.3, me.st.x - 0.02); mini = Math.min(mini, peds[0].fly.alt); });
    expect(mini).toBe(Z); expect(peds[0].st.x).toBeGreaterThan(bord - 0.01);
  });
  it('voiture de la circulation : elle ne casse pas une prise jouée sur la scène ; au sol, si', () => {
    for (const z of [Z, 0]) {
      const x = z ? STAGE.x - 4.4 : 40, y = z ? STAGE.y + 1.3 : 30; duos.length = 0; Object.assign(peds[0], { tcd: 0, safe: 0, duo: 0, lock: 0 }); peds[1].duo = 0; pose(peds[0], x, y, z); pose(peds[1], x + 1, y, z, Math.PI); peds[1].safe = 0;
      expect(npcDuo(0, 1)).toBe(true); un(); auto(x + 1, y, 6); M.ai[0].st.vx = 6; stepDuos(); expect(duos.length, `hauteur ${z}`).toBe(z ? 1 : 0); M.AI_N = 0; M.ai = [];
    }
  });
  it('prise au sol : qui passe au ballon au-dessus n’est pas écarté ; au sol, si', () => {
    for (const z of [5, 0]) {
      duos.length = 0; for (const p of peds) Object.assign(p, { duo: 0, tcd: 0, safe: 0, down: 0, tilt: 0, lock: 0 });
      pose(peds[0], 40, 30, 0); pose(peds[1], 41, 30, 0, Math.PI); expect(npcDuo(0, 1)).toBe(true); const x = duos[0].ox + 0.1, y = duos[0].oy + 0.3;
      pose(peds[2], x, y, 0); peds[2].fly.alt = z; for (let n = 0; n < 5; n++) stepDuos();
      const e = det.hypot(peds[2].st.x - x, peds[2].st.y - y); if (z) expect(e).toBe(0); else expect(e).toBeGreaterThan(0.1);
    }
  });
  it('aucune roue ne pousse un corps couché sur la scène ; au sol, si', () => {
    for (const z of [Z, 0]) {
      const x = z ? STAGE.x - 3.5 : 40, y = z ? STAGE.y + 1 : 30; voitures[0] = makeCar(x + 0.3, y + 0.5, 0); M.allCarStates[0] = M.cars[0].s = voitures[0];
      pose(peds[0], x, y, z); Object.assign(peds[0], { down: 9, tilt: Math.PI / 2, spin: 0 }); let bouge = 0;
      for (let n = 0; n < 30; n++) { stepContacts(); bouge = Math.max(bouge, det.hypot(peds[0].st.x - x, peds[0].st.y - y)); }
      if (z) expect(bouge).toBe(0); else expect(bouge).toBeGreaterThan(0.2);
    }
  });
  it('ni batte ni ballon là-haut ; au sol, si', () => {
    // une voiture garée à portée d'un poteau à ballon, là où elle tient
    const libre = (x: number, y: number, h: number) => [-1.35, 0, 1.35].every(o => STATICS.every(q => staticGap(q, x + o * Math.cos(h), y + o * Math.sin(h)) > 1));
    let b = -1, h = 0; for (let i = 0; i < BALLOON_SPOTS.length * 16 && b < 0; i++) { h = (i % 16) * Math.PI / 8; const [x, y] = BALLOON_SPOTS[i >> 4]; if (libre(x + 0.45 * Math.cos(h) - 1.25 * Math.sin(h), y + 0.45 * Math.sin(h) + 1.25 * Math.cos(h), h)) b = i >> 4; }
    const [bx, by] = BALLOON_SPOTS[b], c = Math.cos(h), n = Math.sin(h);
    for (const z of [1.59, 0]) {
      voitures[0] = makeCar(bx + 0.45 * c - 1.25 * n, by + 0.45 * n + 1.25 * c, h); M.allCarStates[0] = M.cars[0].s = voitures[0];
      pose(me, bx - (z ? 1.25 * n : -0.1 * n), by + (z ? 1.25 * c : -0.1 * c), z); un(); expect(me.fly.alt).toBe(z);
      expect(nearBal, `ballon ${z}`).toBe(z ? -1 : b);
      expect(battePrete(), `batte ${z}`).toBe(z === 0); stepBatte(); expect(batteCible() >= 0, `cible ${z}`).toBe(z === 0);
    }
  });
  it('titubant sur un toit quand la voiture part : arrivé en bas, il ne titube plus (son élan l’y ramènerait, un corps qui titube ignore les voitures)', () => {
    const toit = PROFILS[0].find(f => f[3] === 1.59 || f[2] === 1.59)!, kx = 40 + (toit[0] + toit[1]) / 2; let vus = 0;
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, s = voitures[0] = makeCar(40, 0, 0); M.allCarStates[0] = M.cars[0].s = s; pose(me, 20, 20, 0); pose(peds[0], 39.7, 0, 1.59);
      const q = peds[0], g = grimpeurs.g[0]; Object.assign(q, { down: 0, tilt: 0, z: 0, stag: 0 }); Object.assign(g, makeGrimpe(), { lx: q.st.x, ly: q.st.y, voit: 0, kx, ky: 0 }); reste(0); un(); expect(q.fly.alt).toBe(1.59);
      q.stag = 0.9; Object.assign(q.st, { vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5 }); s.vx = 0.6; let descend = false;
      for (let n = 0; n < 60; n++) { un(); if (g.sortie) descend = true; else if (descend && q.fly.alt === 0) { vus++; expect(q.stag, `cap ${i}`).toBe(0); break; } }
    }
    expect(vus).toBeGreaterThan(8);
  });
  it('il se relève sous mes pieds, sur la scène : on s’écarte peu à peu, pas d’un bond', () => {
    setNowMs(horloge += 9000); pose(me, SX, SY, Z); pose(peds[0], SX + 0.25, SY, Z); peds[0].down = 1; reste(0); un(); Object.assign(peds[0], { down: 0.1, tilt: Math.PI / 2, spin: 0 });
    let saut = 0; for (let n = 0; n < 90; n++) { const x = peds[0].st.x, y = peds[0].st.y, u = me.st.x, v = me.st.y; un(); saut = Math.max(saut, det.hypot(peds[0].st.x - x, peds[0].st.y - y), det.hypot(me.st.x - u, me.st.y - v)); }
    expect(saut).toBeLessThan(0.08); expect(det.hypot(peds[0].st.x - me.st.x, peds[0].st.y - me.st.y)).toBeGreaterThan(0.75);
  });
  it('le corps titubant ne traverse pas la chanteuse', () => {
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12, x = SINGER.x + Math.cos(a) * 1.1, y = SINGER.y + Math.sin(a) * 1.1; if (y > STAGE.y + STAGE.hh - 1) continue;
      Object.assign(peds[0], { down: 0, tilt: 0, stag: 1, z: 0 }); pose(peds[0], x, y, Z); Object.assign(peds[0].st, { vx: -Math.cos(a) * 4, vy: -Math.sin(a) * 4 });
      let pres = 9; pas(0.6, () => { pres = Math.min(pres, det.hypot(peds[0].st.x - SINGER.x, peds[0].st.y - SINGER.y)); });
      expect(pres, `cap ${i}`).toBeGreaterThan(0.45);
    }
  });
  it('renversé vers la marche d’en dessous, il tombe d’abord sur elle, pas au sol', () => {
    const cube = boitesCube(); poserCube(true, cube);
    try {
      pose(peds[0], CUBE.x, CUBE.y - 4 + 2.4 + 0.5, 6.4); reste(0); knockPed(peds[0], 0, -2.2); const vus = new Set<number>();
      pas(1.5, () => { if (peds[0].fly.alt > 0) vus.add(+peds[0].fly.alt.toFixed(1)); }); expect(vus.has(4.8)).toBe(true);
    } finally { poserCube(false, cube); }
  });
  it('place d’une prise : à 0,3 m du bord au moins', () => {
    const e = { voitures: [], cars: [], props: [], gens: [] } as Entour, y = STAGE.y + 0.5, tient = (m: number) => placeDuo([{ x0: STAGE.x - STAGE.hw + m, y0: y, x1: STAGE.x - STAGE.hw + m + 1, y1: y }], Z, e);
    expect(tient(0.33)).toBe(true); expect(tient(0.27)).toBe(false);
  });
  it('en ligne : un promeneur qui me poursuit là-haut ne me frappe pas ; hors ligne, si', () => {
    for (const ligne of [true, false]) {
      H.net.online = ligne; H.envois.length = 0; pose(me, SX, SY, Z); pose(peds[0], SX + 1, SY, Z, Math.PI); peds[0].pcd = 0; me.stag = 0; chase(M.minds[0], A_PUNCH, K_ME);
      let touche = false; pas(1, () => { touche ||= me.stag > 0; }); expect(touche).toBe(!ligne); if (ligne) expect(H.envois.filter(v => v[0] === 'sendNpc')).toEqual([]);
    }
  });
  it('en ligne, câliner un promeneur sur la scène n’annonce pas de suiveur ; au sol, si', () => {
    H.net.online = true;
    for (const z of [Z, 0]) {
      H.envois.length = 0; const x = z ? SX : 40, y = z ? SY : 30; pose(me, x, y, z); pose(peds[0], x + 1, y, z, Math.PI); setNearPlayer(-1000); setNowMs(horloge += 9000); hug();
      expect(peds[0].lull).toBeGreaterThan(0); expect(H.envois.filter(v => v[0] === 'sendNpc').length, `hauteur ${z}`).toBe(z ? 0 : 1); hugged.clear(); posing.clear();
    }
  });
  it('en ligne, plafond du serveur : ni coup à qui est couché sur un toit, ni d’un capot trop haut ; ni prise d’en haut sur qui est au sol', () => {
    H.net.online = true; const lui = (o: object) => { H.remotes.length = 0; H.remotes.push({ id: 7, m: 0, x: 41, y: 0, h: Math.PI, tilt: 0, z: 0, fy: 0, bh: 0, ...o }); };
    const coups = (z: number) => { H.envois.length = 0; pose(me, 40, 0, z); Object.assign(me, { pcd: 0, kcd: 0, lock: 0 }); me.lg.t = me.lg.dur = 0; punch(0); return H.envois.filter(v => v[0] === 'sendPunch' && v[1] === 7).length; };
    lui({ tilt: 1.5, fy: 1.59 }); expect(coups(1.59)).toBe(0); lui({ tilt: 1.5, fy: 0 }); expect(coups(0)).toBe(1);
    lui({ fy: 1.2 }); expect(coups(1.44)).toBe(0); expect(coups(1.2)).toBe(1);
    const x = STAGE.x - STAGE.hw; lui({ x: x - 0.5, y: STAGE.y }); pose(me, x + 0.1, STAGE.y, Z, Math.PI); expect(findTake()).toBe(null); pose(me, x - 1.3, STAGE.y, 0); expect(findTake()?.rid).toBe(7);
  });
});

}

// Au hasard, sur chaque support : gestes, places, caps et élans tirés ; personne ne bondit, personne ne finit dans une voiture, la scène ou le cube.
/** `ou` : un fichier par support (la-haut-toit, la-haut-scene, la-haut-cube, au-sol), joués en parallèle ; chacun repart de la même graine (T768). */
export const auHasard = (ou: 'toit' | 'scene' | 'cube' | 'sol') => describe('gestes tirés au hasard', () => {
  let r = 1; const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; }, entre = (a: number, b: number) => a + rnd() * (b - a);
  // la partie du toit dans le profil : ce qui a pris la voiture sous les pieds (Grimpe.voit, kx, ky)
  const TOIT = PROFILS[0].findIndex(f => f[3] === 1.59 || f[2] === 1.59), GESTES = 520, bilan = { pire: 0, quoi: '', bas: 0 };
  const vus: Record<string, number> = {}; let auSol = false; const corps = () => auSol ? [me, peds[0], peds[1]] : [me, peds[0]];
  const calme = () => corps().every(p => p.down <= 0 && p.tilt === 0 && p.z === 0 && p.stag <= 0 && !p.duo && p.lock <= 0) && !posing.size && !duos.length;
  /** Au sol, hors de tout (décor, voiture) ; mesure indépendante de l'escalade. */
  const dehors = (p: Ped) => { const a = voitures[0], c = Math.cos(a.h), n = Math.sin(a.h), dx = p.st.x - a.x, dy = p.st.y - a.y;
    return STATICS.every(o => staticGap(o, p.st.x, p.st.y) > 0.25) && Math.max(Math.abs(dx * c + dy * n) - 2.1, Math.abs(-dx * n + dy * c) - 0.9) > 0.1; };
  /** Un geste, de moi ou de lui, puis tout ce qui s'ensuit ; toit : la voiture sous eux, bouge : ce qui lui arrive. */
  function joue(i: number, toit?: [number, number], bouge?: (n: number) => void): void {
    const g = Math.floor(rnd() * 7), parMoi = rnd() < 0.5, c = parMoi ? peds[0] : me; let n = 0;
    hugged.clear(); posing.clear(); impacts.length = duos.length = 0;
    corps().forEach(p => { Object.assign(p, { down: 0, tilt: 0, stag: 0, z: 0, vz: 0, lock: 0, lull: 0, duo: 0, tk: 0, safe: 0, pcd: 0, kcd: 0, tcd: 0, av: 0, amp: 0 }); p.lg.t = p.lg.dur = 0; p.pc.n = 0; });
    for (const gr of [maGrimpe, grimpeurs.g[0]]) { const { lx, ly } = gr; Object.assign(gr, makeGrimpe(), { lx, ly }, toit && { voit: 0, kx: toit[0], ky: toit[1] }); }
    reste(0); if (auSol) reste(1); H.x = H.y = 0; un();
    c.pc.n = Math.floor(rnd() * 3); c.pc.t = horloge / 1000;
    if (g < 2) { if (parMoi) punch(0); else strike(0, K_ME); }
    else if (g < 4) { if (parMoi) kick(0); else kickBy(0, K_ME); }
    else if (g < 6) onHug(parMoi ? 1 : -1000, parMoi ? -1000 : 1);
    else if (parMoi) takedown(); else npcDuo(0, K_ME);
    const pose1 = [0, 0];   // pas depuis qu'il est debout au sol
    do {
      const av = corps().map(p => [p.st.x, p.st.y, det.hypot(p.st.vx, p.st.vy)]);
      bouge?.(n); setNowMs(horloge += 1000 / 60); step(); n++;
      corps().forEach((p, k) => {
        const d = det.hypot(p.st.x - av[k][0], p.st.y - av[k][1]) - Math.max(av[k][2], det.hypot(p.st.vx, p.st.vy)) / 60;
        pose1[k] = p.fly.alt === 0 && p.z === 0 && p.down <= 0 && p.tilt === 0 ? pose1[k] + 1 : 0;
        if (n < 2 || (!auSol && pose1[k] > 30)) return; if (d > bilan.pire) { bilan.pire = d; bilan.quoi = `essai ${i} geste ${g} ${parMoi ? 'moi' : 'lui'} corps ${k} pas ${n}`; }
      });
    } while (n < 1500 && (n < 100 || !calme()));
    expect(n, `essai ${i} geste ${g}`).toBeLessThan(1500);
    corps().forEach((p, k) => { if (p.fly.alt === 0) { bilan.bas++; expect(dehors(p), `essai ${i} geste ${g} ${parMoi} corps ${k} fini en ${p.st.x} ${p.st.y}`).toBe(true); } else expect(p.sur, `essai ${i}`).toBe(p.fly.alt); });
  }
  beforeEach(() => { r = 7; bilan.pire = bilan.bas = 0; auSol = false; });
  const paire = (x: number, y: number, z: number, x2: number, y2: number) => { const h = Math.atan2(y2 - y, x2 - x) + entre(-0.6, 0.6); pose(me, x, y, z, h); pose(peds[0], x2, y2, z, rnd() < 0.6 ? h + Math.PI : entre(-3, 3)); };
  if (ou === 'toit') it('sur un toit, voiture arrêtée, puis qui part ou qu’on emboutit', () => {
    for (let i = 0; i < GESTES; i++) {
      const roule = i % 3 > 0;
      const h = entre(-3.14, 3.14), k = Math.cos(h), l = Math.sin(h), s = voitures[0] = makeCar(40, 0, h); M.allCarStates[0] = M.cars[0].s = s;
      const u = entre(-1.05, -0.7), v = entre(-0.3, 0.3), u2 = entre(-0.05, 0.15), v2 = entre(-0.3, 0.3);
      paire(40 + u * k - v * l, u * l + v * k, 1.59, 40 + u2 * k - v2 * l, u2 * l + v2 * k);
      const quand = Math.floor(entre(1, 90)), vit = [0.4, 0.6, 1, 1.5, 3, 8, 28][i % 7], cap = i % 4 > 1 ? h : entre(-3.14, 3.14);
      const m = (PROFILS[0][TOIT][0] + PROFILS[0][TOIT][1]) / 2;
      joue(i, [40 + m * k, m * l], roule ? n => { if (n === quand) { s.vx = Math.cos(cap) * vit; s.vy = Math.sin(cap) * vit; } } : undefined);
    }
    expect(bilan.pire, bilan.quoi).toBeLessThan(0.2);
  }, 180_000);
  if (ou === 'scene') it('sur la scène', () => {
    for (let i = 0; i < GESTES; i++) {
      let x = 0, y = 0, x2 = 0, y2 = 0;
      do { x = STAGE.x + entre(-1, 1) * (STAGE.hw - 0.1); y = STAGE.y + entre(-1, 1) * (STAGE.hh - 0.1); const a = entre(-3.14, 3.14), d = entre(0.6, 1.2); x2 = x + Math.cos(a) * d; y2 = y + Math.sin(a) * d; }
      while (![[x, y], [x2, y2]].every(([a, b]) => { const p = makeBody(makeWalker(a, b, 0)); p.fly.alt = Z; return tientLaHaut(p, { voitures: [], cars: [], props: [], gens: [] } as Entour); }));
      paire(x, y, Z, x2, y2); joue(i);
    }
    expect(bilan.pire, bilan.quoi).toBeLessThan(0.2);
  }, 180_000);
  if (ou === 'cube') it('sur les marches et le sommet du cube', () => {
    const cube = boitesCube(); poserCube(true, cube);
    try {
      for (let i = 0; i < GESTES; i++) {
        const m = i % 5, z = 1.6 * (m + 1), y0 = CUBE.y - 4 + 0.8 * m, prof = m < 4 ? 0.8 : 4.8, x = CUBE.x + entre(-3.8, 2.8);
        const y = y0 + entre(0.1, prof - 0.1);
        paire(x, y, z, x + entre(0.6, 1), Math.max(y0 + 0.1, Math.min(y0 + prof - 0.1, y + entre(-0.5, 0.5)))); joue(i);
      }
      expect(bilan.pire, bilan.quoi).toBeLessThan(0.2);
    } finally { poserCube(false, cube); }
  }, 180_000);
  if (ou !== 'sol') return;
  // B494, B495 : au sol, contre une voiture arrêtée, un mur ou une balustrade, une troisième personne à côté
  const MURS = STATICS.flatMap(o => o.kind === 'box' && o.hw + o.hh > 1.5 && o.tag !== 'ouv-lisse' && Math.abs(o.x) < 90 && Math.abs(o.y) < 120 ? [o] : []);
  const seuls = (l: readonly (readonly [number, number])[]) => l.every(([x, y], i) => libreAuSol(x, y, { voitures: [], cars: voitures, props: [], gens: [] } as Entour) && l.every(([u, v], j) => j <= i || det.hypot(u - x, v - y) > 0.55));
  const auSolContre = (quoi: 'voiture' | 'mur' | 'personne', nb: number) => {
    auSol = true;
    for (let i = 0; i < nb; i++) {
      let l: [number, number][] = [];
      if (quoi !== 'mur') { voitures[0] = makeCar(40, 0, entre(-3.14, 3.14)); M.allCarStates[0] = M.cars[0].s = voitures[0]; if (quoi === 'personne') voitures[0].x = 60; }
      const mur = MURS[i % MURS.length];
      for (let t = 0; t < 4000; t++) {
        const a = entre(-3.14, 3.14), b = entre(-3.14, 3.14), b2 = entre(-3.14, 3.14), d = entre(0.6, 1.3), d2 = entre(0.6, 1.3);
        let x = 40, y = 0;
        if (quoi === 'voiture') { x += Math.cos(a) * entre(1.3, 3.2); y += Math.sin(a) * entre(1.3, 3.2); }
        else if (quoi === 'mur') { x = mur.x + entre(-1, 1) * (halfX(mur) + 1.4); y = mur.y + entre(-1, 1) * (halfY(mur) + 1.4); }
        l = [[x, y], [x + Math.cos(b) * d, y + Math.sin(b) * d], [x + Math.cos(b2) * d2, y + Math.sin(b2) * d2]];
        if (seuls(l) && (quoi !== 'mur' || staticGap(mur, x, y) < 1.4)) break; l = [];
      }
      if (!l.length) continue;
      paire(l[0][0], l[0][1], 0, l[1][0], l[1][1]); pose(peds[1], l[2][0], l[2][1], 0, entre(-3, 3)); joue(i);
    }
  };
  for (const quoi of ['voiture', 'mur', 'personne'] as const) it(`au sol, contre : ${quoi}`, () => { auSolContre(quoi, 350); expect(bilan.pire, bilan.quoi).toBeLessThan(0.12); }, 180_000);
  it('B494 : qui titube contre une voiture arrêtée s’arrête à la carrosserie, moi comme un promeneur ; sans elle, il passe', () => {
    for (const p of [peds[0], me]) for (const [cap, dy] of [[0, 0], [0, 1.2], [Math.PI / 2, 0], [0.7, -0.6]]) for (const voiture of [true, false]) {
      voitures[0] = makeCar(voiture ? 41.9 : -60, 0, cap); M.allCarStates[0] = M.cars[0].s = voitures[0]; Object.assign(p, { down: 0, tilt: 0, stag: 0, lock: 0 });
      pose(p === me ? peds[0] : me, 20, 0, 0); pose(p, cap ? 39 : 40.1, dy, 0, Math.PI); reste(0); un(); saut = 0; const x0 = p.st.x;
      staggerPed(p, 1, 0, cap ? 1.8 : 1.1); let dedans = 0;
      pas(1.6, () => { for (const o of [-1, 0, 1]) dedans = Math.max(dedans, rayonV(voitures[0]) - 0.05 + 0.42 - det.hypot(p.st.x - voitures[0].x - o * ecartV(voitures[0]) * Math.cos(cap), p.st.y - voitures[0].y - o * ecartV(voitures[0]) * Math.sin(cap))); });
      expect(saut).toBeLessThan(0.07); expect(dedans).toBeLessThan(0.06);
      if (!voiture) expect(p.st.x - x0).toBeGreaterThan(1); else expect(p.st.x - x0).toBeLessThan(cap ? 1.6 : 0.9);
    }
  });
  it('la personne lâchée est debout ailleurs : plus rien au sol, personne n’est chassé de la place vide ; tant qu’elle y est couchée, si', () => {
    for (const tilt of [0, 1.5]) {
      duos.length = 0; pose(peds[0], 40, 30, 0); pose(peds[1], 41, 30, 0, Math.PI); Object.assign(peds[0], { duo: 0, tcd: 0, down: 0, tilt: 0, lock: 0 }); Object.assign(peds[1], { duo: 0, safe: 0, down: 0, tilt: 0 });
      expect(npcDuo(0, 1)).toBe(true); const d = duos[0]; setNowMs(horloge += 3700); d.freed = true; Object.assign(peds[1], { duo: 0, tilt });
      const x = d.ox + 0.7 * d.c + 0.1, y = d.oy + 0.7 * d.s + 0.1; pose(peds[1], tilt ? x : 45, 30, 0); pose(peds[2], x, y, 0); stepDuos();
      expect(duos.length).toBe(1); const e = det.hypot(peds[2].st.x - x, peds[2].st.y - y); if (tilt) expect(e).toBeGreaterThan(0.04); else expect(e).toBe(0);
    }
  });
  it('B495 : lâché d’une prise au sol, il se relève où il est couché : seul, contre une voiture, un mur, quelqu’un', () => {
    for (const parMoi of [true, false]) for (const [quoi, x, y] of [['seul', 40, 0], ['voiture', 40, 0], ['mur', STAGE.x + STAGE.hw + 1.1, STAGE.y], ['personne', 40, 0]] as const) for (const cap of [0.35, 2.1, -1.2]) {
      [me, ...peds].forEach(p => Object.assign(p, { down: 0, tilt: 0, stag: 0, lock: 0, duo: 0, tk: 0, safe: 0, tcd: 0 })); duos.length = 0;
      const [a, c] = parMoi ? [me, peds[0]] : [peds[0], me], k = Math.cos(cap), l = Math.sin(cap);
      voitures[0] = makeCar(quoi === 'voiture' ? 40 + 3.6 * k : -60, 3.6 * l, cap + 1.57); M.allCarStates[0] = M.cars[0].s = voitures[0];
      pose(a, x, y, 0, cap); pose(c, x + k, y + l, 0, cap + Math.PI); if (quoi === 'personne') pose(peds[1], x + 1.4 * k - 0.8 * l, y + 1.4 * l + 0.8 * k, 0); else pose(peds[1], -100, 40, 0);
      reste(0); reste(1); un(); if (quoi === 'mur' && !peutPlaquer() && parMoi) continue;
      if (parMoi) takedown(); else npcDuo(0, K_ME); if (!duos.length) continue;
      vus[quoi] = (vus[quoi] ?? 0) + 1; let lx = NaN, ly = 0, loin = 0;
      // lâché, un rien le déplace d'un centimètre (un voisin, un pas) : la place de la prise ne doit pas le chasser pour autant
      pas(8, () => { if (c.duo) return; if (lx !== lx) { c.st.x += 0.01; lx = c.st.x; ly = c.st.y; } if (c.tilt > 0 || (c === me && duos.length)) loin = Math.max(loin, det.hypot(c.st.x - lx, c.st.y - ly)); });
      expect(lx, quoi).not.toBeNaN(); expect(c.tilt).toBe(0); expect(loin, `${quoi} ${parMoi} ${cap}`).toBeLessThan(0.05); expect(saut).toBeLessThan(0.12);
    }
    for (const q of ['seul', 'voiture', 'mur', 'personne']) expect(vus[q], q).toBeGreaterThan(1);
  });
});
