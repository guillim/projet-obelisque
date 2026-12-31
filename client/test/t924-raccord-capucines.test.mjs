// T924 : de `garnier` au boulevard des Capucines en voiture. La rue arrive de côté sur la barrière et `opera`, gardé ouvert par le `retourA` de
// `garnier`, tenait la seconde place jusqu'à 40 m : `prendA` (shared/zones.ts) la rend plus tôt. Vrais paquets, vrai moteur des zones, vrai modèle de voiture.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
import { ZONES } from '@shared/zones';
import { brancher } from './t550-conduite.mjs';
import { TRAJETS } from './t550-trajets.mjs';
import { charger } from './lieu/index.mjs';
import { allures, chemin, monterDuo, portesEntre, recul, versPorte } from './lieu/passage.mjs';
import { passer } from './porte-voiture.mjs';
const C = ZONES.find(z => z.nom === 'capucines'), PREND = C.prendA;
beforeAll(() => brancher(vi)); afterAll(() => { C.prendA = PREND; vi.unstubAllGlobals(); vi.restoreAllMocks(); });
async function aller(v) {
  const [p] = portesEntre('garnier', 'capucines'), R = chemin(p, monterDuo(await charger(p.a), await charger(p.b)), false, recul(p)), A = allures(R, v);
  const chaine = [...TRAJETS.find(t => t.nom === 'ouest, par le boulevard').chaine, [298, 1055, 'garnier'], 'garnier'];
  return passer({ nom: p, vers: 'capucines', chaine, points: R.slice(0, R.porte + 51).map((q, i) => [...versPorte(p, ...q), A[i]]).filter((_, i) => i % 2 === 0), v: A[0] });
}
describe('de la place de l\'Opéra au boulevard des Capucines, en voiture', () => {
  it('le catalogue : ouvert, à son niveau de serveur, avec sa barrière', () => { expect([C.parent, C.proto, C.fermeture, C.porte, C.pietons, C.aCote]).toEqual(['garnier', 20, 'barriere', -2, undefined, true]); });
  for (const v of [8, 14]) it(`à ${v} m/s : ni choc, ni frein, ni attente devant la barrière`, async () => {
    C.prendA = PREND; const t = await aller(v); expect([t.chocs, t.arrive, t.frein, t.attente, t.trop]).toEqual([[], true, 1, 0, '']);
  }, 120000);
  // mesuré : 7,4 m avec, 5,2 m sans (projection sur l'axe de la porte)
  it('sans `prendA`, la barrière s\'ouvre plus tard', async () => {
    C.prendA = PREND; const avec = await aller(14); delete C.prendA; const sans = await aller(14); C.prendA = PREND;
    expect(sans.ouverte).toBeLessThan(avec.ouverte - 1);
  }, 120000);
});
