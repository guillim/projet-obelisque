// B493 : qui est dans le camion à crêpes en sort, même si je me tiens dans le passage, avec le vrai jeu (pas, pnj, file du camion) ;
// rendu, son, réseau et interface remplacés par des vides.
import { expect, vi } from 'vitest';
import { DEFAULT_CAR, makeCar, type CarState } from '@shared/car';
import { makeBody, makePeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { inTruck, VENDOR, VENDOR_AREA } from '@shared/camion';
import { makeCrepes, POUSSE_T } from '@shared/comportements/file-crepes';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import { M_HOLD, makeMind } from '@shared/npc';
import { makeGrimpe } from '@shared/escalade';
import { setNowMs } from '../src/jeu/etat';
import * as det from '@shared/maths';

// ce que les modules lisent une fois, à leur chargement
const M = vi.hoisted(() => { const v = () => {}; return { allCarStates: [], world: { props: [] }, PED_N: 12, PED_AMB: 12, SLOT_REMOTE: 50, SLOT_MAX: 60, el2: () => ({ classList: { add: v, remove: v, toggle: v } }) } as Record<string, any>; });
const H = vi.hoisted(() => ({ x: 0, y: 0, remotes: [] as Record<string, number>[], net: { online: false, id: 1, roster: new Map() } as Record<string, unknown>, envois: [] as unknown[][] }));
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', async () => (await import('./module-souple')).souple(M));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: -1, carFree: () => true, knockPropBy: rien, myState: () => ({}) }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false, entreLooping: rien, looping: () => false }));
vi.mock('../src/jeu/explosions', () => ({ crash: rien, derive: () => 0, enVrille: () => false, horsService: () => false, obstacle: rien, parkedHit: () => -1, reglages: () => M.cfg, stepEpaves: rien, tonneau: rien, vrille: rien, heurt: {}, FIXE: 0, MOBILIER: 1 }));
vi.mock('../src/jeu/reseau', () => ({ get remotes() { return H.remotes; }, simulated: () => true }));
vi.mock('../src/jeu/foule', () => ({ promote: () => -1, promoteFor: rien, promoGo: rien, specSkip: () => true, specSkipEnf: () => true, stepConcert: rien }));
vi.mock('../src/jeu/actions', () => ({ touchesActions: rien, pasActions: rien }));
vi.mock('../src/jeu/passage', () => ({ stepPassage: () => false }));
vi.mock('../src/jeu/elephants', () => ({ placerElephants: rien, stepElephants: rien }));
vi.mock('../src/jeu/noel', async () => { const { foot } = await import('../src/tuning'); return { garerCirculation: rien, gelee: () => false, marche: () => foot, pasGlisse: rien, patiner: rien, retenir: rien }; });
vi.mock('../src/jeu/biathlon', () => ({ enTir: () => false, stepBiathlon: rien }));
vi.mock('../src/jeu/stade', () => ({ guider: () => false, pasStade: rien }));
vi.mock('../src/jeu/emoticones', () => ({ npcReact: rien }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => true }));
vi.mock('../src/personnages/sosies', () => ({ sosieFile: () => false, sosieGroupe: () => false }));
vi.mock('../src/people', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'actDuration' ? () => 1 : 1) }));
vi.mock('../src/input', () => ({ readCarInput: () => ({}), readStick: () => ({ x: H.x, y: H.y }), releaseAll: () => { H.x = H.y = 0; }, el: rien }));
vi.mock('../src/audio', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : rien) }));
vi.mock('../src/net', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'net' ? H.net : (...a: unknown[]) => H.envois.push([k, ...a])) }));
vi.stubGlobal('requestAnimationFrame', () => 0);

import { step } from '../src/jeu/pas';
import { impacts } from '../src/jeu/coups';
import { hugged, posing } from '../src/jeu/calins';
import { duos } from '../src/jeu/plaquage';
import { footYaw, setNearPlayer } from '../src/jeu/etat';
import { grimpeurs, maGrimpe } from '../src/jeu/escalade';
import { tranches } from './tranches';

