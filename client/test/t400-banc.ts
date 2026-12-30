// Banc commun de t400.test.ts, t400-course.test.ts et t413.test.ts : la bagarre d'un groupe dans le vrai pas de jeu (harnais de t345.test.ts).
import { beforeEach, expect, vi } from 'vitest';
import * as THREE from 'three';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { makeBody, makePeds, type Ped } from '@shared/peds';
import { collideStatics, makeWalker } from '@shared/walker';
import { makeCrepes } from '@shared/comportements/file-crepes';
import { epingle } from '@shared/comportements/caracteres/postes';
import { VENDOR } from '@shared/camion';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import { C_BAGARREUR, C_ORDINAIRE, makeMinds, type Mind } from '@shared/npc';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient, type AmbCrowd } from '@shared/ambiance';
import { asseoirPlace } from '@shared/comportements/margelles';
import { fichesFoule } from '@shared/comportements/foule-fiches';
import { makeGoals } from '@shared/but';
import { reserver } from '@shared/comportements/vie-zones';
import { makeProps } from '@shared/world';
import { degage } from '@shared/comportements/voie';
import { makeGrimpe } from '@shared/escalade';
import { setNowMs } from '../src/jeu/etat';

const M = vi.hoisted(() => { const v = () => {}; return { allCarStates: [], world: { props: [] }, PED_N: 42, PED_AMB: 36, PROMO_N: 6, SLOT_REMOTE: 50, SLOT_MAX: 60, DT: 1 / 60, PARK: [-190, -190], el2: () => ({ classList: { add: v, remove: v, toggle: v } }) } as Record<string, any>; });
const H = vi.hoisted(() => ({ x: 0, y: 0, mode: 'foot', envois: [] as unknown[][], dits: [] as [number, number][], remotes: [] as Record<string, number>[], net: { online: false, id: 1, roster: new Map() } as Record<string, unknown> }));
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', async () => (await import('./module-souple')).souple(M));
vi.mock('../src/jeu/voiture', () => ({ get mode() { return H.mode; }, get driving() { return H.mode === 'car' ? 0 : -1; }, carFree: () => true, knockPropBy: rien, myState: () => ({}) }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false, entreLooping: rien, looping: () => false }));
vi.mock('../src/jeu/explosions', () => ({ crash: rien, derive: () => 0, enVrille: () => false, horsService: () => false, obstacle: rien, parkedHit: () => -1, reglages: () => M.cfg, stepEpaves: rien, tonneau: rien, vrille: rien, heurt: {}, FIXE: 0, MOBILIER: 1 }));
vi.mock('../src/jeu/reseau', () => ({ get remotes() { return H.remotes; }, simulated: () => true }));
vi.mock('../src/jeu/vie-zones', () => ({ seLever: rien, vieLa: () => false, pasVieZone: rien, fouleDort: () => false }));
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
vi.mock('../src/input', () => ({ readCarInput: () => ({}), readStick: () => ({ x: H.x, y: H.y }), releaseAll: () => { H.x = H.y = 0; }, el: rien }));
vi.mock('../src/audio', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : rien) }));
vi.mock('../src/net', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'net' ? H.net : (...a: unknown[]) => H.envois.push([k, ...a])) }));
vi.stubGlobal('requestAnimationFrame', () => 0);

