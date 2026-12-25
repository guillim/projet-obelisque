// T315 : la foule de fond (ambiance et concert) a le caractère et la mémoire des promeneurs, avec le vrai jeu (pas, pnj, foule, coups) ;
// rendu, son, réseau et interface remplacés par des vides.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { makeBody, makePeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeCrepes } from '@shared/comportements/file-crepes';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import { aCaractere, C_BAGARREUR, C_ORDINAIRE, C_PEUREUX, M_CHASE, M_FLEE, M_IDLE, makeMinds, onHugged, BON_T, type Mind } from '@shared/npc';
import { makeCrowd, SPEC_N, specX, specY } from '@shared/concert';
import { addAmbient, type AmbCrowd } from '@shared/ambiance';
import { fichesFoule } from '@shared/comportements/foule-fiches';
import { collideStatics } from '@shared/walker';
import { makeGoals } from '@shared/but';
import { reserver } from '@shared/comportements/vie-zones';
import { makeProps, surfaceAt } from '@shared/world';
import { makeGrimpe } from '@shared/escalade';
import { E_ANGRY } from '@shared/emote';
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
const world = { props: makeProps() }, BASE = addAmbient(makeCrowd(), world.props);
// foule.ts lit l'emprise de la foule et le mobilier à son chargement
Object.assign(M, { crowd: BASE, world });
const { step } = await import('../src/jeu/pas');
const { impacts, K_ME, receivePunch } = await import('../src/jeu/coups');
const { hugged, posing, PEDK } = await import('../src/jeu/calins');
const { duos } = await import('../src/jeu/plaquage');
const { promote, rendrePassants } = await import('../src/jeu/foule');
const { setNearPlayer } = await import('../src/jeu/etat');
const { grimpeurs, maGrimpe } = await import('../src/jeu/escalade');
const { temoins } = await import('../src/jeu/temoins');
const { INVITE, veutBien } = await import('../src/jeu/foule-memoire');
beforeEach(() => {
  peds = makePeds(TOUT); me = makeBody(makeWalker(-60, -100, 0)); minds = makeMinds(TOUT);
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: -150, vx: 0, vy: 0 }); p.grp = p.lead = -1; p.wait = 1e6; });
  crowd = reserver(addAmbient(makeCrowd(), world.props));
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
    people: { silhouette: (k: number) => k, entree: rien }, concertView: { montre: () => true, look: rien, sortir: rien, pas: () => 0 },
    spontRng: { r: 1, me: 1e9 }, SLOT_ME: 99, SLOT_PED: 0, specPos: Array.from({ length: crowd.n }, (_, i) => ({ x: specX(crowd, i), y: specY(crowd, i) })), TOUCH_MS: 500, walker: me.st, wPrev: { x: 0, y: 0, h: 0 },
  });
  for (const g of [maGrimpe, ...grimpeurs.g]) Object.assign(g, makeGrimpe());
  grimpeurs.haut.fill(0); grimpeurs.bloq.fill(0);
});

const un = () => { setNowMs(horloge += 1000 / 60); step(); for (const m of minds) m.cd = Math.min(m.cd, 30); };
const duree = (s: number, chaque: () => void = rien) => { for (let k = 0; k < s * 60; k++) { un(); chaque(); } };
/** Le temps passe d'un coup (personne ne bouge) puis le jeu reprend un instant. */
const plusTard = (s: number) => { horloge += s * 1000; un(); };
const sortis = () => [...M.promo as Int16Array].filter(i => i >= 0);
/** Les gens d'ambiance encore dehors (des spectateurs sortent d'eux-mêmes pour un câlin, T311). */
const dehors = () => sortis().filter(i => i >= SPEC_N);
const placeDe = (i: number) => N + (M.promo as Int16Array).indexOf(i);
const moiA = (x: number, y: number) => { Object.assign(me.st, { x, y, vx: 0, vy: 0 }); me.sur = me.fly.alt = 0; };
const groupes = () => { const g = new Map<number, number[]>(); for (let i = crowd.n0; i < crowd.amb.fin; i++) if (crowd.amb.grp[i] >= 0) (g.get(crowd.amb.grp[i]) ?? g.set(crowd.amb.grp[i], []).get(crowd.amb.grp[i])!).push(i); return [...g.values()]; };
const bloque = (x: number, y: number) => { const q = makeWalker(x, y, 0); collideStatics(q); return Math.hypot(q.x - x, q.y - y); };
/** Le plus grand groupe qui discute (debout) du caractère demandé. */
function groupe(c: number): number[] {
  const f = fichesFoule(crowd);
  return groupes().filter(g => f[g[0]].caractere === c && !crowd.amb.kind[g[0]]).sort((a, b) => b.length - a.length)[0];
}
/** Je me place à 1 m du membre et le frappe. */
function frapper(i: number): number {
  const x = specX(crowd, i), y = specY(crowd, i); moiA(x + 0.9, y);
  const p = promote(i); expect(p).toBeGreaterThanOrEqual(N);
  me.st.h = Math.PI; receivePunch(K_ME, p, 1, -1, 0, 0); return p;
}

