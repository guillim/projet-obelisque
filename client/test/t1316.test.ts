// T1316 : heurter quelqu'un me ralentit et me déséquilibre, dans le vrai pas du jeu (pas, sprint, calins, foule) ; chaque cas a son témoin sans personne.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { knockPed, makeBody, makePeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeCrepes } from '@shared/comportements/file-crepes';
import { makeLap } from '@shared/lap';
import { makeBalloons, startFlight } from '@shared/balloon';
import { C_BAGARREUR, donnerCaracteres, makeMinds, type Mind } from '@shared/npc';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient, type AmbCrowd } from '@shared/ambiance';
import { makeGoals } from '@shared/but';
import { reserver } from '@shared/comportements/vie-zones';
import { makeProps } from '@shared/world';
import { makeGrimpe } from '@shared/escalade';
import { staggerPed } from '@shared/punch';
import { setAbri, setNowMs, setShake, shake } from '../src/jeu/etat';
import type { Pose } from '../src/people';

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
// T1228 : les places des personnages complets de la foule ; la vue du concert, ici, ne fait que les garder
const PRES = new Int16Array(24).fill(-1);

const N = 36, TOUT = 42;
let horloge = 1e6, me: Ped, peds: Ped[], minds: Mind[], crowd: AmbCrowd;
const world = { props: makeProps() }, BASE = addAmbient(makeCrowd(), world.props);
// foule.ts lit l'emprise de la foule et le mobilier à son chargement
Object.assign(M, { crowd: BASE, world, NEAR_SPEC: 24, concertView: { near: PRES, reactions: rien } });
const { step } = await import('../src/jeu/pas');
const { impacts, K_ME, receivePunch } = await import('../src/jeu/coups');
const { hugged, onHug, PEDK, posing } = await import('../src/jeu/calins');
const { duos } = await import('../src/jeu/plaquage');
const { setNearPlayer } = await import('../src/jeu/etat');
const { grimpeurs, maGrimpe } = await import('../src/jeu/escalade');
const { temoins } = await import('../src/jeu/temoins');
const { rixe } = await import('../src/jeu/rixe');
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

const G = await import('@shared/comportements/reaction-genres');

const un = () => { setNowMs(horloge += 1000 / 60); step(); };
const duree = (s: number, chaque: () => void = rien) => { for (let k = 0; k < s * 60; k++) { un(); chaque(); } };
const moiA = (x: number, y: number) => { Object.assign(me.st, { x, y, vx: 0, vy: 0 }); me.sur = me.fly.alt = 0; };
const { setFootYaw } = await import('../src/jeu/etat');
const { jeBouscule, poseBouscule } = await import('../src/jeu/bousculade');
const { ski } = await import('../src/jeu/descente');
const { arc } = await import('../src/jeu/arc');
const { BOUSCULE, TREBUCHE_S } = await import('@shared/bousculade');
const SEUIL = BOUSCULE.seuil;
// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T1316_MESURE;
const dire = (...a: unknown[]) => { if (MESURE) console.error(a.join(' ')); };
const v = () => Math.hypot(me.st.vx, me.st.vy);
const MARCHE = 0.3, COURSE = 0.7, SPRINT = 1;
/** Le geste montré ce pas-ci : 0 rien, 1 épaule, 2 faux pas. */
const geste = () => { const r = (poseBouscule({} as Pose).reac ?? 0); return r === G.REAC_TREBUCHE ? 2 : r === G.REAC_HEURT ? 1 : 0; };
/** La demi-place est (zone 13 des promeneurs, hors de la chaussée), du sud au nord le long de x = 33 ; `avant` : m de lancée avant la première
 *  personne, en y = 0. a : m le long de la course, l : m à côté. */
function rue(stick: number, avant = 30) { beforeEachJeu(); setFootYaw(Math.PI / 2); moiA(33, -avant); for (let i = 0; i < crowd.n; i++) crowd.out[i] = 1;
  // l'élan et le calme du cas précédent s'éteignent d'abord
  duree(3); H.y = stick; }
