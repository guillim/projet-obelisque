// T170 (relecture) : qui peut se trouver sur la patinoire de Noël, dans un objet du décor (B400) ou sur la piste des éléphants, et où sont les promeneurs
// au retour. Les vrais modules jeu/noel.ts, jeu/elephants.ts et jeu/foule.ts, avec la vraie foule et les vrais pas ; page et rendu remplacés.
import { INFLUENCEUR } from '@shared/comportements/caracteres/postes';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PRENDRE } from '@shared/crepes';
import { knockPed, stepPeds, zoneAt } from '@shared/peds';
import { K_CONCERT, stepGoals } from '@shared/but';
import { DV_MAX, surTrajet } from '@shared/ambiance';
import { specX, specY, SPEC_R } from '@shared/concert';
import { cerclesNoel, occupe, surGlace } from '@shared/noel';
import { surPiste } from '@shared/playa';
import { STATICS } from '@shared/world';
import type { Factice } from './monde-factice';

const H = vi.hoisted(() => ({ noel: false, nuit: false, t: 0, chutes: [] as number[], ordre: null as ((i: number) => { dx: number; dy: number; speed: number } | null) | null }));
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', async () => (await import('./monde-factice')).mondeFactice());
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: 0, ajouterUsageMonter: rien, enEntree: () => false }));
vi.mock('../src/jeu/coups', () => ({ impacts: [], pedAct: [], K_ME: -2 }));
vi.mock('../src/jeu/emoticones', () => ({ mainsSelfie: [], couperSelfie: () => {} }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/jeu/explosions', () => ({ obstacle: rien }));
vi.mock('../src/jeu/plaquage', async () => { const { knockPed } = await import('@shared/peds'), M = await import('../src/jeu/monde'); return { busy: () => false, knockKey: (k: number, vx: number, vy: number) => { H.chutes.push(k); knockPed(k < 0 ? M.meBody : M.peds[k], vx, vy); } }; });
vi.mock('../src/decor/nuit', () => ({ heureNuit: () => H.nuit ? H.t : -1, basculerNuit: (_s: unknown, _r: unknown, n: boolean) => { H.nuit = n; }, expoBase: () => 1, preparerNuit: () => true }));
vi.mock('../src/decor/cabines', () => ({ vuePassage: null }));
vi.mock('../src/jeu/calins', () => ({ lulled: () => false, posing: new Map(), PEDK: (i: number) => i }));
vi.mock('../src/decor/noel', () => ({ amorcer: rien, basculerNoel: (_s: unknown, _r: unknown, n: boolean) => { H.noel = n; }, preparerNoel: () => true, enNoel: () => H.noel, heureNoel: () => H.noel ? H.t : -1, heureTraineau: (t: number) => t }));
vi.mock('../src/densite', () => ({ fleeBonus: () => 0 }));
vi.mock('../src/equipement', () => ({ construireEquipement: function* () { return { objets: [], debut: rien, fin: rien, poser: rien }; } }));
vi.mock('../src/audio', () => ({ crisse: rien, grelots: rien, thud: rien, grondement: rien, barrit: rien, petard: rien, souffle: rien }));
vi.mock('../src/input', () => ({ look: { tapes: 0 }, readStick: () => ({ x: 0, y: 0 }) }));
// le salon du Grand Prix construit son écran au branchement : ce test n'a pas de page
vi.mock('../src/jeu/gp-salon', () => ({ brancherSalon: rien }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1 } }));

const M = await import('../src/jeu/monde') as unknown as Factice;
const { entrerNoel, patiner, sortirNoel } = await import('../src/jeu/noel');
const { changerMonde, horsDesPieces } = await import('../src/jeu/passage');
const { nAbsents, promoGo, promote, stepConcert } = await import('../src/jeu/foule');
const { elephantsEtat, placerElephants, stepElephants } = await import('../src/jeu/elephants');

