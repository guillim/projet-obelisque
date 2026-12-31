// La patinoire de Noël (jeu/patinoire.ts) et le traîneau où l'on monte (jeu/traineau.ts) : les animaux tournent, tombent et reviennent ; on ne
// monte que dans un traîneau posé, il fait un tour et rend le joueur à sa halte.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ARRET, HALTE, surGlace, TRAINEAU_T } from '@shared/noel';
import { STATICS } from '@shared/world';
import type { Factice } from './monde-factice';

const rien = vi.hoisted(() => () => {});
const poses = vi.hoisted(() => new Map<string, number[]>());
const H = vi.hoisted(() => ({ noel: true, avance: 0, abri: false, manege: -1 }));
vi.hoisted(() => { (globalThis as { document?: unknown }).document ??= { getElementById: () => null, addEventListener: () => {}, createElement: () => ({ style: {}, getContext: () => null, classList: { add() {}, remove() {} } }) }; });
vi.mock('../src/jeu/monde', async () => (await import('./monde-factice')).mondeFactice());
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: 0, enEntree: () => false }));
vi.mock('../src/jeu/calins', () => ({ lulled: () => false }));
vi.mock('../src/jeu/plaquage', () => ({ busy: () => false }));
vi.mock('../src/jeu/foire', () => ({ setAilleurs: (o: boolean) => { H.manege = o ? 9 : -1; } }));
vi.mock('../src/jeu/biathlon', async () => { const M = await import('../src/jeu/monde'); return { placer: (x: number, y: number, h: number) => Object.assign(M.walker, { x, y, h, vx: 0, vy: 0 }) }; });
vi.mock('../src/decor/efface', async vrai => ({ ...await vrai<object>(), viserSujet: rien }));
vi.mock('../src/audio', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'coupures' ? [] : k === 'sonCommun' ? () => null : rien) }));
vi.mock('../src/input', () => ({ look: { tapes: 0, dx: 0, dy: 0 }, touchesTenues: () => false }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => H.noel, heureTraineau: (t: number) => t + H.avance, avancerTraineau: (s: number) => { H.avance += s; }, betesNoel: () => ({ poser: (e: string, i: number, ...v: number[]) => { poses.set(e + i, v); }, fin: rien }) }));

const M = await import('../src/jeu/monde') as unknown as Factice;
const { setNowMs } = await import('../src/jeu/etat');
const pat = await import('../src/jeu/patinoire'), vol = await import('../src/jeu/traineau');
let t = 5; const image = (n: number, f?: () => void) => { for (let i = 0; i < n; i++) { t += 1 / 60; setNowMs(t * 1000); f?.(); vol.pasTraineau(); pat.imagePatinoire(t); } };
beforeAll(() => { Object.assign((M as unknown as { body: object }).body, { classList: { add: rien, remove: rien }, dataset: {} }); Object.assign(M.walker, { x: -60, y: 60, vx: 0, vy: 0 }); M.pedSt.forEach((s, i) => { s.x = 80; s.y = 80 + i; s.vx = s.vy = 0; }); image(2); });