describe('parts et groupes', () => {
  it('un quart de peureux et un quart de bagarreurs au concert comme dans l\'ambiance, un seul caractère par groupe', () => {
    const f = fichesFoule(crowd);
    for (const [de, a] of [[0, SPEC_N], [crowd.n0, crowd.amb.fin]]) for (const c of [C_PEUREUX, C_BAGARREUR]) {
      const part = f.slice(de, a).filter(p => p.caractere === c).length / (a - de);
      expect(part).toBeGreaterThan(0.22); expect(part).toBeLessThan(0.28);
    }
    const g = groupes();
    expect(g.length).toBeGreaterThan(30);
    for (const m of g) { expect(m.length).toBeGreaterThanOrEqual(2); expect(m.length).toBeLessThanOrEqual(5); expect(new Set(m.map(i => f[i].caractere)).size).toBe(1); }
    expect(g.some(m => crowd.amb.kind[m[0]])).toBe(true);
  });
});

describe('un membre d\'un groupe qui discute est frappé', () => {
  it('bagarreurs : trois au plus agissent, coups espacés, les autres restent et regardent ; puis tous rentrent', () => {
    const g = groupe(C_BAGARREUR); expect(g.length).toBeGreaterThanOrEqual(4);
    frapper(g[0]);
    const poursuivants = () => minds.filter(m => m.pours > 0).length;
    expect(poursuivants()).toBe(3);
    const restes = g.filter(i => !sortis().includes(i)); expect(restes.length).toBe(g.length - 3);
    const t0: number[] = []; let max = 3, avant = 0, regard = 0, amis = 0;
    const victime = placeDe(g[0]), debut = horloge;
    duree(40, () => {
      max = Math.max(max, poursuivants());
      // aucun coup d'un compagnon ne porte sur l'un d'eux : personne du groupe à terre, et la victime seulement de mon coup
      for (const i of g) { const k = (M.promo as Int16Array).indexOf(i); if (k >= 0 && (peds[N + k].down > 0 || (N + k !== victime || horloge > debut + 1500) && peds[N + k].stag > 0)) amis++; }
      const sonne = me.stag > 0 || me.down > 0 ? 1 : 0; if (sonne && !avant) t0.push(horloge); avant = sonne;
      if (!regard && horloge - (t0[0] ?? horloge) >= 0 && restes.every(i => Math.abs(Math.atan2(Math.sin(crowd.h[i] - Math.atan2(me.st.y - specY(crowd, i), me.st.x - specX(crowd, i))), Math.cos(crowd.h[i] - Math.atan2(me.st.y - specY(crowd, i), me.st.x - specX(crowd, i))))) < 0.4)) regard = 1;
    });
    expect(amis).toBe(0); expect(max).toBe(3); expect(regard).toBe(1);
    expect(t0.length).toBeGreaterThanOrEqual(2);
    for (let k = 1; k < t0.length; k++) expect(t0[k] - t0[k - 1]).toBeGreaterThan(1100);
    expect(poursuivants()).toBe(0);
    moiA(-60, -100); duree(30);
    expect(dehors()).toEqual([]);
  });
  it('témoins (T316) : les bagarreurs qui regardent ne reculent pas, et leurs coups rendus ne sont pas des agressions', () => {
    const g = groupe(C_BAGARREUR);
    frapper(g[0]);
    const restes = g.filter(i => !sortis().includes(i)); expect(restes.length).toBeGreaterThan(0);
    let coups = 0, avant = 0, ecart = 0;
    duree(25, () => {
      const sonne = me.stag > 0 || me.down > 0 ? 1 : 0; if (sonne && !avant) coups++; avant = sonne;
      for (const i of g) if (!sortis().includes(i) && crowd.ecart) ecart = Math.max(ecart, Math.hypot(crowd.ecart.x[i], crowd.ecart.y[i]));
    });
    expect(coups).toBeGreaterThanOrEqual(2);
    expect([...temoins.auteurs.keys()]).toEqual([K_ME]);
    expect(ecart).toBe(0);
  });
  it('peureux : tous fuient, chacun de son côté, sans passer à travers le décor', () => {
    const g = groupe(C_PEUREUX); expect(g.length).toBeGreaterThanOrEqual(3);
    frapper(g[0]);
    expect(sortis().sort()).toEqual([...g].sort());
    const depart = g.map(i => { const s = peds[placeDe(i)].st; return { x: s.x, y: s.y, d: Math.hypot(s.x - me.st.x, s.y - me.st.y), dedans: bloque(s.x, s.y), route: surfaceAt(s.x, s.y) === 'road' }; });
    let fond = 0;
    duree(5, () => { for (const i of g) { const k = (M.promo as Int16Array).indexOf(i); if (k < 0) continue; const s = peds[N + k].st; fond = Math.max(fond, bloque(s.x, s.y)); expect(surfaceAt(s.x, s.y)).not.toBe('road'); } });
    const fin = g.map(i => peds[placeDe(i)].st);
    fin.forEach((s, k) => expect(Math.hypot(s.x - me.st.x, s.y - me.st.y)).toBeGreaterThan(depart[k].d + 4));
    const caps = fin.map((s, k) => Math.atan2(s.y - depart[k].y, s.x - depart[k].x));
    expect(Math.max(...caps.map(a => Math.max(...caps.map(b => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))))))).toBeGreaterThan(0.5);
    expect(fond).toBeLessThan(0.05);
    // témoins (T316) : sortis de la foule, seule leur mémoire les mène, aucun ordre de recul en plus
    expect(temoins.auteurs.has(K_ME)).toBe(true);
    for (const i of g) expect([temoins.foule.has(i), temoins.peds.has(placeDe(i))]).toEqual([false, false]);
  });
  it('ordinaires : tous se tournent et protestent, personne ne vient se battre', () => {
    const g = groupe(C_ORDINAIRE); expect(g.length).toBeGreaterThanOrEqual(3);
    frapper(g[0]); duree(1);
    const dits = new Set(H.dits.filter(d => d[1] === E_ANGRY).map(d => d[0]));
    expect(dits.size).toBeGreaterThanOrEqual(g.length - 1);
    expect(minds.filter(m => m.pours > 0)).toEqual([]);
  });
  it('des câlins spontanés (T311) tiennent des places : un groupe frappé les reprend, et personne n\'invite qui lui en veut', () => {
    const g = groupe(C_PEUREUX), qui: number[] = [];
    for (let i = 0; i < SPEC_N && qui.length < 3; i++) { if (promote(i, INVITE) >= 0) { qui.push(i); minds[placeDe(i)].mode = M_CHASE; } }
    for (let i = SPEC_N - 1; i >= 0 && sortis().length < 6; i--) if (!qui.includes(i)) promote(i, INVITE);
    frapper(g[0]);
    expect(g.every(i => sortis().includes(i))).toBe(true);
    expect(veutBien(g[1], null)).toBe(false);
    const autre = [...Array(SPEC_N).keys()].find(i => !sortis().includes(i))!;
    expect(veutBien(autre, 0)).toBe(true);
    minds[0].mode = M_FLEE; expect(veutBien(autre, 0)).toBe(false);
  });
  it('deux groupes frappés coup sur coup : le second coup passe, et son groupe réagit avec les places qui restent', () => {
    const a = groupe(C_PEUREUX), b = groupe(C_BAGARREUR); expect(a.length + b.length).toBeGreaterThan(6);
    frapper(a[0]); duree(0.5); const p = frapper(b[0]);
    expect(minds[p].pours).toBeGreaterThan(0); expect(sortis()).toContain(a[0]); expect(sortis()).toContain(b[0]);
    console.log('deux groupes', a.length, b.length, '; sortis du second', b.filter(i => sortis().includes(i)).length);
    expect(sortis().length).toBeLessThanOrEqual(6);
  });
});

