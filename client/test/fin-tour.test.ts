// T1360, T1371 : la carte courte d'un tour dans le jeu entier, chargé sans navigateur (faux-page.ts) : ce qui l'efface, et le pseudo qui attend.
import './faux-page';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Options, Resultat } from '../src/jeu/carte-resultat';

const vu = vi.hoisted(() => ({ cartes: [] as { r: Resultat; o: Options; ouverte: boolean }[] }));
vi.mock('../src/jeu/carte-resultat', () => ({ montrerCarte: (r: Resultat, o: Options) => { const c = { r, o, ouverte: true }; vu.cartes.push(c); return { maj() {}, fermer() { c.ouverte = false; } }; } }));
await import('../src/jeu/crochets');
const M = await import('../src/jeu/monde'), P = await import('../src/jeu/pas'), { hud, lapBox } = await import('../src/jeu/hud'), V = await import('../src/jeu/voiture');
const { envois } = await import('../src/jeu/records'), relance = vi.spyOn(envois, 'relancer');
let now = 10_000;

const classes = (o: unknown) => { const c = new Set<string>(); (o as { classList: unknown }).classList = { add: (x: string) => c.add(x), remove: (x: string) => c.delete(x), toggle: (x: string, v: boolean) => { if (v) c.add(x); else c.delete(x); }, contains: (x: string) => c.has(x) }; return c; };
describe('T1371 : la carte courte s’efface devant le reste', () => {
  const plan = classes(M.el('carte')), page = classes(M.body), chrono = { visibility: '' }; (lapBox as unknown as { style: object }).style = chrono;
  let fin = false, mode = 'foot';
  beforeAll(() => {
    vi.spyOn(V, 'mode', 'get').mockImplementation(() => mode as typeof V.mode); vi.spyOn(V, 'driving', 'get').mockReturnValue(0);
    vi.spyOn(P, 'prendreFin').mockImplementation(() => { const la = fin; fin = false; return la ? { score: 60, perso: null, absolu: 'inconnu' } : null; });
  });
  const images = (n: number) => { for (let i = 0; i < n; i++) hud(now += 1000 / 60); };
  const arrivee = () => { plan.clear(); page.clear(); mode = 'car'; images(1); relance.mockClear(); fin = true; images(2); const c = vu.cartes[vu.cartes.length - 1]; expect(c.ouverte).toBe(true); return c; };
  it('elle cache la ligne du chrono d’un tour, qui revient avec sa fin', () => {
    const c = arrivee(); expect(chrono.visibility).toBe('hidden'); images(355); expect(chrono.visibility).toBe('hidden'); images(10); expect([c.ouverte, chrono.visibility]).toEqual([false, '']);
  });
  it('le plan et la téléportation la ferment ; le pseudo attend qu’ils soient finis', () => {
    for (const c of [plan, page]) { const k = arrivee(); c.add(c === plan ? 'on' : 'saut'); images(1); expect([k.ouverte, chrono.visibility]).toEqual([false, '']); images(400); expect(relance).not.toHaveBeenCalled(); c.clear(); images(3); expect(relance).toHaveBeenCalledTimes(1); }
  });
  it('sortir de voiture la ferme ; finie à pied, monter en voiture la laisse', () => {
    const k = arrivee(); mode = 'foot'; images(1); expect(k.ouverte).toBe(false); expect(relance).toHaveBeenCalledTimes(1);
    fin = true; images(2); const c = vu.cartes[vu.cartes.length - 1]; mode = 'car'; images(5); expect(c.ouverte).toBe(true); images(400); expect(c.ouverte).toBe(false);
  });
});