const debout = (i: number, a: number, l: number) => { Object.assign(peds[i].st, { x: 33 + l, y: a, vx: 0, vy: 0 }); peds[i].tx = 33 + l; peds[i].ty = a; peds[i].zone = 13; };
const joueur = (a: number, l: number, va = 0) => { const r: Record<string, number> = { id: 7, m: 0, x: 33 + l, y: a, h: 0, car: -1, tilt: 0, z: 0, fy: 0, bh: 0, vx: 0, vy: va }; H.remotes.push(r); return r; };
/** Joue `s` secondes : allure la plus basse après le premier contact, temps pour retrouver 95 % de celle d'avant, plus fort geste. */
function suivre(s: number, chaque: () => void = rien) {
  let avant = 0, bas = 1e9, t = 0, tBas = -1, retour = -1, fort = 0;
  duree(s, () => { chaque(); t += 1 / 60; const w = v(); if (bas === 1e9 && w >= avant - 1e-9) avant = w; else if (w < bas) { bas = w; tBas = t; } if (tBas >= 0 && t > tBas && retour < 0 && w >= 0.95 * avant) retour = t - tBas; fort = Math.max(fort, geste()); });
  return { avant, bas: bas === 1e9 ? avant : bas, part: bas === 1e9 ? 1 : bas / avant, retour, fort };
}
afterEach(() => { BOUSCULE.seuil = SEUIL; });
const sansRegle = () => { BOUSCULE.seuil = 1e9; };

