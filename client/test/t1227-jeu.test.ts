// T1227 : les réactions dans le vrai jeu (pas, pnj, coups, témoins) : branchement, pose, et une promenade à travers les passants.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { makeBody, makePeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeCrepes } from '@shared/comportements/file-crepes';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import * as R from '@shared/comportements/reactions';
import { donnerCaracteres, aCaractere, C_ORDINAIRE, makeMinds, type Mind } from '@shared/npc';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient, type AmbCrowd } from '@shared/ambiance';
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
// T1228 : les places des personnages complets de la foule ; la vue du concert, ici, ne fait que les garder
const PRES = new Int16Array(24).fill(-1);

const N = 36, TOUT = 42;
let horloge = 1e6, me: Ped, peds: Ped[], minds: Mind[], crowd: AmbCrowd;
let ecrire: (k: number, i: number, q: Record<string, number>) => void;
const world = { props: makeProps() }, BASE = addAmbient(makeCrowd(), world.props);
// foule.ts lit l'emprise de la foule et le mobilier à son chargement
Object.assign(M, { crowd: BASE, world, NEAR_SPEC: 24, concertView: { near: PRES, reactions: (f: typeof ecrire) => { ecrire = f; } } });
const { step } = await import('../src/jeu/pas');
const { impacts, K_ME, receivePunch } = await import('../src/jeu/coups');
const { hugged, posing } = await import('../src/jeu/calins');
const { duos } = await import('../src/jeu/plaquage');
const { setNearPlayer } = await import('../src/jeu/etat');
const { grimpeurs, maGrimpe } = await import('../src/jeu/escalade');
const { temoins } = await import('../src/jeu/temoins');
const { rixe } = await import('../src/jeu/rixe');
const { pedAct } = await import('../src/jeu/coups');
function beforeEachJeu() {
  peds = makePeds(TOUT); me = makeBody(makeWalker(-60, -100, 0)); minds = makeMinds(TOUT); donnerCaracteres(minds, N);
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: -150, vx: 0, vy: 0 }); p.grp = p.lead = -1; p.wait = 1e6; });
  crowd = reserver(addAmbient(makeCrowd(), world.props));
  temoins.auteurs.clear(); temoins.peds.clear(); temoins.foule.clear();
  // pas de bagarre spontanée entre passants (T401) : ce fichier juge les souvenirs, et une bagarre sortirait un passant de la foule
  rixe().a = -1; rixe().attente = 1e9;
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
    people: { silhouette: (k: number) => k, entree: rien }, NEAR_SPEC: 24, concertView: { montre: () => true, look: rien, sortir: rien, pas: () => 0, near: PRES },
    spontRng: { r: 1, me: 1e9 }, SLOT_ME: 99, SLOT_PED: 0, specPos: Array.from({ length: crowd.n }, (_, i) => ({ x: specX(crowd, i), y: specY(crowd, i) })), TOUCH_MS: 500, walker: me.st, wPrev: { x: 0, y: 0, h: 0 },
  });
  for (const g of [maGrimpe, ...grimpeurs.g]) Object.assign(g, makeGrimpe());
  grimpeurs.haut.fill(0); grimpeurs.bloq.fill(0);
}
beforeEach(beforeEachJeu);

const { reacs, poseReaction } = await import('../src/jeu/reactions');
const G = await import('@shared/comportements/reaction-genres');
const { nuanceDe } = await import('@shared/comportements/reactions');
const { epingle } = await import('@shared/comportements/caracteres/postes');
const { FOULE } = await import('@shared/comportements/temoins');

const un = () => { setNowMs(horloge += 1000 / 60); step(); };
const duree = (s: number, chaque: () => void = rien) => { for (let k = 0; k < s * 60; k++) { un(); chaque(); } };
const moiA = (x: number, y: number) => { Object.assign(me.st, { x, y, vx: 0, vy: 0 }); me.sur = me.fly.alt = 0; };
/** Le promeneur i à l'arrêt en (x, y), tourné vers h. */
const poser = (i: number, x: number, y: number, h = 0) => { Object.assign(peds[i].st, { x, y, h, vx: 0, vy: 0 }); peds[i].wait = 1e6; peds[i].zone = 13; };
// sur la demi-place est (zone 13 des promeneurs), hors de la chaussée
const X = 33, Y = 0;