const SOLIDES = cerclesNoel().map(c => ({ kind: 'circle' as const, x: c.x, y: c.y, r: c.r, tag: 'noel' }));
const vus = (f: (x: number, y: number) => boolean) => { const l: number[] = []; for (let i = 0; i < M.crowd.n; i++) if (!M.crowd.out[i] && f(specX(M.crowd, i), specY(M.crowd, i))) l.push(i); return l; };
/** Un pas du jeu, dans l'ordre de jeu/pas.ts. */
function pas(): void {
  H.t += M.DT; M.avoid.length = 0; placerElephants(); for (let i = 0; i < M.PED_N; i++) M.pedGo[i] = H.ordre?.(i) ?? null; promoGo(() => null); patiner();
  stepPeds(M.peds, M.avoid, M.DT, M.pedGo, M.world.props, M.PED_AMB, []); stepElephants(); stepConcert();
}
const noel = (on: boolean) => { if (on) { STATICS.push(...SOLIDES); H.noel = true; entrerNoel(); } else { sortirNoel(); H.noel = false; STATICS.splice(STATICS.length - SOLIDES.length, SOLIDES.length); } };
beforeEach(() => { H.chutes.length = 0; H.t = 0; });

describe('le trépied de l\'influenceur et la foule de fond (B1366, T932)', () => {
  it('debout, les spectateurs s\'en écartent ; porté, il ne pousse personne', async () => {
    const { caracteres } = await import('../src/jeu/caracteres'), tr = caracteres.c[INFLUENCEUR], a = M.crowd;
    // chaque essai prend un spectateur immobile frais, porté d'abord (témoin), puis posé sous un autre
    const pris: number[] = [], joue = (cas: number) => {
      for (let n = 0; n < 120; n++) pas();
      const i = vus((x, y) => Math.hypot(x - M.walker.x, y - M.walker.y) > 3).find(k => k < a.amb.n0 && !a.assis?.[k] && !pris.includes(k))!; pris.push(i);
      const x = specX(a, i) + 0.05, y = specY(a, i);
      Object.assign(tr, { rang: 13, cas, ah: Math.PI / 2, ax: x, ay: y });
      for (let n = 0; n < 30; n++) pas();
      const d = Math.hypot(specX(a, i) - x, specY(a, i) - y);
      tr.rang = -1; return d;
    };
    const porte = joue(1), debout = joue(0);
    expect(porte).toBeLessThan(0.2); expect(debout).toBeGreaterThan(porte + 0.15);
  });
});

describe('surTrajet : qui passerait un jour par un endroit', () => {
  it('un marcheur y passe aussi quand il s\'écarte de sa ligne, d\'un côté comme de l\'autre ; pas au-delà de ses écarts', () => {
    const a = M.crowd.amb; let n = 0;
    for (let i = a.n0; i < M.crowd.n; i++) { if (!a.kind[i]) continue; n++;
      for (const v of [-(DV_MAX + 0.6), -DV_MAX / 2, 0, DV_MAX / 2, DV_MAX + 0.6, -(DV_MAX + 1.6), DV_MAX + 1.6]) { const s = a.len[i] / 2, l = a.lat[i] + v, x = a.ax[i] + a.ux[i] * s - a.uy[i] * l, y = a.ay[i] + a.uy[i] * s + a.ux[i] * l;
        expect(surTrajet(M.crowd, (px, py) => Math.hypot(px - x, py - y) < 0.4).includes(i), `marcheur ${i}, écart ${v}`).toBe(Math.abs(v) < DV_MAX + 1); } }
    expect(n).toBeGreaterThan(40);
  });
});

describe('changement de monde : la gomme et la fumée restent dans le leur (T244)', () => {
  it('vidées une fois à chaque passage, aller et retour', () => {
    const v = vi.spyOn(M.fx, 'vider');
    for (const m of ['noel', 'jour', 'nuit', 'jour'] as const) { v.mockClear(); changerMonde(m); expect(v, m).toHaveBeenCalledTimes(1); }
    v.mockRestore();
  });
});

