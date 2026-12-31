// L'allure du cycliste furieux (T866b) et de l'agent au sifflet (T869b) : mains au guidon, pieds aux pédales, pied au sol à l'arrêt, main
// sur le vélo poussé, vélo laissé debout quand on le renverse, un coup de sonnette ou de sifflet par compte. Avec le code de pose du jeu.
import * as THREE from 'three';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Caractere, Caracteres } from '@shared/comportements/caracteres/etat';
import { AGENT, CYCLISTE } from '@shared/comportements/caracteres/postes';
import { G } from '@shared/comportements/caracteres/textes';
import { EN_SELLE, POUSSE } from '@shared/comportements/caracteres/velo';
import type { Ped } from '@shared/peds';
import { creerVelo } from '../src/jeu/velo-caractere';
import type { Pose } from '../src/people';
import { APPUI, type Atelier } from '../src/personnages/caracteres/allure';
import { lecteur } from '../src/personnages/caracteres/objets';
import { ALLURES } from '../src/personnages/caracteres/registre';
import { A_COTE, PIED_A_TERRE, SELLES } from '../src/personnages/selle';
import { B } from '../src/personnages/squelette';
import { banc, marcheur, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';

const sons = vi.hoisted(() => ({ sonnette: vi.fn(), coupDeSifflet: vi.fn() }));
vi.mock('../src/audio', async o => ({ ...await o<object>(), ...sons }));

let bc: Banc;
beforeAll(async () => { bc = await banc(12); await chargerPaquet(bc, true); for (let i = 0; i < 12; i++) bc.P.habiller(i, ALLURES[i % 2 ? AGENT : CYCLISTE].habit); bc.P.commit(0, 0); }, 60000);
const NUMEROS: Record<number, number[]> = {
  [CYCLISTE]: [G.REPOS, G.EPOUSSETE, G.RAIDE, G.PEDALE, G.SONNE, G.PIED_A_TERRE, G.SONNE_VITE, G.SALUT_VELO, G.PEINTURE, G.POUSSE, G.REMONTE],
  [AGENT]: [G.REPOS, G.EPOUSSETE, G.RAIDE, G.CIRCULATION, G.SIFFLE, G.BANDES, G.REVENEZ, G.FILE, G.STOP, G.PROCES, G.RELIT, G.POUR_MOI],
};
/** Os dans le repère du corps (devant, haut, sa droite). */
const os = (b: number): THREE.Vector3 => { const J = bc.J, c = Math.cos(J[66]), n = Math.sin(J[66]), x = J[b * 3], z = J[b * 3 + 2]; return new THREE.Vector3(x * c + z * n, J[b * 3 + 1], z * c - x * n); };
const posture = (qui: number, geste: number, tg: number) => ({ carac: qui, geste, gesteT: tg, maintien: APPUI, viseX: 1.3, viseY: 0, viseZ: 0.2, viseCas: 0 });

/** Le cycliste et son vélo, menés comme par jeu/rendu.ts ; `engin` : où le vélo est dessiné. */
function cycliste(i: number, hz: number) {
  const m = marcheur(bc, i, 3, hz), v = creerVelo(), engin = { x: 0, y: 0, h: 0, roulis: 0, n: 0 };
  return { m, engin, joue(nom: string, geste: number, sec: number, vit: number, velo: number, plus: Partial<Pose> = {}): void {
    m.pas(nom, Math.round(sec * hz), vit, 5, k => {
      const q = { x: m.s.x, y: m.s.y, h: m.s.h, phase: 0, speed: m.s.v, tilt: 0, ...posture(CYCLISTE, geste, k / hz), ...plus } as Pose;
      const p = { st: { x: m.s.x, y: m.s.y, h: m.s.h, vx: m.s.v * Math.cos(m.s.h), vy: m.s.v * Math.sin(m.s.h) }, z: 0, fly: { alt: 0 }, duo: 0 } as unknown as Ped;
      v.poser(q, p, velo); v.dessiner({ poser: (_g, _id, x, y, h, roulis) => { Object.assign(engin, { x, y, h, roulis }); engin.n++; } }); v.suivre(1 / hz); return q;
    });
  } };
}
const S = SELLES[1]!, CORPS = [0, 4, 8];
const poignee = (z: number): THREE.Vector3 => new THREE.Vector3(S.mains[0] - 0.07, S.mains[1] + 0.02, z * S.mains[2]);

describe('cycliste : le vélo du parc sous lui', () => {
  it('il roule : les deux mains au guidon, chaque pied sur sa pédale, quel que soit le tour', () => {
    for (const i of CORPS) { const c = cycliste(i, 60); c.joue('', G.PEDALE, 2, 4.5, EN_SELLE);
      for (let k = 0; k < 12; k++) { c.joue('', G.PEDALE, 0.1, 4.5, EN_SELLE); const ou = `${i} ${k}`;
        expect(os(B.hand_l).distanceTo(poignee(-1)), `${ou} g`).toBeLessThan(0.05); expect(os(B.hand_r).distanceTo(poignee(1)), `${ou} d`).toBeLessThan(0.05);
        const g = os(B.foot_l), d = os(B.foot_r); g.z = d.z = 0; expect(g.distanceTo(d), `${ou} pédales`).toBeCloseTo(2 * S.rayon, 1); expect(d.x + g.x, ou).toBeCloseTo(2 * (S.pieds[0] - 0.1), 1); }
    }
  });
  it('à l\'arrêt : pied gauche au sol, l\'autre sur la pédale ; il montre le vélo peint d\'une main, l\'autre tient le guidon', () => {
    for (const i of CORPS) { const c = cycliste(i, 60); c.joue('', G.REPOS, 1, 0, 0); const sol = os(B.foot_l).y;
      c.joue('', G.PIED_A_TERRE, 1.5, 0, EN_SELLE); const f = os(B.foot_l);
      expect(Math.abs(f.y - sol), `${i} ${f.y} ${sol}`).toBeLessThan(0.05); expect(f.z).toBeCloseTo(PIED_A_TERRE.z, 1); expect(os(B.foot_r).y).toBeGreaterThan(sol + 0.08);
      expect(os(B.hand_l).distanceTo(poignee(-1))).toBeLessThan(0.07);
      c.joue('', G.PEINTURE, 0.75, 0, EN_SELLE); const h = os(B.hand_l);
      expect(h.x, `${i} avant`).toBeGreaterThan(0.1); expect(h.z, `${i} main`).toBeLessThan(poignee(-1).z - 0.2); expect(h.distanceTo(poignee(-1))).toBeGreaterThan(0.2); expect(os(B.hand_r).distanceTo(poignee(1))).toBeLessThan(0.07); }
  });
  it('à pied : la main droite sur la poignée du vélo tel qu\'il est dessiné, en marchant et quel que soit le geste', () => {
    for (const i of CORPS) for (const g of [G.POUSSE, G.RAIDE, G.SALUT_VELO, G.SONNE_VITE]) { const c = cycliste(i, 60); c.joue('', g, 2, 1.2, POUSSE);
      const e = c.engin, s = c.m.s, dx = e.x - s.x, dy = e.y - s.y, r = e.roulis, y = S.mains[1] + 0.02;
      expect(Math.hypot(dx, dy)).toBeCloseTo(Math.hypot(A_COTE.x, A_COTE.z), 2);
      // la poignée gauche du vélo couché de r, dans le repère du corps
      const but = new THREE.Vector3(dx + S.mains[0] - 0.07, y, -dy - S.mains[2] + y * r);
      expect(os(B.hand_r).distanceTo(but), `${i} ${g}`).toBeLessThan(0.05); }
  });
  it('pris dans les bras, il lâche : le vélo reste où il est, sur sa béquille, puis revient sous sa main', () => {
    const c = cycliste(0, 60); c.joue('', G.PEDALE, 1, 0, EN_SELLE); const x = c.engin.x;
    c.joue('', G.REPOS, 1, 1.2, POUSSE, { tilt: 0.4 }); expect(c.m.s.x - x).toBeGreaterThan(0.8); expect(Math.abs(c.engin.x - x)).toBeLessThan(0.1); expect(c.engin.roulis).toBeGreaterThan(0.1);
    c.joue('', G.POUSSE, 2.5, 0, POUSSE); expect(Math.abs(c.engin.x - c.m.s.x - A_COTE.x)).toBeLessThan(0.02);
    const n = c.engin.n; c.joue('', G.REPOS, 0.5, 0, 0); expect(c.engin.n).toBe(n);
  });
  it('s\'arrêter, sonner, montrer, saluer, descendre, pousser, remonter : ni main ni pied ne saute (60 et 120 images/s)', () => {
    for (const hz of [60, 120]) for (const i of [0, 4]) { const c = cycliste(i, hz); c.joue('', G.PEDALE, 1, 4.5, EN_SELLE);
      for (const f of [1, 0.15]) { for (const g of [G.PIED_A_TERRE, G.SONNE_VITE, G.PEINTURE, G.SALUT_VELO]) c.joue('selle', g, f, 0, EN_SELLE);
        c.joue('descend', G.POUSSE, f, 1.2, POUSSE); c.joue('descend', G.REMONTE, f, 0, EN_SELLE); c.joue('selle', G.PEDALE, f, 3, EN_SELLE); c.joue('selle', G.SONNE, f, 3, EN_SELLE); }
      // bousculé en selle : arraché en moins d'un quart de seconde
      c.joue('pris', G.REPOS, 0.6, 0, EN_SELLE, { tilt: 0.001 });
      const ou = `${hz} ${i} ${JSON.stringify(c.m.sauts)}`; for (const s of ['selle mains', 'selle pieds', 'descend mains', 'descend pieds']) expect(c.m.sauts[s], ou).toBeLessThan(hz === 60 ? 0.09 : 0.05);
      expect(Math.max(c.m.sauts['pris mains'], c.m.sauts['pris pieds']), ou).toBeLessThan(hz === 60 ? 0.125 : 0.065);
    }
  });
});

describe('les deux', () => {
  it('un geste pour chaque numéro de leur conduite, et aucun de trop', () => { for (const q of [CYCLISTE, AGENT]) expect(Object.keys(ALLURES[q].gestes).map(Number).sort((a, b) => a - b)).toEqual([...NUMEROS[q]].sort((a, b) => a - b)); });
  it('l\'agent change de geste, est coupé, marche : ni main ni pied ne saute (60 et 120 images/s)', () => {
    for (const hz of [60, 120]) { const m = marcheur(bc, 1, 0, hz), n = hz / 60; m.pas('', 60, 0, 4, k => posture(AGENT, G.REPOS, k / hz));
      for (const f of [230, 7, 25]) for (const g of NUMEROS[AGENT]) m.pas('g', f * n, 0, 4, k => posture(AGENT, g, k / hz));
      m.pas('g', 60 * n, 1.2, 4, k => posture(AGENT, G.RELIT, k / hz));
      const ou = `${hz} ${JSON.stringify(m.sauts)}`; expect(m.sauts['g mains'], ou).toBeLessThan(hz === 60 ? 0.08 : 0.045); expect(m.sauts['g pieds'], ou).toBeLessThan(hz === 60 ? 0.08 : 0.045); }
  });
  it('STOP : la main gauche au bout du bras, à hauteur d\'épaule', () => {
    for (const i of [1, 5, 9]) { marcheur(bc, i, 0, 60).pas('', 90, 0, 4, k => posture(AGENT, G.STOP, k / 60)); const h = os(B.hand_l); expect(h.x, `${i}`).toBeGreaterThan(0.45); expect(Math.abs(h.y - os(B.upperarm_l).y)).toBeLessThan(0.2); }
  });
});

/** Ses objets, joués : matrice de chacun à la dernière image. */
function objets(qui: number, slot: number) {
  const mats: (THREE.Matrix4 | null)[] = [], k = lecteur((i, b, o, r) => bc.P.os(i, b, o, r)); let vetements = 0;
  const maj = ALLURES[qui].objets!({ objet() { const n = mats.push(null) - 1; return { poser(m: THREE.Matrix4) { mats[n] = m.clone(); } }; }, vetement() { vetements++; } } as Atelier);
  const c = { qui, geste: 0, tg: 0, klaxons: 5 } as Caractere, s = { c: [] } as unknown as Caracteres, m = marcheur(bc, slot, 0, 60);
  const p = { st: m.s } as unknown as Ped;
  return { c, mats, vetements: () => vetements, joue(geste: number, sec: number, chaque?: () => void) { m.pas('', Math.round(sec * 60), 0, 4, j => {
    // l'image d'avant : ses os sont ceux que les objets lisent
    c.geste = geste; c.tg = j / 60; if (j) { mats.fill(null); expect(k.lire(slot)).toBe(true); maj(c, k, p, 1 / 60, { s, volume: 1 }); chaque?.(); } return posture(qui, geste, j / 60); }); } };
}
describe('objets et sons', () => {
  beforeEach(() => { sons.sonnette.mockClear(); sons.coupDeSifflet.mockClear(); });
  it('un son par compte de klaxons, aucun à la première image', () => {
    for (const [qui, slot, f] of [[CYCLISTE, 0, sons.sonnette], [AGENT, 1, sons.coupDeSifflet]] as const) { const o = objets(qui, slot); o.joue(G.REPOS, 0.2); expect(f).toHaveBeenCalledTimes(0);
      o.c.klaxons++; o.joue(G.REPOS, 0.2); expect(f).toHaveBeenCalledTimes(1); o.c.klaxons++; o.joue(G.REPOS, 0.2); expect(f).toHaveBeenCalledTimes(2); f.mockClear(); }
  });
  it('l\'agent : bâton toujours là, qui ne saute pas en passant sous le bras ; carnet, feuille et stylo quand il s\'en sert', () => {
    // ordre de création : gants, moustache, bâton, sifflet, carnet, feuille, stylo
    const o = objets(AGENT, 1), BAT = 3, SIF = 4, CAR = 5, FEU = 6, STY = 7, a = new THREE.Vector3(), b = new THREE.Vector3(); let saut = 0, vu = false;
    const suit = () => { a.setFromMatrixPosition(o.mats[BAT]!); if (vu) saut = Math.max(saut, a.distanceTo(b)); vu = true; b.copy(a); expect(o.mats[SIF]).not.toBeNull(); };
    o.joue(G.CIRCULATION, 1, suit); expect(o.mats[CAR]).toBeNull();
    o.joue(G.PROCES, 1.5, suit); expect(o.mats[CAR]).not.toBeNull(); expect(o.mats[STY]).not.toBeNull(); expect(o.mats[FEU]).toBeNull();
    o.joue(G.POUR_MOI, 2.8, suit); expect(o.mats[FEU]).not.toBeNull(); expect(o.mats[STY]).toBeNull();
    o.joue(G.POUR_MOI, 3.8, suit); expect(o.mats[FEU]).toBeNull(); o.joue(G.CIRCULATION, 1, suit); expect(o.mats[CAR]).toBeNull();
    expect(saut).toBeLessThan(0.1); expect(saut).toBeGreaterThan(0);
  });
});
