// T400 : un groupe de bagarreurs vient au complet et frappe à tour de rôle (vrai pas de jeu, harnais de t345.test.ts).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { makeBody, makePeds, type Ped } from '@shared/peds';
import { collideStatics, makeWalker } from '@shared/walker';
import { makeCrepes } from '@shared/comportements/file-crepes';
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
import { makeGrimpe } from '@shared/escalade';
import { setNowMs } from '../src/jeu/etat';

const M = vi.hoisted(() => { const v = () => {}; return { allCarStates: [], world: { props: [] }, PED_N: 42, PED_AMB: 36, PROMO_N: 6, SLOT_REMOTE: 50, SLOT_MAX: 60, DT: 1 / 60, PARK: [-190, -190], el2: () => ({ classList: { add: v, remove: v, toggle: v } }) } as Record<string, any>; });
const H = vi.hoisted(() => ({ x: 0, y: 0, dits: [] as [number, number][], net: { online: false, id: 1, roster: new Map() } as Record<string, unknown> }));
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', () => new Proxy(M, { has: () => true, get: (o, k) => (k === 'then' ? undefined : o[k as string]) }));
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
const { BG_ANNEAU, BG_COUPS, BG_ECART, BG_REPIT, onHugged } = await import('@shared/npc');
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

describe('un groupe de bagarreurs', () => {
  it('cinq viennent tous et frappent à tour de rôle : 0,7 s au moins entre deux, rien au sol ni dans les 1,5 s après, fin à la deuxième chute', () => {
    const g = bande(5), l = frapperBande(g);
    for (const p of l) { expect(minds[p].pours).toBeGreaterThan(0); expect(minds[p].bg).toBeTruthy(); expect(minds[p].coups).toBe(BG_COUPS); }
    const r = suivre(l, 30);
    console.log('cinq', JSON.stringify({ gestes: r.gestes.map(q => [+q.t.toFixed(2), l.indexOf(q.de), q.pied ? 'pied' : 'poing']), portes: r.portes.length, chutes: r.chutes.map(t => +t.toFixed(2)), releves: r.releves.map(t => +t.toFixed(2)), fin: +r.fin.toFixed(2) }));
    expect(r.portes.length).toBeGreaterThanOrEqual(5);
    expect(new Set(r.portes.map(q => q.de)).size).toBeGreaterThanOrEqual(4);
    for (const p of l) expect(r.portes.filter(q => q.de === p).length).toBeLessThanOrEqual(BG_COUPS);
    expect(r.gestes.some(q => q.pied) && r.gestes.some(q => !q.pied)).toBe(true);
    for (let k = 1; k < r.gestes.length; k++) expect(r.gestes[k].t - r.gestes[k - 1].t).toBeGreaterThanOrEqual(BG_ECART - 0.02);
    expect(r.gestes.filter(q => q.bas)).toEqual([]);
    expect(r.releves.length).toBeGreaterThanOrEqual(1);
    for (const t of r.releves) for (const q of r.gestes) if (q.t > t) expect(q.t - t).toBeGreaterThanOrEqual(BG_REPIT - 0.02);
    expect(r.chutes.length).toBe(2);
    expect(Math.abs(r.fin - r.chutes[1])).toBeLessThan(0.1);
    expect(r.gestes.filter(q => q.t > r.fin)).toEqual([]);
    for (const p of l) if (sortis().length && minds[p].pers.souvenirs) expect(minds[p].pers.souvenirs.filter(q => !q.bon)).toEqual([]);
    moiA(-60, -100); duree(45); for (const i of g) expect(sortis()).not.toContain(i);
  });
  it('en attendant leur tour : en cercle autour de moi, à 0,6 m au moins les uns des autres, hors du décor, tournés vers moi', () => {
    for (const n of [5, 4]) {
      const l = frapperBande(bande(n));
      // à l'abri des coups : la cible qui court n'est pas frappée, mais ici elle ne bouge pas, on regarde pendant le répit
      let vu = 0, mini = 9, fond = 0, loin = 0, dos = 0;
      suivre(l, 20, () => {
        const b = minds[l[0]].bg; if (!b || !(b.repit > 0 && b.repit < 0.3)) return;
        vu++;
        for (const p of l) {
          const s = peds[p].st; fond = Math.max(fond, bloque(s.x, s.y));
          loin = Math.max(loin, Math.abs(dist(p, me.st.x, me.st.y) - BG_ANNEAU)); dos = Math.max(dos, tourneVers(p, me.st.x, me.st.y));
          for (const q of l) if (q !== p) mini = Math.min(mini, dist(p, peds[q].st.x, peds[q].st.y));
        }
      });
      console.log('cercle', n, { vu, mini, fond, loin, dos });
      expect(vu).toBeGreaterThan(10); expect(mini).toBeGreaterThan(0.6); expect(fond).toBeLessThan(0.05); expect(loin).toBeLessThan(0.6); expect(dos).toBeLessThan(0.5);
      rendrePassants(); moiA(-60, -100); for (const p of l) { minds[p].bg = null; minds[p].pours = 0; } duree(30);
    }
  });
  // la course part dès que je suis debout et libre : avant le premier coup, entre deux chutes, au répit
  for (const quand of ['au coup', 'en cercle', 'relevé'] as const) it(`en courant je leur échappe (${quand}), quelle que soit la direction`, () => {
    const bilan: number[] = [];
    let libres = 0;
    for (let d = 0; d < 8; d++) {
      const l = frapperBande(bande(5));
      let pret = false, coups = 0, parti = 0, loin = 0, fini = -1, x0 = 0, y0 = 0, fait = 0;
      const vus = new Set<object>();
      for (let k = 0; k < 40 * 60; k++) {
        un();
        const libre = me.down <= 0 && me.tilt === 0 && me.stag <= 0 && !impacts.some(m => m.to === K_ME), b = minds[l[0]].bg;
        if (!pret && libre) pret = quand === 'au coup' ? true : quand === 'en cercle' ? k > 90 && !!b : !!b && b.chutes === 1 && b.repit > 0;
        if (pret && !parti) { x0 = me.st.x; y0 = me.st.y; }
        if (pret) { fait = Math.max(fait, Math.hypot(me.st.x - x0, me.st.y - y0)); H.x = Math.cos(d * Math.PI / 4); H.y = Math.sin(d * Math.PI / 4); parti += 1 / 60; for (const m of impacts) if (m.to === K_ME && !vus.has(m)) { vus.add(m); if (parti > 0.3) coups++; } }
        loin = Math.max(loin, Math.min(...l.map(p => dist(p, me.st.x, me.st.y))));
        if (pret && fini < 0 && l.every(p => !minds[p].bg)) { fini = parti; break; }
        if (parti > 8) break;
      }
      H.x = H.y = 0;
      expect(pret).toBe(true);
      bilan.push(coups, +fait.toFixed(1), +loin.toFixed(1));
      // gêné par le décor, il ralentit et se fait reprendre : c'est le jeu ; en course libre, aucun coup
      if (fait > 5.5 * Math.min(parti, fini < 0 ? parti : fini)) { libres++; expect(coups).toBe(0); }
      rendrePassants(); for (const p of l) { minds[p].bg = null; minds[p].pours = 0; } Object.assign(me, makeBody(me.st)); moiA(-60, -100); duree(30);
    }
    console.log('course', quand, bilan);
    expect(libres).toBeGreaterThanOrEqual(6);
  }, 60000);
  it('frapper l\'un d\'eux pendant la bagarre ne la relance pas : ni coups rendus en plus, ni durée, ni chutes', () => {
    const l = frapperBande(bande(5)); suivre(l, 2.2);
    const b = minds[l[0]].bg!; expect(b).toBeTruthy();
    const avant = { t: b.t, chutes: b.chutes, coups: l.map(p => minds[p].coups) };
    expect(avant.coups.some(c => c < BG_COUPS)).toBe(true);
    const k = avant.coups.findIndex(c => c < BG_COUPS), p = l[k];
    receivePunch(K_ME, p, 1, 1, 0, 0);
    expect(minds[p].bg).toBe(b); expect(minds[p].coups).toBe(avant.coups[k]); expect(b.t).toBe(avant.t); expect(b.chutes).toBe(avant.chutes);
    expect(l.map(q => minds[q].coups)).toEqual(avant.coups);
  });
  it('un câlin à l\'un d\'eux fait la paix avec tous', () => {
    const l = frapperBande(bande(5)); suivre(l, 1);
    onHugged(minds[l[2]], K_ME, minds);
    for (const p of l) { expect(minds[p].bg).toBeNull(); expect(minds[p].pours).toBe(0); }
    const r = suivre(l, 8); expect(r.gestes.filter(q => q.t > 0.5)).toEqual([]);
  });
  it('je monte en voiture ou change de monde : elle s\'arrête pour tous', () => {
    const l = frapperBande(bande(5)); apaiser();
    for (const p of l) { expect(minds[p].bg).toBeNull(); expect(minds[p].pours).toBe(0); }
  });
  it('un ami au milieu ne reçoit aucun coup', () => {
    const g = bande(5); const x = specX(crowd, g[0]) + 0.9, y = specY(crowd, g[0]);
    const ami = poser(0, x + 0.7, y + 0.3); ami.fr = 90; ami.fl = K_ME; ami.dcd = 1e9;
    const l = frapperBande(g); let touche = 0, vises = 0;
    suivre(l, 20, () => { touche = Math.max(touche, peds[0].stag, peds[0].down); for (const m of impacts) if (m.to === 0) vises++; });
    expect(vises).toBe(0); expect(touche).toBe(0);
  });
  it('un bagarreur seul : un coup rendu, puis quitte (conduite de T314)', () => {
    moiA(ICI.x, ICI.y); const m = poser(0, ICI.x + 1, ICI.y, C_BAGARREUR);
    receivePunch(K_ME, 0, 1, 1, 0, 0);
    let coups = 0; const vus = new Set<object>();
    duree(20, () => { for (const i of impacts) if (i.to === K_ME && !vus.has(i)) { vus.add(i); coups++; } });
    expect(m.bg).toBeNull(); expect(coups).toBe(1); expect(m.pours).toBe(0);
  });
});
