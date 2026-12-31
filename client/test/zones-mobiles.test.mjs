// T195 : ce qui est mobile dans une zone ouverte (client/src/jeu/zones-mobiles.ts) joué avec le vrai cycle, la vraie zone et le
// vrai bornage ; le monde du jeu est remplacé par des listes. Règle : rien ne saute au bord de la place quand une zone se ferme.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const M = vi.hoisted(() => ({ cars: [], pedSt: [{ x: 0, y: 0 }], remotes: [], net: { online: false }, libre: true, rentrees: [] }));
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, pedSt: M.pedSt, PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', async () => {
  const { CAR_SLOTS } = await import('@shared/proto'), { makeCar } = await import('@shared/car');
  return { placeLibre: () => M.libre, aSaPlace: (i) => { const [x, y, h] = CAR_SLOTS[i]; Object.assign(M.cars[i].s, makeCar(x, y, h)); M.rentrees.push(i); } };
});
import { DEFAULT_CAR, IDLE_INPUT, makeCar, stepCar } from '@shared/car';
import { CAR_SLOTS } from '@shared/proto';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { fermerZone, ouvrirZone } from '@shared/world';
import { AIRES, enVue, nomPaquet, ZONES } from '@shared/zones';
import { avancer, cycleNeuf, REGLES } from '../src/zones/cycle';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { RAPPEL_S, zoneOccupee } from '../src/jeu/zones-mobiles';

const DT = 1 / 60, Z = ZONES[0], texte = fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(Z)), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), Z, texte.length);
/** Loin de la porte (plus de 230 m), et d'où l'on ne voit ni la rue ni la place de départ de la voiture 0 (plus de 150 m). */
const COIN = { x: -100, y: -165 }, PRES = { x: 0, y: -70 };
let c, t = 0;
/** Les rangs, dans le catalogue, des lieux où quelque chose de mobile se trouve. */
const rangs = (moi, a) => [...zoneOccupee(moi, a, false)].flatMap((v, k) => v ? [k] : []);
/** Un pas de jeu de `dt` s : ce que fait jeu/zones.ts (occupation, puis cycle), puis l'ordre exécuté. Renvoie l'ordre. */
function pas(moi, doitFermer = false, dt = 0.5) {
  t += dt;
  const occupee = AIRES.length > 0 && zoneOccupee(moi, t, doitFermer)[ZONES.indexOf(Z)] === 1;
  const o = avancer(c, Z, { t, x: moi.x, y: moi.y, vx: 0, vy: 0, peutCharger: false, doitFermer, paquet: 'recu', chantierFini: true, occupee });
  if (o === 'liberer') fermerZone(Z.nom, Z.porte);
  return o;
}
beforeEach(() => {
  M.cars.length = 0; for (const [x, y, h] of CAR_SLOTS) M.cars.push({ s: makeCar(x, y, h), remote: false });
  M.pedSt[0].x = 0; M.pedSt[0].y = 0; M.remotes.length = 0; M.net.online = false; M.libre = true; M.rentrees.length = 0;
  c = cycleNeuf(); c.etat = 'ouverte'; t = 0; ouvrirZone(paquet.sim, Z.porte);
});
afterEach(() => fermerZone(Z.nom, Z.porte));
/** Plus grand déplacement de la voiture en un pas de simulation, sur n pas de jeu. */
function saut(k, moi, n) {
  let s = 0; const ordres = [];
  for (let i = 0; i < n; i++) { const o = pas(moi); if (o !== 'rien') ordres.push(o); const x = k.x, y = k.y; stepCar(k, IDLE_INPUT, DEFAULT_CAR, DT); s = Math.max(s, Math.hypot(k.x - x, k.y - y)); }
  return { saut: s, ordres };
}

