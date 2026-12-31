// T401 : rares bagarres spontanées entre passants, avec le vrai jeu (pas, pnj, coups, foule) ; rendu, son, réseau et interface vides.
// T401_MESURE=1 (avec --disableConsoleIntercept) : affiche les chiffres.
import { expect, vi } from 'vitest';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { makeBody, makePeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeCrepes } from '@shared/comportements/file-crepes';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import { A_HUG, A_PUNCH, chase, M_CHASE, M_FLEE, M_HOLD, M_IDLE, M_LATER, makeMinds, type Mind } from '@shared/npc';
import { gene, lancer, makeRixe, FINI, pas as pasRixe, RIXE_FIGE, RIXE_MIN, RIXE_PUBLIC, RIXE_T, RIXE_VU_MAX, RIXE_VU_MIN, scenario } from '@shared/comportements/rixe';
import { makeCrowd, specX, specY, STAGE, STAGE_FRONT } from '@shared/concert';
import { addAmbient, type AmbCrowd } from '@shared/ambiance';
import { makeGoals } from '@shared/but';
import { reserver } from '@shared/comportements/vie-zones';
import { makeProps, surfaceAt } from '@shared/world';
import { makeGrimpe } from '@shared/escalade';
import { setNowMs } from '../src/jeu/etat';
import { tranches } from './tranches';

// T1203 : 2 fichiers (`t401-1` à `t401-2.test.ts`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 2, COUPES = [12];
const T = tranches(PARTS, COUPES), { beforeEach, describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = (part: number) => T.jouer(part);

const M = vi.hoisted(() => { const v = () => {}; return { allCarStates: [], world: { props: [] }, PED_N: 42, PED_AMB: 36, PROMO_N: 6, SLOT_REMOTE: 50, SLOT_MAX: 60, DT: 1 / 60, PARK: [-190, -190], el2: () => ({ classList: { add: v, remove: v, toggle: v } }) } as Record<string, any>; });
const H = vi.hoisted(() => ({ noel: false, annonces: [] as number[][], x: 0, y: 0, dits: [] as [number, number][], net: { online: false, id: 1, roster: new Map() } as Record<string, unknown> }));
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
vi.mock('../src/decor/noel', () => ({ enNoel: () => H.noel }));
vi.mock('../src/densite', () => ({ fleeBonus: () => 0 }));
vi.mock('../src/personnages/eclaircie', () => ({ eclaircir: rien }));
vi.mock('../src/personnages/sosies', () => ({ sosieFile: () => false, sosieGroupe: () => false }));
vi.mock('../src/people', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'actDuration' ? () => 1 : 1) }));
vi.mock('../src/input', () => ({ readCarInput: () => ({}), readStick: () => ({ x: H.x, y: H.y }), releaseAll: () => { H.x = H.y = 0; }, el: rien }));
vi.mock('../src/audio', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : rien) }));
vi.mock('../src/net', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'net' ? H.net : k === 'sendRixe' ? (...a: number[]) => { H.annonces.push(a); } : rien) }));
vi.stubGlobal('requestAnimationFrame', () => 0);

const MESURE = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T401_MESURE;
const N = 36, TOUT = 42;
let horloge = 1e6, me: Ped, peds: Ped[], minds: Mind[], crowd: AmbCrowd;
const world = { props: makeProps() }, BASE = addAmbient(makeCrowd(), world.props);
Object.assign(M, { crowd: BASE, world });
const { step } = await import('../src/jeu/pas');
const { impacts, K_ME, punch, receivePunch } = await import('../src/jeu/coups');
const { hugged, onHug, PEDK, posing } = await import('../src/jeu/calins');
const { promote, rendre } = await import('../src/jeu/foule');
const { marquer } = await import('../src/jeu/emus');
const emoticones = (await import('../src/jeu/emoticones.ts?raw')).default;
const { duos } = await import('../src/jeu/plaquage');
const { temoins } = await import('../src/jeu/temoins');
const { grimpeurs, maGrimpe } = await import('../src/jeu/escalade');
const { coupDeRixe, enRixe, oublierRixe, rixe } = await import('../src/jeu/rixe');
const { net } = await import('../src/net');

