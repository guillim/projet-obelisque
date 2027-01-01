// T1293 : de la montée à la sortie par le vrai chemin (jeu/pas.ts, jeu/escalade.ts, puis le jeu de l'Arc, comme jeu/actions) :
// ce que le franchissement d'obstacles garde pendant que l'Arc tient le joueur ne doit pas le reprendre une fois libre.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { makeBody, makePeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeCrepes } from '@shared/comportements/file-crepes';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import { donnerCaracteres, makeMinds } from '@shared/npc';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient } from '@shared/ambiance';
import { makeGoals } from '@shared/but';
import { reserver } from '@shared/comportements/vie-zones';
import { makeProps } from '@shared/world';
import { makeGrimpe } from '@shared/escalade';
import { ARC, ESCALIER, REPLATS, SAC } from '@shared/arc';
import { bon, pied } from './arc-robot';
import { paquetArc } from './arc-place';
import { ouvrirZone } from '@shared/world';
import { ZONES } from '@shared/zones';

const h = await vi.hoisted(async () => {
  const pages = new Map<string, any>(), ecoute: Record<string, (() => void)[]> = {}, classes = new Set<string>(), garde = new Map<string, string>();
  const element = (): any => {
    const oreilles: Record<string, ((e: unknown) => void)[]> = {}, fils = new Map<string, any>(), cl = new Set<string>();
    return { id: '', style: { display: '', setProperty() {} }, innerHTML: '', textContent: '', classList: { add: (c: string) => cl.add(c), remove: (c: string) => cl.delete(c), toggle: (c: string, v: boolean) => (v ? cl.add(c) : cl.delete(c)), contains: (c: string) => cl.has(c) }, setAttribute() {}, append() {},
      addEventListener(n: string, f: (e: unknown) => void) { (oreilles[n] ??= []).push(f); }, appuyer() { for (const f of oreilles.pointerdown ?? []) f({ preventDefault() {} }); },
      querySelector(s: string) { if (s.startsWith('#') && !this.innerHTML.includes(s.slice(1))) return null; if (!fils.has(s)) fils.set(s, element()); return fils.get(s); } };
  };
  const g = globalThis as any, look = element();
  g.document = { createElement: () => element(), head: { append() {} }, body: { append(e: any) { pages.set(e.id, e); }, classList: { toggle: (c: string, v: boolean) => (v ? classes.add(c) : classes.delete(c)) } }, getElementById: (i: string) => (i === 'lookzone' ? look : pages.get(i) ?? null), addEventListener(n: string, f: () => void) { (ecoute[n] ??= []).push(f); }, hidden: false };
  g.addEventListener = () => {}; g.innerHeight = 390; g.innerWidth = 844;
  g.localStorage = { getItem: (k: string) => garde.get(k) ?? null, setItem: (k: string, v: string) => { garde.set(k, v); } };
  return { pages, ecoute, classes, garde, look, fade: element(), stick: { x: 0, y: 0 }, jeu: { verrou: false, abri: false, saut: false, mode: 'foot', police: false, cap: 0, sons: true }, monde: {} as any };
});
const M = vi.hoisted(() => { const v = () => {}; return { allCarStates: [], world: { props: [] }, PED_N: 42, PED_AMB: 36, PROMO_N: 6, SLOT_REMOTE: 50, SLOT_MAX: 60, DT: 1 / 60, PARK: [-190, -190], el2: () => ({ classList: { add: v, remove: v, toggle: v } }) } as Record<string, any>; });
const H = vi.hoisted(() => ({ vue: null as any, auto: false, x: 0, y: 0, dits: [] as [number, number][], remotes: [] as Record<string, number>[], net: { online: false, id: 1, roster: new Map() } as Record<string, unknown> }));
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', async () => (await import('./module-souple')).souple(M));
vi.mock('../src/jeu/voiture', () => ({ get mode() { return h.jeu.mode; }, get driving() { return h.jeu.mode === 'car' ? 0 : -1; }, carFree: () => true, knockPropBy: rien, myState: () => ({}), enEntree: () => false, busy: () => false }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false, entreLooping: rien, looping: () => false }));
vi.mock('../src/jeu/explosions', () => ({ crash: rien, derive: () => 0, enVrille: () => false, horsService: () => false, obstacle: rien, parkedHit: () => -1, reglages: () => M.cfg, stepEpaves: rien, tonneau: rien, vrille: rien, heurt: {}, FIXE: 0, MOBILIER: 1 }));
vi.mock('../src/jeu/reseau', () => ({ get remotes() { return H.remotes; }, simulated: () => true }));
vi.mock('../src/jeu/vie-zones', () => ({ seLever: rien, vieLa: () => false, pasVieZone: rien, fouleDort: () => false }));
vi.mock('../src/jeu/actions', () => ({ touchesActions: rien, pasActions: () => H.vue.pasVueArc() }));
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
vi.mock('../src/input', () => ({ readCarInput: () => ({}), readStick: () => ({ x: H.x, y: H.y }), releaseAll: () => { H.x = H.y = 0; }, el: rien, look: { dx: 0, dy: 0, active: false }, touchesTenues: () => false }));
vi.mock('../src/audio', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : rien) }));
vi.mock('../src/net', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'net' ? H.net : rien) }));
vi.mock('../src/jeu/arc-objets', () => ({ PLACES: 4, PRISE_MAIN: 0, PRISE_REBORD: 1, PRISE_FRIABLE: 2, poussiereArc() {}, creerObjetsArc: () => ({ prises() {}, montrer() {}, cedee() {}, viser() {}, eclater() {}, equiper() {}, ranger() {}, maj() {}, mesures: () => null }) }));
vi.mock('../src/audio-arc', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : () => {}) }));
vi.mock('../src/jeu/batte', () => ({ batteEnMain: () => false, lacheBatte() {} }));
vi.mock('../src/jeu/police', () => ({ figePolice: () => false, policeTient: () => false, pasPoliceJeu() {} }));
vi.mock('../src/jeu/carte-resultat', () => ({ montrerCarte: () => ({ maj() {}, fermer() {} }) }));
vi.mock('../src/jeu/langue', () => ({ bloc: (x: string) => x, t: (k: string) => k }));
vi.mock('../src/jeu/icones', () => ({ icone: () => '' }));
const N = 36, TOUT = 42;
const PRES = new Int16Array(24).fill(-1);
const world = { props: makeProps() }, BASE = addAmbient(makeCrowd(), world.props);
const THREE = await import('three');
Object.assign(M, { crowd: BASE, world, NEAR_SPEC: 24, concertView: { near: PRES, reactions: rien }, camera: new THREE.PerspectiveCamera(), scene: new THREE.Scene(), fade: h.fade });

