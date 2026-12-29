// T311 : des promeneurs vont se joindre au public du concert, et les initiatives spontanées prennent aussi des spectateurs. Les vrais modules
// jeu/pnj.ts et jeu/foule.ts avec la vraie foule, dans l'ordre de jeu/pas.ts (pensées, promeneurs, foule).
import { beforeEach, vi } from 'vitest';
import { auPublic, K_CONCERT, makeGoals } from '@shared/but';
import { SPEC_N } from '@shared/concert';
import { stepPeds } from '@shared/peds';
import type { Factice } from './monde-factice';

const rien = vi.hoisted(() => () => {});
const H = vi.hoisted(() => ({ noel: false, calins: [] as [number, number][], suivi: null as null | { x: number; y: number; h: number; v: number; car: boolean } }));
vi.mock('../src/jeu/monde', async () => {
  const { mondeFactice } = await import('./monde-factice'), { makeCrepes } = await import('@shared/crepes'), M = mondeFactice();
  return { ...M, crepes: makeCrepes(M.PED_AMB), cands: [], movers: [], spontRng: { r: 977, me: 0 }, allCarStates: [], fleetModels: [], people: { ...M.people, silhouette: (k: number) => k } };
});
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: 0, myState: () => 0 }));
vi.mock('../src/jeu/calins', () => ({ dropFriend: rien, leadOf: () => H.suivi, onHug: (a: number, b: number) => { H.calins.push([a, b]); }, ridOfKey: () => 0, posing: new Map(), PEDK: (i: number) => i }));
vi.mock('../src/jeu/coups', async () => {
const M = await import('../src/jeu/monde'); return { K_ME: -2, pedAct: new Array(64).fill(-1), impacts: [], bodyOf: (k: number) => k < 0 ? M.meBody : M.peds[k], hugLulled: () => false, hugOfKey: (k: number) => k, remoteShielded: () => false, strike: rien, kickBy: rien, pickKick: () => 0, pickPunch: () => 0, setAct: rien, hitAct: () => 0, bouscule: rien, enLAir: () => false, deLoin: () => 1, sonDe: () => 1 }; });
vi.mock('../src/jeu/plaquage', () => ({ npcDuo: () => false }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/jeu/emoticones', () => ({ npcDit: rien }));
vi.mock('../src/jeu/explosions', () => ({ horsService: () => false, obstacle: rien }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => H.noel }));
vi.mock('../src/densite', () => ({ fleeBonus: () => 0 }));
vi.mock('../src/people', () => ({ ACT_TAKE: 1 }));
vi.mock('../src/audio', () => ({ ding: rien, whoosh: rien, thud: rien }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1 }, sendGuard: rien, sendState: rien, sendGrimpe: rien }));

// T311_LONG=1 : 20 minutes sur cinq graines (mesure) ; sinon 5 minutes sur une
export const LONG = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T311_LONG, DUREE = LONG ? 1200 : 300, GRAINES = LONG ? 5 : 1;
export const M = await import('../src/jeu/monde') as unknown as Factice & { goals: ReturnType<typeof makeGoals>; spontRng: { r: number; me: number }; meBody: Factice['meBody']; crepes: { line: number[] } };
export const { stepNpcs } = await import('../src/jeu/pnj');
export const { promote, stepConcert } = await import('../src/jeu/foule');
M.goals.public = M.crowd;
export const G = M.goals, c = M.crowd, walker = M.meBody.st;

export function pas(): void { stepNpcs(); stepPeds(M.peds, [], M.DT, M.pedGo, M.world.props, M.PED_AMB, []); stepConcert(); }
export const dort = (s: number) => { for (let k = 0; k < s * 60; k++) pas(); };
/** Fait tourner jusqu'à ce que f soit vrai ; rend le temps écoulé (s), ou -1. */
export function jusqua(f: () => boolean, max: number): number { for (let k = 0; k < max * 60; k++) { if (f()) return k / 60; pas(); } return -1; }
export const enRoute = () => { for (let i = 0; i < M.PED_AMB; i++) if (G.kind[i] === K_CONCERT && !auPublic(G, i) && G.t[i] > 0) return i; return -1; };
export const arrive = () => { for (let i = 0; i < M.PED_AMB; i++) if (G.kind[i] === K_CONCERT && auPublic(G, i)) return i; return -1; };
export const loinDesSpectateurs = (i: number) => { let d = 9; for (let j = 0; j < SPEC_N; j++) if (!c.out[j]) d = Math.min(d, Math.hypot(c.hx[j] - M.pedSt[i].x, c.hy[j] - M.pedSt[i].y)); return d; };
/** Graine d'une partie : d'autres tirages de buts et d'initiatives. */
export const graine = (n: number) => { G.r = 5151 + n * 977; M.spontRng.r = 977 + n * 7919; M.spontRng.me = 0; };
beforeEach(() => { H.calins.length = 0; H.noel = false; H.suivi = null; walker.x = -60; walker.y = -100; });

export const depart = M.pedSt.map(q => ({ x: q.x, y: q.y }));
/** Tout le monde à sa place de départ, debout, sans but, la foule entière. */
export function raz(): void {
  for (let i = 0; i < M.PED_AMB; i++) { const p = M.peds[i]; Object.assign(p.st, depart[i], { vx: 0, vy: 0 }); Object.assign(p, { down: 0, stag: 0, lull: 0, tk: 0, tilt: 0, z: 0 }); G.kind[i] = 0; }
  for (let i = 0; i < c.n; i++) { c.ox[i] = c.oy[i] = 0; c.act[i] = c.out[i] = 0; } M.promo.fill(-1); M.crepes.line.length = 0; (M.crepes as unknown as { arr: Int16Array }).arr?.fill(-1); G.ret.fill(0); G.au.fill(0); G.t.fill(0); G.cd.fill(0);
}
export { H };