describe('les souvenirs dans la foule', () => {
  const seul = (c: number) => { const f = fichesFoule(crowd); for (let i = crowd.n0; i < crowd.amb.fin; i++) if (crowd.amb.grp[i] < 0 && !crowd.amb.kind[i] && f[i].caractere === c) return i; throw new Error('personne'); };
  const rentre = () => { moiA(-60, -100); duree(45); expect(dehors()).toEqual([]); };
  it('peureux : rendu à la foule, il s\'écarte à mon approche 60 s après, et revient ; 200 s après, il m\'a oublié', () => {
    const i = seul(C_PEUREUX), x = crowd.hx[i], y = crowd.hy[i];
    frapper(i); rentre();
    plusTard(15);
    expect(Math.hypot(specX(crowd, i) - x, specY(crowd, i) - y)).toBeLessThan(0.5);
    moiA(x + 5, y); duree(3);
    expect(sortis()).toContain(i);
    const s = peds[placeDe(i)].st; expect(Math.hypot(s.x - me.st.x, s.y - me.st.y)).toBeGreaterThan(6.5);
    rentre(); duree(5); expect(Math.hypot(specX(crowd, i) - x, specY(crowd, i) - y)).toBeLessThan(0.6);
    plusTard(200);
    moiA(x + 5, y); duree(3);
    expect(dehors()).toEqual([]);
  });
  it('bagarreur et câlin : reconnu et montré d\'un émoji ; un câlin fait la paix', () => {
    const i = seul(C_BAGARREUR), x = crowd.hx[i], y = crowd.hy[i];
    const p = frapper(i);
    onHugged(minds[p], K_ME, minds); expect(minds[p].pours).toBe(0);
    rentre(); H.dits.length = 0;
    plusTard(60); moiA(x + 6, y); duree(1);
    expect(sortis()).toContain(i);
    expect(H.dits.some(d => d[0] === PEDK(placeDe(i)) && d[1] !== E_ANGRY)).toBe(true);
    rentre(); plusTard(BON_T); H.dits.length = 0; moiA(x + 6, y); duree(1);
    expect(dehors()).toEqual([]);
  });
  it('six places prises par des souvenirs : un geste direct passe quand même, un souvenir n\'en déloge aucun', () => {
    const f = fichesFoule(crowd), qui: number[] = [];
    for (let i = 0; i < SPEC_N && qui.length < 6; i++) if (f[i].caractere === C_ORDINAIRE) qui.push(i);
    for (const i of qui) expect(promote(i, 0)).toBeGreaterThanOrEqual(N);
    for (const m of minds.slice(N)) expect(m.mode).toBe(M_IDLE);
    expect(promote(crowd.n0, 0)).toBe(-1);
    expect(promote(crowd.n0, 2)).toBeGreaterThanOrEqual(N);
    expect(sortis().length).toBe(6);
  });
  it('une place de zone donnée à quelqu\'un d\'autre repart sans souvenir', () => {
    const c = crowd, i = c.amb.fin; if (i >= c.n) throw new Error('pas de place de zone');
    c.out[i] = 0; c.hx[i] = 30; c.hy[i] = 30; (M.specPos as { x: number; y: number }[])[i] = { x: 30, y: 30 };
    const p = promote(i); minds[p].cd = 0; moiA(31, 30); receivePunch(K_ME, p, 1, -1, 0, 0);
    expect(minds[p].pers.souvenirs.length).toBe(1);
    const fiche = minds[p].pers; rendrePassants();
    c.out[i] = 0; const q = promote(i);
    expect(minds[q].pers).not.toBe(fiche); expect(minds[q].pers.souvenirs).toEqual([]); expect(aCaractere(minds[q])).toBe(true);
  });
  it('spectateur au milieu du concert : un peureux frappé s\'en va sans traverser personne ni le décor', () => {
    const f = fichesFoule(crowd);
    let i = -1, mieux = 1e9;
    const cx = (crowd.box[0] + crowd.box[1]) / 2, cy = (crowd.box[2] + crowd.box[3]) / 2;
    for (let k = 0; k < SPEC_N; k++) if (f[k].caractere === C_PEUREUX) { const d = Math.hypot(crowd.hx[k] - cx, crowd.hy[k] - cy); if (d < mieux) { mieux = d; i = k; } }
    const p = frapper(i), s = peds[p].st, x = s.x, y = s.y;
    let pres = 9, fond = 0;
    duree(6, () => {
      for (let k = 0; k < crowd.n; k++) if (!crowd.out[k] && Math.abs(specX(crowd, k) - s.x) < 1) pres = Math.min(pres, Math.hypot(specX(crowd, k) - s.x, specY(crowd, k) - s.y));
      fond = Math.max(fond, bloque(s.x, s.y));
    });
    console.log('concert : parti à', Math.hypot(s.x - x, s.y - y).toFixed(1), 'm, au plus près', pres.toFixed(2), 'm, dans le décor', fond.toFixed(3));
    expect(pres).toBeGreaterThan(0.3); expect(fond).toBeLessThan(0.05);
    rentre();
  });
});
