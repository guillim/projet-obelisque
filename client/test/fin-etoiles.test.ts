// T1341 : toutes les étoiles ramassées dans le jeu entier, chargé sans navigateur (faux-page.ts) : la carte courte vient une fois, compare au
// record d'avant, et s'en va seule.
import './faux-page';
import { expect, it, vi } from 'vitest';
import { COINS } from '@shared/proto';
import type { Options, Resultat } from '../src/jeu/carte-resultat';

const vu = vi.hoisted(() => ({ cartes: [] as { r: Resultat; o: Options; ouverte: boolean }[] }));
vi.mock('../src/jeu/carte-resultat', () => ({ montrerCarte: (r: Resultat, o: Options) => { const c = { r, o, ouverte: true }; vu.cartes.push(c); return { maj() {}, fermer() { c.ouverte = false; } }; } }));
await import('../src/jeu/crochets');
const M = await import('../src/jeu/monde'), P = await import('../src/jeu/pas'), { render } = await import('../src/jeu/rendu'), etat = await import('../src/jeu/etat'), { hud } = await import('../src/jeu/hud');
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