describe('au public du concert pendant un changement de monde (T311)', () => {
  for (const autre of ['noel', 'nuit'] as const) it(`jour, ${autre}, jour : son but tombe ou continue sans le bloquer, puis il regagne sa zone`, () => {
    // 29 : le 30 flâne désormais sur le quai sud (T932), trop loin du concert pour en revenir ici
    const i = 29, p = M.peds[i], G = M.goals, go = new Array(M.PED_N).fill(null);
    Object.assign(p.st, { x: 71, y: -64.6, vx: 0, vy: 0 }); G.public = M.crowd;
    G.kind[i] = K_CONCERT; G.ph[i] = 1; G.t[i] = 20; G.x[i] = 71; G.y[i] = -64.6; G.ex[i] = 68; G.ey[i] = -55; G.fx[i] = 71; G.fy[i] = -74.8;
    changerMonde(autre);
    if (autre === 'noel') expect(G.kind[i]).toBe(0);
    changerMonde('jour');
    for (let k = 0; k < 90 * 60; k++) { go.fill(null); stepGoals(G, M.peds, M.PED_AMB, go, [], M.DT); stepPeds(M.peds, [], M.DT, go, M.world.props, M.PED_AMB, []); stepConcert(); if (G.kind[i] !== K_CONCERT && zoneAt(p.st.x, p.st.y) === p.zone) break; }
    expect(G.kind[i]).not.toBe(K_CONCERT); expect(zoneAt(p.st.x, p.st.y)).toBe(p.zone);
  });
});

describe('monde de Noël : la glace est aux patineurs (B400)', () => {
  it('150 s : personne de la foule posé sur la patinoire ni dans un objet ; les promeneurs y patinent', () => {
    noel(true);
    expect(nAbsents()).toBeGreaterThan(8); expect(nAbsents()).toBeLessThan(90);
    let foule = 0, glace = 0, n = 0, bouge = 0;
    for (let k = 0; k < 150 * 60; k++) {
      pas(); if (k % 12 === 0) foule = Math.max(foule, vus(occupe).length);
      for (const p of M.pedSt) { bouge += Math.hypot(p.vx, p.vy) * M.DT; if (k > 40 * 60 && k % 30 === 0) { n++; if (surGlace(p.x, p.y)) glace++; } }
    }
    noel(false);
    expect(bouge).toBeGreaterThan(5000);   // témoin : ils patinent vraiment (m, à eux tous)
    expect(foule).toBe(0); expect(glace / n).toBeGreaterThan(0.35);
  });
  it('un promeneur servi à l\'instant reste au comptoir pendant que la crêpe passe dans sa main, puis repart en patins (B313)', () => {
    noel(true); const p = M.peds[18]; Object.assign(p.st, { x: -20, y: 20, vx: 0, vy: 0 }); M.crepes.hold[18] = 20; p.wait = PRENDRE;
    const x0 = p.st.x, y0 = p.st.y; for (let t = 0; t < PRENDRE - 0.05; t += M.DT) pas(); expect(Math.hypot(p.st.x - x0, p.st.y - y0)).toBeLessThan(0.1);
    for (let t = 0; t < 4; t += M.DT) pas(); expect(Math.hypot(p.st.x - x0, p.st.y - y0)).toBeGreaterThan(1); M.crepes.hold[18] = 0; noel(false);
  });
  it('quelqu\'un sorti de la foule pour un geste ne revient pas prendre une place sur la glace', () => {
    const i = Array.from({ length: M.crowd.n }, (_, k) => k).find(k => !M.crowd.amb.kind[k] && occupe(M.crowd.hx[k], M.crowd.hy[k]))!;
    const p = promote(i); knockPed(M.peds[p], 1, 0); M.minds[p].fr = 1; noel(true); let vu = 0;   // un ami : il me suit dans l'autre monde
    for (let k = 0; k < 30 * 60; k++) { pas(); if (k === 60) M.minds[p].fr = 0; if (!M.crowd.out[i]) vu++; }
    noel(false); const q = promote(i); expect(q).toBe(p); M.promo[p - M.PED_AMB] = -1; M.crowd.out[i] = 0;
    expect(vu).toBe(0); expect(M.crowd.out[i]).toBe(0);
  });
});

