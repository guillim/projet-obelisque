// T655, étape 5 (B1013) : les portes `maubeuge2`/`maubeuge3` et `maubeuge3`/`maubeuge4` passées en voiture à 8 et 14 m/s, dans les deux sens,
// au milieu de la file : le lieu d'après est ouvert avant la voiture, aucune barrière ne la freine, aucun choc, deux lieux chargés au plus,
// et aucune façade de vue lointaine (couleurs de sommet) n'est dessinée à moins de 35 m, image par image, pas plus à 4 m/s (un coureur). Témoin : avec un téléchargement de 20 s, la barrière fermée retient la voiture.
import { expect, vi } from 'vitest';
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
// décompresser une fois chaque paquet
vi.mock('../src/zones/paquet', async o => { const m = await o(), vus = new Map(); return { ...m, decompresser: async f => { const k = f.length + ':' + f[9]; if (!vus.has(k)) vus.set(k, await m.decompresser(f)); return vus.get(k); } }; });
import { brancher } from './t550-conduite.mjs';
import { halte, JUSQU_A_OPERA, passer } from './porte-voiture.mjs';
import { tranches } from './tranches';

// T1203 : 2 fichiers (`t655-portes-1` à `t655-portes-2.test.mjs`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 2, COUPES = [3];
const T = tranches(PARTS, COUPES), { afterAll, beforeAll, describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = part => T.jouer(part);
beforeAll(() => brancher(vi)); afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Jusqu'à `maubeuge2` : les haltes de t654-portes. Puis 110 m après la porte de `maubeuge2`, et 300 m après celle de `maubeuge3`. */
const RUE = [...JUSQU_A_OPERA, [521.5, 1245.5, 'fayette', 26], ...halte('peletier', 40), ...halte('maubeuge1', 166.6, 95.6)];
const MAUBEUGE2 = halte('maubeuge2', 110, -1.2), MAUBEUGE3 = halte('maubeuge3', 300, 1.4);
/** Par porte, en mètres depuis elle : le milieu de la file libre, à l'aller puis au retour (départ à plus de 150 m, le lieu d'avant fermé).
 *  `maubeuge3` : file de 0,1 à 2,75 m à droite de l'axe (le couloir de bus est à gauche). `maubeuge4` : la rue tourne de 18,7 degrés au
 *  carrefour Magenta, 40 à 75 m avant la porte ; file entre les deux rangs garés (0,4 m), puis arche gauche de la passerelle (-2,6 m). Au
 *  retour la chaussée se resserre à gauche 102 à 106 m après la porte (un feu et deux potelets à -2,9 m) : on n'y serre l'arche qu'après. */
const PORTES = [
  { nom: 'maubeuge3', de: 'maubeuge2', aller: [[-140, 1.5], [100, 1.5]], retour: [[170, 1.5], [-110, 1.5]], avant: [...RUE, 'maubeuge2'], apres: [...RUE, ...MAUBEUGE2, 'maubeuge3'] },
  { nom: 'maubeuge4', de: 'maubeuge3', coude: true, aller: [[-125.6, -21.5], [-78.3, -5.5], [-36, 0.4], [45, 0.4]], retour: [[169.3, -14.3], [135.1, 2.3], [108, 0.5], [92, -2.6], [50, -2.6], [20, 0.4], [-45, 0.4]],
    avant: [...RUE, ...MAUBEUGE2, 'maubeuge3'], apres: [...RUE, ...MAUBEUGE2, ...MAUBEUGE3, 'maubeuge4'] },
];

describe('T655 : les portes de la fin de la rue de Maubeuge en voiture', () => {
  for (const p of PORTES) for (const v of [8, 14]) it(`${p.de} / ${p.nom} à ${v} m/s, aller et retour : ouverte à temps, sans frein ni choc, aucune vue lointaine à moins de 35 m`, async () => {
    const R = [];
    for (const [sens, points, chaine, vers] of [['aller', p.aller, p.avant, p.nom], ['retour', p.retour, p.apres, p.de]]) R.push([await passer({ nom: p.nom, vers, chaine, points, v }), `${p.nom} ${sens} à ${v} m/s`]);
    for (const [r, ou] of R) console.log(`${ou} : ouverte à ${r.ouverte?.toFixed(0)} m de la porte, vitesse la plus basse près d'elle ${r.vmin.toFixed(1)} m/s, façade lointaine dessinée au plus près à ${r.pres.toFixed(0)} m (${r.presDe}), chocs ${JSON.stringify(r.chocs).slice(0, 200)}, arrivée ${r.arrive}`);
    for (const [r, ou] of R) {
      expect(r.deja, `${ou} : lieu d'arrivée déjà ouvert au départ`).toBe(false);
      expect([ou, r.chocs, r.arrive]).toEqual([ou, [], true]);
      expect(r.frein, ou).toBe(1); expect(r.attente, ou).toBe(0); expect(r.lieux, ou).toBeLessThanOrEqual(2);
      // ouverte avant que la voiture y soit : il lui reste au moins une seconde de route
      expect(r.ouverte, ou).toBeGreaterThan(v);
      expect(r.vmin, ou).toBeGreaterThan(p.coude ? Math.min(v, 9) * 0.85 : v * 0.9);
      // la vue lointaine a bien été dessinée pendant le trajet (sinon la mesure ne dit rien) et, à aucune image, à moins de 35 m : des fronts coupés loin
      // de la porte la laisseraient contre la voiture jusqu'à l'ouverture
      expect(Number.isFinite(r.pres), ou).toBe(true); expect(r.pres, ou).toBeGreaterThan(35);
    }
  }, 240000);

  it('à 4 m/s (un coureur), aller et retour aux deux portes : aucune vue lointaine à moins de 35 m', async () => {
    for (const p of PORTES) for (const [sens, points, chaine, vers] of [['aller', p.aller, p.avant, p.nom], ['retour', p.retour, p.apres, p.de]]) {
      const r = await passer({ nom: p.nom, vers, chaine, points, v: 4 }), ou = `${p.nom} ${sens} à 4 m/s`;
      console.log(`${ou} : ouverte à ${r.ouverte?.toFixed(0)} m, façade lointaine dessinée au plus près à ${r.pres.toFixed(0)} m (${r.presDe}), chocs ${JSON.stringify(r.chocs).slice(0, 200)}`);
      expect([ou, r.deja, r.chocs]).toEqual([ou, false, []]); expect(Number.isFinite(r.pres), ou).toBe(true); expect(r.pres, ou).toBeGreaterThan(35);
    }
  }, 480000);

  it('témoin : un paquet qui met 20 s à venir laisse la barrière fermée, la voiture est retenue sans choc, la vue lointaine reste devant elle', async () => {
    const p = PORTES[0], r = await passer({ nom: p.nom, vers: p.nom, chaine: p.avant, points: p.aller, v: 14, reseau: 20 });
    expect(r.frein).toBeLessThan(1); expect(r.attente).toBeGreaterThan(1); expect(r.chocs).toEqual([]); expect(r.pres).toBeLessThan(15);
  }, 240000);
});
