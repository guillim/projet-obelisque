// T824, raccord (ii) : du quai d'`arts` au bout est de `pontneuf`, le Pont Neuf d'une rive à l'autre et la place Dauphine, avec le vrai moteur,
// les vrais paquets, le vrai marcheur et la vraie voiture. Le chemin entre deux repères est cherché sur une grille, dans les aires et hors des solides.
import { expect, vi } from 'vitest';
import { DEFAULT_WALKER } from '@shared/walker';
import { SPRINT } from '@shared/sprint';
import { charger } from './lieu/index.mjs';
import { allures, monterDuo, versPorte } from './lieu/passage.mjs';
import { chaine, route as chemin } from './lieu/route.mjs';
import { cat, passer } from './porte-voiture.mjs';
import { brancher, H } from './t550-conduite.mjs';
import { tranches } from './tranches';

// T1203 : 3 fichiers (`t824-traversees-1` à `t824-traversees-3.test.mjs`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 3, COUPES = [4, 9];
const T = tranches(PARTS, COUPES), { afterAll, beforeAll, describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = part => T.jouer(part);

// les copies et la décompression ne jouent aucun rôle dans un trajet (comme t608)
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
vi.mock('../src/zones/paquet', async o => { const m = await o(), vus = new Map(); return { ...m, decompresser: async f => { const k = f.length + ':' + f[9]; if (!vus.has(k)) vus.set(k, await m.decompresser(f)); return vus.get(k); } }; });

const P = { ...cat('pontneuf'), a: 'arts', b: 'pontneuf' };
let sims;
const route = (reperes, pied) => chemin(sims, reperes, pied);
beforeAll(async () => { brancher(vi); H.etapes = 2700; sims = monterDuo(await charger('arts'), await charger('pontneuf')); }, 120_000);
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); H.etapes = 0; });

// le quai, de la Grande Galerie à la tête du Pont Neuf
const QUAI = [[1300, -119], [1420, -84], [1500, -63.6], [1580, -46], [1660, -33], [1736, -22]];
const BRAS = [[1746.5, -45], [1743, -130], [1741.5, -182]];
// le bout est s'arrête 5 m avant la barrière d'`orfevres` : le passage de cette porte est à `t825-raccord`
const TRAJETS = {
  'du quai d\'`arts` à la tête du pont': QUAI,
  'le Pont Neuf d\'une rive à l\'autre': [[1700, -27], [1746.5, -45], [1743, -130], [1741.5, -182], [1737, -230], [1735, -270], [1733, -298]],
  'du grand bras au bout est, par le quai des Orfèvres': [...BRAS, [1739.5, -212], [1768, -228], [1809, -250], [1845.6, -268.7]],
};
const DAUPHINE = [[1742, -195], [1776, -201], [1812, -196], [1848, -189], [1850, -215], [1836, -231], [1800, -212], [1776, -201], [1742, -195]];
const PIED = [['à pied', { pied: true, v: 6, allure: DEFAULT_WALKER.speed }], ['en sprint', { pied: true, v: 6, allure: SPRINT.v }]];
const VOITURE = [['à 8 m/s', { v: 8 }], ['à 14 m/s', { v: 14 }]];

// en voiture, on lève le pied avant un virage, comme un conducteur (`allures`)
async function faire(points, o) {
  const V = o.pied ? null : allures(points, o.v);
  const de = points[0][0] < P.x ? 'arts' : 'pontneuf', vers = points.at(-1)[0] < P.x ? 'arts' : 'pontneuf';
  const t = await passer({ nom: 'pontneuf', vers, chaine: chaine(de), points: points.map(([x, y], i) => [...versPorte(P, x, y), V?.[i] ?? o.v]), ...o });
  expect(t.chocs.map(c => [Math.round(c.x), Math.round(c.y)])).toEqual([]);
  expect(t.arrive, `arrêt en ${t.fin.map(Math.round)}`).toBe(true);
  expect([t.frein, t.trop]).toEqual([1, '']);
  return t;
}

describe('arts – pontneuf : traversées longues (T824)', () => {
  for (const [quoi, reperes] of Object.entries(TRAJETS)) for (const [comment, o] of [...PIED, ...VOITURE]) {
    it(`${quoi}, ${comment}, aller et retour`, async () => {
      const R = route(reperes, !!o.pied);
      // sans choc, quai des Orfèvres compris (B1396 : une encoche de l'aire y arrêtait la voiture à 14 m/s)
      await faire(R, o); await faire([...R].reverse(), o);
    }, 300_000);
  }
  for (const [comment, o] of PIED) it(`le tour de la place Dauphine, ${comment}, dans les deux sens`, async () => {
    const R = route(DAUPHINE, true);
    await faire(R, o); await faire([...R].reverse(), o);
  }, 300_000);
  it('témoin : un mur en travers du quai ferme le passage', () => {
    const q = sims[1], mur = { kind: 'box', x: 1600, y: -42, hw: 0.5, hh: 30, ca: 1, sa: 0 };
    q.solides.push(mur);
    try { expect(() => route(QUAI, true)).toThrow('aucun passage'); } finally { q.solides.pop(); }
  }, 60_000);
});