describe('branchement', () => {
  it('planté devant un promeneur arrêté : il reste, se tourne, recule à 2 s ; loin de moi personne ne bouge', () => {
    expect(surfaceAt(X, Y)).not.toBe('road');
    const i = [...Array(36).keys()].find(n => aCaractere(minds[n]) && minds[n].pers.caractere === C_ORDINAIRE)!;
    poser(i, X + 1.1, Y, 0); poser(i + 1, X + 30, Y);
    jArrive(X, Y); duree(1.1, () => moiA(X, Y));
    expect(Math.abs(Math.cos(peds[i].st.h) + 1)).toBeLessThan(0.05);
    expect(Math.hypot(peds[i].st.x - X, peds[i].st.y - Y)).toBeLessThan(1.3);
    const vus = new Set<number>(); let pendant: ReturnType<typeof poseReaction> | undefined;
    duree(1.5, () => { moiA(X, Y); if (reacs[i].genre) vus.add(reacs[i].genre); if (reacs[i].genre === G.REAC_RECUL) pendant = poseReaction(i, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }); });
    expect([...vus]).toContain(G.REAC_RECUL);
    expect(peds[i].st.x - X).toBeGreaterThan(1.4);
    // il a reculé sans me tourner le dos
    expect(Math.cos(peds[i].st.h)).toBeLessThan(-0.95);
    expect(reacs[i + 1].genre).toBe(0); expect(peds[i + 1].st.x).toBe(X + 30);
    const q = poseReaction(i, { x: 0, y: 0, h: 0, phase: 0, speed: 0 });
    expect(q.reac).toBe(reacs[i].genre || undefined);
    // la chaîne : pendant le recul, le cap monde vers la cause (moi, à l'ouest du promeneur) et la durée arrivent dans la pose telles que le corps les lit (T1231)
    const c = pendant!; expect(c.reac).toBe(G.REAC_RECUL);
    expect(Math.abs(Math.cos(c.reacVers!) + 1)).toBeLessThan(0.05); expect(Math.abs(Math.sin(c.reacVers!))).toBeLessThan(0.2);
    expect(c.reacD).toBeGreaterThan(0); expect(c.reacW).toBe(1);
  });
  it('le pas en arrière ne traverse ni un mur ni la chaussée : bouché, il se tourne sans reculer (témoin : sans obstacle, il recule)', () => {
    const i = [...Array(36).keys()].find(n => aCaractere(minds[n]) && minds[n].pers.caractere === C_ORDINAIRE)!;
    // jusqu'où il recule, et la plus grande allure de marche qu'on lui ait donnée (sa zone le retiendrait de toute façon)
    let allure = 0;
    const recule = (x: number, y: number) => {
      beforeEachJeu(); reacs.forEach(R.raz); allure = 0; poser(i, x + 1.1, y, 0);
      const voir = () => { allure = Math.max(allure, M.pedGo[i]?.speed ?? 0); };
      jArrive(x, y, voir); duree(2.8, () => { moiA(x, y); voir(); });
      expect(reacs[i].averti).toBe(1); return peds[i].st.x - x - 1.1;
    };
    expect(recule(X, Y)).toBeGreaterThan(0.25); expect(allure).toBeGreaterThan(0.5);
    // un poteau juste derrière lui (un tableau neuf : la grille du mobilier est rangée par tableau)
    const avant = world.props;
    world.props = [...avant, { ...avant[0], x: X + 1.75, y: Y }];
    expect(Math.abs(recule(X, Y))).toBeLessThan(0.1); expect(allure).toBe(0);
    world.props = avant;
    // la chaussée juste derrière lui
    let bx = 0, by = 0;
    for (let y = -60; y <= 60 && !by; y += 5) for (let x = -90; x < 90; x += 0.1) if (surfaceAt(x, y) !== 'road' && surfaceAt(x - 1.1, y) !== 'road' && surfaceAt(x + 0.6, y) === 'road') { bx = x; by = y; break; }
    expect(by).not.toBe(0);
    recule(bx - 1.1, by); expect(allure).toBe(0);
  });
  it('un coup porté près de lui le fait sursauter, pas au-delà de 10 m', () => {
    poser(0, X + 2, Y + 3); poser(1, X + 0.9, Y); poser(2, X + 25, Y);
    moiA(X, Y); me.st.h = 0; receivePunch(K_ME, 1, 1, 1, 0, 0);
    expect(reacs[0].genre).toBe(G.REAC_SURSAUT);
    expect(reacs[2].genre).toBe(0); expect(reacs[1].genre).toBe(0);
  });
  it('l\'ordinaire frappé proteste une fois remis ; à terre il ne montre rien', () => {
    const i = [...Array(36).keys()].find(n => aCaractere(minds[n]) && minds[n].pers.caractere === C_ORDINAIRE)!;
    poser(i, X + 1, Y, Math.PI); moiA(X, Y); receivePunch(K_ME, i, 1, 1, 0, 0);
    const vus = new Set<number>(); let pendant = false;
    duree(4, () => { moiA(peds[i].st.x - 1.5, peds[i].st.y); if (peds[i].stag > 0 && reacs[i].genre) pendant = true; if (reacs[i].genre) vus.add(reacs[i].genre); if (peds[i].stag <= 0) pedAct.fill(-1); });
    expect(pendant).toBe(false); expect([...vus]).toContain(G.REAC_PROTESTE);
  });
});