// T1203 : 2 fichiers (`camion-porte-1` à `camion-porte-2.test.ts`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 2, COUPES = [6];
const T = tranches(PARTS, COUPES), { beforeEach, describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = (part: number) => T.jouer(part);

const N = 12;
let horloge = 1e6, me: Ped, peds: Ped[], voitures: CarState[];
beforeEach(() => {
  peds = makePeds(N); me = makeBody(makeWalker(-60, -100, 0)); voitures = [makeCar(-60, -120, 0)];
  peds.forEach((p, i) => { Object.assign(p.st, { x: -100 + 4 * i, y: 40, vx: 0, vy: 0 }); p.grp = p.lead = -1; p.wait = 1e3; });
  H.x = H.y = 0; H.remotes.length = H.envois.length = 0; H.net.online = false; impacts.length = duos.length = 0; hugged.clear(); posing.clear();
  horloge += 60_000; setNowMs(horloge); setNearPlayer(-1);
  M.allCarStates.length = 0; M.allCarStates.push(voitures[0]);
  Object.assign(M, {
    fx: { puff: rien }, npcTrace: {}, parked: [], cfg: DEFAULT_CAR, ai: [], AI_N: 0, avoid: [], balloons: makeBalloons(), fleetModels: [0],
    cars: voitures.map(s => ({ s, px: s.x, py: s.y, ph: s.h, touched: 0, remote: false, rvx: 0, rvy: 0, cabre: { a: 0 }, drift: { t: 0 }, patine: { on: false, k: 0, w: 0 }, tour: null, pose: { z: 0 } })),
    crowd: { n: 0, box: [1e6, 1e6, 1e6, 1e6] }, DT: 1 / 60, folk: [], honkAt: [], lap: makeLap(), meBody: me, minds: peds.map((_, i) => makeMind(i)), coinGot: [], coins: { show: rien },
    obstacles: [], pedCars: [], pedFlyIn: new Map(), pedGo: peds.map(() => null), peds, pedSt: peds.map(p => p.st), crowdShown: N, pedVus: N, cands: [], movers: [], crepes: makeCrepes(N), goals: {}, promo: [],
    people: { silhouette: (k: number) => k }, spontRng: { r: 1 }, SLOT_ME: 99, SLOT_PED: 0, shown: () => true, specPos: [], TOUCH_MS: 500, walker: me.st, wPrev: { x: 0, y: 0, h: 0 },
  });
  // (un état par promeneur, gardé d'un essai à l'autre par le module)
  for (const g of [maGrimpe, ...grimpeurs.g]) Object.assign(g, makeGrimpe());
  grimpeurs.haut.fill(0); grimpeurs.bloq.fill(0);
});
const pose = (p: Ped, x: number, y: number, z: number, h = 0) => {
  Object.assign(p.st, { x, y, h, vx: 0, vy: 0 }); p.fly.alt = p.sur = z;
  const g = p === me ? maGrimpe : grimpeurs.g[peds.indexOf(p)]; g.lx = x; g.ly = y;
};
const un = () => { setNowMs(horloge += 1000 / 60); step(); };
const poste = () => { pose(peds[VENDOR], VENDOR_AREA[0] + 0.1, (VENDOR_AREA[2] + VENDOR_AREA[3]) / 2, 0, Math.PI); peds[VENDOR].wait = 0; };
const prete = (i: number, x: number, y: number) => { pose(peds[i], x, y, 0); Object.assign(peds[i], { wait: 0, tx: 30, ty: -36, lull: 0, lead: -1, grp: -1, stag: 0, down: 0, tilt: 0 }); };
const neuf = () => { for (const g of [maGrimpe, ...grimpeurs.g]) Object.assign(g, makeGrimpe()); grimpeurs.haut.fill(0); grimpeurs.bloq.fill(0); grimpeurs.via.forEach((v: unknown[]) => { v.length = 0; }); M.crepes = makeCrepes(N); M.crepes.attract = 1e9; poste(); Object.assign(me, { stag: 0, down: 0, tilt: 0, lull: 0 }); H.x = H.y = 0; peds.forEach((q, i) => { if (i !== VENDOR) prete(i, -100 + 4 * i, 40); }); };
const pousse = (sx: number, sy: number) => { const fx = Math.cos(footYaw), fy = Math.sin(footYaw); H.y = sx * fx + sy * fy; H.x = sx * fy - sy * fx; };
const LX = [52.05, 52.83], LY = [-40.7, -38.6, -37.85];
/** Secondes jusqu'à ce que tous `l` soient sortis et que `fini` ; 60 : jamais. */
const sortent = (l: number[], fini: () => boolean = () => true, avant?: () => void) => { let t = 0; for (; t < 60 && !(l.every(i => !inTruck(peds[i].st.x, peds[i].st.y)) && fini()); t += 1 / 60) { avant?.(); un(); } return t; };
/** Le pouce reste posé : chaque bousculade lâche le stick, le mouvement suivant le remet. Compte les bousculades. */
const pouce = (sx: number, sy: number) => { const c = { n: 0, av: 0, pas: () => { if (me.stag > c.av) c.n++; c.av = me.stag; if (me.stag <= 0 && (sx || sy)) pousse(sx, sy); } }; return c; };
const ecart = (p: Ped, q: Ped) => det.hypot(p.st.x - q.st.x, p.st.y - q.st.y);
/** Il ne bouge pas d'où il est (posé dans la porte, il retient qui veut sortir). */
const reste = (i: number) => Object.assign(M.minds[i], { mode: M_HOLD, t: 1e3, n: 0 });
let graine = 0; const rnd = () => { graine = (graine * 1664525 + 1013904223) >>> 0; return graine / 4294967296; };
/** `nb` personnes dans la caisse à des places tirées, à plus de 0,6 m l'une de l'autre et de `moi`. */
const tire = (nb: number, moi: number[]) => { const l: number[][] = []; for (let k = 0; k < 400 && l.length < nb; k++) { const q = [52.03 + rnd() * 0.8, -40.7 + rnd() * 2.88]; if ([moi, ...l].every(([a, b]) => det.hypot(a - q[0], b - q[1]) > 0.6)) l.push(q); } return l; };
describe('camion à crêpes : personne n’y reste enfermé', () => {
  it('je me tiens dans le passage, immobile ou le stick tenu : qui est dedans finit par sortir', () => {
    let n = 0, bloques = 0, pire = 0;
    for (const lx of LX) for (const ly of LY) for (const [mx, my] of [[51.9, -39.3], [51.9, -38.6], [52.6, -37.8], [52.83, -37.8], [52.83, -38.6], [52.1, -37.2], [52.1, -36.6]])
      for (const [sx, sy] of my > -38.2 ? [[0, 0], [0, 1], [1, 0], [0, -1]] : [[0, 0]]) {
        if (det.hypot(mx - lx, my - ly) < 0.4) continue;
        neuf(); prete(0, lx, ly); pose(me, mx, my, 0); const p = pouce(sx, sy), t = sortent([0], undefined, p.pas); n++; if (t >= 60) bloques++; else pire = Math.max(pire, t);
        expect(p.n, `${lx} ${ly} ${mx} ${my} ${sx} ${sy}`).toBeLessThan(3);
      }
    expect(n).toBeGreaterThan(100); expect(bloques).toBe(0); expect(pire).toBeLessThan(25);
  });
  it('je peux barrer le passage un moment ; puis je suis poussé, en titubant, vers la sortie, sans bond', () => {
    neuf(); prete(0, 52.83, -38.7); pose(me, 52.83, -37.8, 0); let t = 0, pas = 0, d = 0;
    for (; t < 10 && me.stag <= 0; t += 1 / 60) { const { x, y } = me.st; un(); if (me.stag <= 0) d = Math.max(d, det.hypot(me.st.x - x, me.st.y - y)); }
    expect(t).toBeGreaterThan(POUSSE_T); expect(t).toBeLessThan(POUSSE_T + 1.5); expect(d).toBeLessThan(0.025); expect(inTruck(peds[0].st.x, peds[0].st.y)).toBe(true);
    const x = me.st.x; while (me.stag > 0) { const { x: a, y: b } = me.st; un(); pas = Math.max(pas, det.hypot(me.st.x - a, me.st.y - b)); }
    expect(x - me.st.x).toBeGreaterThan(0.4); expect(pas).toBeLessThan(0.09); expect(me.down).toBe(0);
    neuf(); prete(0, 52.83, -38.7); pose(me, 52.83, -37.8, 0); pousse(0, -1); for (let k = 0; k < 600 && me.stag <= 0; k++) un(); expect(me.stag).toBeGreaterThan(0); expect(H.y || H.x).toBe(0);
  });
  it('personne ne veut sortir, ou je n’y suis pas mêlé : je ne suis pas poussé', () => {
    for (const [mx, my, dedans] of [[52.1, -37.2, false], [52.1, -34.5, true]] as const) {
      neuf(); if (dedans) prete(0, 52.83, -39); pose(me, mx, my, 0); for (let k = 0; k < 600; k++) { un(); expect(me.stag).toBe(0); }
    }
  });
  it('le vendeur et un suiveur tous deux dans la porte, le meneur dedans : tous passent, le vendeur sert, que j’y sois ou non', () => {
    let n = 0, bloques = 0, pire = 0;
    for (const lx of LX) for (const ly of LY) for (const vx of [51.85, 52.18]) for (const vy of [-37.3, -37, -36.7]) for (const fx of [51.9, 52.18]) for (const fy of [-37.2, -36.95]) {
      neuf(); pose(peds[VENDOR], vx, vy, 0); prete(0, lx, ly); prete(1, fx, fy); peds[1].lead = 0; peds[1].grp = peds[0].grp = 0; peds[1].slot = 0.8; pose(me, n % 2 ? 52.1 : 0, n % 2 ? -36.4 : 60, 0);
      const t = sortent([0, 1], () => M.crepes.open); n++; if (t >= 60) bloques++; else pire = Math.max(pire, t);
    }
    expect(n).toBe(144); expect(bloques).toBe(0); expect(pire).toBeLessThan(40);
  });
  it('un suiveur dedans avec un reste de pause sort quand même, et laisse passer son meneur', () => {
    for (const h of [1.4, 1.6, 1.8, 2, 2.2]) for (const x of [52.18, 52.23]) {
      neuf(); prete(0, 52.82, -37.82); peds[0].st.h = h; prete(1, x, -37.82); peds[1].lead = 0; peds[1].grp = peds[0].grp = 0; peds[1].slot = 0.8; peds[1].wait = 0.3; pose(me, 0, 60, 0);
      expect(sortent([0, 1]), `${h} ${x}`).toBeLessThan(30);
    }
  });
  it('je pousse vers l’est au coin, quelqu’un derrière moi : une bousculade, il passe, et je garde la main', () => {
    neuf(); prete(0, 52.83, -39); pose(me, 52.83, -38, 0); const p = pouce(1, 0), t = sortent([0], undefined, p.pas);
    expect(t).toBeLessThan(12); expect(p.n).toBe(1);
    const y = me.st.y; for (let k = 0; k < 90; k++) { if (me.stag <= 0) pousse(0, -1); un(); } expect(me.st.y).toBeLessThan(y - 1);
    // il se fraie un passage, je suis au coin, stick vers lui : il me presse contre la paroi du fond (y au plus -37,82), pas dedans
    neuf(); prete(0, 52.83, -38.6); pose(me, 52.83, -37.82, 0); Object.assign(M.crepes, { passe: 0, passeT: 6 }); let mur = -99;
    for (let k = 0; k < 40; k++) { pousse(0, -1); un(); mur = Math.max(mur, me.st.y); } expect(M.crepes.passe).toBe(0); expect(mur).toBeLessThan(-37.8);
  });
  it('places et directions tirées, une à trois personnes dedans, stick tenu ou non : toutes sortent, sans que je les traverse', () => {
    graine = 77; let n = 0, pire = 0;
    for (let e = 0; e < 180; e++) {
      const y = -40.6 + rnd() * 4.2, moi = [52.03 + rnd() * (y > -37.82 ? 0.15 : 0.8), y], l = tire(1 + e % 3, moi), a = rnd() * 6.28, tenu = e % 2; if (l.length < 1 + e % 3) continue;
      neuf(); l.forEach((q, k) => prete(k, q[0], q[1])); pose(me, moi[0], moi[1], 0); const p = pouce(tenu * Math.cos(a), tenu * Math.sin(a)); let d = 9, k = 0;
      const t = sortent(l.map((_, i) => i), undefined, () => { p.pas(); if (k++ > 30) l.forEach((_, i) => { d = Math.min(d, ecart(me, peds[i])); }); });
      n++; pire = Math.max(pire, t); expect(t, `essai ${e}`).toBeLessThan(60); expect(d, `essai ${e}`).toBeGreaterThan(0.3);
    }
    expect(n).toBeGreaterThan(150); expect(pire).toBeLessThan(55);
  });
  it('deux personnes au coin, sans moi : l’une laisse passer l’autre', () => {
    for (const [a, b] of [[[52.49, -38.18], [52.83, -37.82]], [[52.43, -38.12], [52.83, -37.82]]]) { neuf(); prete(0, a[0], a[1]); prete(1, b[0], b[1]); pose(me, 0, 60, 0); expect(sortent([0, 1])).toBeLessThan(15); }
    graine = 21; for (let e = 0; e < 80; e++) { const l = tire(2, [0, 0]); neuf(); l.forEach((q, k) => prete(k, q[0], q[1])); pose(me, 0, 60, 0); expect(sortent([0, 1]), `essai ${e}`).toBeLessThan(25); }
  });
  // La personne 0 veut marcher mais ne bouge pas d'un point. Renvoie les instants où je suis poussé, en 8 s
  const retenu = (lui: [number, number], moi: [number, number], chaque?: () => void) => {
    neuf(); prete(0, ...lui); pose(me, moi[0], moi[1], 0); const l: number[] = []; let av = 0;
    for (let k = 0; k < 480; k++) { chaque?.(); Object.assign(peds[0].st, { x: lui[0], y: lui[1] }); un(); if (me.stag > av) l.push(k / 60); av = me.stag; if (me.stag <= 0) Object.assign(me.st, { x: moi[0], y: moi[1] }); } return l;
  };
  it('poussé seulement de près, dans le passage : ni à travers la paroi, ni à côté de la porte, ni à 2,4 m, ni par qui est dehors, ni en plein geste', () => {
    const coin: [number, number] = [52.83, -37.82], porte: [number, number] = [52.1, -37.05];
    const l = retenu(coin, [52.83, -38.7]); expect(l.length).toBe(2); expect(l[1] - l[0]).toBeGreaterThanOrEqual(POUSSE_T - 0.05);
    expect(retenu(porte, [52.1, -36.2]).length).toBeGreaterThan(0);
    expect(retenu(coin, [54.08, -37.9])).toEqual([]); expect(retenu(coin, [52.4, -36.7])).toEqual([]);
    expect(retenu(porte, [51.4, -36.5])).toEqual([]); expect(retenu(coin, [52.83, -40.2])).toEqual([]);
    expect(retenu([52.1, -35.7], [52.1, -36.6], () => { Object.assign(peds[0], { tx: 52.5, ty: -50, wait: 0 }); })).toEqual([]);
    expect(retenu(coin, [52.83, -38.7], () => { me.lock = 0.5; })).toEqual([]); me.lock = 0;
  });
  it('le vendeur rentre : qui l’attend dedans ne me pousse pas ; si c’est lui que j’empêche de rentrer, il me pousse vers l’intérieur', () => {
    neuf(); pose(peds[VENDOR], 52.1, -33.6, 0); prete(0, 52.83, -37.82); pose(me, 52.83, -38.7, 0); let vu = 0;
    for (let k = 0; k < 60 * 12 && !inTruck(peds[VENDOR].st.x, peds[VENDOR].st.y); k++) { peds[VENDOR].st.y = -33.6; un(); vu++; expect(me.stag).toBe(0); }
    expect(vu).toBeGreaterThan(600);
    neuf(); pose(peds[VENDOR], 52.18, -37.32, 0); prete(0, 52.83, -38.07); pose(me, 52.02, -38.1, 0); const p = pouce(-1, 0);
    expect(sortent([0], () => M.crepes.open, p.pas)).toBeLessThan(20); expect(p.n).toBeGreaterThan(0); expect(me.st.y).toBeLessThan(-38.1);
  });
});
describe('je ne traverse personne, et l’on s’écarte sans bond', () => {
  it('en courant sur quelqu’un : libre, ou acculé au fond de la caisse', () => {
    for (const [x, y, sx, sy, min] of [[40, 0, 1, 0, 0.7], [52.83, -40.76, 0, -1, 0.45]]) {
      neuf(); prete(0, x, y); reste(0); pose(me, x - 2 * sx, y - 2 * sy, 0); let d = 9;
      for (let k = 0; k < 120; k++) { pousse(sx, sy); un(); d = Math.min(d, ecart(me, peds[0])); }
      M.minds[0] = makeMind(0); expect(d, `${x}`).toBeGreaterThan(min); expect(d).toBeLessThan(0.81);
    }
  });
  it('un autre joueur collé à moi, ou qui court sur moi', () => {
    neuf(); const r = { id: 7, m: 0, x: 40.05, y: 0, h: 0, car: -1, steer: 0, tilt: 0, z: 0, fy: 0, bh: 0, vx: 0, vy: 0 }; H.remotes.push(r); pose(me, 40, 0, 0); let pas = 0;
    for (let k = 0; k < 60; k++) { const x = me.st.x; un(); pas = Math.max(pas, Math.abs(me.st.x - x)); }
    expect(pas).toBeGreaterThan(0.02); expect(pas).toBeLessThan(0.06); expect(r.x - me.st.x).toBeGreaterThan(0.79);
    r.vx = -6; for (let k = 0; k < 60; k++) { r.x -= 0.1; un(); expect(r.x - me.st.x).toBeGreaterThan(0.65); }
  });
});