/** Pas de temps de la partie (s) : 1/60 comme le jeu, plus long pour les longues mesures. */
let dt = 1 / 60;
function partie(graine = 0, pas = 1 / 60): void {
  dt = pas; horloge = 1e6 + graine * 9973; setNowMs(horloge); oublierRixe(); H.noel = false; H.annonces.length = 0; H.net.online = false;
  peds = makePeds(TOUT); me = makeBody(makeWalker(0, 40, 0)); minds = makeMinds(TOUT, 31 + graine);
  peds.forEach((p, i) => { if (i < N) minds[i].g = p.grp; });
  crowd = reserver(addAmbient(makeCrowd(), world.props));
  temoins.auteurs.clear(); temoins.peds.clear(); temoins.foule.clear();
  H.x = H.y = 0; impacts.length = duos.length = 0; hugged.clear(); posing.clear();
  const voitures: CarState[] = [makeCar(-60, -180, 0)]; M.allCarStates.length = 0; M.allCarStates.push(voitures[0]);
  const promo = new Int16Array(6).fill(-1), pedOn = new Uint8Array(TOUT);
  const refreshPedOn = () => { for (let i = 0; i < TOUT; i++) pedOn[i] = i < N || promo[i - N] >= 0 ? 1 : 0; }; refreshPedOn();
  Object.assign(M, {
    DT: pas, fx: { puff: rien }, npcTrace: {}, parked: [], cfg: DEFAULT_CAR, ai: [], AI_N: 0, avoid: [], balloons: makeBalloons(), fleetModels: [0],
    carSrc: [0], cars: voitures.map(s => ({ s, px: s.x, py: s.y, ph: s.h, touched: 0, remote: false, rvx: 0, rvy: 0, cabre: { a: 0 }, drift: { t: 0 }, patine: { on: false, k: 0, w: 0 }, tour: null, pose: { z: 0 } })),
    crowd, folk: [], honkAt: [], lap: makeLap(), meBody: me, minds, coinGot: [], coins: { show: rien }, promo, promoCalm: new Float32Array(6), pedOn, refreshPedOn, shown: (i: number) => pedOn[i] === 1,
    obstacles: [], pedCars: [], pedFlyIn: new Map(), pedGo: peds.map(() => null), peds, pedSt: peds.map(p => p.st), crowdShown: N, pedVus: N, cands: [], movers: [], crepes: makeCrepes(N), goals: makeGoals(N),
    people: { silhouette: (k: number) => k, entree: rien }, concertView: { montre: () => true, look: rien, sortir: rien, pas: () => 0 },
    spontRng: { r: 977 + graine * 7919, me: 0 }, SLOT_ME: 99, SLOT_PED: 0, specPos: Array.from({ length: crowd.n }, (_, i) => ({ x: specX(crowd, i), y: specY(crowd, i) })), TOUCH_MS: 500, walker: me.st, wPrev: { x: 0, y: 0, h: 0 },
  });
  for (const g of [maGrimpe, ...grimpeurs.g]) Object.assign(g, makeGrimpe());
  grimpeurs.haut.fill(0); grimpeurs.bloq.fill(0);
}
const un = () => { setNowMs(horloge += 1000 * dt); step(); };
const duree = (s: number, chaque: () => void = rien) => { for (let k = 0; k < s / dt; k++) { un(); chaque(); } };
function jusqua(f: () => boolean, max: number): number { for (let k = 0; k < max / dt; k++) { if (f()) return k * dt; un(); } return -1; }
const loin = (i: number, j: number) => Math.hypot(peds[i].st.x - peds[j].st.x, peds[i].st.y - peds[j].st.y);
const enCours = () => rixe().a >= 0;
const intact = () => me.stag === 0 && me.down === 0 && me.tilt === 0;

// deux passants seuls, côte à côte à 4 m, devant moi à 15 m ; les autres loin
const A = 0, B = 1;
function scene(graine = 0, x = 0, y = 40): void {
  partie(graine);
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: -150, vx: 0, vy: 0 }); p.grp = p.lead = -1; minds[i].g = -1; p.wait = 1e6; });
  Object.assign(me.st, { x: x - 15, y, h: 0 });
  Object.assign(peds[A].st, { x, y: y - 2 }); Object.assign(peds[B].st, { x, y: y + 2 });
  crowd.out.fill(1, crowd.n0);
  rixe().attente = 0;
}
/** Jusqu'au départ de la bagarre ; -1 : elle n'a pas commencé. */
const commence = (max = 3) => jusqua(enCours, max);