describe('une promenade à travers les passants', () => {
  it('la plupart ne font qu\'un coup d\'œil ou rien ; jamais plus de trois réactions sociales à la fois', () => {
    const { social } = R;
    const gens = [...Array(36).keys()].filter(n => aCaractere(minds[n]));
    let marches = 0, auPas = new Set<number>(); const vus = gens.map(() => new Set<number>()), croises = new Set<number>(); let pire = 0;
    // 36 passants posés en quinconce sur la demi-place, je la remonte au pas en ondulant, quatre fois
    for (let tour = 0; tour < 4; tour++) {
      // les trois tours au pas et le tour couru sont comptés à part (T1229)
      if (tour === 3) { marches = [...croises].filter(j => vus[j].has(G.REAC_SURSAUT)).length / croises.size; auPas = new Set([...croises].filter(j => vus[j].has(G.REAC_SURSAUT))); auPas.forEach(j => vus[j].delete(G.REAC_SURSAUT)); }
      // trois tours au pas, le dernier en courant
      const allureMoi = tour < 3 ? 1.4 : 4.5;
      gens.forEach((n, j) => poser(n, X + ((j * 7 + tour * 3) % 11) * 0.45 - 2.2, -62 + 3.5 * j + (tour % 2), (j * 2.4 + tour) % 6.28));
      let y = -68;
      duree(136 / allureMoi, () => {
        const x = X + 2 * Math.sin(y / 4); y += allureMoi / 60; moiA(x, y); me.st.vy = allureMoi; H.y = STICK;
        let n = 0; gens.forEach((g, j) => { const k = reacs[g]; if (k.genre) { vus[j].add(k.genre); if (social(k.genre)) n++; } if (Math.hypot(peds[g].st.x - x, peds[g].st.y - y) < 4) croises.add(j); });
        pire = Math.max(pire, n);
      });
      // on les laisse se reposer
      duree(15, () => { H.y = 0; moiA(X + 100, Y); });
    }
    const couru = [...croises].filter(j => vus[j].has(G.REAC_SURSAUT)).length / croises.size;
    auPas.forEach(j => vus[j].add(G.REAC_SURSAUT));
    console.log('T1229 sursauts : au pas', Math.round(marches * 100), '% ; en courant', Math.round(couru * 100), '%');
    expect(marches).toBeLessThan(0.05); expect(couru).toBeGreaterThan(0.1);
    const part = (g: number) => Math.round([...croises].filter(j => vus[j].has(g)).length / croises.size * 100);
    const rien0 = Math.round([...croises].filter(j => vus[j].size === 0).length / croises.size * 100);
    const etal = { croises: croises.size, coupOeil: part(G.REAC_COUP_OEIL), salut: part(G.REAC_SALUT_TETE), epaule: part(G.REAC_EPAULE), recul: part(G.REAC_RECUL), paumes: part(G.REAC_PAUMES), proteste: part(G.REAC_PROTESTE), sursaut: part(G.REAC_SURSAUT), rien: rien0, pire };
    console.log('T1227 étalement', JSON.stringify(etal), 'nuances', JSON.stringify(gens.map(g => nuanceDe(g)).reduce((a, n) => (a[n]++, a), [0, 0, 0, 0, 0])));
    expect(croises.size).toBeGreaterThan(25);
    expect(etal.coupOeil).toBeGreaterThan(50); expect(etal.salut).toBeLessThan(40); expect(etal.proteste).toBeLessThan(25);
    expect(pire).toBeLessThanOrEqual(3);
  });
});

