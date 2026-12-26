import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { makeBody, makePeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeCrepes } from '@shared/comportements/file-crepes';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import { makeMinds, type Mind } from '@shared/npc';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient, type AmbCrowd, type Grille } from '@shared/ambiance';
import { makeGoals } from '@shared/but';
import { garer, installer, peupler, reserver, retirer } from '@shared/comportements/vie-zones';
import { flane } from '@shared/comportements/flaner';
import { ABORD_U, BUDGET } from '@shared/comportements/allee';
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
let sim: typeof paquets[number]['p']['sim'], cat: (typeof ZONES)[number], oeil = { x: 0, y: 0 }, camera: THREE.PerspectiveCamera;
let horloge = 1e6, me: Ped, peds: Ped[], minds: Mind[], crowd: AmbCrowd, grille: Grille;
const world = { props: makeProps() }, BASE = addAmbient(makeCrowd(), world.props);
// foule.ts lit l'emprise de la foule et le mobilier à son chargement
Object.assign(M, { crowd: BASE, world });
const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true });
const paquets = await Promise.all(['tuileries', 'royale'].map(async nom => {
  const z = ZONES.find(q => q.nom === nom)!;
  return { z, p: lirePaquet(await decompresser(deBase64(textes[`../public/zones/${nomPaquet(z)}`])), z) };
}));
const { step } = await import('../src/jeu/pas');
const { impacts } = await import('../src/jeu/coups');
const { hugged, posing } = await import('../src/jeu/calins');
const { duos } = await import('../src/jeu/plaquage');
const { setNearPlayer } = await import('../src/jeu/etat');
const { grimpeurs, maGrimpe } = await import('../src/jeu/escalade');
const { temoins } = await import('../src/jeu/temoins');
/** La zone `nom` ouverte, ses passants posés ; comme en jeu, seuls les 75 plus proches du spectateur sont là. */
function installerZone(nom: 'tuileries' | 'royale'): void {
  peds = makePeds(TOUT); me = makeBody(makeWalker(-60, -100, 0)); minds = makeMinds(TOUT);
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: -150, vx: 0, vy: 0 }); p.grp = p.lead = -1; p.wait = 1e6; });
  crowd = reserver(asseoirPlace(addAmbient(makeCrowd(), world.props)));
  const { z, p } = paquets.find(q => q.z.nom === nom)!;
  cat = z; sim = structuredClone(p.sim);
  const assisZone = asseoir(sim, p.vie, p.inst);
  garer(sim, p.vie, cat);
  const peuple = peupler(sim, p.vie, cat);
  peuple.assis = assisZone; grille = peuple.grille;
  installer(crowd, peuple);
  // le spectateur, là où il y a le plus de sièges à portée
  const autour = (o: { x: number; y: number }) => assisZone.filter(s => Math.hypot(s.x - o.x, s.y - o.y) < 40).length;
  const o = assisZone.reduce((a, b) => autour(b) > autour(a) ? b : a);
  oeil = { x: o.x, y: o.y };
  const loin = peuple.liste.map((_, k) => [Math.hypot(crowd.hx[crowd.amb.fin + k] - o.x, crowd.hy[crowd.amb.fin + k] - o.y), k]).sort((a, b) => a[0] - b[0]);
  for (const [, k] of loin.slice(0, 75)) crowd.out[crowd.amb.fin + k] = 0;
  ouvrirZone(sim, cat.porte);
  // la foule de la place est loin : écartée, elle ne coûte rien
  crowd.out.fill(1, 0, crowd.amb.fin);
  camera = new THREE.PerspectiveCamera(); camera.position.set(oeil.x, 2, -oeil.y);
  temoins.auteurs.clear(); temoins.peds.clear(); temoins.foule.clear();
  M.DT = 1 / 60; H.x = H.y = 0; H.dits.length = 0; H.leves.length = 0; V.mode = 'foot'; V.driving = -1; impacts.length = duos.length = 0; hugged.clear(); posing.clear();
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
  // le joueur à l'écart : ni sur un siège ni sur une allée
  moiA(oeil.x + 40, oeil.y + 40);
}
afterEach(() => fermerZone(cat.nom, cat.porte));
const moiA = (x: number, y: number) => { Object.assign(me.st, { x, y, vx: 0, vy: 0 }); me.sur = me.fly.alt = 0; };
const sortis = () => [...M.promo as Int16Array].filter(i => i >= 0);
const un = () => { setNowMs(horloge += 1000 * M.DT); step(); };
const assisZone = () => crowd.sieges!.filter(s => crowd.assis!.includes(s)).length;
const enRoute = () => [...retours(crowd)].filter(([, r]) => r.flaneur && r.etat > 0);
/** Attend qu'un passant se mette en route vers un siège. */
function venue() {
  M.DT = 1 / 15;
  for (let t = 0; t < 15 * 600; t++) { un(); const v = enRoute()[0]; if (v && sortis().includes(v[0])) return { i: v[0], r: v[1], p: N + (M.promo as Int16Array).indexOf(v[0]) }; }
  throw new Error('personne ne vient s\'asseoir');
}
const rasseoirJeu = await import('../src/jeu/rasseoir');