const { step } = await import('../src/jeu/pas');
const V = await import('../src/jeu/arc-vue'); H.vue = V;
const { arc, marcheur } = await import('../src/jeu/arc');
const { maGrimpe, grimpeurs } = await import('../src/jeu/escalade');
const etat = await import('../src/jeu/etat');

// la place de l'Étoile, ouverte comme en jeu : ses lisses et ses sols
ouvrirZone((await paquetArc()).sim as never, ZONES.find(z => z.nom === 'etoile')!.porte);

let me: Ped, horloge = 1e6;
const appuyer = (id: string) => h.pages.get(id).appuyer(), vu = (id: string) => ['flex', 'block'].includes(h.pages.get(id).style.display);
const stick = (x: number, y: number) => { H.x = x; H.y = y; };
// la caméra de l'Arc, posée à chaque pas quand un essai la regarde
let regarde: (() => void) | null = null;
const pas = (n = 1) => { for (let i = 0; i < n; i++) { etat.setNowMs(horloge += 1000 / 60); step(); regarde?.(); } };
const jusqua = (f: () => boolean, max = 60 * 240, avant?: () => void) => { let n = 0; while (!f()) { avant?.(); pas(); if (++n > max) throw new Error(`jamais arrivé : ${arc.etape} ${arc.g?.geste ?? arc.s?.etape}`); } };
beforeEach(() => {
  regarde = null;
  if (arc.etape !== 'non') V.quitterArc();
  const peds = makePeds(TOUT), minds = makeMinds(TOUT); donnerCaracteres(minds, N); me = makeBody(makeWalker(-60, -100, 0));
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: -150, vx: 0, vy: 0 }); p.grp = p.lead = -1; p.wait = 1e6; });
  const crowd = reserver(addAmbient(makeCrowd(), world.props)), voiture: CarState = makeCar(-60, -180, 0); M.allCarStates.length = 0; M.allCarStates.push(voiture);
  Object.assign(M, {
    fx: { puff: rien }, npcTrace: {}, parked: [], cfg: DEFAULT_CAR, ai: [], AI_N: 0, avoid: [], balloons: makeBalloons(), fleetModels: [0],
    cars: [{ s: voiture, px: voiture.x, py: voiture.y, ph: 0, touched: 0, remote: false, rvx: 0, rvy: 0, cabre: { a: 0 }, drift: { t: 0 }, patine: { on: false, k: 0, w: 0 }, tour: null, pose: { z: 0 } }],
    crowd, folk: [], honkAt: [], lap: makeLap(), meBody: me, minds, coinGot: [], coins: { show: rien }, promo: new Int16Array(6).fill(-1), promoCalm: new Float32Array(6), pedOn: new Uint8Array(TOUT), refreshPedOn: rien, shown: () => false,
    obstacles: [], pedCars: [], pedFlyIn: new Map(), pedGo: peds.map(() => null), peds, pedSt: peds.map(p => p.st), crowdShown: 0, pedVus: 0, cands: [], movers: [], crepes: makeCrepes(N), goals: makeGoals(N),
    people: { silhouette: (k: number) => k, entree: rien }, spontRng: { r: 1, me: 1e9 }, SLOT_ME: 99, SLOT_PED: 0, specPos: Array.from({ length: crowd.n }, (_, i) => ({ x: specX(crowd, i), y: specY(crowd, i) })), TOUCH_MS: 500, walker: me.st, wPrev: { x: 0, y: 0, h: 0 },
  });
  for (const g of [maGrimpe, ...grimpeurs.g]) Object.assign(g, makeGrimpe());
  h.jeu.mode = 'foot'; stick(0, 0); h.fade.classList.remove('on'); (globalThis as any).document.hidden = false;
});

