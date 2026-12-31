// T326 : la trottinette dans le jeu (jeu/trottinette.ts) : interrompue par un coup, quelqu'un de heurté, autre joueur, et la pose
// debout (pieds sur le plateau, mains aux poignées, sans saut d'une image à l'autre).
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { banc, joueur, type Banc } from './banc-pose';
import { makeBody } from '../../shared/peds';
import { reachable } from '../../shared/cibles';
import { staggerPed } from '../../shared/punch';
import { makeWalker } from '../../shared/walker';
import { FY_TROTT, M_RIEN, M_ROULE, V_TROTT } from '../../shared/trottinette';
import { GENRES } from '../../shared/montures';
import { B } from '../src/personnages/squelette';
import { GUIDON, PLATEAU_Y } from '../src/personnages/trottinette';

const M = vi.hoisted(() => ({ allCarStates: [], ai: [], crowd: {}, DT: 1 / 60, PED_N: 2, peds: [] as unknown[], shown: () => true, specPos: [], walker: null as unknown, meBody: null as unknown, world: { props: [] } }));
const H = vi.hoisted(() => ({ remotes: [] as Record<string, number>[], renverses: [] as number[], vols: [] as number[][] }));
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', () => M);
vi.mock('../src/jeu/etat', () => ({ setShake: rien, shake: 0, nowMs: 0 }));
vi.mock('../src/jeu/reseau', () => ({ get remotes() { return H.remotes; } }));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot' }));
vi.mock('../src/jeu/calins', () => ({ lulled: () => false }));
vi.mock('../src/jeu/foule', () => ({ specSkip: () => true, gensAutour: () => 0, promote: () => -1 }));
vi.mock('../src/jeu/plaquage', () => ({ knockKey: (i: number, vx: number, vy: number) => { H.renverses.push(i); H.vols.push([vx, vy]); (M.peds[i] as { down: number }).down = 3; } }));
vi.mock('../src/jeu/siege', () => ({ jeSuisAssis: () => false }));
vi.mock('../src/jeu/biathlon', () => ({ enTir: () => false }));
vi.mock('../src/jeu/stade', () => ({ guider: () => false, pasStade: rien }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => false }));
vi.mock('../src/audio', () => ({ thud: rien }));
vi.mock('../src/net', () => ({ net: { online: false } }));
vi.mock('@shared/concert', async o => ({ ...await o<object>(), nearCrowd: () => false }));

let T: typeof import('../src/jeu/trottinette');
const corps = (x: number, y: number) => makeBody(makeWalker(x, y, 0));
beforeAll(async () => { M.meBody = corps(0, 0); M.walker = (M.meBody as Corps).st; T = await import('../src/jeu/trottinette'); });

type Corps = ReturnType<typeof makeBody>;
let moi: Corps;
const O = { x: 30, y: -30 };
beforeEach(async () => {
  const { chezElle, rendre } = await import('../../shared/trottinette');
  if (T.maTrott.e) T.pasMaTrott(0, 0, true);
  H.remotes = []; H.renverses.length = 0; H.vols.length = 0; T.distantes.clear();
  for (const t of T.trotts) rendre(t, chezElle(t));
  moi = corps(O.x, O.y); M.meBody = moi; M.walker = moi.st;
  M.peds.length = 0; M.peds.push(corps(O.x + 30, O.y), corps(O.x + 30, O.y + 3));
  rendre(T.trotts[0], { x: O.x + 1, y: O.y, h: 0 });
});
const pas = (sec: number, mx = 0, my = 0) => { for (let i = 0; i < sec * 60; i++) { if (moi.lock > 0) moi.lock = Math.max(0, moi.lock - 1 / 60); T.pasMaTrott(mx, my, false); } };
const monte = () => { expect(T.boutonTrott()).toBe(true); pas(0.6); expect(T.maTrott.e).toBe(M_ROULE); };

describe('en selle', () => {
  it('aucun geste possible ; un coup reçu fait lâcher, la trottinette reste', () => {
    monte(); expect(moi.lock).toBeGreaterThan(0);
    moi.stag = 0.5; pas(0.02);
    expect(T.maTrott.e).toBe(M_RIEN); expect(T.trotts[0].prise).toBe(false);
  });
  it('B770 : en selle on est une cible comme à pied, et le coup fait descendre', () => {
    monte(); expect(reachable(moi, false)).toBe(true);
    staggerPed(moi, 1, 0); T.pasMaTrott(0, 0, false); expect(T.maTrott.e).toBe(M_RIEN); expect(moi.enSelle).toBe(false);
  });
  it('pas de trottinette pendant qu\'on titube', () => {
    moi.stag = 0.5; expect(T.trottOfferte()).toBe(-1); moi.stag = 0; expect(T.trottOfferte()).toBe(0);
  });
  it('quelqu\'un à pleine vitesse : les deux tombent ; témoin à côté du passage', () => {
    monte(); const p = M.peds[0] as Corps; p.st.x = moi.st.x + 9; p.st.y = moi.st.y + 2; pas(2, 1, 0);
    expect(T.maTrott.e).toBe(M_ROULE); expect(H.renverses).toEqual([]);
    p.st.x = moi.st.x + 2; p.st.y = moi.st.y; pas(0.5, 1, 0);
    expect(H.renverses).toEqual([0]); expect(T.maTrott.e).toBe(M_RIEN); expect(moi.down).toBeGreaterThan(0);
    expect(Math.hypot(p.st.x - moi.st.x, p.st.y - moi.st.y)).toBeGreaterThan(0.6);
  });
  it('quelqu\'un à vitesse moyenne : les deux titubent, personne au sol', () => {
    monte(); pas(0.9, 1, 0); expect(T.maTrott.v).toBeGreaterThan(3); expect(T.maTrott.v).toBeLessThan(5);
    const p = M.peds[1] as Corps; p.st.x = moi.st.x + 0.9; p.st.y = moi.st.y; pas(0.05, 1, 0);
    expect(p.stag).toBeGreaterThan(0); expect(moi.stag).toBeGreaterThan(0); expect(moi.down).toBe(0); expect(H.renverses).toEqual([]);
  });
});

