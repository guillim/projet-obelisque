// T352 (B680) : qui s'est levé d'une margelle retourne s'asseoir après un moment de calme ; avec le vrai jeu (pas, pnj, foule, coups),
// rendu, son, réseau et interface remplacés par des vides.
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
import { makeGoals } from '@shared/but';
import { reserver } from '@shared/comportements/vie-zones';
import { makeProps } from '@shared/world';
import { makeGrimpe } from '@shared/escalade';
import { asseoirPlace, GENS_MARGELLES, MARGELLE_R } from '@shared/comportements/margelles';
import { CALME, viaBassin } from '@shared/comportements/rasseoir';
import { installerAssis, retirerAssis, retours, type Assis } from '@shared/comportements/assis';
import { knockPed } from '@shared/peds';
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
const { promote } = await import('../src/jeu/foule');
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
    fx: { puff: rien }, npcTrace: {}, parked: [], camera: { position: { x: 0, z: 0 } }, cfg: DEFAULT_CAR, ai: [], AI_N: 0, avoid: [], balloons: makeBalloons(), fleetModels: [0],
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

const rasseoirJeu = await import('../src/jeu/rasseoir');
const loin = () => moiA(-60, -100);
const tourne = (s: number, chaque?: () => void) => { for (let t = 0; t < 60 * s; t++) { un(); chaque?.(); } };
const rentre = (i: number) => crowd.assis?.[i] !== undefined;
/** Un câlin ou le corps du joueur : la personne i se lève, puis je m'en vais. */
function lever1(i: number): number { const k = promote(i); expect(k).toBeGreaterThanOrEqual(0); loin(); return k; }
const dansLeBassin = (p: number) => bassin(peds[p].st.x, peds[p].st.y);