// un passant debout qui discute en groupe, loin du public, hors chaussée ; un promeneur en groupe à 4 m de lui, moi à 15 m
function monterPassant() {
  partie();
  const amb = crowd.amb, b = crowd.box;
  let c = crowd.n0; while (c < amb.fin && !(amb.kind[c] === 0 && amb.grp[c] >= 0 && Math.hypot(crowd.hx[c] - (b[0] + b[1]) / 2, crowd.hy[c] - (b[2] + b[3]) / 2) > 60
    && [-19, -12, -4, 0].every(d => surfaceAt(crowd.hx[c] + d, crowd.hy[c]) !== 'road'))) c++;
  expect(c).toBeLessThan(amb.fin);
  const x = crowd.hx[c], y = crowd.hy[c], g = amb.grp[c];
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: -150, vx: 0, vy: 0 }); p.grp = p.lead = -1; minds[i].g = -1; p.wait = 1e6; });
  // le promeneur marche avec un autre (groupe), à deux pas
  for (const i of [A, B]) { peds[i].grp = minds[i].g = A; }
  // l'autre mène : sans la consigne de la bagarre, il continuerait sa route et passerait entre les deux (vu en jeu)
  peds[A].lead = B; Object.assign(peds[B], { wait: 0, tx: x + 25, ty: y - 0.9 });
  Object.assign(peds[A].st, { x: x - 4, y }); Object.assign(peds[B].st, { x: x - 4, y: y - 0.9 });                        // il marche à son côté (suiveur)
  Object.assign(me.st, { x: x - 19, y, h: 0 });
  for (let k = crowd.n0; k < crowd.n; k++) if (amb.grp[k] !== g) crowd.out[k] = 1;
  for (let k = crowd.n0; k < crowd.n; k++) if (k !== c && amb.grp[k] === g) amb.kind[k] = 1;
  // qui se tient sur le chemin (on ne passe pas à travers) est écarté du décor
  for (let k = crowd.n0; k < crowd.n; k++) if (k !== c && gene(x - 4, y, x, y, specX(crowd, k), specY(crowd, k))) crowd.out[k] = 1;
  rixe().attente = 0;
  return { c, x, y };
}

