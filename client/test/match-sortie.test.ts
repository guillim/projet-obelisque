// T1399 : l'aller-retour au Parc ne défait rien à Paris. Le véritable hôte de la téléportation (teleport.ts), pas un hôte aux fonctions vides :
// sa voiture, son scooter, ses pièces, son tour et ses amis se retrouvent ; un chargement raté ne change rien du tout.
import './faux-page';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { COINS } from '@shared/proto';
import { chargerPaquet } from './banc-tenue';

const faux = vi.hoisted(() => ({ charger: null as null | (() => Promise<never>), rendues: [] as unknown[][], prises: [] as unknown[][], accord: true }));
vi.mock('../src/decor/parc', async vrai => {
  const P = await vrai<typeof import('../src/decor/parc')>();
  const duDisque = async (_s: AbortSignal, avance: (n: number) => void) => { const t = readFileSync(new URL(`../public/match/${P.PARC.FICHIER}`, import.meta.url), 'latin1'); avance(t.length); return P.lireParc(t); };
  return { chargerParc: (...a: Parameters<typeof P.chargerParc>) => (faux.charger ?? duDisque)(...a), monterParc: P.monterParc };
});
vi.mock('../src/net', async vrai => ({ ...await vrai<typeof import('../src/net')>(),
  sendState: () => {}, sendRelease: (...a: unknown[]) => { faux.rendues.push(a); }, claim: async (...a: unknown[]) => { faux.prises.push(a); return faux.accord; } }));

await import('../src/jeu/crochets');
const M = await import('../src/jeu/monde'), { step } = await import('../src/jeu/pas'), pas = await import('../src/jeu/pas'), { render } = await import('../src/jeu/rendu'), etat = await import('../src/jeu/etat');
const { sauter, butSous } = await import('../src/jeu/teleport-plan'), { hoteMatch, quitterMatch } = await import('../src/jeu/match-entree'), { HOTE } = await import('../src/jeu/teleport');
const { PARC, lieux } = await import('../src/jeu/carte-plan'), { enMatch } = await import('../src/jeu/match-etat'), { net } = await import('../src/net');
const V = await import('../src/jeu/voiture'), T = await import('../src/jeu/trottinette'), { K_ME } = await import('../src/jeu/coups');

let now = 10_000;
const boucle = () => { etat.setNowMs(now += 1000 / 60); step(); render(1, 1 / 60); };
const images = (n: number) => { for (let i = 0; i < n; i++) boucle(); };
M.renderer.render = () => {};
globalThis.requestAnimationFrame = ((f: () => void) => setTimeout(() => { boucle(); f(); }, 0)) as never;

const but = () => butSous({ e: PARC.p[0], n: PARC.p[1], x: 0, y: 0, k: 1, L: lieux([]), poses: [{ nom: PARC, x: 0, y: 0, w: 0, c: 1, r: [0, 0] }] }, [], 0)!;
const entrer = () => sauter(hoteMatch(HOTE, () => {}), but());
/** Tout ce que le propriétaire veut retrouver. */
const paris = () => ({
  mode: V.mode, au: V.driving, moi: [M.walker.x, M.walker.y, M.walker.h], autos: M.cars.map(c => [c.s.x, c.s.y, c.s.h]),
  engin: [T.maTrott.e, T.maTrott.k, T.maTrott.genre], pieces: pas.coinCount, amis: M.minds.map(m => [m.fr > 0, m.fl === K_ME]).filter(([a, b]) => a && b).length,
});
function amis(): void { M.minds[0].fr = 900; M.minds[0].fl = K_ME; M.minds[1].fr = 900; M.minds[1].fl = K_ME; }
function aPied(): void { if (V.mode === 'car') V.exitCar(); if (T.enTrott()) T.descente(); images(90); }
/** Ramasse une pièce à pied. */
function piece(): void {
  aPied(); const avant = pas.coinCount;
  for (const c of COINS) { if (pas.coinCount > avant) break; Object.assign(M.walker, { x: c[0], y: c[1] }); images(3); }
  expect(pas.coinCount).toBeGreaterThan(avant);
}
const duree = () => now - pas.coinT0;