describe('animaux de la patinoire', () => {
  it('60 s : chacun bouge, sans saut, les pingouins sur la glace et loin des réverbères', () => {
    const l = [...poses.keys()]; expect(l.length).toBe(24); const parcours = new Map(l.map(k => [k, 0])); let saut = 0, hors = 0, mur = 0; const avant = new Map(l.map(k => [k, poses.get(k)!]));
    image(3600, () => { for (const k of l) { const p = poses.get(k)!, q = avant.get(k)!, d = Math.hypot(p[0] - q[0], p[1] - q[1]); saut = Math.max(saut, d); parcours.set(k, parcours.get(k)! + d); avant.set(k, p); expect(p.every(Number.isFinite)).toBe(true);
      if (k.startsWith('pingouin')) { if (!surGlace(p[0], p[1])) hors++; if (STATICS.some(c => c.kind === 'circle' && Math.hypot(c.x - p[0], c.y - p[1]) < c.r + 0.2)) mur++; } } });
    expect(Math.min(...parcours.values())).toBeGreaterThan(5); expect(saut).toBeLessThan(0.12); expect([hors, mur]).toEqual([0, 0]); });
  it('un pingouin bousculé glisse loin sans quitter la glace, puis reprend sa place dans la file', () => {
    const p = pat.etatPatinoire().pingouins[4]; Object.assign(M.walker, { x: p.x, y: p.y, vx: 6, vy: 1 }); image(2); Object.assign(M.walker, { x: -60, y: 60, vx: 0, vy: 0 }); expect(pat.etatPatinoire().bouscules).toBeGreaterThan(0);
    const d = pat.etatPatinoire().pingouins.find(q => q.libre === 1)!; expect(d.v).toBeGreaterThan(5); let loin = 0; image(240, () => { const q = pat.etatPatinoire().pingouins[4]; loin = Math.max(loin, Math.hypot(q.x - p.x, q.y - p.y)); expect(surGlace(q.x, q.y, 0.2)).toBe(true); });
    expect(loin).toBeGreaterThan(4); image(60 * 60); expect(pat.etatPatinoire().pingouins.every(q => q.libre === 0)).toBe(true); });
  it('un bonhomme percuté éclate, puis se reforme', () => { const p = poses.get('bonhomme2')!; Object.assign(M.walker, { x: p[0], y: p[1], vx: 5, vy: 0 }); image(1); expect(pat.etatPatinoire().bonshommes[2]).toBe(0); Object.assign(M.walker, { x: -60, y: 60, vx: 0 }); image(60 * 6); expect(pat.etatPatinoire().bonshommes[2]).toBe(1); });
  it('un lapin détale quand on approche', () => { const p = pat.etatPatinoire().lapins[1]; Object.assign(M.walker, { x: p.x + 1.5, y: p.y, vx: 0, vy: 0 }); image(90); const q = pat.etatPatinoire().lapins[1]; expect(Math.hypot(q.x - M.walker.x, q.y - M.walker.y)).toBeGreaterThan(4); });
});
describe('traîneau du Père Noël', () => {
  const u = () => vol.etatTraineau().u;
  it('on y monte seulement quand il est posé et tout près', () => {
    Object.assign(M.walker, { x: HALTE.x + 2.6, y: HALTE.y - 2, vx: 0, vy: 0 }); H.avance += ARRET + 20 - u(); image(1); expect(vol.usageTraineau.pret()).toBe(false); expect(vol.usageTraineau.prend()).toBe(false);
    H.avance += TRAINEAU_T - u() + 1; image(1); expect(vol.usageTraineau.pret()).toBe(true); M.walker.x += 6; image(1); expect(vol.usageTraineau.pret()).toBe(false); });
  it('posé, il arrête un corps', () => { Object.assign(M.walker, { x: HALTE.x + 0.1, y: HALTE.y - 6 }); image(1); expect(Math.abs(M.walker.x - HALTE.x)).toBeGreaterThan(1); });
  it('à bord : il part aussitôt, je suis assis dedans là-haut, et il me rend à la halte', () => {
    vi.useFakeTimers(); vol.monterTraineau(); expect([vol.etatTraineau().abord, H.manege]).toEqual([true, 9]); const o = {} as { x: number; y: number; lift: number; wagon?: THREE.Matrix4 }; let haut = 0, ecart = 0, n = 0;
    while (vol.etatTraineau().abord && n++ < 60 * 80) { image(1); vi.advanceTimersByTime(17); vol.poseTraineau(o as never); if (vol.etatTraineau().abord) { const s = vol.etatTraineau(); haut = Math.max(haut, o.lift); ecart = Math.max(ecart, Math.hypot(o.x - s.x, o.y - s.y, o.lift - s.z)); vol.vueTraineau(1 / 60); expect(M.camera.position.y).toBeGreaterThan(1); } }
    vi.useRealTimers(); expect(n / 60).toBeGreaterThan(40); expect(n / 60).toBeLessThan(50); expect(haut).toBeGreaterThan(8); expect(ecart).toBeLessThan(2.4); expect(H.manege).toBe(-1); expect(Math.hypot(M.walker.x - HALTE.x, M.walker.y - HALTE.y)).toBeLessThan(5); });
  it('quitter Noël en vol me fait descendre', () => { vol.monterTraineau(); image(60); H.noel = false; image(1); expect([vol.etatTraineau().abord, H.manege]).toEqual([false, -1]); H.noel = true; });
});
