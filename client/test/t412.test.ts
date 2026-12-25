import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
import { installer, peupler, reserver, retirer } from '@shared/comportements/vie-zones';
import { makeProps } from '@shared/world';
import { makeGrimpe } from '@shared/escalade';
import * as THREE from 'three';
import { asseoirPlace } from '@shared/comportements/margelles';
import { asseoir, retours } from '@shared/comportements/assis';
import { fermerZone, ouvrirZone, staticGap, STATICS } from '@shared/world';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { knockPed } from '@shared/peds';
import { setNowMs } from '../src/jeu/etat';

const M = vi.hoisted(() => { const v = () => {}; return { allCarStates: [], world: { props: [] }, PED_N: 42, PED_AMB: 36, PROMO_N: 6, SLOT_REMOTE: 50, SLOT_MAX: 60, DT: 1 / 60, PARK: [-190, -190], el2: () => ({ classList: { add: v, remove: v, toggle: v } }) } as Record<string, any>; });
const H = vi.hoisted(() => ({ x: 0, y: 0, dits: [] as [number, number][], leves: [] as unknown[][], net: { online: false, id: 1, roster: new Map() } as Record<string, unknown> }));
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', () => new Proxy(M, { has: () => true, get: (o, k) => (k === 'then' ? undefined : o[k as string]) }));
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
let sim: typeof paquet.sim, oeil = { x: 0, y: 0 }, camera: THREE.PerspectiveCamera;
let horloge = 1e6, me: Ped, peds: Ped[], minds: Mind[], crowd: AmbCrowd;
const world = { props: makeProps() }, BASE = addAmbient(makeCrowd(), world.props);
// foule.ts lit l'emprise de la foule et le mobilier à son chargement
Object.assign(M, { crowd: BASE, world });
const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true });
const cat = ZONES.find(z => z.nom === 'tuileries')!, paquet = lirePaquet(await decompresser(deBase64(textes[`../public/zones/${nomPaquet(cat)}`])), cat);
const { step } = await import('../src/jeu/pas');
const { impacts } = await import('../src/jeu/coups');
const { hugged, posing } = await import('../src/jeu/calins');
const { duos } = await import('../src/jeu/plaquage');
const { setNearPlayer } = await import('../src/jeu/etat');
const { grimpeurs, maGrimpe } = await import('../src/jeu/escalade');
const { temoins } = await import('../src/jeu/temoins');
beforeEach(() => {
  peds = makePeds(TOUT); me = makeBody(makeWalker(-60, -100, 0)); minds = makeMinds(TOUT);
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: -150, vx: 0, vy: 0 }); p.grp = p.lead = -1; p.wait = 1e6; });
  crowd = reserver(asseoirPlace(addAmbient(makeCrowd(), world.props)));
  sim = structuredClone(paquet.sim);
  const assisZone = asseoir(sim, paquet.vie, paquet.inst), peuple = peupler(sim, paquet.vie, cat);
  peuple.assis = assisZone;
  installer(crowd, peuple);
  for (let k = 0; k < peuple.liste.length; k++) crowd.out[crowd.amb.fin + k] = 0;
  ouvrirZone(sim, cat.porte);
  // le spectateur, là où il y a le plus de sièges à portée
  const autour = (o: { x: number; y: number }) => assisZone.filter(s => Math.hypot(s.x - o.x, s.y - o.y) < 40).length;
  const o = assisZone.reduce((a, b) => autour(b) > autour(a) ? b : a);
  oeil = { x: o.x, y: o.y };
  camera = new THREE.PerspectiveCamera(); camera.position.set(oeil.x, 2, -oeil.y);
  temoins.auteurs.clear(); temoins.peds.clear(); temoins.foule.clear();
  H.x = H.y = 0; H.dits.length = 0; H.leves.length = 0; V.mode = 'foot'; V.driving = -1; impacts.length = duos.length = 0; hugged.clear(); posing.clear();
  horloge += 1e6; setNowMs(horloge); setNearPlayer(-1);
  const voitures: CarState[] = [makeCar(-60, -180, 0)]; M.allCarStates.length = 0; M.allCarStates.push(voitures[0]);
  const promo = new Int16Array(6).fill(-1), pedOn = new Uint8Array(TOUT);
  const refreshPedOn = () => { for (let i = 0; i < TOUT; i++) pedOn[i] = i < N || promo[i - N] >= 0 ? 1 : 0; }; refreshPedOn();
  Object.assign(M, {
    camera, fx: { puff: rien }, npcTrace: {}, parked: [], cfg: DEFAULT_CAR, ai: [], AI_N: 0, avoid: [], balloons: makeBalloons(), fleetModels: [0],
    cars: voitures.map(s => ({ s, px: s.x, py: s.y, ph: s.h, touched: 0, remote: false, rvx: 0, rvy: 0, cabre: { a: 0 }, drift: { t: 0 }, patine: { on: false, k: 0, w: 0 }, tour: null, pose: { z: 0 } })),
    crowd, folk: [], honkAt: [], lap: makeLap(), meBody: me, minds, coinGot: [], coins: { show: rien }, promo, promoCalm: new Float32Array(6), pedOn, refreshPedOn, shown: (i: number) => pedOn[i] === 1,
    obstacles: [], pedCars: [], pedFlyIn: new Map(), pedGo: peds.map(() => null), peds, pedSt: peds.map(p => p.st), crowdShown: N, pedVus: N, cands: [], movers: [], crepes: makeCrepes(N), goals: makeGoals(N),
    people: { silhouette: (k: number) => k, entree: rien }, concertView: { montre: () => true, look: rien, sortir: rien, pas: () => 0 },
    spontRng: { r: 1, me: 1e9 }, SLOT_ME: 99, SLOT_PED: 0, specPos: Array.from({ length: crowd.n }, (_, i) => ({ x: specX(crowd, i), y: specY(crowd, i) })), TOUCH_MS: 500, walker: me.st, wPrev: { x: 0, y: 0, h: 0 },
  });
  for (const g of [maGrimpe, ...grimpeurs.g]) Object.assign(g, makeGrimpe());
  grimpeurs.haut.fill(0); grimpeurs.bloq.fill(0);
});
afterEach(() => fermerZone(cat.nom, cat.porte));
const moiA = (x: number, y: number) => { Object.assign(me.st, { x, y, vx: 0, vy: 0 }); me.sur = me.fly.alt = 0; };
const sortis = () => [...M.promo as Int16Array].filter(i => i >= 0);
const un = () => { setNowMs(horloge += 1000 / 60); step(); };
const assisZone = () => crowd.sieges!.filter(s => crowd.assis!.includes(s)).length;
const enRoute = () => [...retours(crowd)].filter(([, r]) => r.flaneur && r.etat > 0);
/** Attend qu'un promeneur se mette en route vers un siège. */
function venue() {
  for (let t = 0; t < 60 * 600; t++) { un(); const v = enRoute()[0]; if (v && sortis().includes(v[0])) return { i: v[0], r: v[1], p: N + (M.promo as Int16Array).indexOf(v[0]) }; }
  throw new Error('personne ne vient s\'asseoir');
}
const rasseoirJeu = await import('../src/jeu/rasseoir');