/** `minutes` de zone à 1/8 s : départs, arrivées (des passants jamais assis comptés à part), assis relevés chaque seconde. */
function journee(minutes: number) {
  M.DT = 1 / 8;
  const n = crowd.sieges!.length, qui = () => crowd.sieges!.map(s => crowd.assis!.indexOf(s));
  const anciens = new Set(qui()), levesA = new Map<number, number>();
  let avant = qui(), passants = 0, revenus = 0, departs = 0, mini = n, maxi = 0, somme = 0, repos = Infinity;
  for (let t = 1; t <= 480 * minutes; t++) {
    un();
    if (t % 8) continue;
    const la = qui();
    la.forEach((i, k) => {
      if (i === avant[k]) return;
      if (avant[k] >= 0) { departs++; levesA.set(avant[k], t / 8); }
      if (i < 0) return;
      if (anciens.has(i)) { revenus++; if (levesA.has(i)) repos = Math.min(repos, t / 8 - levesA.get(i)!); } else passants++;
      anciens.add(i);
    });
    avant = la;
    const a = assisZone(); mini = Math.min(mini, a); maxi = Math.max(maxi, a); somme += a;
  }
  return { n, passants, revenus, departs, mini, maxi, moyenne: +(somme / (60 * minutes)).toFixed(1), parMin: +((passants + revenus) / minutes).toFixed(2), repos };
}

