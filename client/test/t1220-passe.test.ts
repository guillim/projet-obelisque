// T1220 à T1223 : passe sur ce qui tremblait. Bras droit de la course, corps emporté par la rame, étreinte à côté d'un tiers, demi-tour en
// trottinette. Chaque tremblement est compté de la même façon : un aller et retour d'un pas au suivant.
import { describe, expect, it, vi } from 'vitest';
import { makeBody } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { M_ROULE, makeMonture, makeTrotts, monter, pasTrott, rendre } from '@shared/trottinette';
import { banc } from './banc-pose';
import { B, CLIPS, FS } from '../src/personnages/squelette';

const M = vi.hoisted(() => ({}) as Record<string, any>);
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', async () => (await import('./module-souple')).souple(M));
vi.mock('../src/jeu/voiture', () => ({ driving: 0, mode: 'foot', myState: () => ({}) }));
vi.mock('../src/jeu/coups', () => ({ bodyOf: (k: number) => (k >= 0 ? M.peds[k] : M.meBody), K_ME: -2, keyOfHug: (id: number) => (id <= -1000 ? -1000 - id : -2), NOBODY: -9 }));
vi.mock('../src/jeu/plaquage', () => ({ canAct: () => true, knockKey: rien }));
vi.mock('../src/jeu/pnj', () => ({ NPC_BLEND: 0.3 }));
vi.mock('../src/jeu/escalade', () => ({ garde: rien, niveauDistant: () => true, pasDe: () => undefined }));
vi.mock('../src/jeu/emoticones', () => ({ npcReact: rien }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/jeu/foule', () => ({ promote: () => -1 }));
vi.mock('../src/input', () => ({ releaseAll: rien }));
vi.mock('../src/audio', () => ({ thud: rien, whoosh: rien }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1, roster: new Map() }, sendBalloon: rien, sendHug: rien, sendNpc: rien, sendState: rien }));

/** Allers et retours de plus de `seuil` d'un point à l'autre de la suite. */
const allers = (s: number[], seuil: number) => { let n = 0; for (let i = 2; i < s.length; i++) { const a = s[i - 1] - s[i - 2], b = s[i] - s[i - 1]; if (a * b < 0 && Math.min(Math.abs(a), Math.abs(b)) > seuil) n++; } return n; };

describe('T1220 : le bras droit de la course', () => {
  it('fait le geste du gauche, en miroir, une demi-foulée plus tard', () => {
    for (const nom of ['trot', 'course'] as const) for (const b of ['clavicle', 'upperarm', 'lowerarm', 'hand']) {
      const c = CLIPS[nom], d = c.data, l = B[b + '_l' as keyof typeof B] as number, r = B[b + '_r' as keyof typeof B] as number; let pire = 0;
      const lu = (os: number, f: number, k: number) => { const g = f % c.n, i = Math.floor(g), u = g - i, p = i * FS + os * 4, q = (i + 1) % c.n * FS + os * 4, s = d[p] * d[q] + d[p + 1] * d[q + 1] + d[p + 2] * d[q + 2] + d[p + 3] * d[q + 3] < 0 ? -1 : 1; return d[p + k] * (1 - u) + d[q + k] * s * u; };
      for (let f = 0; f < c.n; f++) { const L = [0, 1, 2, 3].map(k => lu(l, f + c.n / 2, k)), R = [0, 1, 2, 3].map(k => lu(r, f, k)), n = Math.hypot(...L) * Math.hypot(...R);
        pire = Math.max(pire, 2 * Math.acos(Math.min(1, Math.abs(-L[0] * R[0] - L[1] * R[1] + L[2] * R[2] + L[3] * R[3]) / n)) * 57.3); }
      expect(pire, `${nom} ${b}`).toBeLessThan(4);
    }
  });
});