describe('T195 : une voiture partagée laissée dans la zone', () => {
  it('en vue de sa place de départ, elle ne bouge pas et la zone ne se ferme pas, dix minutes durant', () => {
    const k = M.cars[0].s; k.x = 3; k.y = 300;
    expect(enVue(PRES.x, PRES.y, CAR_SLOTS[0][0], CAR_SLOTS[0][1])).toBe(true);
    const r = saut(k, PRES, 1200);
    expect(r.ordres).toEqual([]); expect(r.saut).toBeLessThan(0.01); expect(k.y).toBeCloseTo(300, 1); expect(AIRES.length).toBeGreaterThan(0);
  });
  it('hors de vue : elle rentre à sa place après 60 s, pas avant ; la zone se ferme 20 s plus tard et rien ne saute alors', () => {
    const k = M.cars[0].s; k.x = 3; k.y = 300;
    const avant = saut(k, COIN, RAPPEL_S / 0.5 - 1);
    expect(M.rentrees).toEqual([]); expect(avant.ordres).toEqual([]); expect(k.y).toBeCloseTo(300, 1);
    pas(COIN); pas(COIN);
    expect(M.rentrees).toEqual([0]); expect([k.x, k.y]).toEqual([CAR_SLOTS[0][0], CAR_SLOTS[0][1]]);
    const t0 = t, apres = saut(k, COIN, 60);
    expect(apres.ordres).toEqual(['liberer']); expect(c.etat).toBe('repos'); expect(AIRES.length).toBe(0); expect(apres.saut).toBeLessThan(0.01);
    expect(c.depuis - t0).toBeGreaterThanOrEqual(REGLES.FERME_S - 1); expect(c.depuis - t0).toBeLessThanOrEqual(REGLES.FERME_S + 1);
  });
  it('place de départ prise : elle reste, la zone aussi ; place rendue : elle rentre', () => {
    const k = M.cars[0].s; k.x = 3; k.y = 300; M.libre = false;
    expect(saut(k, COIN, 400).ordres).toEqual([]); expect(M.rentrees).toEqual([]); expect(k.y).toBeCloseTo(300, 1);
    M.libre = true; pas(COIN); expect(M.rentrees).toEqual([0]);
  });
  it('mon joueur dans la zone : le délai ne court pas ; la voiture que je conduis ne compte pas ; celle d\'un autre joueur ou en ligne n\'est jamais rappelée ici', () => {
    const k = M.cars[0].s; k.x = 3; k.y = 300;
    const moi = { x: 0, y: 400 };
    for (let i = 0; i < 400; i++) expect(rangs(moi, t += 0.5)).toEqual([0]);
    expect(M.rentrees).toEqual([]);
    expect(rangs(k, t)).toEqual([]);
    M.net.online = true; for (let i = 0; i < 400; i++) expect(rangs(COIN, t += 0.5)).toEqual([0]);
    M.net.online = false; M.cars[0].remote = true; for (let i = 0; i < 400; i++) expect(rangs(COIN, t += 0.5)).toEqual([0]);
    expect(M.rentrees).toEqual([]);
  });
  it('fermeture forcée (passage, nuit, banc) : elle rentre dans le pas et la zone est libérée dans le même pas', () => {
    const k = M.cars[0].s; k.x = 3; k.y = 300;
    expect(pas(PRES, true, DT)).toBe('liberer'); expect(M.rentrees).toEqual([0]); expect(AIRES.length).toBe(0);
    const y = k.y; stepCar(k, IDLE_INPUT, DEFAULT_CAR, DT); expect(Math.abs(k.y - y)).toBeLessThan(0.01);
  });
});

describe('T280 : ce qui occupe une zone est dit zone par zone', () => {
  const rue = ZONES.findIndex(z => z.nom === 'royale');
  const occupants = [
    ['une voiture laissée', () => { M.cars[0].s.x = 0; M.cars[0].s.y = 240; }],
    ['un promeneur', () => { M.pedSt[0].x = 0; M.pedSt[0].y = 240; }],
    ['un autre joueur', () => M.remotes.push({ x: 0, y: 240 })],
  ];
  it.each(occupants)('%s dans la rue Royale : la rue seule est occupée, le jardin n\'est pas retenu', (_, poser) => {
    expect(rangs({ x: 75, y: 0 }, t)).toEqual([]);
    poser();
    expect(rangs({ x: 75, y: 0 }, t += 0.5)).toEqual([rue]);
  });
});

describe('T195 : un promeneur ou un autre joueur dans la zone', () => {
  it('la zone ne se ferme pas sous lui (dix minutes) ; revenu sur la place, elle ferme 20 s après et il n\'a pas bougé d\'un pas', () => {
    const w = makeWalker(3, 260, 0); M.pedSt[0] = w;
    for (let i = 0; i < 1200; i++) { expect(pas(COIN)).toBe('rien'); stepWalker(w, 0, 0, DEFAULT_WALKER, [], DT); }
    expect(w.y).toBeCloseTo(260, 3);
    w.y = 171.9; expect(pas(COIN)).toBe('rien'); w.y = 160;
    const ordres = []; let n = 0;
    for (; n < 60 && !ordres.length; n++) { const o = pas(COIN); if (o !== 'rien') ordres.push(o); }
    expect(ordres).toEqual(['liberer']); expect(n).toBe(REGLES.FERME_S / 0.5);
    stepWalker(w, 0, 0, DEFAULT_WALKER, [], DT); expect(w.y).toBeCloseTo(160, 3);
  });
  it('un autre joueur vu dans la rue la tient ouverte aussi', () => {
    M.remotes.push({ x: 2, y: 320 });
    for (let i = 0; i < 200; i++) expect(pas(COIN)).toBe('rien');
    M.remotes.length = 0; let o = 'rien'; for (let i = 0; i < 45 && o === 'rien'; i++) o = pas(COIN);
    expect(o).toBe('liberer');
  });
});
