// T242 : ce que le jeu (jeu/pnj.ts) donne à la file du camion et aux buts : le mobilier debout, et une règle des sosies qui voit les suiveurs.
import { beforeEach, expect, it, vi } from 'vitest';
import type { Factice } from './monde-factice';

const H = vi.hoisted(() => ({ file: [] as unknown[][], buts: [] as unknown[][], M: {} as Record<string, unknown> }));
const rien = () => {}, vide = () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : rien) });
vi.mock('@shared/crepes', async o => ({ ...await o<object>(), stepCrepes: (...a: unknown[]) => { H.file.push(a); return false; } }));
vi.mock('@shared/but', async o => ({ ...await o<object>(), stepGoals: (...a: unknown[]) => { H.buts.push(a); } }));
vi.mock('../src/jeu/monde', async () => (await import('./module-souple')).souple(H.M));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', myState: rien }));
vi.mock('../src/jeu/coups', async () => ({ ...vide(), K_ME: -1, bodyOf: (k: number) => k < 0 ? H.M.meBody : (H.M.peds as unknown[])[k], hugLulled: () => false }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/net', () => ({ net: { online: false }, sendGuard: rien, sendState: rien }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => false }));
vi.mock('../src/people', () => ({ ACT_TAKE: 9 }));
for (const m of ['plaquage', 'foule', 'escalade', 'emoticones']) vi.doMock(`../src/jeu/${m}`, vide);
// posing est une vraie table : les réactions y lisent qui fait un geste
vi.doMock('../src/jeu/calins', () => ({ ...vide(), posing: new Map() }));
vi.doMock('../src/audio', vide);

const { mondeFactice } = await import('./monde-factice'), { makeCrepes, VENDOR } = await import('@shared/crepes'), { MODELES, PLACES } = await import('../src/personnages/sosies');
const SLOT_MOI = 42, corps = (i: number) => i === SLOT_MOI ? 9 : PLACES[i] % MODELES;
let W: Factice, stepNpcs: () => void, crepes: ReturnType<typeof makeCrepes>;
beforeEach(async () => {
  W = mondeFactice(); crepes = makeCrepes(36);
  Object.assign(H.M, W, { crepes, goals: {}, cands: [], movers: [], pedVus: 36, spontRng: { r: 1, cd: 1e9 }, walker: { x: -60, y: -100, vx: 0, vy: 0, h: 0 } });
  H.M.people = { silhouette: corps }; ({ stepNpcs } = await import('../src/jeu/pnj')); H.file.length = H.buts.length = 0;
});

it('la file et les buts reçoivent le mobilier debout', () => {
  stepNpcs();
  expect(H.file[0][7]).toBe(W.world.props); expect(W.world.props.length).toBeGreaterThan(20); expect(H.buts[0][7]).toBe(W.world.props);
});
it('n’est pas appelé qui a le corps d’un suiveur dont le meneur est dans la file, du vendeur ou le mien', () => {
  const L = W.peds.findIndex((p, i) => p.lead < 0 && W.peds[i + 1].lead === i && corps(i + 1) !== corps(VENDOR)), seuls = W.peds.map((_, i) => i).filter(i => i < 36 && i !== VENDOR && W.peds[i].grp < 0);
  const sosie = seuls.find(i => corps(i) === corps(L + 1))!, autre = seuls.find(i => corps(i) === corps(VENDOR))!;
  const refuse = (i: number) => { H.file.length = 0; stepNpcs(); return (H.file[0][6] as (i: number) => boolean)(i); };
  expect(refuse(sosie)).toBe(false); expect(refuse(autre)).toBe(true);
  crepes.line.push(L); expect(refuse(sosie)).toBe(true); expect(refuse(L)).toBe(false);
});