describe('en quad', () => {
  it('deux passants devant : les deux volent plus vite que lui, il continue ; témoin à côté du passage', async () => {
    const { rendre } = await import('../../shared/trottinette'), q = T.trotts.find(t => t.genre === 4)!, [p, r] = M.peds as Corps[];
    q.absente = false; rendre(q, { x: O.x + 1, y: O.y, h: 0 }); rendre(T.trotts[0], { x: O.x - 20, y: O.y, h: 0 });
    expect(T.boutonTrott()).toBe(true); pas(0.8); expect(T.maTrott.genre).toBe(4);
    p.st.x = moi.st.x + 12; p.st.y = moi.st.y + 1.6; pas(2.5, 1, 0); expect(H.renverses).toEqual([]);
    p.st.x = moi.st.x + 3; p.st.y = moi.st.y + 0.5; r.st.x = moi.st.x + 4; r.st.y = moi.st.y - 0.6; const v = T.maTrott.v; pas(0.4, 1, 0);
    expect(H.renverses).toEqual([0, 1]); expect(T.maTrott.e).toBe(M_ROULE); expect(T.maTrott.v).toBeGreaterThan(0.85 * v); expect(moi.down).toBe(0); expect(moi.stag).toBe(0);
    for (const [x] of H.vols) expect(x).toBeGreaterThan(v); expect(H.vols[0][1]).toBeGreaterThan(0); expect(H.vols[1][1]).toBeLessThan(0);
  });
});

describe('un autre joueur en trottinette', () => {
  it('sa place se vide, puis la trottinette reste où il la laisse ; parti, elle rentre', () => {
    const r = { id: 7, m: 0, x: O.x, y: O.y, h: 0, fy: FY_TROTT, tilt: 0 };
    H.remotes = [r]; T.pasTrotts(); expect(T.trotts[0].prise).toBe(true);
    for (let i = 0; i < 60; i++) { r.x += V_TROTT / 60; T.pasTrotts(); }
    r.fy = 0; T.pasTrotts();
    expect(T.trotts[0].prise).toBe(false); expect(Math.hypot(T.trotts[0].x - r.x, T.trotts[0].y - r.y)).toBeLessThan(1.3);
    r.fy = FY_TROTT; T.pasTrotts(); expect(T.trotts[0].prise).toBe(true);
    H.remotes = []; T.pasTrotts(); expect([T.trotts[0].x, T.trotts[0].prise]).toEqual([T.trotts[0].x0, false]);
  });
  it('un quad reste là où il en descend, et n’est pris que par qui roule en quad', () => {
    const k = T.trotts.findIndex(t => t.genre === 4), q = T.trotts[k]; q.absente = false; q.prise = false; q.x = q.x0 = O.x; q.y = q.y0 = O.y + 1;
    const r = { id: 7, m: 0, x: O.x, y: O.y, h: 0, fy: GENRES[1].fy, tilt: 0 };
    H.remotes = [r]; T.pasTrotts(); expect(q.prise).toBe(false); expect(T.distantes.get(7)!.k).toBe(-1);
    r.fy = GENRES[4].fy; T.pasTrotts(); expect(q.prise).toBe(true); for (let i = 0; i < 30; i++) { r.x += 0.1; T.pasTrotts(); }
    const x = r.x; r.fy = 0; r.y += 0.2; T.pasTrotts(); expect([q.prise, q.x, q.y]).toEqual([false, x, O.y]);
  });
  it('à pied (vieux siège, saut) : aucune trottinette prise', () => {
    H.remotes = [{ id: 7, m: 0, x: O.x, y: O.y, h: 0, fy: 0.01, tilt: 0 }]; T.pasTrotts();
    expect(T.trotts.some(t => t.prise)).toBe(false);
  });
});

