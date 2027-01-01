// T1371 : au stade, le pseudo d'un temps noté n'est demandé qu'une fois le joueur sorti pour de bon, quel que soit le chemin : ni par-dessus
// la carte d'arrivée, ni par-dessus le menu, ni sur un redémarrage. La course de patins est vraiment courue, sans page ni rendu.
import { beforeEach, expect, it, vi } from 'vitest';
import { ANNEAU_GLACE, VITESSE } from '@shared/vitesse';
import { sur } from '@shared/stade';
import type { Options } from '../src/jeu/carte-resultat';
import type { Factice } from './monde-factice';

const rien = vi.hoisted(() => () => {});
const vu = vi.hoisted(() => ({ noel: true, mode: 'foot', notes: 0, relances: 0, cartes: [] as { o: Options; ouverte: boolean }[] }));
vi.hoisted(() => {
  // une page qui retient ses classes et ses écoutes : le menu des épreuves est le vrai
  const noeud = (): unknown => {
    const c = new Set<string>(), n: Record<string, unknown> = { style: {}, dataset: {}, childElementCount: 0, ecoute: {} as Record<string, unknown>, append: () => {}, getContext: () => null,
      classList: { add: (x: string) => c.add(x), remove: (x: string) => c.delete(x), toggle: (x: string, v: boolean) => { if (v) c.add(x); else c.delete(x); }, contains: (x: string) => c.has(x) } };
    n.addEventListener = (k: string, f: unknown) => { (n.ecoute as Record<string, unknown>)[k] = f; }; n.querySelector = noeud; PAGE.push(n); return n;
  };
  const PAGE: unknown[] = []; const g = globalThis as Record<string, unknown>; g.PAGE = PAGE; g.addEventListener = () => {};
  g.document = { createElement: noeud, getElementById: () => null, addEventListener() {}, head: { append() {} }, body: { append() {}, classList: { toggle() {}, add() {}, remove() {} } } };
});
vi.mock('../src/jeu/monde', async () => (await import('./monde-factice')).mondeFactice());
vi.mock('../src/jeu/records', () => ({ absolu: () => null, noter: () => { vu.notes++; return 'inconnu'; }, envois: { relancer: () => { vu.relances++; } } }));
vi.mock('../src/jeu/carte-resultat', () => ({ montrerCarte: (_r: unknown, o: Options) => { const c = { o, ouverte: true }; vu.cartes.push(c); return { maj() {}, fermer() { c.ouverte = false; } }; } }));
vi.mock('../src/jeu/calins', () => ({ remoteVisuals: new Map(), lulled: () => false, posing: new Map(), PEDK: (i: number) => -1000 - i }));
vi.mock('../src/jeu/voiture', () => ({ get mode() { return vu.mode; }, driving: 0, ajouterUsageMonter: rien, enEntree: () => false }));
vi.mock('../src/jeu/coups', () => ({ pedAct: [], K_ME: -2 }));
vi.mock('../src/jeu/emoticones', () => ({ mainsSelfie: [], couperSelfie: rien }));
vi.mock('../src/jeu/plaquage', () => ({ busy: () => false }));
vi.mock('../src/jeu/foire', () => ({ setAilleurs: rien }));
vi.mock('../src/jeu/foule', () => ({ ecarterFoule: rien, nAbsents: () => 0 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/densite', () => ({ fleeBonus: () => 0 }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => vu.noel, heureNoel: () => 0, cacher: rien, petites: rien, betesNoel: () => null }));
vi.mock('../src/audio', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : rien) }));
vi.mock('../src/audio-foire', () => ({ cris: rien }));
vi.mock('../src/input', () => ({ look: { tapes: 0, dx: 0, dy: 0 }, touchesTenues: () => false, readStick: () => ({ x: 0, y: 0 }) }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1 } }));