export const seRasseoir = () => describe('T352 : se rasseoir', () => {
  for (const k of SEULS) it(`l'assis ${k} revient sur sa place après le calme, et rend la place de réserve`, () => {
    const i = assis()[k], siege = crowd.assis![i]!;
    lever1(i);
    let t = 0, depart = -1, fin = -1, pierre = 9, pas = 0, av: { u: number; x: number; y: number } | null = null, saut = 0;
    for (; t < 60 * 40 && fin < 0; t++) {
      un();
      const r = retours(crowd).get(i)!;
      if (r.etat && depart < 0) depart = t;
      if (depart >= 0 && sortis().includes(i)) {
        const p = placeDe(i); pierre = Math.min(pierre, dansLeBassin(p));
        if (r.etat === 2) {
          pas++;
          const q = rasseoirJeu.poseRasseoir(p, { x: peds[p].st.x, y: peds[p].st.y, h: 0, phase: 0, speed: 0 }), u = { u: r.u, x: q.x, y: q.y };
          if (av) saut = Math.max(saut, Math.hypot(u.x - av.x, u.y - av.y));
          av = u;
        }
      }
      if (rentre(i)) fin = t;
    }
    expect(depart, 'pas avant le calme').toBeGreaterThanOrEqual(CALME * 60);
    expect(fin).toBeGreaterThan(depart);
    expect(crowd.assis![i]).toBe(siege);
    expect([crowd.hx[i], crowd.hy[i], crowd.h[i], crowd.ox[i], crowd.oy[i]]).toEqual([siege.x, siege.y, siege.h, 0, 0].map(v => expect.closeTo(v, 5)));
    expect(crowd.out[i]).toBe(0);
    expect(sortis(), 'réserve rendue').not.toContain(i);
    expect(pas, 'un mouvement visible').toBeGreaterThan(55);
    expect(saut, 'sans saut d\'une image à l\'autre').toBeLessThan(0.05);
    expect(Math.hypot(av!.x - siege.x, av!.y - siege.y), 'le dessin finit sur le siège').toBeLessThan(0.03);
    expect(pierre).toBeGreaterThan(0.2);
    // et l'on se relève quand on le touche
    moiA(siege.x + Math.cos(siege.h) * 0.6, siege.y + Math.sin(siege.h) * 0.6); tourne(0.2);
    expect(rentre(i)).toBe(false);
  });

  it('siège pris par le joueur : une autre place libre de la même margelle', () => {
    const i = assis()[0], siege = crowd.assis![i]!;
    lever1(i); tourne(3);
    moiA(siege.sx, siege.sy); tourne(30);
    const neuf = crowd.assis?.[i] as Assis;
    expect(neuf, 'assis ailleurs').toBeDefined();
    expect(Math.hypot(neuf.x - siege.x, neuf.y - siege.y)).toBeGreaterThan(0.6);
    expect(Math.hypot(neuf.sx - me.st.x, neuf.sy - me.st.y), 'pas sur moi').toBeGreaterThan(0.69);
    expect(bassin(neuf.x, neuf.y)).toBeLessThan(0.1);
    expect(sortis()).not.toContain(i);
  });

  it('je reste contre elle, ou une voiture est à côté : elle attend', () => {
    const i = assis()[0];
    lever1(i); tourne(3);
    tourne(25, () => moiA(specX(crowd, i) + 0.6, specY(crowd, i)));
    expect([rentre(i), sortis().includes(i)], 'moi contre elle').toEqual([false, false]);
    loin();
    const car = (M.cars as { s: CarState }[])[0].s; Object.assign(car, { x: specX(crowd, i) + 3.5, y: specY(crowd, i) + 1.5 }); tourne(25);
    expect([rentre(i), sortis().includes(i)], 'voiture').toEqual([false, false]);
    car.y = -180; tourne(25);
    expect(rentre(i), 'témoin : sans voiture ni moi, elle revient').toBe(true);
  });

  for (const moment of [1, 2]) it(`renversé ${moment === 1 ? 'en chemin' : 'en s\'asseyant'} : les règles ordinaires, puis il revient`, () => {
    const i = assis()[3];
    lever1(i);
    for (let t = 0; t < 60 * 40; t++) { un(); const r = retours(crowd).get(i)!; if (r.etat === moment && (moment === 1 ? r.t > 0.2 : r.u > 0.5)) break; }
    const r = retours(crowd).get(i)!, p = placeDe(i);
    expect(r.etat).toBe(moment);
    knockPed(peds[p], 2, 1); un();
    expect([r.etat, peds[p].down > 0, rentre(i)]).toEqual([0, true, false]);
    tourne(0.3);
    expect(rasseoirJeu.poseRasseoir(p, { x: 1, y: 2, h: 0, phase: 0, speed: 0 }), 'le dessin n\'y touche plus').toEqual({ x: 1, y: 2, h: 0, phase: 0, speed: 0 });
    tourne(45);
    expect([rentre(i), sortis().includes(i)]).toEqual([true, false]);
  });

  it('un geste sur quelqu\'un d\'autre passe toujours, places de réserve pleines', () => {
    const i = assis()[0];
    lever1(i);
    for (let t = 0; t < 60 * 20 && !retours(crowd).get(i)!.etat; t++) un();
    expect(retours(crowd).get(i)!.etat).toBe(1);
    for (let s = 20; s < 25; s++) expect(promote(s)).toBeGreaterThanOrEqual(0);
    expect(promote(30), 'celui qui retourne s\'asseoir cède sa place').toBeGreaterThanOrEqual(0);
    expect(sortis()).not.toContain(i);
    tourne(0.1);
    expect(retours(crowd).get(i)!.etat).toBe(0);
  });

  it('de l\'autre côté de la fontaine : il la contourne', () => {
    const i = assis()[0], s = crowd.assis![i]!, [fx, fy] = OSM_FOUNTAINS[0];
    lever1(i); tourne(3);
    // debout à l'opposé de sa place
    const R = MARGELLE_R + 1.2;
    crowd.hx[i] = fx - Math.cos(s.h) * R; crowd.hy[i] = fy - Math.sin(s.h) * R; crowd.ox[i] = crowd.oy[i] = 0;
    const but = viaBassin(s, crowd.hx[i], crowd.hy[i], s.sx, s.sy);
    expect(Math.hypot(but.x - s.sx, but.y - s.sy), 'pas tout droit').toBeGreaterThan(5);
    let pierre = 9;
    tourne(90, () => { if (sortis().includes(i)) pierre = Math.min(pierre, dansLeBassin(placeDe(i))); });
    expect(pierre, 'hors du bassin').toBeGreaterThan(0.2);
    expect(rentre(i)).toBe(true);
    expect(crowd.assis![i]).toBe(s);
  });

  it('un promeneur arrêté sur son chemin autour du bassin : il le contourne sans lui passer au travers', () => {
    const i = assis()[0], s = crowd.assis![i]!, [fx, fy] = OSM_FOUNTAINS[0], R = MARGELLE_R + 1.2;
    lever1(i); tourne(3);
    crowd.hx[i] = fx - Math.cos(s.h) * R; crowd.hy[i] = fy - Math.sin(s.h) * R; crowd.ox[i] = crowd.oy[i] = 0;
    // où il passe, à une dizaine de secondes de marche : un promeneur planté là
    let marche = 0;
    for (let t = 0; t < 60 * 60 && marche < 60 * 6; t++) { un(); if (sortis().includes(i)) marche++; }
    expect(marche).toBe(60 * 6);
    const p = peds[placeDe(i)], o = peds[0].st;
    Object.assign(o, { x: p.st.x + p.st.vx * 1.5, y: p.st.y + p.st.vy * 1.5, vx: 0, vy: 0 }); const bx = o.x, by = o.y;
    // planté là : remis à sa place à chaque pas
    let pres = 9;
    tourne(60, () => { if (sortis().includes(i)) pres = Math.min(pres, Math.hypot(peds[placeDe(i)].st.x - bx, peds[placeDe(i)].st.y - by)); Object.assign(o, { x: bx, y: by, vx: 0, vy: 0 }); });
    expect(pres).toBeGreaterThan(0.45);
    expect(rentre(i)).toBe(true);
  });
});

