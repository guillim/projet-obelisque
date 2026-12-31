// T345 : les six défauts de la revue de T314 à T316, et le branchement dans le vrai pas de jeu (harnais de t315.test.ts).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { makeBody, makePeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeCrepes } from '@shared/comportements/file-crepes';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import { C_BAGARREUR, C_ORDINAIRE, C_PEUREUX, makeMinds, type Mind } from '@shared/npc';
import { makeCrowd, SPEC_N, specX, specY } from '@shared/concert';
import { addAmbient, A_WALK, type AmbCrowd } from '@shared/ambiance';
import { asseoirPlace } from '@shared/comportements/margelles';
import { installer } from '@shared/comportements/vie-zones';
import { makeTemoins, agression, oublier as oublierT, pasFoule, FOULE } from '@shared/comportements/temoins';
import { retenirCoup, stepCaractere } from '@shared/npc';
import { Arene } from './arene';
import { fichesFoule } from '@shared/comportements/foule-fiches';
import { makeGoals } from '@shared/but';
import { reserver } from '@shared/comportements/vie-zones';
import { makeProps, surfaceAt } from '@shared/world';
import { makeGrimpe } from '@shared/escalade';
import { setNowMs } from '../src/jeu/etat';

const M = vi.hoisted(() => { const v = () => {}; return { allCarStates: [], world: { props: [] }, PED_N: 42, PED_AMB: 36, PROMO_N: 6, SLOT_REMOTE: 50, SLOT_MAX: 60, DT: 1 / 60, PARK: [-190, -190], el2: () => ({ classList: { add: v, remove: v, toggle: v } }) } as Record<string, any>; });
const H = vi.hoisted(() => ({ x: 0, y: 0, dits: [] as [number, number][], net: { online: false, id: 1, roster: new Map() } as Record<string, unknown> }));
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', async () => (await import('./module-souple')).souple(M));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: -1, carFree: () => true, knockPropBy: rien, myState: () => ({}) }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false, entreLooping: rien, looping: () => false }));
vi.mock('../src/jeu/explosions', () => ({ crash: rien, derive: () => 0, enVrille: () => false, horsService: () => false, obstacle: rien, parkedHit: () => -1, reglages: () => M.cfg, stepEpaves: rien, tonneau: rien, vrille: rien, heurt: {}, FIXE: 0, MOBILIER: 1 }));
vi.mock('../src/jeu/reseau', () => ({ get remotes() { return []; }, simulated: () => true }));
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
vi.mock('../src/net', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'net' ? H.net : rien) }));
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
const { grouperPassants, memeGroupe, INVITE } = await import('../src/jeu/foule-memoire');
const { stepNpcs } = await import('../src/jeu/pnj');
beforeEach(() => {
  peds = makePeds(TOUT); me = makeBody(makeWalker(-60, -100, 0)); minds = makeMinds(TOUT);
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: -150, vx: 0, vy: 0 }); p.grp = p.lead = -1; p.wait = 1e6; });
  crowd = reserver(asseoirPlace(addAmbient(makeCrowd(), world.props)));
  camera.position.set(0, 20, 300); camera.lookAt(0, 0, 400);
  temoins.auteurs.clear(); temoins.peds.clear(); temoins.foule.clear();
  H.x = H.y = 0; H.dits.length = 0; impacts.length = duos.length = 0; hugged.clear(); posing.clear();
  horloge += 1e6; setNowMs(horloge); setNearPlayer(-1);
  const voitures: CarState[] = [makeCar(-60, -180, 0)]; M.allCarStates.length = 0; M.allCarStates.push(voitures[0]);
  const promo = new Int16Array(6).fill(-1), pedOn = new Uint8Array(TOUT);
  const refreshPedOn = () => { for (let i = 0; i < TOUT; i++) pedOn[i] = i < N || promo[i - N] >= 0 ? 1 : 0; }; refreshPedOn();
  Object.assign(M, {
    fx: { puff: rien }, npcTrace: {}, parked: [], cfg: DEFAULT_CAR, ai: [], AI_N: 0, avoid: [], balloons: makeBalloons(), fleetModels: [0],
    cars: voitures.map(s => ({ s, px: s.x, py: s.y, ph: s.h, touched: 0, remote: false, rvx: 0, rvy: 0, cabre: { a: 0 }, drift: { t: 0 }, patine: { on: false, k: 0, w: 0 }, tour: null, pose: { z: 0 } })),
    crowd, folk: [], honkAt: [], lap: makeLap(), meBody: me, minds, coinGot: [], coins: { show: rien }, promo, promoCalm: new Float32Array(6), pedOn, refreshPedOn, shown: (i: number) => pedOn[i] === 1,
    obstacles: [], pedCars: [], pedFlyIn: new Map(), pedGo: peds.map(() => null), peds, pedSt: peds.map(p => p.st), crowdShown: N, pedVus: N, cands: [], movers: [], crepes: makeCrepes(N), goals: makeGoals(N),
    camera, people: { silhouette: (k: number) => k, entree: rien }, concertView: { montre: () => true, look: rien, sortir: rien, pas: () => 0 },
    spontRng: { r: 1, me: 1e9 }, SLOT_ME: 99, SLOT_PED: 0, specPos: Array.from({ length: crowd.n }, (_, i) => ({ x: specX(crowd, i), y: specY(crowd, i) })), TOUCH_MS: 500, walker: me.st, wPrev: { x: 0, y: 0, h: 0 },
  });
  for (const g of [maGrimpe, ...grimpeurs.g]) Object.assign(g, makeGrimpe());
  grimpeurs.haut.fill(0); grimpeurs.bloq.fill(0);
});