describe('T1221 : le corps à bord d\'un train', () => {
  it('à 80 km/h, les os par rapport au plancher sont ceux du même pas sur un sol immobile', async () => {
    const os = [0, 5, 9, 13, 16, 20];
    const suite = async (V: number, dedans = false) => { const { P, J } = await banc(1); P.hide(0); P.look(0, 0, 0x808080); P.probe(0); const out: number[][] = [];
      for (let k = 0; k < 150; k++) { const t = 100 + k / 60, m = 1.4 * k / 60, s = V * k / 60; P.pose(0, { x: m, y: dedans ? s : 0, h: 0, phase: 0, speed: 1.4, porteX: 0, porteY: dedans ? 0 : s }, t); if (k > 60) out.push(os.flatMap(o => [J[o * 3], J[o * 3 + 1], J[o * 3 + 2]])); }
      return out; };
    const sol = await suite(0), train = await suite(22), avec = await suite(22, true); let pire = 0, temoin = 0;
    sol.forEach((a, i) => a.forEach((v, k) => { pire = Math.max(pire, Math.abs(v - train[i][k])); if (k % 3 !== 2) temoin = Math.max(temoin, Math.abs(v - avec[i][k])); }));
    expect(sol.length).toBeGreaterThan(80); expect(pire).toBeLessThan(1e-6);
    // témoin : la marche de la rame comptée dans la sienne, comme avant, les jambes ne font plus le même pas
    expect(temoin).toBeGreaterThan(0.05);
  });
});

describe('T1222 : une étreinte à côté d\'un tiers', () => {
  it('je tiens ma place, le tiers s\'écarte ; sans étreinte, il me repousse', async () => {
    const { hugPair, posing, sepFromPeople, tenirEtreintes } = await import('../src/jeu/calins');
    const essai = (etreinte: boolean) => { const me = makeBody(makeWalker(0, 0, 0)), ami = makeBody(makeWalker(0.82, 0, Math.PI)), tiers = makeBody(makeWalker(-0.3, 0.3, 0)); ami.st.vx = 1;
      Object.assign(M, { meBody: me, walker: me.st, peds: [ami, tiers], promo: [], pedGo: [], shown: () => true, PED_AMB: 2, PED_N: 2, minds: [], DT: 1 / 60, crepes: { passe: -1 } });
      hugPair.clear(); posing.clear(); if (etreinte) { hugPair.set(1, -1000).set(-1000, 1); posing.set(1, 1e9).set(-1000, 1e9); }
      tenirEtreintes(); for (let i = 0; i < 30; i++) sepFromPeople();
      return { bouge: Math.hypot(me.st.x, me.st.y), ecart: Math.hypot(tiers.st.x - me.st.x, tiers.st.y - me.st.y), v: ami.st.vx, go: M.pedGo[0] }; };
    const o = essai(true), n = essai(false);
    expect(o.bouge).toBeLessThan(0.001); expect(o.ecart).toBeGreaterThan(0.7); expect(o.v).toBe(0); expect(o.go).toMatchObject({ speed: 0, attend: true });
    expect(n.bouge).toBeGreaterThan(0.02); expect(n.v).toBe(1); expect(n.go).toBeUndefined();
    hugPair.clear(); posing.clear();
  });
});

describe('T1223 : le demi-tour en trottinette', () => {
  it('manche en arrière : la vitesse descend puis reste, sans saccade, et le demi-tour se fait', () => {
    const l = makeTrotts(), s = makeWalker(30, -30, 0), m = makeMonture(), v: number[] = [], seul = { cars: [], props: [], gens: [], n: 0 };
    rendre(l[0], { x: 30, y: -30, h: 0 }); monter(m, l, 0);
    for (let i = 0; i < 40; i++) pasTrott(m, l, s, 0, 0, seul, 1 / 60);
    expect(m.e).toBe(M_ROULE);
    for (let i = 0; i < 60; i++) pasTrott(m, l, s, 1, 0, seul, 1 / 60);
    for (let i = 0; i < 240; i++) { pasTrott(m, l, s, -1, 0, seul, 1 / 60); v.push(m.v); }
    expect(allers(v, 0.005)).toBeLessThanOrEqual(1); expect(Math.cos(s.h)).toBeLessThan(-0.95);
  });
});
