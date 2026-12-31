// T654, étape 5 (B982) : les portes `peletier`/`maubeuge1` et `maubeuge1`/`maubeuge2` passées en voiture à 8 et 14 m/s, dans les deux sens :
// le lieu d'après est ouvert avant la voiture, aucune barrière ne la freine, aucun choc, deux lieux chargés au plus. Témoin : avec un téléchargement de 20 s, la barrière fermée retient la voiture.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
// décompresser une fois chaque paquet
vi.mock('../src/zones/paquet', async o => { const m = await o(), vus = new Map(); return { ...m, decompresser: async f => { const k = f.length + ':' + f[9]; if (!vus.has(k)) vus.set(k, await m.decompresser(f)); return vus.get(k); } }; });
import { brancher } from './t550-conduite.mjs';
import { halte, JUSQU_A_OPERA, passer } from './porte-voiture.mjs';
beforeAll(() => brancher(vi)); afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** La rue La Fayette tourne 20 m après sa porte : l'arrêt est au milieu de sa seconde boîte. */
const RUE = [...JUSQU_A_OPERA, [521.5, 1245.5, 'fayette', 26], ...halte('peletier', 40)], MAUBEUGE1 = halte('maubeuge1', 166.6, 95.6);
/** Le virage du carrefour de Châteaudun, 36 à 65 m après la porte de `maubeuge1` : de la rue Le Peletier à la file de la rue de Maubeuge
 *  (x = -28,2 dans le repère du lieu, entre le couloir et les voitures garées). */
const CHATEAUDUN = [[36, -1.7], [64.6, 15.1], [103.8, 46], [166.6, 95.6]];
/** Par porte : la file libre (entre le couloir de gauche et les voitures garées à droite), à l'aller puis au retour. Le retour part à plus
 *  de 150 m de la porte, d'où le lieu d'avant s'est fermé (après le coude dans `maubeuge2`). */
// à l'aller la première porte s'arrête avant le virage : à 14 m/s la voiture du banc en sort trop large (un choc à 3,4 m/s contre le mobilier, 80 m après la porte)
const PORTES = [
  { nom: 'maubeuge1', de: 'peletier', coude: true, aller: [[-95, -1.7], [40, -1.7]], retour: [...CHATEAUDUN].reverse().concat([[-95, -1.7]]), avant: [...RUE.slice(0, -2), 'peletier'], apres: [...RUE, 'maubeuge1'] },
  { nom: 'maubeuge2', de: 'maubeuge1', aller: [[-140, -1.2], [100, -1.2]], retour: [[188.9, 5.7], [150, -2.2], [110, -1.2], [-110, -1.2]], avant: [...RUE, 'maubeuge1'], apres: [...RUE, ...MAUBEUGE1, 'maubeuge2'] },
];

describe('T654 : les portes de la rue de Maubeuge en voiture', () => {
  for (const p of PORTES) for (const v of [8, 14]) it(`${p.de} / ${p.nom} à ${v} m/s, aller et retour : ouverte à temps, sans frein ni choc`, async () => {
    for (const [sens, points, chaine, vers] of [['aller', p.aller, p.avant, p.nom], ['retour', p.retour, p.apres, p.de]]) {
      const r = await passer({ nom: p.nom, vers, chaine, points, v }), ou = `${p.nom} ${sens} à ${v} m/s`;
      console.log(`${ou} : ouverte à ${r.ouverte?.toFixed(0)} m de la porte, vitesse la plus basse près d'elle ${r.vmin.toFixed(1)} m/s, façade lointaine dessinée au plus près à ${r.pres.toFixed(0)} m (${r.presDe})`);
      expect(r.deja, `${ou} : lieu d'arrivée déjà ouvert au départ`).toBe(false);
      expect([ou, r.chocs, r.arrive]).toEqual([ou, [], true]);
      expect(r.frein, ou).toBe(1); expect(r.attente, ou).toBe(0); expect(r.lieux, ou).toBeLessThanOrEqual(2);
      // ouverte avant que la voiture y soit : il lui reste au moins une seconde de route
      expect(r.ouverte, ou).toBeGreaterThan(v);
      expect(r.vmin, ou).toBeGreaterThan(p.coude ? Math.min(v, 9) * 0.85 : v * 0.9);
      // T655, B1017 : aucune façade de vue lointaine de la porte n'est dessinée à moins de 35 m, à aucune image
      expect(Number.isFinite(r.pres), ou).toBe(true); expect(r.pres, ou).toBeGreaterThan(35);
    }
  }, 240000);

  it('témoin : un paquet qui met 20 s à venir laisse la barrière fermée, la voiture est retenue sans choc', async () => {
    const p = PORTES[1], r = await passer({ nom: p.nom, vers: p.nom, chaine: p.avant, points: p.aller, v: 14, reseau: 20 });
    expect(r.frein).toBeLessThan(1); expect(r.attente).toBeGreaterThan(1); expect(r.chocs).toEqual([]);
  }, 240000);
});