beforeAll(async () => { M.world.hater(); await chargerPaquet({ P: M.people, J: new Float32Array(0), S: M.scene }, true); images(3); }, 120_000);

describe('Paris au retour du Parc', () => {
  it('à scooter, avec pièces et amis : même engin, mêmes pièces, mêmes amis, et le temps du match ne compte pas', async () => {
    piece(); amis();
    const k = T.DEBUT_RUE; Object.assign(M.walker, { x: T.trotts[k].x, y: T.trotts[k].y }); M.meBody.z = 0; expect(T.boutonTrott()).toBe(true); images(90); expect(T.enTrott()).toBe(true);
    for (const load of [true, false]) {
      faux.charger = load ? () => Promise.reject(new Error('Failed to fetch')) : null;
      const avant = paris(), d = duree();
      const r = await entrer();
      if (load) { expect(r).toMatchObject({ quoi: 'reseau' }); expect(enMatch()).toBe(false); expect(etat.parisFige).toBe(false); }
      else { expect(r).toBe('ok'); images(60 * 20); await quitterMatch(); }
      expect(paris()).toEqual(avant); expect(duree() - d, 'le chrono des pièces').toBeLessThan(2000);
    }
    expect(paris().amis).toBe(2); faux.charger = null;
  }, 60_000);

  it('en voiture : la même voiture, à la même place, arrêtée ; un chargement raté ne change rien', async () => {
    aPied(); V.auVolant(0); images(3); M.cars[0].s.vx = 6; M.cars[0].s.vf = 6; amis();
    // un tour chronométré en cours : suspendu, il ne court ni pendant le chargement ni pendant le match
    Object.assign(M.lap, { running: true, time: 12 });
    faux.charger = () => Promise.reject(new Error('paquet absent (404)'));
    const avant = paris(), s = { ...M.cars[0].s };
    expect(await entrer()).toMatchObject({ quoi: 'absent' }); faux.charger = null;
    expect(paris()).toEqual(avant); expect(M.cars[0].s).toEqual(s);
    expect(await entrer()).toBe('ok'); images(600); await quitterMatch();
    expect(M.lap.running).toBe(true); expect(M.lap.time).toBeGreaterThanOrEqual(12); expect(M.lap.time).toBeLessThan(13.5);
    expect(paris()).toEqual(avant); expect([M.cars[0].s.vx, M.cars[0].s.vf, etat.verrou, etat.abri, etat.parisFige]).toEqual([0, 0, false, false, false]);
  }, 60_000);

  it.each([
    ['libre', -1, true, 'car'], ['prise par un autre', 7, true, 'foot'], ['refusée par le serveur', -1, false, 'foot'],
  ])('en ligne, au retour la voiture est %s', async (_nom, chez, accord, mode) => {
    aPied(); V.auVolant(0); images(3); const s = M.cars[0].s, place = [s.x, s.y, s.h];
    net.online = true; net.id = 3; net.carOwner[0] = 3; faux.rendues.length = faux.prises.length = 0; faux.accord = accord;
    try {
      expect(await entrer()).toBe('ok');
      // rendue pendant l'absence, et je me tiens à côté : c'est là que les autres me voient
      expect(faux.rendues).toEqual([[0, ...place]]); expect(Math.hypot(M.walker.x - s.x, M.walker.y - s.y)).toBeLessThan(4);
      net.carOwner[0] = chez; await quitterMatch();
      expect(V.mode).toBe(mode); expect(faux.prises).toEqual(chez === -1 ? [[0, true]] : []);
      if (mode === 'foot') expect(Math.hypot(M.walker.x - place[0], M.walker.y - place[1])).toBeLessThan(4);
    } finally { net.online = false; net.carOwner[0] = -1; }
  }, 60_000);
});