describe('la pose debout sur la trottinette', () => {
  let b: Banc;
  beforeAll(async () => { b = await banc(2); });
  const pose = (pf: number, w: number) => {
    b.P.hide(0); b.P.look(0, pf, 0x808080); b.P.probe(0);
    for (let i = 0; i < 90; i++) { b.P.probe(0); b.P.pose(0, { x: 0, y: 0, h: 0, phase: 0, speed: 0, sobre: true, trott: w }, 100 + i / 60); }
    return (os: number) => [b.J[os * 3], b.J[os * 3 + 1], b.J[os * 3 + 2]];
  };
  it('mains aux poignées et pieds sur le plateau, sur les dix corps', () => {
    let pire = { main: 0, pied: 0 };
    for (let pf = 0; pf < 10; pf++) {
      const J = pose(pf, 1);
      for (const m of [B.hand_l, B.hand_r]) { const [x, y, z] = J(m); pire.main = Math.max(pire.main, Math.hypot(x - GUIDON.x, y - GUIDON.y, Math.abs(z) - GUIDON.z)); }
      for (const f of [B.foot_l, B.foot_r]) { const [x, y, z] = J(f); expect(Math.abs(x)).toBeLessThan(0.3); expect(Math.abs(z)).toBeLessThan(0.09); pire.pied = Math.max(pire.pied, Math.abs(y - PLATEAU_Y - 0.085)); }
      expect(J(B.foot_l)[0]).toBeGreaterThan(J(B.foot_r)[0] + 0.2);
    }
    expect(pire.main).toBeLessThan(0.11);
    expect(pire.pied).toBeLessThan(0.05);
    // témoin : debout sans trottinette, les mains pendent loin du guidon
    expect(Math.abs(pose(0, 0)(B.hand_r)[1] - GUIDON.y)).toBeGreaterThan(0.2);
  });
  it('monte et descente à 120 images par seconde : aucun saut de main ni de pied', () => {
    const poids = (t: number) => { const u = Math.max(0, Math.min(1, t < 1.5 ? (t - 0.5) / 0.4 : (1.9 - t) / 0.4)); return u * u * (3 - 2 * u); };
    const im = joueur(b, 1, 0, 120, 2.5, () => ({ mx: 0, gel: true }), t => ({ trott: poids(t) })).slice(20);
    expect(Math.max(...im.map(i => i.mains))).toBeLessThan(0.05);
    expect(Math.max(...im.map(i => i.pieds))).toBeLessThan(0.05);
    expect(Math.max(...im.map(i => i.mains))).toBeGreaterThan(0.005);
  });
});

describe('un lieu fermé sur ce téléphone (T563)', () => {
  const VELO = { id: 7, m: 0, h: 0, fy: GENRES[1].fy, tilt: 0 };
  // le premier vélo de la Madeleine, et un coin de son parvis : aucune zone n'est ouverte ici
  const madeleine = () => T.trotts.findIndex(t => t.genre === 1 && t.x0 < -40 && t.y0 > 620);
  const rouler = (de: { x: number; y: number }, a: { x: number; y: number }) => {
    const r = { ...VELO, ...de }; H.remotes = [r]; T.pasTrotts(); r.x = a.x; r.y = a.y; T.pasTrotts(); r.fy = 0; T.pasTrotts();
  };

  it('pris là-bas et posé sur la place : présent et solide, plus à sa place', async () => {
    const { STATICS } = await import('../../shared/world'), t = T.trotts[madeleine()];
    T.pasTrotts(); expect(t.absente).toBe(true);
    rouler({ x: t.x0 + 0.5, y: t.y0 }, O);
    expect([t.absente, t.prise, t.x, t.y]).toEqual([false, false, O.x, O.y]); expect(STATICS).toContain(t.rond);
    expect(T.trotts.filter(q => q.genre === 1 && !q.absente && Math.hypot(q.x - O.x, q.y - O.y) < 1)).toEqual([t]);
  });
  it('arrivé en cours de route : un des absents est emprunté à la pose', async () => {
    const { STATICS } = await import('../../shared/world');
    T.pasTrotts(); const caches = T.trotts.filter(q => q.genre === 1 && q.absente);
    rouler(O, { x: O.x + 1, y: O.y });
    const poses = caches.filter(q => !q.absente);
    expect(poses.length).toBe(1); expect([poses[0].x, poses[0].y]).toEqual([O.x + 1, O.y]); expect(STATICS).toContain(poses[0].rond);
  });
  it('laissé sur un sol fermé : ni solide ni dessiné, et il ne rentre que hors de vue', async () => {
    const { STATICS } = await import('../../shared/world'), { LOIN_RACK } = await import('../../shared/trottinette');
    const t = T.trotts.find(q => q.genre === 1 && !q.absente)!;
    const loin = { x: -40, y: 700 };
    moi.st.x = t.x0; moi.st.y = t.y0 - 5;
    rouler({ x: t.x0, y: t.y0 }, loin);
    expect([t.absente, t.x, t.y]).toEqual([true, loin.x, loin.y]); expect(STATICS).not.toContain(t.rond);
    for (let i = 0; i < 30; i++) T.pasTrotts();
    expect([t.x, t.y], 'on regarde sa place').toEqual([loin.x, loin.y]);
    moi.st.y = t.y0 - LOIN_RACK - 1; T.pasTrotts();
    expect([t.absente, t.x, t.y]).toEqual([false, t.x0, t.y0]); expect(STATICS).toContain(t.rond);
  });
});