export const amiEtZones = () => describe('T352 : ami, et sièges d\'une zone', () => {
  it('un ami ne retourne pas s\'asseoir ; la brouille passée, il y revient', () => {
    const i = assis()[0];
    const p = lever1(i);
    minds[p].fl = -2;
    for (let t = 0; t < 60 * 30; t++) { minds[p].fr = 9; moiA(peds[p].st.x + 3, peds[p].st.y); un(); }
    loin();
    expect([rentre(i), sortis().includes(i)]).toEqual([false, true]);
    minds[p].fr = 0; tourne(90);
    expect([rentre(i), sortis().includes(i)]).toEqual([true, false]);
  });
  it('une chaise : on plie et l\'on recule, sans monter ; la zone fermée, personne ne revient', () => {
    // une chaise en plein dégagement, sur une place de réserve de la foule
    const i = crowd.n - 1, x = -40, y = -60;
    const chaise: Assis = { x, y, h: 0, sx: x + 0.85, sy: y, lx: x + 1.5, ly: y, rond: { r: 0 } };
    installerAssis(crowd, i, [chaise]);
    lever1(i);
    let haut = 0, pas = 0;
    for (let t = 0; t < 60 * 30 && !rentre(i); t++) {
      un();
      if (retours(crowd).get(i)!.etat !== 2) continue;
      const p = placeDe(i), q = rasseoirJeu.poseRasseoir(p, { x: peds[p].st.x, y: peds[p].st.y, h: 0, phase: 0, speed: 0 });
      haut = Math.max(haut, q.floor ?? 0); pas++;
    }
    expect([rentre(i), pas > 55, haut]).toEqual([true, true, 0]);
    lever1(i);
    crowd.sieges = [chaise]; retirerAssis(crowd);
    expect(retours(crowd).has(i)).toBe(false);
  });
});

/** T1203 : nombre de fichiers qui se partagent les graines : `vingtMinutes(k)` pour chaque k de 0 à PARTS - 1. */
const PARTS = 3;
export const vingtMinutes = (part: number) => describe('T352 : vingt minutes sans personne de coincé', () => {
  for (const graine of [1, 2, 3].filter((_, i) => i % PARTS === part)) it(`graine ${graine}`, () => {
    let g = graine * 7919;
    const h = () => (g = (g * 1664525 + 1013904223) >>> 0) / 4294967296;
    // pas de 1/15 s : quatre fois moins de pas, le fichier reste court
    M.DT = 1 / 15;
    const qui = assis();
    // le reste de la foule écarté : vingt minutes en quelques secondes
    for (let j = 0; j < crowd.n; j++) if (!qui.includes(j)) crowd.out[j] = 1;
    let pierre = 9, leves = 0, rassis = 0;
    const avant = qui.map(() => true);
    for (let t = 0; t < 15 * 60 * 20; t++) {
      // les 18 premières minutes je viens déranger, toutes les 2 à 12 s ; ensuite on les laisse
      if (t < 15 * 60 * 18 && t % (15 * 2 + Math.floor(h() * 150)) === 0) {
        const i = qui[Math.floor(h() * qui.length)], x = specX(crowd, i), y = specY(crowd, i), d = h();
        if (d < 0.3) loin();
        else if (d < 0.55 && sortis().includes(i)) knockPed(peds[placeDe(i)], h() - 0.5, h() - 0.5);
        else moiA(x + (h() - 0.5), y + (h() - 0.5));
      }
      if (t === 15 * 60 * 18) loin();
      un();
      if (t % 8) continue;
      qui.forEach((i, k) => {
        const a = rentre(i); if (a !== avant[k]) { if (a) rassis++; else leves++; avant[k] = a; }
        const r = retours(crowd).get(i);
        if (r?.etat && sortis().includes(i)) pierre = Math.min(pierre, dansLeBassin(placeDe(i)));
      });
    }
    expect(leves).toBeGreaterThan(10);
    expect(rassis).toBeGreaterThan(10);
    expect(pierre).toBeGreaterThan(0.2);
    expect(qui.map(rentre), 'tous rassis à la fin').toEqual(qui.map(() => true));
    expect(sortis().filter(i => qui.includes(i))).toEqual([]);
    M.DT = 1 / 60;
    console.log(`graine ${graine} : ${leves} levers, ${rassis} retours, au plus près du bassin ${pierre.toFixed(2)} m`);
  }, 240_000);
});