describe('une bagarre spontanée (T401)', () => {
  beforeEach(() => { partie(); });

  it('ils se rejoignent face à face, un à trois coups chacun son tour, puis repartent chacun de son côté ; ni riposte, ni mémoire, ni chaîne', () => {
    const vus = new Set<number>(); let tombes = 0;
    for (let g = 0; g < 8; g++) {
      scene(g); expect(commence()).toBeGreaterThanOrEqual(0);
      const coups = rixe().coups; let donnes = 0, proche = 99, chute = false, autres = 0, attente = 0;
      let avant = [peds[A].stag + peds[A].down, peds[B].stag + peds[B].down];
      const fin = jusqua(() => {
        const n = [peds[A].stag + peds[A].down, peds[B].stag + peds[B].down];
        for (let k = 0; k < 2; k++) if (n[k] > avant[k] + 0.1) donnes++;
        avant = n; proche = Math.min(proche, loin(A, B)); chute ||= peds[A].down > 0 || peds[B].down > 0;
        for (let i = 0; i < TOUT; i++) if (i !== A && i !== B && minds[i].mode !== M_IDLE && (minds[i].to === A || minds[i].to === B)) autres++;
        for (const i of [A, B]) if (minds[i].mode === M_CHASE || minds[i].mode === M_FLEE || minds[i].mode === M_LATER) attente++;
        return !enCours();
      }, RIXE_T + 2);
      expect(fin).toBeGreaterThan(0); expect(fin).toBeLessThanOrEqual(RIXE_T + 0.1);
      expect(donnes).toBe(coups.length); vus.add(donnes); if (chute) tombes++;
      expect(chute).toBe(coups.some(c => c.k === 2));
      expect(proche).toBeGreaterThan(0.45); expect(autres).toBe(0); expect(attente).toBe(0);
      expect(intact()).toBe(true); expect(sortis()).toEqual([]);
      for (const i of [A, B]) { expect(minds[i].mode).toBe(M_IDLE); expect(minds[i].pers.souvenirs.length).toBe(0); }
      // ils se sont séparés
      expect(loin(A, B)).toBeGreaterThan(3);
      expect(rixe().attente).toBeGreaterThanOrEqual(RIXE_MIN);
    }
    expect(vus.size).toBe(3); expect(tombes).toBeGreaterThan(0);
  });

  it('pas celles-là : ami, calmé, en groupe, vendeur, file du camion, câliné, Noël, chaussée, près du public, derrière moi, trop près, trop loin', () => {
    const essai = (f: () => void, x = 0, y = 40) => { scene(0, x, y); f(); return commence() >= 0; };
    expect(essai(rien)).toBe(true);
    expect(essai(() => { minds[A].fr = 60; minds[A].fl = K_ME; })).toBe(false);
    expect(essai(() => { minds[A].calm = true; })).toBe(false);
    expect(essai(() => { peds[A].grp = peds[B].grp = A; peds[B].lead = A; })).toBe(false);
    expect(essai(() => { Object.assign(peds[8].st, peds[A].st); Object.assign(peds[A].st, { x: -100, y: -150 }); })).toBe(false);
    expect(essai(() => { (M.crepes as ReturnType<typeof makeCrepes>).line.push(A); })).toBe(false);
    expect(essai(() => { peds[A].lull = 30; })).toBe(false);
    expect(essai(() => { H.noel = true; })).toBe(false);
    // chaussée
    let rx = 0, ry = 0; chercher: for (rx = -120; rx <= 120; rx++) for (ry = -150; ry <= 150; ry++) if (surfaceAt(rx, ry - 2) === 'road' && surfaceAt(rx, ry + 2) === 'road') break chercher;
    expect(rx).toBeLessThanOrEqual(120); expect(essai(rien, rx, ry)).toBe(false);
    // à 8 m du public
    const b = crowd.box, py = (b[2] + b[3]) / 2;
    expect(essai(rien, b[0] - 8, py)).toBe(false); expect(RIXE_PUBLIC).toBeGreaterThan(10);
    expect(essai(() => { me.st.h = Math.PI; })).toBe(false);
    expect(essai(() => { me.st.x = -(RIXE_VU_MIN - 1); })).toBe(false);
    expect(essai(() => { me.st.x = -(RIXE_VU_MAX + 1); })).toBe(false);
    expect(STAGE.x + STAGE_FRONT).toBeDefined();
  });

  it('jamais deux à la fois : une seconde paire bien placée ne commence rien', () => {
    scene(); Object.assign(peds[2].st, { x: 6, y: 38 }); Object.assign(peds[21].st, { x: 6, y: 42 }); expect(commence()).toBeGreaterThanOrEqual(0);
    jusqua(() => { rixe().attente = 0; return minds.filter(m => m.mode === M_HOLD && m.act === A_PUNCH).length > 2; }, 3);
    expect(minds.filter(m => m.mode === M_HOLD && m.act === A_PUNCH).length).toBe(2);
  });

  it('interrompue : mon coup de poing la termine et le passant réagit comme à tout coup ; un câlin, une voiture, Noël aussi', () => {
    scene(); commence(); expect(jusqua(() => impacts.length > 0, 10)).toBeGreaterThanOrEqual(0);
    const [a, b] = [rixe().a, rixe().b];
    receivePunch(K_ME, a, 1, 1, 0, 0);
    expect(enCours()).toBe(false); expect(coupDeRixe(a, b)).toBe(false); expect(minds[b].mode).toBe(M_IDLE);
    // le geste en l'air ne porte plus
    const s = peds[b].stag; duree(1); expect(peds[b].stag).toBeLessThanOrEqual(s); expect(intact() || me.stag > 0).toBe(true);
    for (const coupe of [() => { peds[A].lull = 5; }, () => { peds[B].down = 2; peds[B].tilt = 1.5; }, () => { H.noel = true; }, () => chase(minds[A], A_HUG, 5)]) {
      scene(); commence(); duree(0.5); coupe(); un(); expect(enCours()).toBe(false);
      expect(minds.filter(m => m.mode === M_HOLD && m.act === A_PUNCH).length).toBe(0);
    }
    void punch;
  });

  it('en ligne : annoncée une fois avec sa graine ; un autre téléphone qui la reçoit joue les mêmes coups avec les mêmes promeneurs', () => {
    const joue = () => { const r: string[] = []; let n = 0; jusqua(() => { if (rixe().n > n) { const c = rixe().coups[n++]; r.push(`${c.par}${c.pied}${c.c}${c.k}`); } return !enCours(); }, RIXE_T + 2); return r; };
    scene(); H.net.online = true; commence();
    expect(H.annonces.length).toBe(1);
    const [i, j, s, x, y, u, v] = H.annonces[0], chez = joue();
    expect(chez.length).toBe(scenario(s).length);
    // l'autre téléphone : ses promeneurs sont ailleurs, à quelques mètres
    scene(3); H.net.online = true; rixe().attente = 200; Object.assign(peds[i].st, { x: x + 2, y: y - 1 }); Object.assign(peds[j].st, { x: u - 1, y: v + 2 });
    net.onRixe(7, i, j, s, x, y, u, v); expect([rixe().a, rixe().b]).toEqual([i, j]);
    expect(joue()).toEqual(chez); expect(H.annonces.length).toBe(0);
    // chez qui l'un des deux est pris ailleurs : rien, et pas de bagarre à lui avant deux minutes
    scene(); minds[j].fr = 60; rixe().attente = 1; net.onRixe(7, i, j, s, x, y, u, v); expect(enCours()).toBe(false); expect(rixe().attente).toBeGreaterThanOrEqual(RIXE_MIN);
  });

  it('avec un passant de la foule : il en sort seul, ses compagnons et le reste de la foule restent, puis il rentre ; la même chez un autre téléphone', () => {
    const { c } = monterPassant(); H.net.online = true;
    expect(commence()).toBeGreaterThanOrEqual(0);
    const p = rixe().b; expect(p).toBeGreaterThanOrEqual(N); expect(rixe().a).toBe(A);
    const dAmbiance = () => [...M.promo as Int16Array].filter(i => i >= crowd.n0);       // un câlin spontané avec un spectateur peut en sortir d'autres
    expect(dAmbiance()).toEqual([c]);
    const annonce = H.annonces[0]; expect(annonce[1]).toBe(1000 + c);
    let autres = 0, sortisMax = 0, coups = 0;
    const prevus = rixe().coups.length, depart = { x: peds[B].st.x, y: peds[B].st.y }; let suite = 0;
    expect(jusqua(() => { for (let i = 0; i < TOUT; i++) if (i !== A && i !== p && minds[i].mode !== M_IDLE && (minds[i].to === A || minds[i].to === p)) autres++; sortisMax = Math.max(sortisMax, dAmbiance().length); coups = Math.max(coups, rixe().n);
      if (enCours()) suite = Math.max(suite, Math.hypot(peds[B].st.x - depart.x, peds[B].st.y - depart.y)); return !enCours(); }, RIXE_T + 2)).toBeGreaterThan(0);
    // tous les coups partent, et le compagnon s'arrête le temps de la bagarre
    expect(coups).toBe(prevus); expect(suite).toBeLessThan(0.6);
    expect(autres).toBe(0); expect(sortisMax).toBe(1); expect(minds[B].mode).toBe(M_IDLE);
    expect(minds[p].pers.souvenirs.length).toBe(0); expect(minds[A].pers.souvenirs.length).toBe(0);
    // il rentre dans la foule, à sa place
    expect(jusqua(() => (M.promo as Int16Array).indexOf(c) < 0, 40)).toBeGreaterThanOrEqual(0); expect(crowd.out[c]).toBe(0);
    // un passant qui vient de faire un câlin sorti de la foule, puis rentré : pas de bagarre pour lui pendant 20 s
    const m = monterPassant(), q = promote(m.c) as number; onHug(PEDK(q), PEDK(20)); rendre(q - N); crowd.out[m.c] = 0;
    minds[21].mode = M_IDLE; H.net.online = false; expect(commence()).toBe(-1);
    horloge += 21_000; setNowMs(horloge); rixe().attente = 0; expect(commence()).toBeGreaterThanOrEqual(0);
    H.net.online = true;
    // l'autre téléphone
    monterPassant(); rixe().attente = 200; net.onRixe(7, ...(annonce as [number, number, number, number, number, number, number]));
    expect(rixe().a).toBe(A); expect((M.promo as Int16Array)[rixe().b - N]).toBe(c);
  });

  // T422 : une autre graine, les mêmes exclusions, et ce qui n'était pas vu
  it('file du camion : la case de la file n\'existe que pour les promeneurs (la suivante est la mienne) ; une place de réserve se bagarre jusqu\'au bout', () => {
    for (const deja of [0, 2]) {
      const { c } = monterPassant(); const promo = M.promo as Int16Array;
      for (let k = 0; k < deja; k++) { promo[k] = k; M.pedOn[N + k] = 1; }
      // j'attends ma crêpe : ma case est la première après les promeneurs
      M.crepes.arr[N] = M.crepes.clock;
      expect(commence()).toBeGreaterThanOrEqual(0); const b = rixe().b; expect(b).toBe(N + deja); expect(promo[b - N]).toBe(c);
      const prevus = rixe().coups.length; let coups = 0;
      expect(jusqua(() => { coups = Math.max(coups, rixe().n); return !enCours(); }, RIXE_T + 2)).toBeGreaterThan(0);
      expect(coups).toBe(prevus);
    }
  });

  it('une crêpe en main, ou un meneur dans la file : pas eux', () => {
    scene(); expect(commence()).toBeGreaterThanOrEqual(0);
    scene(); M.crepes.hold[B] = 30; expect(commence()).toBe(-1);
    scene(); peds[B].lead = 21; M.crepes.line.push(21); expect(commence()).toBe(-1);
  });

  it('quelqu\'un entre eux : ils ne commencent pas ; moi qui m\'interpose, à l\'approche ou face à face, je ne suis pas poussé et chacun repart sans colère', () => {
    scene(); Object.assign(peds[21].st, { x: 0, y: 40 }); minds[21].cd = 99; expect(commence()).toBe(-1);
    for (const phase of [0, 1]) {
      scene(); expect(commence()).toBeGreaterThanOrEqual(0); expect(jusqua(() => rixe().ph === phase, 10)).toBeGreaterThanOrEqual(0);
      const x = (peds[A].st.x + peds[B].st.x) / 2, y = (peds[A].st.y + peds[B].st.y) / 2; Object.assign(me.st, { x, y });
      let pousse = 0, coups = rixe().n;
      duree(0.1); expect(enCours()).toBe(false);
      duree(6, () => { pousse = Math.max(pousse, Math.hypot(me.st.x - x, me.st.y - y)); });
      expect(pousse).toBeLessThan(1); expect(coups).toBe(0); expect(intact()).toBe(true);
      for (const i of [A, B]) { expect(minds[i].mode).toBe(M_IDLE); expect(minds[i].pers.souvenirs.length).toBe(0); }
    }
  });

  it('retenus sans se rapprocher : abandon en 2 à 3 s, à l\'approche comme entre deux coups', () => {
    for (const d of [5, 1.6]) {
      const x = makeRixe(1); lancer(x, A, B, 3); const a = { x: 0, y: 0, libre: true }, b = { x: d, y: 0, libre: true };
      if (d < 5) { x.ph = 2; x.t = 9; }
      let t = 0; while (pasRixe(x, a, b, 1 / 60) !== FINI) t += 1 / 60;
      expect(t).toBeGreaterThan(2); expect(t).toBeLessThan(3); expect(RIXE_FIGE).toBeLessThan(3);
    }
  });

  it('en ligne : occupé chez moi (poursuite, attente, but, pris dans un groupe), il n\'est pas enrôlé', () => {
    const annonce = () => { net.onRixe(7, A, B, 9, peds[A].st.x, peds[A].st.y, peds[B].st.x, peds[B].st.y); return enCours(); };
    scene(); expect(annonce()).toBe(true);
    for (const occuper of [() => { minds[B].mode = M_CHASE; }, () => { minds[B].pours = 5; }, () => { M.goals.kind[B] = 1; }, () => { peds[B].lead = 5; M.goals.kind[5] = 1; }, () => { minds[B].bg = 1 as never; }]) {
      scene(); occuper(); expect(annonce()).toBe(false);
    }
  });

  it('pas après un câlin ni une bulle : 20 s à attendre, pour les promeneurs, les passants de la foule et l\'annonce d\'un autre téléphone', () => {
    const attendre = (s: number) => { horloge += s * 1000; setNowMs(horloge); rixe().attente = 0; };
    for (const qui of [A, B]) {
      scene(); onHug(PEDK(qui), PEDK(5));
      // le câlin passé (engourdissement, délai entre deux gestes), sans la règle elle commencerait
      for (const i of [A, B, 5]) { peds[i].lull = 0; minds[i].mode = M_IDLE; minds[i].cd = 0; }
      attendre(10); expect(commence()).toBe(-1);
      net.onRixe(7, A, B, 9, peds[A].st.x, peds[A].st.y, peds[B].st.x, peds[B].st.y); expect(enCours()).toBe(false);
      attendre(12); expect(commence()).toBeGreaterThanOrEqual(0);
    }
    scene(); marquer(B); attendre(10); expect(commence()).toBe(-1);
    // la bulle est bien notée par celui qui les affiche (emoticones.ts, remplacé ici par un vide)
    expect(emoticones).toMatch(/npcEmo\.set\(key, nowMs\);[^\n]*marquer\(i\)/);
  });

  it('rare : rien avant 2 minutes, jamais deux en 2 minutes, jamais sur moi (T401_MESURE=1 : 120 minutes et la fréquence, une toutes les 5 à 8 minutes)', () => {
    // je me promène (1,4 m/s, regard devant moi) par un tour de la place : milieu, fontaines, côté concert, sud ; je m'arrête 40 s à chaque étape
    const tour = [[0, 40], [-25, 75], [20, 85], [35, 30], [45, -40], [10, -80], [-30, -60], [-40, 5]];
    let total = 0, vides = 0, minutes = 0, premier = 1e9, ecart = 1e9, long = 0; const parGraine: number[] = [];
    // dans la suite, deux parties de 12 minutes ; la mesure longue, quatre de 30
    const graines = MESURE ? 8 : 2, duree = MESURE ? 30 : 12; let entre = 1e9;
    for (let g = 0; g < graines; g++) {
      partie(g, 1 / 15);
      const T = duree * 60; let n = 0, donnes = 0, etape = 0, halte = 0, depuis = -1, fini = -1e9, engages: number[] = [];
      for (let k = 0; k < T / dt; k++) {
        const t = k * dt, but_ = tour[(etape + g) % tour.length], ex = but_[0] - me.st.x, ey = but_[1] - me.st.y, d = Math.hypot(ex, ey);
        if (d > 0.5) { me.st.x += ex / d * 1.4 * dt; me.st.y += ey / d * 1.4 * dt; me.st.h = Math.atan2(ey, ex); }
        else if ((halte += dt) > 40) { halte = 0; etape++; }
        me.st.vx = me.st.vy = 0;
        const avant = enCours(); un();
        if (!avant && enCours()) {
          depuis = t; engages = [rixe().a, rixe().b];
          premier = Math.min(premier, t); ecart = Math.min(ecart, t - fini); if (fini > 0) entre = Math.min(entre, t - fini);
          for (const i of engages) expect(i).toBeGreaterThanOrEqual(0);
        }
        if (avant && enCours()) donnes = rixe().n;
        if (avant && !enCours()) { long = Math.max(long, t - depuis); fini = t; if (donnes > 0) n++; else vides++; donnes = 0; }
        for (const m of impacts) if (m.joue) { expect(m.from).not.toBe(K_ME); expect(m.to).not.toBe(K_ME); expect(enRixe(m.from) && enRixe(m.to)).toBe(true); }
        expect(minds.filter(m => m.mode === M_HOLD && m.act === A_PUNCH && m.t > 0.5).length).toBeLessThanOrEqual(2);
      }
      parGraine.push(n); total += n; minutes += T / 60;
    }
    if (MESURE) console.log(`T401 : ${total} bagarres avec au moins un coup (et ${vides} sans) en ${minutes} min (${parGraine.join(', ')} par graine de ${duree} min), une toutes les ${(minutes / total).toFixed(1)} min ; première à ${premier.toFixed(0)} s, écart minimal ${entre.toFixed(0)} s, la plus longue ${long.toFixed(1)} s`);
    if (MESURE) { expect(minutes).toBeGreaterThanOrEqual(60); expect(minutes / total).toBeGreaterThan(5); expect(minutes / total).toBeLessThan(8); }
    // partie courte : assez pour en voir plusieurs, dont deux d'affilée, sans qu'elles se suivent de près
    expect(total).toBeGreaterThanOrEqual(3); expect(minutes / total).toBeGreaterThan(4); expect(entre).toBeLessThan(1e9); expect(entre).toBeGreaterThanOrEqual(RIXE_MIN);
    expect(premier).toBeGreaterThanOrEqual(RIXE_MIN); expect(ecart).toBeGreaterThanOrEqual(RIXE_MIN); expect(long).toBeLessThanOrEqual(RIXE_T + 0.1);
  }, 900_000);
});
const sortis = () => [...M.promo as Int16Array].filter(i => i >= 0 && i < (M.crowd as AmbCrowd).n && i >= 150);
