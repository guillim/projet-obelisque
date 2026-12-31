// T710 : plus de 32 lieux au catalogue. Ce qui est mobile dans un lieu se notait par un bit d'un entier : au rang 33, le bit du rang 1.
// Ici 33 lieux d'essai, loin de tout, puis la vraie rue Royale au rang 33 : elle reste ouverte tant qu'un promeneur y est, avec le vrai
// moteur, le vrai paquet et le vrai relevé de `jeu/zones-mobiles.ts`, puis se ferme quand il est parti.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
const M = vi.hoisted(() => ({ cars: [], pedSt: [{ x: 0, y: 0 }], remotes: [], net: { online: false } }));
vi.mock('../../shared/lieux/index.ts', async () => {
  const { lieu } = await import('../../shared/lieux/royale.ts');
  const essai = k => ({ nom: `essai-${k}`, version: 1, octetsMax: 1, fermeture: 'grille', porte: -1, proto: 1, x: -3000, y: 200 * k - 3000, nx: -1, ny: 0, aire: [[-3050, 200 * k - 3000, 50, 20]], remplace: [], carte: { noms: [] } });
  return { LIEUX: [...Array.from({ length: 33 }, (_, k) => essai(k)), lieu.zone], HORS_JEU: [] };
});
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, pedSt: M.pedSt, PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));
// l'atelier de T550 lit un paquet par lieu : les lieux d'essai n'en ont pas, et ne sont jamais demandés
vi.mock('node:fs', async o => { const fs = await o(), lire = (f, ...a) => `${f}`.includes('/zones/essai-') ? '' : fs.readFileSync(f, ...a); return { ...fs, readFileSync: lire, default: { ...fs, readFileSync: lire } }; });
import { ZONES } from '@shared/zones';
import { REGLES } from '../src/zones/cycle';
import { zoneOccupee } from '../src/jeu/zones-mobiles';

import { DT, brancher, H, pas, poser, zone } from './t550-conduite.mjs';

const RANG = 33, R = ZONES[RANG], LOIN = { x: -60, y: -100 }, rangs = s => [...zoneOccupee(s, H.t, false)].flatMap((v, k) => v ? [k] : []);
/** `s` secondes de jeu, mon joueur loin de la porte. */
async function attendre(v, s) { Object.assign(v, LOIN, { vx: 0, vy: 0 }); for (let i = 0; i < s / DT; i++) { H.mobiles = zoneOccupee(v, H.t, false); await pas(v); } }

describe('T710, un lieu au-delà du rang 32', () => {
  beforeAll(() => brancher(vi)); afterAll(() => { H.mobiles = []; vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  it('le promeneur est noté au rang 33, et là seulement ; la même table sert à chaque pas', async () => {
    const v = await poser(0, 160, Math.PI / 2, 0, [[0, 160, R.nom]]);
    expect(R.nom).toBe('royale'); expect(rangs(v)).toEqual([]);
    Object.assign(M.pedSt[0], { x: 0, y: 240 });
    expect(rangs(v)).toEqual([RANG]);
    expect(zoneOccupee(v, H.t, false)).toBe(zoneOccupee(v, H.t, false));
  }, 60_000);
  it('la rue reste ouverte tant qu\'il y est, et se ferme quand il est parti', async () => {
    const v = { ...LOIN, vx: 0, vy: 0 };
    await attendre(v, REGLES.FERME_S + 15); expect(zone(R.nom).etat).toBe('ouverte');
    Object.assign(M.pedSt[0], { x: 0, y: 0 });
    await attendre(v, REGLES.FERME_S + 5); expect(zone(R.nom).etat).toBe('repos');
  }, 60_000);
});
