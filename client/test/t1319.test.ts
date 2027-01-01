// T1319 : se frayer un passage, dans le vrai pas du jeu. Ce que la pose en fait sur le squelette : t1319-pose.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { knockPed, makeBody, makePeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeCrepes } from '@shared/comportements/file-crepes';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import { donnerCaracteres, makeMinds, type Mind } from '@shared/npc';
import { makeCrowd, SPEC_R, specX, specY, stepCrowd } from '@shared/concert';
import { addAmbient, type AmbCrowd } from '@shared/ambiance';
import { makeGoals } from '@shared/but';
import { reserver } from '@shared/comportements/vie-zones';
import { makeProps } from '@shared/world';
import { makeGrimpe } from '@shared/escalade';
import { setNowMs } from '../src/jeu/etat';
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
const { impacts, K_ME } = await import('../src/jeu/coups');
const { hugged, PEDK, posing } = await import('../src/jeu/calins');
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
const { poseBouscule } = await import('../src/jeu/bousculade');


const { bousculeNeuf, croiser, FRAYE, heurter, pasBouscule } = await import('@shared/bousculade');
const { flee } = await import('@shared/npc'), { WALKER_R } = await import('@shared/walker');
// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T1319_MESURE;
const dire = (...a: unknown[]) => { if (MESURE) console.error(a.join(' ')); };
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
afterEach(() => { FRAYE.ensemble = ENSEMBLE; });
const ENSEMBLE = FRAYE.ensemble, { hugPair } = await import('../src/jeu/calins');
/** Le témoin : plus personne ne compte pour les bras, les chocs de T1316 restent. */
const sansGeste = () => { FRAYE.ensemble = 1e9; };
const pose = (p?: Ped) => poseBouscule({} as Pose, p?.bo);
const fraye = (p?: Ped) => pose(p).reac === G.REAC_FRAYE;
/** Côté de la main par rapport à ma marche : 1 gauche, -1 droite. */
const main = () => Math.sign(Math.sin(pose().reacVers! - Math.atan2(me.st.vy, me.st.vx)));
/** Traverse le public, 14 m d'ouest en est : parts du temps en contact (à 0,5 s près) où les bras jouent. */
function traverser(stick: number, chaque: () => void = rien) {
  beforeEachJeu(); setFootYaw(0); moiA(56, -69); duree(3); H.y = stick;
  let contact = 0, leves = 0, choc = 0, dern = 9, brasses = 0, age = 99, trou = 0, pire = 0, t = 0, frayeT = 0; const mains: number[] = [];
  while (me.st.x < 78.1 && t < 40) {
    un(); chaque(); t += 1 / 60; if (me.st.x < 63.8) continue;
    let n = 0; for (let i = 0; i < crowd.n; i++) if (!crowd.out[i] && Math.hypot(specX(crowd, i) - me.st.x, specY(crowd, i) - me.st.y) < CONTACT + 0.01) n++;
    dern = n ? 0 : dern + 1 / 60; const q = pose(), f = q.reac === G.REAC_FRAYE;
    if (f) { frayeT += 1 / 60; if (q.reacT! < age) { brasses++; mains.push(main()); } age = q.reacT!; }
    if (dern > 0.5) continue;
    contact++; if (q.reac) { leves++; trou = 0; } else pire = Math.max(pire, trou += 1 / 60); if (geste()) choc++;
  }
  return { part: leves / contact, choc: choc / contact, contact: contact / 60, pire, mains, rythme: brasses / frayeT, t };
}
const CONTACT = WALKER_R + SPEC_R;