const un = () => { setNowMs(horloge += 1000 / 60); step(); for (const m of minds) m.cd = Math.min(m.cd, 30); };
const duree = (s: number, chaque: () => void = rien) => { for (let k = 0; k < s * 60; k++) { un(); chaque(); } };
const sortis = () => [...M.promo as Int16Array].filter(i => i >= 0);
const placeDe = (i: number) => N + (M.promo as Int16Array).indexOf(i);
const moiA = (x: number, y: number) => { Object.assign(me.st, { x, y, vx: 0, vy: 0 }); me.sur = me.fly.alt = 0; };

/** Promeneur k calme et immobile en (x, y), du caractère donné. */
function poser(k: number, x: number, y: number, c = C_ORDINAIRE, h = 0): Mind {
  Object.assign(peds[k].st, { x, y, h, vx: 0, vy: 0 }); peds[k].tx = x; peds[k].ty = y; peds[k].wait = 1e6; minds[k].pers.caractere = c; minds[k].g = -1; return minds[k];
}
const ecartMoi = (k: number) => Math.hypot(peds[k].st.x - me.st.x, peds[k].st.y - me.st.y);
const tourneVers = (k: number, x: number, y: number) => { const s = peds[k].st, a = Math.atan2(y - s.y, x - s.x) - s.h; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
/** Il se souvient de moi (un coup), sans rencontre en cours : il me reconnaîtra. */
const seSouvient = (m: Mind) => Object.assign(retenirCoup(m.pers, K_ME), { vu: 0, loin: true });
const ICI = { x: 0, y: 30 };   // dalles au milieu de la place

/** Je me place à 1 m du membre et le frappe. */
function frapper(i: number): number {
  moiA(specX(crowd, i) + 0.9, specY(crowd, i));
  const p = promote(i); expect(p).toBeGreaterThanOrEqual(N);
  me.st.h = Math.PI; receivePunch(K_ME, p, 1, -1, 0, 0); return p;
}
/** Souvenirs de la personne du rang i, restée dans la foule : un bon câlin la fait sortir d'elle-même, sinon on lit sa fiche au travers d'une sortie. */
const fichesDe = (i: number) => { const p = promote(i, 2); return minds[p].pers.souvenirs.length; };

describe('1. le peureux sur la chaussée', () => {
  // la chaussée ouest à y = 40 va de x = -54 à -25 : je le suis par le sud, il marche à 4 m devant
  for (const x of [-31, -48]) it(`suivi le long de la rue en x = ${x}, il gagne le trottoir au lieu de la remonter`, () => {
    const A = new Arene(false), moi = A.add(x, 36, Math.PI / 2, false), p = A.add(x, 40, Math.PI / 2), m = A.minds[p];
    m.pers.caractere = C_PEUREUX; retenirCoup(m.pers, moi); m.fx = 0; m.fy = 1;
    expect(surfaceAt(x, 40)).toBe('road');
    let t = -1, long = 0, n = 0;
    A.run(20, () => {
      n++;
      const s = A.st(p); if (t < 0 && surfaceAt(s.x, s.y) !== 'road') { t = n / 60; long = s.y - 40; }
      A.drive[moi] = A.dist(p, moi) > 2.5 ? { dx: (s.x - A.st(moi).x) / A.dist(p, moi), dy: (s.y - A.st(moi).y) / A.dist(p, moi), speed: 1.4 } : null;
    });
    expect(t).toBeGreaterThan(0); expect(t).toBeLessThan(9); expect(Math.abs(long)).toBeLessThan(5);
  });
});

describe('2. coût des témoins', () => {
  it('la part de l\'auteur est calculée une fois par pas, les places cherchées sont bornées par pas et tous finissent par réagir', () => {
    const c = makeCrowd(), T = makeTemoins(); let cx = 0, cy = 0;
    for (let i = 0; i < SPEC_N; i++) { cx += c.hx[i] / SPEC_N; cy += c.hy[i] / SPEC_N; }
    let appels = 0;
    const C = { ou: () => { appels++; return { x: cx, y: cy }; }, props: [] };
    agression(T, -2, 5000, cx, cy, voit => { for (let i = 0; i < c.n; i++) voit(FOULE + i, cx, cy); });
    // un quart des témoins au plus est examiné à un pas
    oublierT(T, 1 / 60); appels = 0; pasFoule(T, C, c, 1 / 60); expect(T.foule.size).toBeGreaterThan(0); expect(T.foule.size).toBeLessThanOrEqual(Math.ceil(SPEC_N / 4));
    expect(appels).toBe(1);
    // tous prêts à la fois : au plus trois places cherchées par pas
    const premier = T.foule.size;
    for (let k = 0; k < 4; k++) { oublierT(T, 1 / 60); pasFoule(T, C, c, 1 / 60); }
    expect(T.foule.size).toBeGreaterThan(premier);
    for (const e of T.foule.values()) e.t = 0;
    let pire = 0, max = 0, avant = [...T.foule.values()].filter(e => e.deja).length;
    for (let k = 0; k < 240; k++) {
      appels = 0; oublierT(T, 1 / 60); pasFoule(T, C, c, 1 / 60); max = Math.max(max, appels);
      const n = [...T.foule.values()].filter(e => e.deja).length; pire = Math.max(pire, n - avant); avant = n;
    }
    expect(max).toBe(1); expect(pire).toBeLessThanOrEqual(3); expect(avant).toBeGreaterThan(3);
    expect([...T.foule.values()].filter(e => e.mode === 0 && e.t <= 0)).toHaveLength(0);
  });
});

describe('3. les paires des margelles et des zones', () => {
  it('chaque place a son numéro ; une paire a un seul caractère, qui est seul l\'est, et frapper l\'un ne tire que sa paire', () => {
    expect(crowd.amb.grp.length).toBe(crowd.n);
    const assis = [...Array(crowd.n).keys()].filter(i => crowd.assis?.[i]);
    expect(assis).toHaveLength(7);
    const paires = assis.map(i => assis.filter(j => memeGroupe(i, j)).length);
    expect(paires.sort()).toEqual([0, 0, 0, 2, 2, 2, 2]);
    const f = fichesFoule(crowd);
    for (const i of assis) for (const j of assis) if (memeGroupe(i, j)) expect(f[i].caractere).toBe(f[j].caractere);
    frapper(assis.find(i => !assis.some(j => memeGroupe(i, j)))!);
    expect(sortis()).toHaveLength(1);
  });
  it('les bavards d\'une zone forment un groupe, qui réagit ensemble ; un passant seul reste seul', () => {
    const p = (x: number, grp?: number) => ({ x, y: 30, s: 0, h: 0, loop: 0, kind: 0, ux: 0, uy: 0, len: 0, v: 0, face: 0, grp });
    frapper(crowd.n0); rendrePassants();
    installer(crowd, { liste: [p(0, 500), p(0.9, 500), p(5), p(6)], grille: { ko: new Uint8Array(1), kw: 1, kh: 1, x0: 0, y0: 0, cell: 1 }, boite: [-3, 9, 27, 33] });
    grouperPassants();
    const a = crowd.amb.fin;
    expect([memeGroupe(a, a + 1), memeGroupe(a + 2, a + 3), memeGroupe(a, a + 2)]).toEqual([true, false, false]);
    for (let i = a; i < a + 4; i++) crowd.out[i] = 0;
    for (let i = 0; i < crowd.n; i++) { M.specPos[i].x = specX(crowd, i); M.specPos[i].y = specY(crowd, i); }
    frapper(a);
    expect(sortis().filter(i => i >= a).every(i => i <= a + 1)).toBe(true);
    const s = minds[placeDe(a)].pers.caractere === C_BAGARREUR || minds[placeDe(a)].pers.caractere === C_PEUREUX;
    if (s) expect(sortis()).toContain(a + 1); else expect(fichesDe(a + 1)).toBeGreaterThan(0);
  });
});

describe('4. la place de réserve d\'un peureux parti loin', () => {
  /** Six places prises, la première la plus ancienne ; chacune à `d` m de sa place, à l'est. */
  function six(): number[] {
    const qui = [20, 40, 60, 80, 100, 120];
    for (const i of qui) { expect(promote(i, 0)).toBeGreaterThanOrEqual(N); horloge += 100; setNowMs(horloge); }
    horloge += 10000; setNowMs(horloge); return qui;
  }
  const loin = (i: number, d: number) => Object.assign(peds[placeDe(i)].st, { x: specX(crowd, i) + d, y: specY(crowd, i) });
  const regarde = (i: number) => { const s = peds[placeDe(i)].st; camera.position.set(s.x, 8, -s.y + 12); camera.lookAt(s.x, 0, -s.y); };
  it('celui qui est loin de sa place et sous les yeux garde la sienne : un autre, près de chez lui, la cède', () => {
    const q = six(); loin(q[0], 16); regarde(q[0]);
    expect(promote(crowd.n0, 2)).toBeGreaterThanOrEqual(N); expect(sortis()).toContain(q[0]); expect(sortis()).toHaveLength(6);
  });
  /** Six peureux épars : à 3 m de chez eux, tous sous les yeux ; rend leurs rangs. */
  function epars(): number[] {
    const q = six(); for (const i of q) loin(i, 3);
    camera.position.set(specX(crowd, q[2]), 60, -specY(crowd, q[2]) + 60); camera.lookAt(specX(crowd, q[2]), 0, -specY(crowd, q[2]));
    for (const i of q) { const m = minds[placeDe(i)]; m.pers.caractere = C_PEUREUX; }
    return q;
  }
  it('tous loin et sous les yeux : un coup sur un septième le fait sortir et tituber, le plus loin de la caméra cède sa place', () => {
    const q = epars(), recul = (i: number) => { const s = peds[placeDe(i)].st; return Math.hypot(s.x - camera.position.x, s.y + camera.position.z); };
    const dernier = [...q].sort((a, b) => recul(b) - recul(a))[0];
    const p = frapper(crowd.n0);
    expect(peds[p].stag + peds[p].down).toBeGreaterThan(0); expect(sortis()).toContain(crowd.n0); expect(sortis()).not.toContain(dernier);
    // le délogé rentre en marchant, pas en glissant
    duree(1); expect(crowd.loop[dernier]).toBe(A_WALK); expect(Math.hypot(crowd.ox[dernier], crowd.oy[dernier])).toBeLessThan(2.8);
  });
  it('tous loin et sous les yeux : un compagnon de groupe, un souvenir ou un câlin spontané restent dans la foule ; hors de vue, une place se libère', () => {
    epars();
    for (const motif of [1, 0, INVITE]) expect(promote(crowd.n0, motif)).toBe(-1);
    camera.position.set(0, 20, 300); camera.lookAt(0, 0, 400);
    expect(promote(crowd.n0, 1)).toBeGreaterThanOrEqual(N);
  });
  it('un geste tout juste reçu (moins de 4 s) garde la place, même contre un autre geste', () => {
    const q = epars(); for (const i of q) promote(i, 2);
    expect(promote(crowd.n0, 2)).toBe(-1);
  });
});

describe('5. le peureux acculé', () => {
  it('il se tourne vers la personne', () => {
    const m = makeMinds(1)[0]; m.pers.caractere = C_PEUREUX; retenirCoup(m.pers, K_ME).vu = 99;
    stepCaractere(m, [m], ICI.x, ICI.y, () => ({ x: ICI.x + 3, y: ICI.y, v: 1, parti: false }), () => false, true, 1 / 60);
    expect(m.regard).toBeGreaterThan(0); expect(m.vers).toBe(K_ME);
  });
});

describe('6. le branchement dans le pas de jeu', () => {
  it('témoins : après mon coup, qui l\'a vu s\'écarte (temoinsPas)', () => {
    // témoin : sans coup il reste là
    // T1227 : le témoin est à 2,4 m (au-delà de 2,2 m il ne s'écarte pas de moi de lui-même) : à 1,8 m il s'écartait puis flânait au
    // hasard, et un voisin qui se tourne vers moi décale ce tirage
    moiA(ICI.x, ICI.y); poser(0, ICI.x + 1, ICI.y); poser(1, ICI.x, ICI.y + 2.4);
    duree(3); expect(ecartMoi(1)).toBeLessThan(2.6);
    poser(1, ICI.x, ICI.y + 1.8);
    receivePunch(K_ME, 0, 1, 1, 0, 0);
    duree(3); expect(ecartMoi(1)).toBeGreaterThan(2.8);
  });
  it('bagarreur : son coup rendu, c\'est réglé (coupPorte)', () => {
    moiA(ICI.x, ICI.y); const m = poser(0, ICI.x + 1, ICI.y, C_BAGARREUR, Math.PI);
    receivePunch(K_ME, 0, 1, 1, 0, 0); expect(m.pours).toBeGreaterThan(0);
    let touche = false; duree(8, () => { touche ||= me.stag > 0 || me.down > 0; });
    expect(touche).toBe(true); expect(m.pours).toBe(0); expect(m.pers.souvenirs).toHaveLength(0);
  });
  it('reconnaissance : il se tourne vers moi', () => {
    moiA(ICI.x + 6, ICI.y); const m = poser(0, ICI.x, ICI.y, C_ORDINAIRE, Math.PI); seSouvient(m);
    duree(1.4); expect(tourneVers(0, me.st.x, me.st.y)).toBeLessThan(0.3);
  });
});

describe('vus à la relecture', () => {
  it('a. changement de monde : poursuite et distances gardées s\'arrêtent, le souvenir reste', () => {
    moiA(ICI.x, ICI.y); const m = poser(0, ICI.x + 1, ICI.y, C_BAGARREUR); poser(1, ICI.x, ICI.y + 1.8);
    receivePunch(K_ME, 0, 1, 1, 0, 0); expect(m.pours).toBeGreaterThan(0); expect(temoins.auteurs.size).toBe(1);
    apaiser(); duree(2);
    expect(m.pours).toBe(0); expect(temoins.auteurs.size + temoins.peds.size + temoins.foule.size).toBe(0); expect(m.pers.souvenirs).toHaveLength(1);
  });
  it('b. dans une zone, le peureux n\'entre pas dans ce que sa grille exclut (témoin : sans grille il y passe)', () => {
    const fuite = (bassin: boolean) => {
      // bassin : une bande de 2 m en travers de sa fuite, 3 m devant lui
      const kw = 40, ko = new Uint8Array(kw * kw); if (bassin) for (let j = 0; j < kw; j++) for (let i = 23; i < 25; i++) ko[j * kw + i] = 2;
      crowd.amb.zone = { ko, kw, kh: kw, x0: ICI.x - 20, y0: ICI.y - 20, cell: 1 };
      moiA(ICI.x - 3, ICI.y); const m = poser(0, ICI.x, ICI.y, C_PEUREUX); retenirCoup(m.pers, K_ME).vu = 99;
      let dedans = 0; duree(8, () => { const x = peds[0].st.x - ICI.x; if (x > 3.2 && x < 4.8 && Math.abs(peds[0].st.y - ICI.y) < 19) dedans++; });
      crowd.amb.zone = undefined; return dedans;
    };
    expect(fuite(false)).toBeGreaterThan(0); expect(fuite(true)).toBe(0);
  });
  it('c. reconnaître quelqu\'un ne fait pas quitter la file des crêpes', () => {
    moiA(ICI.x + 6, ICI.y); const m = poser(0, ICI.x, ICI.y); seSouvient(m);
    M.crepes.line.length = 0; M.crepes.line.push(0); M.crepes.arr[0] = -1; M.crepes.pres[0] = Infinity;
    for (let k = 0; k < 30; k++) stepNpcs();
    expect(m.regard).toBeGreaterThan(0); expect(M.crepes.line).toContain(0);
  });
});