describe('T412 : des passants viennent s\'asseoir, des assis repartent', () => {
  const MIN = 5;
  it.each([['tuileries', 0.9, 3, 6], ['royale', 0.3, 1.5, 3]] as const)(`%s : surtout des passants, à un rythme calme, sans se vider ni se remplir`, (nom, lent, vite, marge) => {
    installerZone(nom);
    const n0 = assisZone(), j = journee(MIN);
    console.log('T412', nom, JSON.stringify(j));
    expect(j.passants + j.revenus).toBeGreaterThanOrEqual(lent * MIN);
    expect(j.parMin).toBeLessThanOrEqual(vite);
    expect(j.passants, 'surtout des passants').toBeGreaterThanOrEqual(0.8 * (j.passants + j.revenus));
    expect(j.repos, 'qui se lève flâne un bon moment').toBeGreaterThanOrEqual(1200);
    expect(j.departs).toBeGreaterThanOrEqual(lent * MIN);
    expect(j.maxi).toBeLessThanOrEqual(n0);
    expect(j.mini).toBeGreaterThanOrEqual(n0 - marge);
  }, 600_000);

  it.each(['tuileries', 'royale'] as const)('%s : il marche jusqu\'au siège par le sol des passants, sans rien traverser, puis s\'assied', nom => {
    installerZone(nom);
    const libre = (x: number, y: number) => !grille.ko[Math.floor((y - grille.y0) / grille.cell) * grille.kw + Math.floor((x - grille.x0) / grille.cell)];
    // à 20 cm près : il rase les coins de la grille
    const pres = (x: number, y: number) => [-0.2, 0.2].some(a => [-0.2, 0.2].some(b => libre(x + a, y + b)));
    // qui renonce (quelqu'un devant le siège) redevient un passant : on suit les venues jusqu'à la première qui s'assied
    let i = -1, s = crowd.sieges![0], depart = { x: 0, y: 0 }, decor = 9, dehorsSol = 0, saut = 0, assise = 0;
    for (let essai = 0; essai < 8 && !(i >= 0 && crowd.assis![i]); essai++) {
      const v = venue(), p = v.p;
      let av: { x: number; y: number } | null = null;
      i = v.i; s = v.r.siege; depart = { x: peds[p].st.x, y: peds[p].st.y }; assise = 0;
      for (let t = 0; t < 60 * 200 && !crowd.assis![i]; t++) {
        un();
        const r = retours(crowd).get(i);
        if (!r || !sortis().includes(i)) { if (crowd.assis![i] || !r) break; continue; }
        s = r.siege;
        const st = peds[p].st;
        for (const o of STATICS) if (o.tag !== 'zone-assis') decor = Math.min(decor, staticGap(o, st.x, st.y));
        // au-delà des abords du siège, et une fois sur l'allée, il reste là où marchent les passants
        if (Math.hypot(st.x - s.sx, st.y - s.sy) > 2 && Math.hypot(st.x - depart.x, st.y - depart.y) > 1 && !pres(st.x, st.y)) dehorsSol++;
        if (r.etat === 2) {
          M.DT = 1 / 60; assise++;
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
    expect(decor, 'ni chaise, ni banc, ni voiture traversés').toBeGreaterThan(0.2);
    expect(dehorsSol, 'ni chaussée ni pelouse').toBe(0);
    expect([crowd.amb.kind[i], crowd.hx[i], crowd.hy[i], crowd.out[i]]).toEqual([0, expect.closeTo(s.x, 4), expect.closeTo(s.y, 4), 0]);
    expect(sortis(), 'réserve rendue').not.toContain(i);
  }, 600_000);

  it.each(['tuileries', 'royale'] as const)('%s : qui se lève repart en promenade ; un assis sans place pour se lever n\'arrête pas les autres', nom => {
    installerZone(nom);
    M.DT = 1 / 15;
    un();
    const f = flane(crowd)!, la = crowd.sieges!.filter(s => crowd.assis!.includes(s) && Math.hypot(s.x - oeil.x, s.y - oeil.y) < 40);
    const [coince, autre] = la, i = crowd.assis!.indexOf(autre), j = crowd.assis!.indexOf(coince);
    // le premier est enfermé : un solide couvre toutes ses places pour se lever
    const mur = { kind: 'circle' as const, x: coince.x, y: coince.y, r: 3.2, tag: 'essai' };
    STATICS.push(mur);
    try {
      expect(Math.hypot(autre.x - coince.x, autre.y - coince.y), 'l\'autre est hors du mur').toBeGreaterThan(4);
      for (const s of crowd.sieges!) f.fin.set(s, 1e9);
      f.fin.set(coince, 0); f.fin.set(autre, 0); f.depart = 0;
      for (let t = 0; t < 15 * 20 && crowd.assis![i]; t++) un();
      expect(crowd.assis![i], 'l\'autre s\'est levé').toBeUndefined();
      expect(crowd.assis![j], 'l\'enfermé reste assis').toBe(coince);
    } finally { STATICS.splice(STATICS.indexOf(mur), 1); }
    // levé puis rendu à la foule, il marche
    for (let t = 0; t < 15 * 120 && !(crowd.amb.kind[i] === 1 && !sortis().includes(i)); t++) un();
    expect(crowd.amb.kind[i], 'il repart').toBe(1);
    let x = specX(crowd, i), y = specY(crowd, i), chemin = 0;
    for (let t = 0; t < 15 * 8; t++) { un(); const nx = specX(crowd, i), ny = specY(crowd, i); chemin += Math.hypot(nx - x, ny - y); x = nx; y = ny; }
    expect(chemin, 'il marche').toBeGreaterThan(2);
    expect(retours(crowd).has(i), 'il ne reviendra pas à son siège').toBe(false);
  }, 600_000);

  /** Avance jusqu'à ce qu'une recherche soit à la phase demandée. */
  function recherche(phase: 'champ' | 'chemin') {
    M.DT = 1 / 8;
    for (let t = 0; t < 8 * 120; t++) { un(); const f = flane(crowd)!; if (f.rech?.phase === phase) return { f, r: f.rech }; }
    throw new Error(`aucune recherche en phase ${phase}`);
  }
  it.each(['tuileries', 'royale'] as const)('%s : une recherche se fait en tranches, jamais plus de BUDGET cases par pas', nom => {
    installerZone(nom);
    const { f, r } = recherche('champ');
    let pas = 1, plus = f.lu, total = f.lu;
    while (f.rech === r) { un(); pas++; plus = Math.max(plus, f.lu); total += f.lu; }
    expect(plus).toBeLessThanOrEqual(BUDGET + ABORD_U);
    expect(total, 'un vrai parcours').toBeGreaterThan(5 * BUDGET);
    expect(pas).toBeGreaterThan(5);
  }, 600_000);

  it('interrompue en cours de recherche : siège pris, passant emmené, zone fermée ; rien ne reste tenu', () => {
    installerZone('tuileries');
    let { f, r } = recherche('champ');
    crowd.assis![crowd.amb.fin] = r.siege;
    un();
    expect(f.rech?.siege, 'siège pris').not.toBe(r.siege);
    crowd.assis![crowd.amb.fin] = undefined;
    ({ f, r } = recherche('chemin'));
    crowd.out[r.i] = 1;
    un();
    expect(f.rech, 'passant emmené').not.toBe(r);
    expect(retours(crowd).has(r.i)).toBe(false);
    ({ f, r } = recherche('champ'));
    retirer(crowd);
    for (let t = 0; t < 8 * 5; t++) un();
    expect(flane(crowd)).toBeNull();
    expect(retours(crowd).size).toBe(0);
  }, 600_000);

  it('siège pris en route par le joueur : un autre, ou il renonce ; jamais sur le joueur', () => {
    installerZone('tuileries');
    const { i, r } = venue(), s = r.siege;
    moiA(s.sx, s.sy);
    for (let t = 0; t < 15 * 160 && retours(crowd).has(i); t++) { un(); expect(crowd.assis![i]).not.toBe(s); }
    expect(retours(crowd).has(i), 'il a renoncé').toBe(false);
  }, 600_000);

  it('renversé en route : il tombe, sa place n\'est plus tenue, il repart de là où il est', () => {
    installerZone('tuileries');
    const { i, r, p } = venue(), s = r.siege;
    for (let t = 0; t < 15 * 6; t++) un();
    knockPed(peds[p], 3, 0);
    un(); un();
    expect(retours(crowd).has(i)).toBe(false);
    expect(sortis(), 'à terre').toContain(i);
    expect(Math.hypot(crowd.hx[i] - peds[p].st.x, crowd.hy[i] - peds[p].st.y), 'pas de retour en ligne droite à son point de départ').toBeLessThan(1);
    for (let t = 0; t < 15 * 30 && sortis().includes(i); t++) un();
    expect(sortis(), 'réserve rendue').not.toContain(i);
    expect(crowd.assis![i]).toBeUndefined();
    // la place libre est reprise par quelqu'un
    let t = 0;
    while (!crowd.assis!.includes(s) && ![...retours(crowd).values()].some(q => q.siege === s) && t++ < 15 * 600) un();
    expect(t).toBeLessThan(15 * 600);
    for (let k = 0; k < 15 * 3; k++) un();
    expect(crowd.amb.kind[i], 'il repart à pied').toBe(1);
  }, 600_000);

  it('zone fermée en route : rien ne reste tenu ni dessiné assis', () => {
    installerZone('tuileries');
    const { p } = venue();
    retirer(crowd);
    expect(retours(crowd).size).toBe(0);
    for (let t = 0; t < 15 * 3; t++) un();
    expect(crowd.sieges).toBeUndefined();
    expect(retours(crowd).size).toBe(0);
    expect(rasseoirJeu.seRassied(p)).toBe(false);
  }, 600_000);
});