const N = 36, TOUT = 42;
let horloge = 1e6, me: Ped, peds: Ped[], minds: Mind[], crowd: AmbCrowd;
const camera = new THREE.PerspectiveCamera(60, 2, 0.5, 1600);
const world = { props: makeProps() }, BASE = addAmbient(makeCrowd(), world.props);
// foule.ts lit l'emprise de la foule et le mobilier à son chargement
Object.assign(M, { crowd: BASE, world });
const { step } = await import('../src/jeu/pas');
const { impacts, K_ME, receivePunch } = await import('../src/jeu/coups');
const { hugged, posing } = await import('../src/jeu/calins');
const { duos } = await import('../src/jeu/plaquage');
const { promote, rendrePassants } = await import('../src/jeu/foule');
const { setNearPlayer } = await import('../src/jeu/etat');
const { grimpeurs, maGrimpe } = await import('../src/jeu/escalade');
const { temoins, apaiser } = await import('../src/jeu/temoins');
const { BG_ANNEAU, BG_COUPS, BG_ECART, BG_REPIT, onHugged } = await import('@shared/npc');
/** Tout remettre à neuf : avant chaque essai, et entre deux caps d'un même essai. */
function remise(): void {
  peds = makePeds(TOUT); me = makeBody(makeWalker(-60, -100, 0)); minds = makeMinds(TOUT);
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: -150, vx: 0, vy: 0 }); p.grp = p.lead = -1; p.wait = 1e6; });
  crowd = reserver(asseoirPlace(addAmbient(makeCrowd(), world.props)));
  camera.position.set(0, 20, 300); camera.lookAt(0, 0, 400);
  temoins.auteurs.clear(); temoins.peds.clear(); temoins.foule.clear();
  H.x = H.y = 0; H.mode = 'foot'; H.dits.length = H.remotes.length = H.envois.length = 0; H.net.online = false; impacts.length = duos.length = 0; hugged.clear(); posing.clear();
  horloge += 1e6; setNowMs(horloge); setNearPlayer(-1);
  const voitures: CarState[] = [makeCar(-60, -180, 0)]; M.allCarStates.length = 0; M.allCarStates.push(voitures[0]);
  const promo = new Int16Array(6).fill(-1), pedOn = new Uint8Array(TOUT);
  const refreshPedOn = () => { for (let i = 0; i < TOUT; i++) pedOn[i] = i < N || promo[i - N] >= 0 ? 1 : 0; }; refreshPedOn();
  Object.assign(M, {
    fx: { puff: rien }, npcTrace: {}, parked: [], cfg: DEFAULT_CAR, ai: [], AI_N: 0, avoid: [], balloons: makeBalloons(), fleetModels: [0],
    cars: voitures.map(s => ({ s, px: s.x, py: s.y, ph: s.h, touched: 0, remote: false, rvx: 0, rvy: 0, cabre: { a: 0 }, drift: { t: 0 }, patine: { on: false, k: 0, w: 0 }, tour: null, pose: { z: 0 } })),
    crowd, carSrc: [0], folk: [], honkAt: [], lap: makeLap(), meBody: me, minds, coinGot: [], coins: { show: rien }, promo, promoCalm: new Float32Array(6), pedOn, refreshPedOn, shown: (i: number) => pedOn[i] === 1,
    obstacles: [], pedCars: [], pedFlyIn: new Map(), pedGo: peds.map(() => null), peds, pedSt: peds.map(p => p.st), crowdShown: N, pedVus: N, cands: [], movers: [], crepes: makeCrepes(N), goals: makeGoals(N),
    camera, people: { silhouette: (k: number) => k, entree: rien }, concertView: { montre: () => true, look: rien, sortir: rien, pas: () => 0 },
    spontRng: { r: 1, me: 1e9 }, SLOT_ME: 99, SLOT_PED: 0, specPos: Array.from({ length: crowd.n }, (_, i) => ({ x: specX(crowd, i), y: specY(crowd, i) })), TOUCH_MS: 500, walker: me.st, wPrev: { x: 0, y: 0, h: 0 },
  });
  for (const g of [maGrimpe, ...grimpeurs.g]) Object.assign(g, makeGrimpe());
  grimpeurs.haut.fill(0); grimpeurs.bloq.fill(0);
}
beforeEach(remise);

const un = () => { setNowMs(horloge += 1000 / 60); step(); for (const m of minds) m.cd = Math.min(m.cd, 30); };
const duree = (s: number, chaque: () => void = rien) => { for (let k = 0; k < s * 60; k++) { un(); chaque(); } };
const sortis = () => [...M.promo as Int16Array].filter(i => i >= 0);
const placeDe = (i: number) => N + (M.promo as Int16Array).indexOf(i);
const moiA = (x: number, y: number) => { Object.assign(me.st, { x, y, vx: 0, vy: 0 }); me.sur = me.fly.alt = 0; };