describe('T1230 : du cerveau aux os', () => {
  it('planté devant un bagarreur : il m’empoigne, les vrais os posent ses poings sur mes épaules, je suis repoussé et je garde la main', async () => {
    await import('./banc-pose'); const THREE = await import('three'), vrai = await vi.importActual<typeof import('../src/people')>('../src/people');
    const { poseSaisi } = await import('../src/jeu/reactions'), { B } = await import('../src/personnages/squelette'), { C_BAGARREUR } = await import('@shared/npc');
    const P = vrai.buildPeople(new THREE.Scene(), 100, 0), Mx = new THREE.Matrix4(), V = new THREE.Vector3();
    const os = (i: number, j: number) => { P.os(i, j, Mx, V); return V.clone().applyMatrix4(Mx); };
    const i = 0; minds[i].pers = { ...minds[i].pers, caractere: C_BAGARREUR }; poser(i, X + 1.1, Y, 0);
    P.look(i, 0, 0x808080); P.look(99, 3, 0x808080);
    let loin = 0, libre = 9, pousse = 0, tenu = 0, x0 = X;
    const image = () => {
      const h = horloge / 1000, p = peds[i].st, base = { phase: 0, maintien: 0, cle: 5, heure: h, near: true };
      const q = poseReaction(i, { ...base, x: p.x, y: p.y, h: p.h, speed: Math.hypot(p.vx, p.vy) }), moi = poseSaisi(K_ME, { ...base, x: me.st.x, y: me.st.y, h: me.st.h, speed: Math.hypot(me.st.vx, me.st.vy) });
      P.pose(i, q, h); P.pose(99, moi, h);
      const e = Math.max(...[B.hand_l, B.hand_r].map(m => Math.min(os(i, m).distanceTo(os(99, B.upperarm_l)), os(i, m).distanceTo(os(99, B.upperarm_r)))));
      if (reacs[i].genre === 0) libre = Math.min(libre, e);
      if (reacs[i].genre !== G.REAC_EMPOIGNE || reacs[i].tient <= 0.5) return;
      tenu++; loin = Math.max(loin, e);
    };
    // je m'approche, puis je ne bouge plus : ni touche, ni position remise ; seul le jeu me déplace
    jArrive(X, Y); me.st.h = 0;
    for (let n = 0; n < 60 * 25 && !pousse; n++) { un(); image(); if (reacs[i].tient === -1) { pousse = n; x0 = me.st.x; } }
    expect(tenu).toBeGreaterThan(20); expect(loin).toBeLessThan(0.195); expect(libre).toBeGreaterThan(0.35); expect(pousse).toBeGreaterThan(0);
    // repoussé à l'opposé, debout, et le manche répond dans la seconde
    duree(0.8, () => image()); expect(me.st.x).toBeLessThan(x0 - 0.3); expect(me.down).toBeLessThanOrEqual(0);
    const y = me.st.y, x = me.st.x; H.y = 1; duree(1); H.y = 0; expect(Math.hypot(me.st.x - x, me.st.y - y)).toBeGreaterThan(0.8);
  });
});

