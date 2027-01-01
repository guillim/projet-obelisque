// T1360 : toutes les étoiles ramassées dans le jeu entier, chargé sans navigateur (faux-page.ts) : la carte courte vient une fois, compare au
// record d'avant, et s'en va seule.
import './faux-page';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { COINS } from '@shared/proto';
import type { Options, Resultat } from '../src/jeu/carte-resultat';

const vu = vi.hoisted(() => ({ cartes: [] as { r: Resultat; o: Options; ouverte: boolean }[] }));
vi.mock('../src/jeu/carte-resultat', () => ({ montrerCarte: (r: Resultat, o: Options) => { const c = { r, o, ouverte: true }; vu.cartes.push(c); return { maj() {}, fermer() { c.ouverte = false; } }; } }));
await import('../src/jeu/crochets');
const M = await import('../src/jeu/monde'), P = await import('../src/jeu/pas'), { render } = await import('../src/jeu/rendu'), etat = await import('../src/jeu/etat'), { hud, lapBox } = await import('../src/jeu/hud'), V = await import('../src/jeu/voiture');
const { envois } = await import('../src/jeu/records'), note = vi.spyOn(envois, 'noter'), relance = vi.spyOn(envois, 'relancer');
M.renderer.render = () => {};
let now = 10_000;
const pas = (n: number) => { for (let i = 0; i < n; i++) { etat.setNowMs(now += 1000 / 60); P.step(); render(1, 1 / 60); hud(now); } };

it('la dernière étoile montre la carte, puis elle part au bout de six secondes', () => {
  pas(5); COINS.forEach((c, i) => { expect(vu.cartes, `étoile ${i}`).toHaveLength(0); Object.assign(M.walker, { x: c[0], y: c[1], vx: 0, vy: 0 }); pas(10); });
  expect(P.coinCount).toBe(COINS.length); expect(vu.cartes).toHaveLength(1);
  const { r, o } = vu.cartes[0]; expect(r.score).toBe(P.coinBest); expect([r.perso, r.sens, o.compacte, o.boutons, o.toucher]).toEqual([null, 'bas', true, undefined, undefined]);
  // personne n'a encore reçu le tableau des records : il reste inconnu, jamais annoncé battu
  expect(r.absolu).toBe('inconnu');
  // la fiche du pseudo la couvrirait : demandée seulement quand la carte est partie
  expect(note.mock.calls.map(c => c[3])).toEqual([true]);
  pas(300); expect(vu.cartes[0].ouverte).toBe(true); expect(relance).not.toHaveBeenCalled(); pas(90); expect(relance).toHaveBeenCalledTimes(1); expect(vu.cartes[0].ouverte).toBe(false); expect(vu.cartes).toHaveLength(1);
});

const classes = (o: unknown) => { const c = new Set<string>(); (o as { classList: unknown }).classList = { add: (x: string) => c.add(x), remove: (x: string) => c.delete(x), toggle: (x: string, v: boolean) => { if (v) c.add(x); else c.delete(x); }, contains: (x: string) => c.has(x) }; return c; };
describe('T1371 : la carte courte s’efface devant le reste', () => {
  const plan = classes(M.el('carte')), page = classes(M.body), chrono = { visibility: '' }; (lapBox as unknown as { style: object }).style = chrono;
  let fin: 'tour' | 'etoiles' | null = null, mode = 'foot';
  beforeAll(() => {
    vi.spyOn(V, 'mode', 'get').mockImplementation(() => mode as typeof V.mode); vi.spyOn(V, 'driving', 'get').mockReturnValue(0);
    vi.spyOn(P, 'prendreFin').mockImplementation(() => { const jeu = fin; fin = null; return jeu && { jeu, score: 60, perso: null, absolu: 'inconnu' }; });
  });
  const images = (n: number) => { for (let i = 0; i < n; i++) hud(now += 1000 / 60); };
  const arrivee = (jeu: 'tour' | 'etoiles') => { plan.clear(); page.clear(); mode = 'car'; images(1); relance.mockClear(); fin = jeu; images(2); const c = vu.cartes[vu.cartes.length - 1]; expect(c.ouverte).toBe(true); return c; };
  it('elle cache la ligne du chrono d’un tour, qui revient avec sa fin ; pas pour les étoiles', () => {
    const c = arrivee('tour'); expect(chrono.visibility).toBe('hidden'); images(355); expect(chrono.visibility).toBe('hidden'); images(10); expect([c.ouverte, chrono.visibility]).toEqual([false, '']);
    arrivee('etoiles'); expect(chrono.visibility).toBe(''); images(400);
  });
  it('le plan et la téléportation la ferment ; le pseudo attend qu’ils soient finis', () => {
    for (const c of [plan, page]) { const k = arrivee('tour'); c.add(c === plan ? 'on' : 'saut'); images(1); expect([k.ouverte, chrono.visibility]).toEqual([false, '']); images(400); expect(relance).not.toHaveBeenCalled(); c.clear(); images(3); expect(relance).toHaveBeenCalledTimes(1); }
  });
  it('sortir de voiture la ferme ; finie à pied, monter en voiture la laisse', () => {
    const k = arrivee('tour'); mode = 'foot'; images(1); expect(k.ouverte).toBe(false); expect(relance).toHaveBeenCalledTimes(1);
    fin = 'etoiles'; images(2); const c = vu.cartes[vu.cartes.length - 1]; mode = 'car'; images(5); expect(c.ouverte).toBe(true); images(400); expect(c.ouverte).toBe(false);
  });
});