/** `minutes` de jardin : départs, arrivées, et les assis relevés chaque seconde. */
function journee(minutes: number) {
  const n = crowd.sieges!.length;
  let avant = crowd.sieges!.map(s => crowd.assis!.includes(s)), arrivees = 0, departs = 0, mini = n, maxi = 0, somme = 0, parMin = 0, cetteMin = 0;
  for (let t = 0; t < 60 * 60 * minutes; t++) {
    un();
    if (t % 3600 === 0) cetteMin = 0;
    if (t % 60) continue;
    const la = crowd.sieges!.map(s => crowd.assis!.includes(s));
    la.forEach((v, k) => { if (v && !avant[k]) { arrivees++; parMin = Math.max(parMin, ++cetteMin); } if (!v && avant[k]) departs++; });
    avant = la;
    const a = assisZone(); mini = Math.min(mini, a); maxi = Math.max(maxi, a); somme += a;
  }
  return { n, arrivees: arrivees / minutes, departs: departs / minutes, mini, maxi, moyenne: somme / (60 * minutes), parMin };
}

describe('T412 : des promeneurs viennent s\'asseoir, des assis repartent', () => {
  const MIN = 5;
  it(`${MIN} min : les sièges changent d'occupant, sans se vider ni se remplir au-delà`, () => {
    moiA(oeil.x + 40, oeil.y + 40);
    const n0 = assisZone(), j = journee(MIN);
    console.log('T412', JSON.stringify(j));
    expect(j.departs).toBeGreaterThanOrEqual(0.6);
    expect(j.arrivees).toBeGreaterThanOrEqual(0.6);
    expect(j.parMin).toBeLessThanOrEqual(6);
    expect(j.maxi).toBeLessThanOrEqual(n0);
    expect(j.mini).toBeGreaterThanOrEqual(n0 - 6);
  }, 600_000);

  it('qui se lève repart en promenade ; qui arrive marche jusqu\'au siège sans rien traverser, puis s\'assied', () => {
    moiA(oeil.x + 40, oeil.y + 40);
    // qui renonce (quelqu'un devant le siège) redevient un passant : on suit les venues jusqu'à la première qui s'assied
    let i = -1, s = crowd.sieges![0], depart = { x: 0, y: 0 }, decor = 9, saut = 0, assise = 0, t = 0;
    for (let essai = 0; essai < 8 && !(i >= 0 && crowd.assis![i]); essai++) {
      const v = venue(), p = v.p;
      let av: { x: number; y: number } | null = null;
      i = v.i; s = v.r.siege; depart = { x: peds[p].st.x, y: peds[p].st.y }; assise = 0;
      for (t = 0; t < 60 * 60 && !crowd.assis![i]; t++) {
        un();
        const r = retours(crowd).get(i);
        if (!r || !sortis().includes(i)) { if (crowd.assis![i]) break; if (!r) break; continue; }
        s = r.siege;
        const st = peds[p].st;
        for (const o of STATICS) if (o.tag !== 'zone-assis') decor = Math.min(decor, staticGap(o, st.x, st.y));
        if (r.etat === 2) {
          assise++;
          const q = rasseoirJeu.poseRasseoir(p, { x: st.x, y: st.y, h: 0, phase: 0, speed: 0 }), u = { x: q.x, y: q.y };
          if (av) saut = Math.max(saut, Math.hypot(u.x - av.x, u.y - av.y));
          av = u;
        }
      }
    }
    expect(crowd.assis![i], 'assis').toBe(s);
    expect(Math.hypot(depart.x - s.sx, depart.y - s.sy), 'il est venu à pied').toBeGreaterThan(0.5);
    expect(assise, 'un mouvement visible').toBeGreaterThan(55);
    expect(saut).toBeLessThan(0.05);
    expect(decor, 'ni chaise ni banc traversé').toBeGreaterThan(0.2);
    expect([crowd.amb.kind[i], crowd.hx[i], crowd.hy[i], crowd.out[i]]).toEqual([0, expect.closeTo(s.x, 4), expect.closeTo(s.y, 4), 0]);
    expect(sortis(), 'réserve rendue').not.toContain(i);
    // et quelqu'un qui s'était levé de lui-même marche de nouveau
    let parti = -1, x = 0, y = 0;
    for (t = 0; t < 60 * 120 && parti < 0; t++) { un(); parti = [...Array(crowd.n).keys()].find(k => crowd.amb.kind[k] === 1 && k >= crowd.amb.fin + 150 && !crowd.out[k]) ?? -1; }
    expect(parti, 'un assis du chargement reparti').toBeGreaterThanOrEqual(0);
    x = specX(crowd, parti); y = specY(crowd, parti);
    let chemin = 0;
    for (t = 0; t < 60 * 5; t++) { un(); const nx = specX(crowd, parti), ny = specY(crowd, parti); chemin += Math.hypot(nx - x, ny - y); x = nx; y = ny; }
    expect(chemin, 'il marche').toBeGreaterThan(2);
    expect(retours(crowd).has(parti), 'il ne reviendra pas à son siège').toBe(false);
  }, 600_000);

  it('siège pris en route par le joueur : un autre, ou il renonce ; jamais sur le joueur', () => {
    moiA(oeil.x + 40, oeil.y + 40);
    const { i, r } = venue(), s = r.siege;
    moiA(s.sx, s.sy);
    for (let t = 0; t < 60 * 30; t++) { un(); expect(crowd.assis![i]).not.toBe(s); }
    const apres = retours(crowd).get(i);
    if (apres) expect(apres.siege).not.toBe(s);
  }, 600_000);

  it('renversé en route : il tombe, sa place n\'est plus tenue, il redevient un passant', () => {
    moiA(oeil.x + 40, oeil.y + 40);
    const { i, r, p } = venue(), s = r.siege;
    knockPed(peds[p], 3, 0);
    un(); un();
    expect(retours(crowd).has(i)).toBe(false);
    expect(sortis(), 'à terre').toContain(i);
    for (let t = 0; t < 60 * 30 && sortis().includes(i); t++) un();
    expect(sortis(), 'réserve rendue').not.toContain(i);
    expect(crowd.assis![i]).toBeUndefined();
    expect(crowd.amb.kind[i]).toBe(1);
    // la place libre est reprise par quelqu'un
    let t = 0;
    while (!crowd.assis!.includes(s) && ![...retours(crowd).values()].some(q => q.siege === s) && t++ < 60 * 600) un();
    expect(t).toBeLessThan(60 * 600);
  }, 600_000);

  it('zone fermée en route : rien ne reste tenu ni dessiné assis', () => {
    moiA(oeil.x + 40, oeil.y + 40);
    const { p } = venue();
    retirer(crowd);
    expect(retours(crowd).size).toBe(0);
    for (let t = 0; t < 60 * 3; t++) un();
    expect(crowd.sieges).toBeUndefined();
    expect(retours(crowd).size).toBe(0);
    expect(rasseoirJeu.seRassied(p)).toBe(false);
  }, 600_000);
});