// T1229 : entre PNJ, depuis le vrai pas de jeu
describe('entre PNJ', () => {
  const trois = () => [...Array(36).keys()].filter(n => aCaractere(minds[n]) && minds[n].pers.caractere === C_ORDINAIRE && !peds[n].enf && !epingle(n) && n !== 8).slice(0, 3);
  it('deux promeneurs qui se frôlent près de moi effacent l\'épaule ; hors de vue, rien', () => {
    const essai = (moiX: number) => {
      beforeEachJeu(); reacs.forEach(R.raz); const [a, b] = trois(), vus = [new Set<number>(), new Set<number>()];
      poser(a, X - 2, Y, 0); poser(b, X + 2, Y + 0.8, Math.PI);
      let t = 0;
      duree(3, () => {
        t += 1 / 60; moiA(moiX, Y + 6);
        // menés à la main : de face, à 0,8 m de côté
        Object.assign(peds[a].st, { x: X - 2 + 1.3 * t, y: Y, h: 0, vx: 1.3, vy: 0 }); Object.assign(peds[b].st, { x: X + 2 - 1.3 * t, y: Y + 0.8, h: Math.PI, vx: -1.3, vy: 0 });
        [a, b].forEach((i, n) => { if (reacs[i].genre) vus[n].add(reacs[i].genre); });
      });
      return vus.map(v => v.has(G.REAC_EPAULE));
    };
    expect(essai(X)).toEqual([true, true]);
    expect(essai(X - 60)).toEqual([false, false]);
  });
  it('un du groupe frappé : un autre se tourne vers l\'auteur, le jovial s\'avance entre eux, paumes', () => {
    const libres = [...Array(36).keys()].filter(n => aCaractere(minds[n]) && minds[n].pers.caractere === C_ORDINAIRE && !peds[n].enf && !epingle(n) && n !== 8);
    const j = libres.find(n => nuanceDe(n) === R.N_JOVIAL)!, autres = libres.filter(n => n !== j);
    const scene = (groupe: boolean) => {
      beforeEachJeu(); reacs.forEach(R.raz); const v = autres[0];
      poser(v, X + 1, Y, Math.PI); poser(j, X + 0.5, Y + 3.5, 0);
      if (groupe) peds[v].grp = peds[j].grp = v;
      moiA(X, Y); me.st.h = 0; receivePunch(K_ME, v, 1, 1, 0, 0);
      const vus = new Set<number>(), d0 = Math.hypot(peds[j].st.x - (X + 0.45), peds[j].st.y - Y);
      duree(2.5, () => { moiA(X, Y); if (reacs[j].genre) vus.add(reacs[j].genre); });
      return { vus, gagne: d0 - Math.hypot(peds[j].st.x - (X + 0.45), peds[j].st.y - Y), ecart: Math.hypot(peds[j].st.x - X, peds[j].st.y - Y) };
    };
    const avec = scene(true), sans = scene(false);
    expect([...avec.vus]).toContain(G.REAC_PAUMES); expect(avec.gagne).toBeGreaterThan(0.6); expect(avec.ecart).toBeGreaterThan(0.7);
    expect(sans.gagne).toBeLessThan(0.2);
  });
  it('deux qui regardent le même monument : des passants y jettent un coup d\'œil', () => {
    const l = trois(), passants = [...Array(36).keys()].filter(n => aCaractere(minds[n]) && !l.includes(n)).slice(0, 12);
    const scene = (regardent: number) => {
      beforeEachJeu(); reacs.forEach(R.raz); l.slice(0, 2).forEach((i, n) => poser(i, X, Y + n)); passants.forEach((i, n) => poser(i, X + 3 + (n % 4) * 1.2, Y - 3 - Math.floor(n / 4) * 1.2));
      const vus = new Set<number>();
      duree(4, () => {
        moiA(X, Y + 12);
        l.slice(0, regardent).forEach(i => { M.goals.kind[i] = 2; M.goals.ph[i] = 1; M.goals.fx[i] = X - 20; M.goals.fy[i] = Y; M.goals.t[i] = 30; });
        passants.forEach(i => { if (reacs[i].genre === G.REAC_COUP_OEIL && Math.cos(reacs[i].vers - Math.atan2(Y - peds[i].st.y, X - 20 - peds[i].st.x)) > 0.99) vus.add(i); });
      });
      return vus.size;
    };
    expect(scene(2)).toBeGreaterThan(1); expect(scene(1)).toBe(0);
  });
});
describe('foules (T1228)', () => {
  it('le pas du jeu examine les gens proches de la foule : planté contre lui, il réagit et sa pose le dit', () => {
    let i = crowd.n0!; while (crowd.out[i] || crowd.amb!.kind[i] === 1) i++;
    const x = specX(crowd, i), y = specY(crowd, i), q = { reac: 0 } as Record<string, number>;
    PRES[0] = i; jArrive(x + 0.6, y); let vu = 0;
    duree(6, () => { me.st.x = specX(crowd, i) + 0.6; me.st.y = specY(crowd, i); ecrire(0, i, q); vu ||= q.reac; });
    PRES[0] = -1;
    expect(vu).toBeGreaterThan(0);
  });
});