/** Promeneur k calme et immobile en (x, y), du caractère donné. */
function poser(k: number, x: number, y: number, c = C_ORDINAIRE, h = 0): Mind {
  // un personnage mémorable (T932) ne se bagarre pas : l'essai qui en prend un pour un passant n'observerait rien
  expect(epingle(k), `rang ${k}`).toBe(false);
  Object.assign(peds[k].st, { x, y, h, vx: 0, vy: 0 }); peds[k].tx = x; peds[k].ty = y; peds[k].wait = 1e6; minds[k].pers.caractere = c; minds[k].g = -1; return minds[k];
}
const tourneVers = (k: number, x: number, y: number) => { const s = peds[k].st, a = Math.atan2(y - s.y, x - s.x) - s.h; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
const bloque = (x: number, y: number) => { const q = makeWalker(x, y, 0); collideStatics(q); return Math.hypot(q.x - x, q.y - y); };
/** Je me place à 1 m du membre et le frappe. */
function frapper(i: number): number {
  moiA(specX(crowd, i) + 0.9, specY(crowd, i));
  const p = promote(i); expect(p).toBeGreaterThanOrEqual(N);
  me.st.h = Math.PI; receivePunch(K_ME, p, 1, -1, 0, 0); return p;
}


const f = () => fichesFoule(crowd);
const ICI = { x: 0, y: 30 };
/** Les rangs d'un groupe de bagarreurs de la foule, debout, de la taille voulue. */
function bande(n: number): number[] {
  const gs = new Map<number, number[]>(), fiches = f();
  for (let i = crowd.n0; i < crowd.amb.fin; i++) if (crowd.amb.grp[i] >= 0 && !crowd.amb.kind[i] && fiches[i].caractere === C_BAGARREUR) gs.set(crowd.amb.grp[i], [...gs.get(crowd.amb.grp[i]) ?? [], i]);
  return [...gs.values()].find(g => g.length === n)!;
}
/** Je frappe le premier du groupe à 1 m ; renvoie les places de réserve du groupe. */
function frapperBande(g: number[]): number[] { frapper(g[0]); return g.map(placeDe); }
const dist = (a: number, x: number, y: number) => Math.hypot(peds[a].st.x - x, peds[a].st.y - y);
/** Fait tourner le jeu et relève les gestes partis, les coups portés, les chutes. */
function suivre(l: number[], s: number, chaque: (t: number) => void = rien) {
  const r = { gestes: [] as { t: number; de: number; pied: boolean; bas: boolean }[], portes: [] as { t: number; de: number }[], chutes: [] as number[], releves: [] as number[], fin: -1 };
  const vus = new Set(impacts), coups = l.map(p => minds[p].coups);
  let bas = false, t = 0;
  for (let k = 0; k < s * 60; k++) {
    un(); t += 1 / 60;
    const b = me.down > 0 || me.tilt > 0.3;
    if (b && !bas) r.chutes.push(t);
    if (!b && bas) r.releves.push(t);
    bas = b;
    for (const m of impacts) if (!vus.has(m)) { vus.add(m); if (m.to === K_ME) r.gestes.push({ t, de: m.from, pied: m.kick, bas: b }); }
    l.forEach((p, i) => { if (minds[p].coups < coups[i]) r.portes.push({ t, de: p }); coups[i] = minds[p].coups; });
    if (r.fin < 0 && l.every(p => !minds[p].bg)) r.fin = t;
    chaque(t);
  }
  return r;
}

/** Un groupe de cinq promeneurs bagarreurs (les cinq premiers passants ordinaires à partir du rang a) debout autour de moi en (x, y), placés par le tirage `graine` ; je frappe le premier. */
function auDecor(x: number, y: number, graine: number, a = 12): number[] {
  remise(); moiA(x, y);
  let r = graine; const tirage = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296);
  const l: number[] = [];
  for (let k = a; l.length < 5; k++) {
    if (epingle(k) || k === VENDOR) continue;
    let px = x + 1, py = y;
    for (let n = 0; n < 200; n++) {
      const t = tirage() * 6.283, d = 1 + tirage() * 7; px = x + Math.cos(t) * d; py = y + Math.sin(t) * d;
      if (degage(px, py, M.world.props) && l.every(q => Math.hypot(peds[q].st.x - px, peds[q].st.y - py) > 0.8)) break;
    }
    poser(k, px, py, C_BAGARREUR); minds[k].g = 7; peds[k].grp = 7; l.push(k);
  }
  receivePunch(K_ME, l[0], 1, -1, 0, 0);
  return l;
}

export { auDecor, H, M, N, me, peds, minds, crowd, remise, un, duree, sortis, placeDe, moiA, poser, tourneVers, bloque, frapper, frapperBande, bande, dist, suivre, ICI, step, impacts, K_ME, receivePunch, onHugged, promote, rendrePassants, apaiser, BG_ANNEAU, BG_COUPS, BG_ECART, BG_REPIT };