/** Au pied de la voie, puis ESCALADER. */
function auMur(voie = 1): void { Object.assign(me.st, pied(voie), { vx: 0, vy: 0 }); pas(); expect(V.usageEscalader.pret()).toBe(true); expect(V.usageEscalader.prend()).toBe(true); pas(); }
function grimper(fin = () => arc.etape === 'terrasse'): void { const r = bon(1), e = { x: 0, y: 0, saut: false, lacher: false }; jusqua(fin, undefined, () => { r(arc.g!, e); stick(e.x, e.y); if (e.saut) appuyer('arc-prise'); }); stick(0, 0); }
function aller(x: number, y: number, fin = () => Math.hypot(x - marcheur.x, y - marcheur.y) < 0.4): void { etat.setFootYaw(0); jusqua(fin, 3000, () => { const dx = x - marcheur.x, dy = y - marcheur.y, d = Math.hypot(dx, dy) || 1; stick(-dy / d, dx / d); }); stick(0, 0); pas(); }
/** Par le chemin de ronde, du côté où l'on est : le bloc central (T1294) barre le milieu. */
function equipe(): void { const c = marcheur.x < ARC.x ? -1 : 1; aller(ARC.x + c * 8, marcheur.y); aller(ARC.x + c * 8, SAC.y); aller(SAC.x + c * 1.2, SAC.y); appuyer('arc-agir'); jusqua(() => arc.sac); }
function auSaut(): void { if (marcheur.x < SAC.x) aller(marcheur.x, SAC.y + 1.5); aller(ARC.x + ARC.demiX + 5, marcheur.y, () => marcheur.x > ARC.x + ARC.demiX - 1.2); pas(20); appuyer('arc-agir'); expect(arc.etape).toBe('saut'); }
const cacher = () => { const d = (globalThis as any).document; for (const v of [true, false]) { d.hidden = v; h.ecoute.visibilitychange.forEach(f => f()); } };
const chute = () => jusqua(() => arc.s!.etape === 'chute' && arc.s!.z < 25);
const sortie = () => jusqua(() => arc.etape === 'non', 60 * 90);
const releve = () => { jusqua(() => me.down <= 0 && me.tilt < 0.01, 60 * 20); pas(60); };

/** Rien d'armé dans le franchissement. */
const vide = () => expect([maGrimpe.mv, maGrimpe.sortie, maGrimpe.pousse]).toEqual([0, false, 0]);
/** Libre : immobile 2 s sans le stick, puis le stick mène dès le premier pas. */
function libre(): void {
  expect(arc.etape).toBe('non'); vide();
  const x = me.st.x, y = me.st.y; let loin = 0;
  for (let i = 0; i < 120; i++) { pas(); loin = Math.max(loin, Math.hypot(me.st.x - x, me.st.y - y)); }
  expect(loin, 'dérive sans stick').toBeLessThan(0.01);
  // vers le large, loin de la pierre ; posé près des bornes (à 32 m), le long de leur anneau : elles arrêtent le marcheur
  const cap = Math.atan2(y - ARC.y, x - ARC.x) + (Math.hypot(x - ARC.x, y - ARC.y) > 28 ? Math.PI / 2 : 0); etat.setFootYaw(cap); stick(0, 1); pas();
  const avance = () => (me.st.x - x) * Math.cos(cap) + (me.st.y - y) * Math.sin(cap);
  expect(avance(), 'premier pas').toBeGreaterThan(0); pas(59); expect(avance(), 'une seconde de marche').toBeGreaterThan(3); stick(0, 0);
}