describe('T1316 : bousculer quelqu\'un me ralentit et me déséquilibre', () => {
  it('des passants à trois de front : moins de chemin en 6 s que dans la rue vide, en courant et au sprint', () => {
    for (const [nom, stick, max] of [['course', COURSE, 0.8], ['sprint', SPRINT, 0.7]] as const) {
      const chemin = (gens: boolean) => { rue(stick, 10); if (gens) for (let k = 0; k < 33; k++) debout(k, 3 * Math.floor(k / 3), (k % 3 - 1) * 0.9); const y = me.st.y; duree(6); return me.st.y - y; };
      const vide = chemin(false), plein = chemin(true); sansRegle(); const sans = chemin(true); BOUSCULE.seuil = SEUIL;
      dire(nom, '6 s : vide', vide.toFixed(1), 'rangée', plein.toFixed(1), 'rangée sans la règle', sans.toFixed(1));
      expect(plein / vide, nom).toBeLessThan(max); expect(plein, nom).toBeGreaterThan(6); expect(sans / vide, nom).toBeGreaterThan(0.85);
    }
  });

  it('de face : allure gardée et temps de reprise, en marchant, en courant, au sprint ; frôler coûte bien moins', () => {
    const r: Record<string, ReturnType<typeof suivre>> = {};
    for (const [nom, stick, dy] of [['marche de face', MARCHE, 0], ['marche frôle', MARCHE, 0.6], ['course de face', COURSE, 0], ['course frôle', COURSE, 0.65], ['sprint de face', SPRINT, 0], ['sprint frôle', SPRINT, 0.65]] as const) {
      rue(stick, stick === MARCHE ? 4 : 25); debout(0, 0, dy); let pris = false;
      // tenu en place jusqu'au contact : sinon il s'écarte en me voyant venir, et l'axe du choc n'est plus celui demandé
      r[nom] = suivre(7, () => { pris ||= Math.hypot(me.st.x - peds[0].st.x, me.st.y - peds[0].st.y) < 0.85; if (!pris) debout(0, 0, dy); }); const a = r[nom];
      dire(nom, 'avant', a.avant.toFixed(2), 'bas', a.bas.toFixed(2), 'part', a.part.toFixed(2), 'reprise', a.retour.toFixed(2), 'geste', a.fort);
      expect(me.down + me.stag, nom).toBe(0); expect(impacts.length, nom).toBe(0); expect(a.retour, nom).toBeLessThan(2.5);
    }
    expect(r['marche de face'].part).toBeGreaterThan(0.8); expect(r['marche frôle'].part).toBeGreaterThan(0.85); expect(r['marche frôle'].fort).toBe(0);
    expect(r['course de face'].part).toBeLessThan(0.6); expect(r['course de face'].fort).toBe(1); expect(r['course frôle'].part).toBeGreaterThan(r['course de face'].part + 0.2);
    expect(r['sprint de face'].part).toBeLessThan(0.4); expect(r['sprint de face'].fort).toBe(2); expect(r['sprint frôle'].part).toBeGreaterThan(r['sprint de face'].part + 0.2); expect(r['sprint frôle'].fort).toBeLessThan(2);
    rue(SPRINT, 25); expect(suivre(5).part).toBe(1);
  });

  it('le public du concert : on le traverse toujours, à peine plus vite qu\'au pas, sans chaîne de faux pas', () => {
    const passe = (stick: number, foule: boolean) => {
      beforeEachJeu(); if (!foule) for (let i = 0; i < crowd.n; i++) crowd.out[i] = 1;
      setFootYaw(0); moiA(56, -69); duree(3); H.y = stick; let t = 0, entree = -1, sortie = -1, faux = 0, avant = 0, arret = 0, pire = 0;
      while (t < 40 && sortie < 0) { un(); t += 1 / 60; if (entree < 0 && me.st.x > 63.8) entree = t; if (me.st.x > 78.1) sortie = t; const g = geste(); if (g === 2 && avant !== 2) faux++; avant = g; arret = v() < 1 && t > 1 ? arret + 1 / 60 : 0; pire = Math.max(pire, arret); }
      return { t: sortie - entree, sorti: sortie > 0, faux, pire };
    };
    for (const [nom, stick] of [['marche', MARCHE], ['course', COURSE], ['sprint', SPRINT]] as const) {
      const vide = passe(stick, false), a = passe(stick, true); sansRegle(); const sans = passe(stick, true); BOUSCULE.seuil = SEUIL;
      dire(nom, 'public, 14,3 m : avec', a.t.toFixed(1), 's, sans la règle', sans.t.toFixed(1), 's, vide', vide.t.toFixed(1), 's ; faux pas', a.faux, '; plus long sous 1 m/s', a.pire.toFixed(2));
      expect(a.sorti, nom).toBe(true); expect(a.pire, nom).toBeLessThan(0.5); expect(a.faux, nom).toBeLessThan(2);
      if (stick !== MARCHE) { expect(a.t / vide.t, nom).toBeGreaterThan(2); expect(sans.t / vide.t, nom).toBeLessThan(1.2); } else expect(a.t / vide.t, nom).toBeLessThan(1.3);
    }
  });

  it('la main n\'est jamais prise : en plein faux pas, le stick vers le côté ou relâché est suivi', () => {
    for (const [sx, sy] of [[1, 0], [0, -1], [0, 0]]) {
      rue(SPRINT, 25); debout(0, 0, 0); let n = 0; while (geste() !== 2 && n++ < 400) un();
      expect(geste()).toBe(2); H.x = sx; H.y = sy; duree(0.5);
      if (sx === 0 && sy === 0) expect(v()).toBeLessThan(0.05); else { const c = (me.st.vy * sy + me.st.vx * sx) / v(); expect(v()).toBeGreaterThan(1); expect(c).toBeGreaterThan(0.85); }
      duree(TREBUCHE_S); expect(geste()).toBe(0);
    }
  });

  it('immobile, on vient dans moi : rien', () => {
    rue(0); moiA(33, 0); const r = joueur(-4, 0, 6); let fort = 0, touche = 0;
    duree(2, () => { r.y += 0.1; if (Math.hypot(r.x - me.st.x, r.y - me.st.y) < 0.9) touche++; fort = Math.max(fort, geste(), v()); });
    expect(touche).toBeGreaterThan(0); expect(fort).toBe(0);
    // le témoin : la même rencontre, mais c'est moi qui marche
    rue(MARCHE, 4); const q = joueur(10, 0, -3); const a = suivre(4, () => { q.y -= 0.05; }); expect(a.fort).toBeGreaterThan(0);
  });

  it('un autre joueur : arrêté ou venant vers moi, comme un passant ; qui court avec moi, rien ; en l\'air ou au sol, rien', () => {
    const avec = (va: number, a: number, plus: Record<string, number> = {}, stick = COURSE, dy = 0.3) => { rue(stick, 20); const r = joueur(a, dy, va); Object.assign(r, plus); return suivre(5, () => { r.y += va / 60; }); };
    const arrete = avec(0, 0), vient = avec(-3, 15), ensemble = avec(5.9, -19), vole = avec(0, 0, { fy: 3 }), couche = avec(0, 0, { tilt: 1.5 });
    dire('joueur arrêté', arrete.part.toFixed(2), 'vient', vient.part.toFixed(2), 'ensemble', ensemble.part.toFixed(2));
    expect(arrete.part).toBeLessThan(0.75); expect(arrete.fort).toBe(1); expect(vient.part).toBeLessThan(arrete.part); expect(ensemble.fort).toBe(0); expect(ensemble.part).toBeGreaterThan(0.97); expect(vole.part).toBe(1); expect(couche.fort).toBe(0);
  });

  it('un ami à mes côtés, mon partenaire de câlin, la file où j\'attends : rien', () => {
    const cas = (f: () => void) => { rue(COURSE, 15); debout(0, 0, 0.2); f(); return suivre(4); };
    expect(cas(rien).fort).toBe(1);
    expect(cas(() => { minds[0].fr = 100; minds[0].fl = K_ME; }).part).toBeGreaterThan(0.97);
    expect(cas(() => { onHug(1, PEDK(0)); posing.clear(); }).part).toBeGreaterThan(0.97);
    expect(cas(() => { const q = (M.crepes as ReturnType<typeof makeCrepes>); q.line.push(0, q.n); }).fort).toBe(0);
  });

  // T400 : en courant j'échappe à un groupe de bagarreurs ; le témoin est le même contact, leur bagarre visant quelqu'un d'autre
  it('je fuis ceux qui se battent contre moi : les heurter ne coûte rien, le passant d\'après coûte toujours', () => {
    const fuite = (cible: number) => {
      rue(0, 0); for (let i = 0; i < 3; i++) { debout(i, 0.85, (i - 1) * 0.7); minds[i].pers.caractere = C_BAGARREUR; minds[i].g = peds[i].grp = 7; }
      // un pas à leur place : la bagarre juge leur distance sur celle du pas d'avant
      un(); receivePunch(K_ME, 1, 1, 0, 1, 0); const pris = minds[1].bg?.cible === K_ME;
      for (let i = 0; i < 3; i++) minds[i].bg!.cible = cible;
      H.y = COURSE; let touche = 0, t = 0; const y0 = me.st.y;
      duree(0.6, () => { t++; for (let i = 0; i < 3; i++) if (Math.hypot(peds[i].st.x - me.st.x, peds[i].st.y - me.st.y) < 0.85 && v() > 1.5) touche++; });
      const loin = me.st.y - y0, a = me.st.y + 3, l = me.st.x - 33; debout(3, a, l);
      // avant qu'ils ne me rattrapent, ralenti par ce passant
      const suite = suivre(0.8, () => { if (me.st.y < a - 0.85) debout(3, a, l); });
      return { pris, touche, loin, suite };
    };
    const moi = fuite(K_ME), autre = fuite(PEDK(20)); BOUSCULE.seuil = 1e9; const sans = fuite(K_ME); BOUSCULE.seuil = SEUIL;
    dire('fuite : 0,6 s', moi.loin.toFixed(2), 'm, visant un autre', autre.loin.toFixed(2), 'm ; passant ensuite', moi.suite.part.toFixed(2), 'sans la règle', sans.suite.part.toFixed(2));
    expect(moi.pris).toBe(true); expect(moi.touche).toBeGreaterThan(0); expect(moi.loin).toBe(sans.loin); expect(autre.loin).toBeLessThan(0.7 * moi.loin);
    expect(moi.suite.avant).toBeGreaterThan(6); expect(moi.suite.part).toBeLessThan(0.6); expect(moi.suite.fort).toBe(1);
  });

  it('un faux pas contre la façade ouest : je ne la traverse pas, et je repars', () => {
    const bord = (gens: boolean) => { beforeEachJeu(); for (let i = 0; i < crowd.n; i++) crowd.out[i] = 1; setFootYaw(Math.PI); moiA(-80, -100); duree(3); H.y = SPRINT; if (gens) joueur(0, 0).x = -104.6, H.remotes[0].y = -99.3; let loin = 0, fort = 0; duree(4, () => { loin = Math.min(loin, me.st.x); fort = Math.max(fort, geste()); }); return { loin, fort }; };
    const seul = bord(false), heurt = bord(true); expect(heurt.fort).toBeGreaterThan(0); expect(heurt.loin).toBeGreaterThanOrEqual(seul.loin - 1e-6);
    setFootYaw(0); H.remotes.length = 0; duree(2); expect(v()).toBeGreaterThan(6);
  });

  it.each([['à skis', () => { ski.etape = 'pret'; }, () => { ski.etape = 'non'; }], ['sur l\'Arc', () => { arc.etape = 'grimpe'; }, () => { arc.etape = 'non'; }], ['au volant', () => { H.auto = true; }, () => { H.auto = false; }]] as const)('un faux pas en cours, puis %s : plus de geste ni de contact compté, ni au retour à pied', (_nom, prend, rend) => {
    rue(SPRINT, 25); debout(0, 0, 0); let n = 0; while (geste() !== 2 && n++ < 600) { un(); if (me.st.y < -1) debout(0, 0, 0); }
    expect(geste()).toBe(2); expect(jeBouscule()).toBe(true);
    try {
      prend(); un(); expect(geste()).toBe(0);
      // la vitesse que me donne ce qui me mène ne fait pas de moi un passant qui bouscule
      me.st.vy = 8; expect(jeBouscule()).toBe(false); duree(0.3); expect(geste()).toBe(0); expect(jeBouscule()).toBe(false);
    } finally { rend(); }
    me.st.vx = me.st.vy = 0; H.y = 0; moiA(33, 40); expect(geste()).toBe(0); un(); expect(geste()).toBe(0);
  });

  it('pendant l\'étreinte, ni frein ni déséquilibre, même lancé contre un tiers', () => {
    rue(SPRINT, 25); debout(0, 0, 0); duree(1.5); debout(1, me.st.y + 0.7, 0); onHug(1, PEDK(1)); let fort = 0; debout(2, me.st.y + 0.6, -0.5);
    duree(1, () => { fort = Math.max(fort, geste()); }); expect(posing.size).toBeGreaterThan(0); expect(fort).toBe(0);
  });

  // T1317 : chaque exception a son essai ; le témoin est la même scène sans elle
  it('un autre joueur que je viens de câliner : rien', () => {
    const cas = (calin: boolean) => { rue(COURSE, 15); joueur(0, 0.2); if (calin) { onHug(1, 7); posing.clear(); } return suivre(4); };
    const temoin = cas(false), calin = cas(true);
    expect(temoin.fort).toBe(1); expect(calin.fort).toBe(0); expect(calin.part).toBeGreaterThan(0.97);
  });

  /** Un passant tenu 0,6 m devant moi, au nord, pendant `s` secondes : le plus fort geste. */
  const contre = (s: number, chaque: () => void = rien) => {
    let fort = 0; const devant = () => debout(0, me.st.y + 0.6, me.st.x - 33);
    devant(); duree(s, () => { fort = Math.max(fort, geste()); chaque(); devant(); }); return fort;
  };

  it('ballon refusé, je retombe : tant que je suis à plus de 1 m, la foule en bas ne me coûte rien', () => {
    // le serveur refuse la prise après 1,2 s de montée : je suis maître de mes pas, encore en l'air
    const retombe = (ballon: boolean) => {
      rue(COURSE, 40); duree(0.5); if (ballon) { startFlight(me.fly); duree(1.2); (H.net.onBalloonNo as (i: number, pi: number) => void)(0, -1); }
      // là où la foule est lue (`nearCrowd`)
      me.st.y = -40; let fort = 0, libre = 0; crowd.out[0] = 0;
      for (let k = 0; k < 40; k++) { Object.assign(M.specPos[0], { x: me.st.x, y: me.st.y + 0.6 }); un(); if (ballon && me.z < 1) break; if (jeBouscule()) libre++; fort = Math.max(fort, geste()); }
      dire('ballon refusé', ballon, libre, fort); return { libre, fort };
    };
    const air = retombe(true), sol = retombe(false);
    expect(air.libre).toBeGreaterThan(3); expect(air.fort).toBe(0); expect(sol.fort).toBeGreaterThan(0);
  });

  it.each([
    ['je titube d\'un coup', () => staggerPed(me, 0, 1), rien],
    ['je suis renversé', () => knockPed(me, 0, 6), rien],
    // le banc de mesure guidé me pose sur son parcours à chaque pas : là, l'abri est la seule garde
    ['le banc guidé me conduit, à l\'abri', () => { setAbri(true); me.st.vy = 6; }, () => { me.st.vy = 6; }],
  ] as const)('%s contre quelqu\'un : ni geste ni contact compté', (_nom, prend, chaque) => {
    try {
      rue(0, 10); prend(); const vy = me.st.vy; expect(vy).toBeGreaterThan(2); let compte = 0;
      expect(contre(0.25, () => { if (jeBouscule()) compte++; chaque(); })).toBe(0); expect(compte).toBe(0);
      // le témoin : la même vitesse, libre de mes jambes
      setAbri(false); rue(0, 10); me.st.vy = vy; expect(contre(0.25, () => { me.st.vy = vy; })).toBeGreaterThan(0);
    } finally { setAbri(false); }
  });

  it('des chocs violents coup sur coup : jamais deux faux pas à moins de 2,2 s', () => {
    rue(SPRINT, 30); duree(1.5); const r = joueur(0, 0, -9), debuts: number[] = []; let chocs = 0, avant = 0, t = 0;
    // un joueur qui vient droit sur moi ; passé ou à mon contact un instant, un autre arrive
    const revient = () => { r.x = me.st.x; r.y = me.st.y + 3; }; revient();
    duree(9, () => { t += 1 / 60; r.y += r.vy / 60; const d = Math.hypot(r.x - me.st.x, r.y - me.st.y); if (d < 0.5 || r.y < me.st.y) { chocs++; revient(); } const g = geste(); if (g === 2 && avant !== 2) debuts.push(t); avant = g; });
    const ecarts = debuts.slice(1).map((a, i) => a - debuts[i]); dire('chocs', chocs, 'faux pas', debuts.length, 'écarts', ecarts.map(a => a.toFixed(2)).join(' '));
    expect(debuts.length).toBeGreaterThan(2); expect(chocs).toBeGreaterThan(2 * debuts.length); expect(Math.min(...ecarts)).toBeGreaterThan(2.2 - 1.5 / 60);
  });

  it('la caméra : 0,16 au faux pas, rien à l\'épaule, et jamais moins qu\'une secousse déjà là', () => {
    const secousse = (stick: number, deja: number) => { rue(stick, 25); debout(0, 0, 0); setShake(deja); const a = suivre(5, () => { if (me.st.y < -1) debout(0, 0, 0); }); return { fort: a.fort, k: shake }; };
    try { expect(secousse(SPRINT, 0)).toEqual({ fort: 2, k: 0.16 }); expect(secousse(COURSE, 0)).toEqual({ fort: 1, k: 0 }); expect(secousse(SPRINT, 0.5)).toEqual({ fort: 2, k: 0.5 }); } finally { setShake(0); }
  });
});