describe('retour à Paris', () => {
  it('chacun retrouve la place qu\'il avait en partant, écran noir ; un ami et quelqu\'un au sol ne sont pas déplacés', () => {
    const avant = M.pedSt.slice(0, M.PED_AMB).map(s => [s.x, s.y]); noel(true); for (let k = 0; k < 60 * 60; k++) pas();
    const loin = M.pedSt.slice(0, M.PED_AMB).filter((s, i) => Math.hypot(s.x - avant[i][0], s.y - avant[i][1]) > 5).length; expect(loin).toBeGreaterThan(25);   // témoin
    M.minds[18].fr = 1; M.peds[19].down = 2; const [a, b] = [18, 19].map(i => [M.pedSt[i].x, M.pedSt[i].y]); noel(false);
    for (let i = 0; i < M.PED_AMB; i++) { const v = i === 18 ? a : i === 19 ? b : avant[i]; expect([M.pedSt[i].x, M.pedSt[i].y]).toEqual(v); if (i !== 18 && i !== 19) expect(M.pedSt[i].vx).toBe(0); }
    M.minds[18].fr = 0; M.peds[19].down = 0;
  });
});

describe('éléphants de la nuit et foule', () => {
  /** Plus grand enfoncement (m) d'une personne de la foule dans une bête. */
  const dedans = () => { let m = -9; for (const e of elephantsEtat()) for (const s of [-1, 1]) { const x = e.x + Math.cos(e.h) * s * e.r, y = e.y + Math.sin(e.h) * s * e.r;   // rayon et écart sont égaux (playa.ts)
    for (let i = 0; i < M.crowd.n; i++) if (!M.crowd.out[i]) m = Math.max(m, e.r + SPEC_R - Math.hypot(specX(M.crowd, i) - x, specY(M.crowd, i) - y)); } return m; };
  it('la nuit venue, personne n\'a sa place ni son trajet sur leur piste ; au retour, tous reviennent', () => {
    changerMonde('nuit'); expect(H.nuit).toBe(true); expect(nAbsents()).toBeGreaterThan(5); expect(nAbsents()).toBeLessThan(20);
    let pire = -9, sur = 0; for (let k = 0; k < 60 * 60; k++) { pas(); if (k % 6 === 0) { pire = Math.max(pire, dedans()); sur = Math.max(sur, vus(surPiste).length); } }
    expect(sur).toBe(0); expect(pire).toBeLessThan(0.02);
    changerMonde('jour'); expect(H.nuit).toBe(false); expect(nAbsents()).toBe(0); pas(); expect(M.crowd.out.reduce((n, o) => n + o, 0)).toBe(M.promo.filter(i => i >= 0).length);
  });
  it('même règle que les promeneurs : qui se trouve devant sort de la foule et tombe ; toutes les places prises, il est écarté', () => {
    H.nuit = true; H.t = 0; let pire = -9; for (let k = 0; k < 45 * 60; k++) { pas(); pire = Math.max(pire, dedans()); }   // sans les écarter : dix trajets ou places coupent la piste
    expect(H.chutes.filter(k => k >= M.PED_AMB).length).toBeGreaterThan(0); expect(pire).toBeLessThan(0.05);
    M.promo.fill(0); H.chutes.length = 0; pire = -9; const garde = M.peds.slice(M.PED_AMB).map(p => p.st);
    garde.forEach(s => { s.x = M.PARK[0]; s.y = M.PARK[1]; });
    for (let k = 0; k < 30 * 60; k++) { H.t += M.DT; M.avoid.length = 0; placerElephants(); stepElephants(); stepConcert(); pire = Math.max(pire, dedans()); }
    M.promo.fill(-1); H.nuit = false; expect(pire).toBeLessThan(0.05);
  });
  it('par la porte, d\'un monde à l\'autre : la piste de chacun est libre, et la foule entière revient de jour', () => {
    const suite: [Parameters<typeof changerMonde>[0], (x: number, y: number) => boolean][] = [['nuit', horsDesPieces], ['noel', occupe], ['nuit', horsDesPieces], ['jour', () => false]];   // la nuit : la piste et la grande tente
    for (const [m, libre] of suite) { changerMonde(m); const l = new Set(vus(() => true)), genants = surTrajet(M.crowd, libre); expect(genants.length > 0, m).toBe(m !== 'jour'); expect(nAbsents(), m).toBe(genants.length); expect(genants.filter(i => l.has(i)), m).toEqual([]); }
  });
  it('le public du concert est hors de leur portée', () => { for (let i = 0; i < M.crowd.amb.n0; i++) for (const d of [0, 5, 10]) expect(surPiste(M.crowd.hx[i], M.crowd.hy[i] + d)).toBe(false); });
});