const FINS: [string, () => void][] = [
  ['posé debout', () => { auMur(); grimper(); equipe(); auSaut(); chute(); appuyer('arc-ouvrir'); sortie(); }],
  ['boule de toile', () => { auMur(); grimper(); equipe(); auSaut(); sortie(); }],
  ['LÂCHER en bas', () => { auMur(); jusqua(() => vu('arc-bas'), 300); appuyer('arc-bas'); sortie(); releve(); }],
  ['DESCENDRE sur un rebord', () => { auMur(); grimper(() => arc.g!.geste === 'repos' && me.fly.alt > REPLATS.socle); jusqua(() => vu('arc-bas'), 60); appuyer('arc-bas'); sortie(); }],
  ['DESCENDRE par l’escalier', () => { auMur(); grimper(); aller(ARC.x + 8, marcheur.y); aller(ARC.x + 8, ARC.y - 17); aller(ESCALIER.px, ESCALIER.py, () => vu('arc-agir')); appuyer('arc-agir'); sortie(); expect([me.st.x, me.st.y]).toEqual([ESCALIER.bx, ESCALIER.by]); }],
  ['saut interrompu une fois, puis posé', () => { auMur(); grimper(); equipe(); auSaut(); chute(); cacher(); pas(2); expect(arc.etape).toBe('terrasse'); auSaut(); sortie(); }],
  ['saut interrompu deux fois', () => { auMur(); grimper(); equipe(); auSaut(); chute(); cacher(); pas(2); expect(arc.etape).toBe('terrasse'); auSaut(); chute(); cacher(); expect(arc.etape).toBe('non'); }],
  ['téléportation tout près', () => { auMur(); grimper(); V.quitterArc(); me.st.x += 0.5; }],
];
describe('T1293 : par le vrai chemin, une fois libre le joueur ne repart pas', () => {
  it.each(FINS)('%s', (_n, fin) => { fin(); libre(); });
  it('au volant pendant la montée : rien ne reste pour la descente de voiture', () => {
    auMur(); grimper(); h.jeu.mode = 'car'; pas(2); expect(arc.etape).toBe('non'); vide();
    // la descente de voiture me pose à côté, comme `leaveCarTo`, ici tout près du départ de la montée
    Object.assign(me.st, pied(1), { vx: 0, vy: 0 }); me.st.y += 0.5; h.jeu.mode = 'foot'; libre();
  });
  it('à bout de souffle, près du départ : il tombe, se relève, et reste là', () => {
    auMur(); jusqua(() => me.fly.alt > 3.4, 900, () => stick(0, 1)); stick(0, 0); sortie(); const x = me.st.x, y = me.st.y;
    releve(); expect(Math.hypot(me.st.x - x, me.st.y - y)).toBeLessThan(4); libre();
  });
});

const ecart = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b)) * 180 / Math.PI;
describe('T1293 : du toucher à la liberté, la vue revient derrière lui sans détour', () => {
  it.each([['posé debout', 25, 0], ['posé debout, voile virée à droite', 25, 1], ['posé debout, voile virée à gauche', 25, -1], ['roulade', 6, 1], ['boule de toile', 0, 0]] as [string, number, number][])('%s', (_n, ouvre, vire) => {
    const d = new THREE.Vector3(), lacet = (): number => { M.camera.getWorldDirection(d); return Math.atan2(-d.z, d.x); };
    const vus: number[] = []; let n = 0;
    regarde = () => { V.poserArc({} as never, 1); V.imageArc(n++ / 60, 1 / 60); if (arc.etape !== 'non' && arc.s && arc.s.z <= 0) vus.push(lacet()); };
    auMur(); grimper(); equipe(); auSaut();
    if (ouvre) { jusqua(() => arc.s!.etape === 'chute' && arc.s!.z < ouvre); appuyer('arc-ouvrir'); jusqua(() => arc.s!.z < 16 || arc.s!.etape !== 'ouvre'); stick(vire, 0); jusqua(() => arc.s!.z < 2.5); stick(0, 0); }
    sortie(); expect(vus.length).toBeGreaterThan(60);
    const fin = vus[vus.length - 1], net = ecart(fin, vus[0]); let chemin = 0, pire = 0;
    for (let i = 1; i < vus.length; i++) { const e = Math.abs(ecart(vus[i], vus[i - 1])); chemin += e; pire = Math.max(pire, e); }
    // ni détour ni aller-retour, jamais brusque
    expect(chemin - Math.abs(net), `aller-retour, pour ${net.toFixed(1)}° nets`).toBeLessThan(2);
    expect(pire, 'degrés en une image').toBeLessThan(6);
    // derrière lui, et le jeu reprend sur la même direction : plus rien ne tourne
    expect(Math.abs(ecart(fin, me.st.h)), 'derrière lui à la sortie').toBeLessThan(2);
    expect(Math.abs(ecart(etat.footYaw, fin)), 'la vue reprise').toBeLessThan(2);
    const cap = etat.footYaw; pas(120); expect(etat.footYaw).toBe(cap);
  });
});