const M = await import('../src/jeu/monde') as unknown as Factice & { walker: { x: number; y: number; h: number }; body: object };
Object.assign(M.body, { classList: { add: rien, remove: rien, toggle: rien }, dataset: {} });
const S = await import('../src/jeu/stade'), B = await import('../src/jeu/biathlon'), { setNowMs } = await import('../src/jeu/etat');
let t = 1000;
const pas = (n = 1) => { for (let i = 0; i < n; i++) { t += 1000 / 60; setNowMs(t); S.pasStade(); S.hudStade(); } };
/** Quatre tours de patinoire, tenu sur la corde, jusqu'à la carte d'arrivée. */
function courir(): { o: Options; ouverte: boolean } {
  const avant = vu.cartes.length, q = { x: 0, y: 0, h: 0 }; expect(S.etatStade().epreuve).toBe(VITESSE.id);
  for (let i = 0; i < 9000 && vu.cartes.length === avant; i++) { const m = S.etatStade().moi; if (m.ph === 'ski') { sur(ANNEAU_GLACE, m.s + 0.35, q); Object.assign(M.walker, q); } pas(); }
  expect(vu.cartes).toHaveLength(avant + 1); return vu.cartes[avant];
}
const choisir = (k: number) => { const menu = (globalThis as unknown as { PAGE: { id?: string; ecoute: Record<string, (e: unknown) => void> }[] }).PAGE.find(x => x.id === 'epreuves')!; menu.ecoute.click({ target: { closest: () => ({ dataset: { k: String(k) } }) } }); };
beforeEach(() => { vu.noel = true; vu.mode = 'foot'; S.abandonnerStade(); S.fermerMenu(); pas(2); vu.notes = vu.relances = 0; vu.cartes.length = 0; Object.assign(M.walker, { x: 19.2, y: 0, h: 1.57 }); S.lancer(3); });

it('FERMER : demandé une fois, la carte partie', () => {
  const c = courir(); pas(30); expect([vu.notes, vu.relances, c.ouverte]).toEqual([1, 0, true]);
  c.o.boutons![2].fait(); pas(30); expect([vu.relances, c.ouverte]).toEqual([1, false]);
});
it('« Recommencer » ne demande rien ; QUITTER en pleine course suivante, si', () => {
  const c = courir(); c.o.boutons![0].fait(); pas(600); expect(S.enCourseStade()).toBe(true); expect(vu.relances).toBe(0);
  // le bouton QUITTER (actions/noel.ts)
  S.abandonnerStade(); pas(2); expect(vu.relances).toBe(1);
});
it('« Autre épreuve » : rien tant que le menu est ouvert, puis au menu fermé', () => {
  const c = courir(); c.o.boutons![1].fait(); expect(S.menuOuvert()).toBe(true); pas(60); expect(vu.relances).toBe(0);
  S.fermerMenu(); pas(2); expect(vu.relances).toBe(1);
});
it('« Autre épreuve » puis une course, ou le tir d’école : rien avant la sortie', () => {
  let c = courir(); c.o.boutons![1].fait(); pas(5); choisir(5); pas(60); expect(S.enCourseStade()).toBe(true); expect(vu.relances).toBe(0);
  c = courir(); c.o.boutons![1].fait(); pas(5); choisir(3); B.T.on = true; pas(60); expect(vu.relances).toBe(0);
  B.T.on = false; pas(2); expect(vu.relances).toBe(1);
});
it('sortie de l’aire, voiture ou retour à l’été : demandé aussi', () => {
  courir(); Object.assign(M.walker, { x: 60, y: 0 }); pas(3); expect(vu.relances).toBe(1);
  Object.assign(M.walker, { x: 19.2, y: 0, h: 1.57 }); S.lancer(3); courir(); vu.noel = false; pas(3); expect(vu.relances).toBe(2);
});
it('une course quittée avant l’arrivée n’a rien à demander', () => { pas(400); S.abandonnerStade(); pas(5); expect([vu.notes, vu.relances]).toEqual([0, 0]); });