describe('T1319 : se frayer un passage', () => {
  it('dans un public serré, au pas, en courant et au sprint : les bras jouent tout du long, plus seulement au choc', () => {
    for (const [nom, stick] of [['marche', MARCHE], ['course', COURSE], ['sprint', SPRINT]] as const) {
      const a = traverser(stick); sansGeste(); const s = traverser(stick); FRAYE.ensemble = ENSEMBLE;
      dire(nom, 'contact', a.contact.toFixed(1), 's ; bras levés', a.part.toFixed(3), 'avant', s.part.toFixed(3), '; plus long sans', a.pire.toFixed(2), 'avant', s.pire.toFixed(2), '; mains', a.mains.map(m => m > 0 ? 'G' : 'D').join(''));
      expect(a.contact, nom).toBeGreaterThan(5); expect(a.part, nom).toBeGreaterThan(0.95); expect(a.pire, nom).toBeLessThan(0.3); expect(s.part, nom).toBeLessThan(0.5);
      // les deux mains travaillent ; la règle ne change ni l'allure ni la durée (T1316)
      expect(a.mains.filter(m => m > 0).length, nom).toBeGreaterThan(2); expect(a.mains.filter(m => m < 0).length, nom).toBeGreaterThan(2); expect(Math.abs(a.t / s.t - 1), nom).toBeLessThan(0.01);
    }
  });

  it('sur le vrai squelette, toute une traversée : un bras levé écarte quelqu\'un plus des deux tiers du temps de contact, contre presque jamais avant', async () => {
    // le jeu d'essai n'a pas de corps : le vrai module est rendu ici, seulement pour le banc
    vi.doUnmock('../src/people'); vi.resetModules();
    const { banc } = await import('./banc-pose'), { B } = await import('../src/personnages/squelette'), bc = await banc(1);
    bc.P.hide(0); bc.P.look(0, 0, 0x808080);
    // un bras écarte : sa main est levée (moins de 0,3 m sous l'épaule), et elle ou son coude sort de la silhouette, à plus de 0,15 m de l'épaule
    const bras = [[B.upperarm_l, B.lowerarm_l, B.hand_l, -1], [B.upperarm_r, B.lowerarm_r, B.hand_r, 1]], J = bc.J;
    const ecarte = () => bras.some(([e, c, m, d]) => J[e * 3 + 1] - J[m * 3 + 1] < 0.3 && d * Math.max(J[m * 3 + 2] - J[e * 3 + 2], J[c * 3 + 2] - J[e * 3 + 2]) > 0.15);
    const part = (stick: number, t0: number) => {
      let contact = 0, oui = 0, k = 0;
      traverser(stick, () => {
        bc.P.probe(0); bc.P.pose(0, { x: me.st.x, y: me.st.y, h: me.st.h, phase: 0, speed: Math.hypot(me.st.vx, me.st.vy), maintien: 0, cle: 5, heure: 50 + k / 60, near: true, ...(pose() as object) } as Pose, t0 + k++ / 60);
        if (me.st.x < 63.8) return;
        for (let i = 0; i < crowd.n; i++) if (!crowd.out[i] && Math.hypot(specX(crowd, i) - me.st.x, specY(crowd, i) - me.st.y) < CONTACT + 0.01) { contact++; if (ecarte()) oui++; return; }
      });
      return oui / contact;
    };
    for (const [nom, stick] of [['marche', MARCHE], ['course', COURSE]] as const) {
      const a = part(stick, 1000); sansGeste(); const s = part(stick, 2000); FRAYE.ensemble = ENSEMBLE;
      dire(nom, ': un bras écarte quelqu\'un, part du temps de contact', a.toFixed(3), 'avant', s.toFixed(3));
      // le reste du temps, ce sont les chocs de T1316, prioritaires, dont les bras s'ouvrent plus bas
      expect.soft(a, nom).toBeGreaterThan(0.66); expect.soft(s, nom).toBeLessThan(0.1);
    }
  });

  it('la main est du côté du contact ; un passant frôlé : un seul geste, faible et court', () => {
    for (const l of [0.5, -0.5]) {
      // un autre joueur, arrêté : un passant, lui, me couperait la route
      rue(MARCHE, 4); joueur(0, l); let vu = 0, fort = 0, age = 99, brasses = 0; const cotes = new Set<number>();
      duree(6, () => { if (!fraye()) return; const q = pose(); vu++; cotes.add(main()); fort = Math.max(fort, q.reacW!); if (q.reacT! < age) brasses++; age = q.reacT!; });
      dire('frôlé à', l, ': vu', (vu / 60).toFixed(2), 's, force', fort.toFixed(2), 'brasses', brasses);
      // il est à l'est (l > 0), je vais au nord : à ma droite
      expect([...cotes]).toEqual([-Math.sign(l)]); expect(brasses).toBeLessThan(3); expect(vu).toBeGreaterThan(15); expect(vu).toBeLessThan(75); expect(fort).toBeLessThan(0.6); expect(fort).toBeGreaterThan(0.3);
    }
  });

  it('la foule finie, les bras redescendent ; stick lâché, aussitôt', () => {
    let hors = 0; traverser(MARCHE); for (let i = 0; i < crowd.n; i++) crowd.out[i] = 1;
    while (fraye() && hors < 200) { un(); hors++; }
    dire('sortie : bras baissés après', (hors / 60).toFixed(2), 's');
    expect(hors / 60).toBeGreaterThan(0.2); expect(hors / 60).toBeLessThan(FRAYE.tenu + 0.05); duree(2); expect(fraye()).toBe(false);
    let n = 0; traverser(MARCHE, () => { if (n || me.st.x < 70 || !fraye()) return; n = 1; H.y = 0; duree(0.1); expect(fraye()).toBe(false); duree(1); expect(fraye()).toBe(false); H.y = MARCHE; });
    expect(n).toBe(1);
  });

  it('seul, immobile dans la foule, ou à côté de quelqu\'un qui va comme moi : rien', () => {
    const vu = (s: number, f: () => void = rien) => { let n = 0; duree(s, () => { f(); if (pose().reac) n++; }); return n; };
    rue(COURSE, 10); expect(vu(4)).toBe(0);
    // le témoin : la même place, en marchant
    beforeEachJeu(); moiA(70, -69); expect(vu(2)).toBe(0); H.y = MARCHE; expect(vu(2)).toBeGreaterThan(60);
    const avec = (va: number) => { rue(COURSE, 10); duree(1); const r = joueur(me.st.y, 0.5, va && me.st.vy); return vu(1.5, () => { r.y = va ? me.st.y : r.y; r.vy = va ? me.st.vy : 0; r.x = me.st.x + 0.5; if (!va) r.y = me.st.y + 0.2; }); };
    expect(avec(1)).toBe(0); expect(avec(0)).toBeGreaterThan(30);
    const ami = (f: () => void) => { let pris = false; rue(MARCHE, 4); debout(0, 0, 0.4); f(); return vu(5, () => { if (!pris) debout(0, 0, 0.4); pris ||= Math.hypot(me.st.x - peds[0].st.x, me.st.y - peds[0].st.y) < 0.85; }); };
    expect(ami(rien)).toBeGreaterThan(15); expect(ami(() => { minds[0].fr = 100; minds[0].fl = K_ME; })).toBe(0);
  });

  it('en plein public : titubant, à terre ou câliné, plus rien tout de suite, puis le geste reprend', () => {
    const cas: [string, () => void, () => void][] = [['titube', () => { me.stag = 1; }, () => { me.stag = 0; }], ['à terre', () => { knockPed(me, 1, 0); }, rien],
      ['câlin', () => { hugPair.set(1, PEDK(0)); posing.set(1, horloge + 1e5); }, () => { hugPair.clear(); posing.clear(); }]];
    for (const [nom, f, fin] of cas) {
      let n = 0;
      traverser(MARCHE, () => { if (n || me.st.x < 68 || !fraye()) return; n = 1; f(); un(); un(); dire(nom, String(pose().reac)); expect.soft(pose().reac, nom).toBeUndefined(); fin(); });
      expect(n, nom).toBe(1);
    }
  });

  it('le choc passe devant, puis les bras enchaînent sans un pas vide', () => {
    let chocs = 0, avant = 0, vide = 0;
    traverser(COURSE, () => { const r = pose().reac ?? 0; if (r === G.REAC_HEURT || r === G.REAC_TREBUCHE) { if (avant !== r) chocs++; } else if (avant === G.REAC_HEURT || avant === G.REAC_TREBUCHE) { if (r !== G.REAC_FRAYE) vide++; } avant = r; });
    expect(chocs).toBeGreaterThan(1); expect(vide).toBe(0);
    const b = { ...bousculeNeuf(), fw: 1, ft: 0.3, fd: 0.8, genre: 1 as const, t: 0.1, d: 0.55, w: 1 };
    expect(poseBouscule({} as Pose, b).reac).toBe(G.REAC_HEURT); b.t = 0.4; expect(poseBouscule({} as Pose, b).reac).toBe(G.REAC_FRAYE); b.fw = 0; expect(poseBouscule({} as Pose, b).reac).toBe(G.REAC_HEURT);
  });

  it('un passant qui fuit à travers des gens, ou dans le public, a le même geste ; en marchant, non', () => {
    const fuir = (speed: number, gens: number) => {
      beforeEachJeu(); for (let i = 0; i < crowd.n; i++) crowd.out[i] = 1;
      moiA(60, 60); Object.assign(peds[0].st, { x: 33, y: -8, h: Math.PI / 2 }); peds[0].zone = 13; flee(minds[0], 0, 1, speed, 30);
      for (let k = 0; k < gens; k++) debout(k + 1, -5 + 0.8 * Math.floor(k / 3), (k % 3 - 1) * 0.9 + 0.1);
      let n = 0, t = 0; duree(8, () => { if (peds[0].st.y < -5.5 || peds[0].st.y > 1) return; t++; if (pose(peds[0]).reac) n++; }); return n / t;
    };
    const a = fuir(3.6, 24), marcheur = fuir(1.2, 24), seul = fuir(3.6, 0); dire('fuite dans 24 passants : part du temps bras levés', a.toFixed(2), '; au pas', marcheur, 'seul', seul);
    expect(a).toBeGreaterThan(0.9); expect(marcheur).toBe(0); expect(seul).toBe(0);
    // le public : chacun n'est compté qu'une fois par pas, malgré les passes de la foule qui le repoussent sur lui
    let vus = 0;
    for (let x = 66; x < 76; x += 0.37) {
      beforeEachJeu(); const bo = bousculeNeuf(), y = -69, r = WALKER_R + SPEC_R; let n = 0;
      for (let i = 0; i < crowd.n; i++) { const dx = specX(crowd, i) - x, d = Math.hypot(dx, specY(crowd, i) - y); if (!crowd.out[i] && !crowd.assis?.[i] && d < r && dx / d >= FRAYE.flanc) n++; }
      stepCrowd(crowd, [{ x, y, r: WALKER_R, coureur: { bo, cvx: 3, cvy: 0 } } as never], 1 / 60); expect(bo.ng + bo.nd).toBe(n); vus += n;
    }
    expect(vus).toBeGreaterThan(10);
  });

  it('le frein de T1316 ne sent rien de ce geste : mêmes chiffres, à l\'identique, avec et sans', () => {
    const o = { x: 0, y: 0 }, a = bousculeNeuf(), s = bousculeNeuf();
    for (let k = 0; k < 900; k++) {
      const c = k % 70 < 40, vx = 1 + 3 * (k % 200) / 200, dy = Math.sin(k * 0.13);
      if (c) { croiser(a, vx, 0, 0.5, dy, 0, 0, true); heurter(s, vx, 0, 0.5, dy, 0, 0); } else croiser(a, vx, 0, 0.9, dy, 0, 0, false);
      pasBouscule(a, 1, 0, o, 1 / 60); const ax = o.x; pasBouscule(s, 1, 0, o, 1 / 60); expect(o.x).toBe(ax);
      for (const n of ['plaf', 'rep', 'va', 'v0', 'sep', 'genre', 't', 'd', 'w', 'cote', 'vers', 'calme'] as const) expect(a[n], n).toBe(s[n]);
    }
    expect(a.fn).toBeGreaterThan(5);
  });

  it('la règle est la même pour tous et se rejoue à l\'identique', () => {
    const joue = () => { const b = bousculeNeuf(), o = { x: 0, y: 0 }, l: number[] = []; for (let k = 0; k < 600; k++) { croiser(b, 1.4, 0, 0.4, k % 90 < 45 ? 0.3 : -0.3, 0, 0, true); pasBouscule(b, 1, 0, o, 1 / 60); l.push(b.fw, b.ft, b.fv); } return [l, b.fn] as const; };
    const [a, n] = joue(); expect(joue()[0]).toEqual(a); expect(n / 10).toBeGreaterThanOrEqual(1); expect(n / 10).toBeLessThanOrEqual(1.5);
    // des brasses jamais toutes de la même durée
    const d = new Set(a.filter((_, k) => k % 3 === 1).map((x, k, t) => x < (t[k - 1] ?? 9) ? t[k - 1] : 0)); expect(d.size).toBeGreaterThan(5);
  });
});