// Qui est venu vers qui, et une seule séquence par approche (revue de T1227 à T1230)
/** Stick à peine poussé : ce que j'écris de ma vitesse est alors voulu. */
const STICK = 1e-6;
/** J'arrive de l'ouest à 1 m/s jusqu'en (x, y) : c'est moi qui viens. */
const jArrive = (x: number, y: number, chaque: () => void = rien) => {
  let d = 0.3; duree(0.4, () => { d = Math.max(0, d - 1 / 60); moiA(x - d, y); me.st.vx = d > 0 ? 1 : 0; H.y = d > 0 ? STICK : 0; chaque(); });
};
/** Compte les départs de chaque genre d'une réaction. */
const compteur = (genre: () => number) => { const n = new Array<number>(16).fill(0); let avant = 0; return { n, voir: () => { const g = genre(); if (g && g !== avant) n[g]++; avant = g; } }; };

describe('qui vient vers qui', () => {
  it('à l’abri, je ne suis ni empoigné ni tourné ; témoin : hors abri, le même bagarreur m’empoigne', async () => {
    const { setAbri } = await import('../src/jeu/etat'), { C_BAGARREUR } = await import('@shared/npc');
    const essai = (a: boolean) => {
      beforeEachJeu(); reacs.forEach(R.raz); const i = 0; minds[i].pers = { ...minds[i].pers, caractere: C_BAGARREUR }; poser(i, X + 1.1, Y, 0); setAbri(a);
      const c = compteur(() => reacs[i].genre); me.st.h = 0; jArrive(X, Y, c.voir);
      let cap = 0; duree(14, () => { me.st.vx = me.st.vy = 0; c.voir(); cap = Math.max(cap, Math.abs(me.st.h)); });
      setAbri(false);
      return { prises: c.n[G.REAC_EMPOIGNE], cap };
    };
    const abrite = essai(true), dehors = essai(false);
    expect(dehors.prises).toBe(1); expect(abrite.prises).toBe(0); expect(abrite.cap).toBeLessThan(0.001);
  });
  it('la voiture d’un autre joueur qui me rase fait sursauter le passant (sa vitesse est à part) ; arrêtée, rien', () => {
    const essai = (v: number) => {
      beforeEachJeu(); reacs.forEach(R.raz); poser(0, X, Y, 0); const c = M.cars[0];
      Object.assign(c.s, { x: X, y: Y + 1.6, vx: 0, vy: 0 }); Object.assign(c, { remote: true, rvx: v, rvy: 0 });
      const vus = new Set<number>(); duree(0.2, () => { moiA(X - 40, Y); Object.assign(c, { remote: true, rvx: v }); if (reacs[0].genre) vus.add(reacs[0].genre); });
      return vus.has(G.REAC_SURSAUT);
    };
    expect([essai(12), essai(0)]).toEqual([true, false]);
  });
  it('entre PNJ, les réactions des foules comptent dans le plafond', async () => {
    const { foule } = await import('../src/jeu/reactions-foule');
    const l = [...Array(36).keys()].filter(n => aCaractere(minds[n]) && !peds[n].enf && !epingle(n) && n !== 8);
    // chaque essai a ses passants : la mémoire des rencontres (PAIRE_S) de l'un laisserait l'autre muet quoi que fasse le code
    const essai = (deLaFoule: number, qui: number[]) => {
      beforeEachJeu(); reacs.forEach(R.raz); const regardent = qui.slice(0, 2), passants = qui.slice(2); regardent.forEach((i, n) => poser(i, X, Y + n)); passants.forEach((i, n) => poser(i, X + 3 + (n % 4) * 1.2, Y - 3 - Math.floor(n / 4) * 1.2));
      for (let k = 0; k < deLaFoule; k++) Object.assign(foule.reacs[k], { genre: G.REAC_COUP_OEIL, acteur: K_ME });
      let vus = 0;
      duree(4, () => { moiA(X, Y + 12); regardent.forEach(i => { M.goals.kind[i] = 2; M.goals.ph[i] = 1; M.goals.fx[i] = X - 20; M.goals.fy[i] = Y; M.goals.t[i] = 30; }); passants.forEach(i => { if (reacs[i].genre === G.REAC_COUP_OEIL) vus++; }); });
      for (let k = 0; k < deLaFoule; k++) R.raz(foule.reacs[k]);
      return vus > 0;
    };
    const moitie = l.length >> 1;
    expect(moitie).toBeGreaterThanOrEqual(10);
    expect([essai(2, l.slice(0, moitie)), essai(0, l.slice(moitie))]).toEqual([false, true]);
  });
  it('je ne bouge jamais, un passant vient à moi et s’arrête : ni recul, ni bras croisés, ni chasse, ni empoignade', () => {
    const gens = [...Array(36).keys()].filter(n => aCaractere(minds[n]));
    const durs = [G.REAC_EMPOIGNE, G.REAC_CHASSE, G.REAC_BRAS_CROISES, G.REAC_PROTESTE, G.REAC_PAUMES, G.REAC_RECUL];
    let empoigne = 0, pires = 0;
    for (const i of gens) {
      beforeEachJeu(); reacs.forEach(R.raz); poser(i, X + 3.5, Y, Math.PI);
      const vus = new Set<number>(); let x = X + 3.5;
      duree(14, () => {
        moiA(X, Y); x = Math.max(X + 1, x - 1 / 60);
        if (x > X + 1) Object.assign(peds[i].st, { x, y: Y, h: Math.PI, vx: -1, vy: 0 });
        if (reacs[i].genre) vus.add(reacs[i].genre);
      });
      if (vus.has(G.REAC_EMPOIGNE)) empoigne++;
      if (durs.some(g => vus.has(g))) pires++;
    }
    console.log('joueur immobile :', gens.length, 'essais,', empoigne, 'empoignades,', pires, 'avec geste d’humeur');
    expect([empoigne, pires]).toEqual([0, 0]);
  });
  it('un petit pas vers le bagarreur venu à moi ne fait rien ; témoin : marcher jusqu’à lui et s’arrêter, il m’empoigne', async () => {
    const { C_BAGARREUR } = await import('@shared/npc');
    const essai = (pas: number) => {
      beforeEachJeu(); reacs.forEach(R.raz); const i = 0; minds[i].pers = { ...minds[i].pers, caractere: C_BAGARREUR }; poser(i, X + 3.5, Y, Math.PI);
      const c = compteur(() => reacs[i].genre); let x = X + 3.5, d = 0;
      // il vient à moi et s’arrête à 1 m
      duree(3, () => { moiA(X, Y); x = Math.max(X + 1, x - 1 / 60); if (x > X + 1) Object.assign(peds[i].st, { x, y: Y, h: Math.PI, vx: -1, vy: 0 }); c.voir(); });
      // là, il reste
      poser(i, X + 1, Y, Math.PI);
      // mon pas vers lui, à 0,8 m/s
      duree(pas / 0.8, () => { d = Math.min(pas, d + 0.8 / 60); moiA(X + d, Y); me.st.vx = 0.8; H.y = STICK; c.voir(); });
      H.y = 0; duree(14, () => { moiA(X + d, Y); c.voir(); });
      return c.n[G.REAC_EMPOIGNE] + c.n[G.REAC_BRAS_CROISES];
    };
    const petit = essai(0.1), franc = essai(0.35);
    console.log('pas vers le bagarreur : 0,1 m', petit, '; 0,35 m', franc);
    expect(petit).toBe(0); expect(franc).toBeGreaterThan(0);
  });
  it('bousculé sans rien vouloir, aucune plainte ; témoin : la même vitesse voulue, on proteste ou montre les paumes', async () => {
    const { pasReactions } = await import('../src/jeu/reactions');
    const o = { peutMarcher: () => false, libre: () => true, pousser: rien };
    const gens = [...Array(36).keys()].filter(n => aCaractere(minds[n]) && (nuanceDe(n) === R.N_JOVIAL || nuanceDe(n) === R.N_GRINCHEUX));
    // un pas des réactions seul : la séparation des corps du vrai pas ne laisse pas deux corps se toucher
    const essai = (voulu: boolean) => {
      const n = new Array<number>(16).fill(0);
      for (const i of gens) {
        beforeEachJeu(); reacs.forEach(R.raz); poser(i, X + 1, Y, Math.PI); moiA(X, Y);
        // le temps d’oublier le stick de l’essai d’avant
        for (let k = 0; k < 40; k++) pasReactions(o);
        moiA(X + 0.6, Y); me.st.vx = 1.2; H.y = voulu ? STICK : 0; pasReactions(o); H.y = 0;
        n[reacs[i].genre]++;
      }
      return { plaintes: n[G.REAC_PAUMES] + n[G.REAC_PROTESTE] };
    };
    const subi = essai(false), voulu = essai(true);
    console.log('bousculé :', gens.length, 'essais, subi', JSON.stringify(subi), '; voulu', JSON.stringify(voulu));
    expect(subi.plaintes).toBe(0); expect(voulu.plaintes).toBeGreaterThan(gens.length / 2);
  });
  it('une approche, une séquence : contre une personne debout de la foule, 90 s sans rien refaire ; parti puis revenu, elle recommence', () => {
    const debout = (i: number) => !crowd.out[i] && crowd.amb!.kind[i] !== 1 && !crowd.assis?.[i] && nuanceDe(FOULE + i) === R.N_GRINCHEUX;
    let i = crowd.n0!; while (!debout(i)) i++;
    const x = specX(crowd, i) - 0.6, y = specY(crowd, i), q = { reac: 0 } as Record<string, number>;
    PRES[0] = i;
    const c = compteur(() => { ecrire(0, i, q); return q.reac; });
    jArrive(x, y, c.voir); duree(90, () => { moiA(x, y); c.voir(); });
    console.log('foule, 90 s : reculs', c.n[G.REAC_RECUL], 'chasses', c.n[G.REAC_CHASSE]);
    expect([c.n[G.REAC_RECUL], c.n[G.REAC_CHASSE]]).toEqual([1, 1]);
    // vraiment parti, puis revenu : une nouvelle séquence, et une seule
    duree(15, () => { moiA(x - 20, y); c.voir(); });
    const d = compteur(() => { ecrire(0, i, q); return q.reac; });
    jArrive(x, y, d.voir); duree(20, () => { moiA(x, y); d.voir(); });
    PRES[0] = -1;
    expect([d.n[G.REAC_RECUL], d.n[G.REAC_CHASSE]]).toEqual([1, 1]);
  });
});
