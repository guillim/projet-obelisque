// Le tour de l'Opéra ouvert aux voitures (28 déc., demandé par Paul : la barrière du bout de la rue Scribe laissait passer à pied et
// arrêtait la voiture en pleine chaussée). Vrais paquets, vrai moteur des zones, vrai modèle de voiture.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
import { ZONES } from '@shared/zones';
import { brancher, poser, rouler } from './t550-conduite.mjs';
import { TRAJETS } from './t550-trajets.mjs';
import { charger, lignee } from './lieu/index.mjs';
import { allures, chemin, monterDuo, portesEntre, recul, versPorte } from './lieu/passage.mjs';
import { depuis, passer } from './porte-voiture.mjs';
beforeAll(() => brancher(vi)); afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const G = ZONES.find(z => z.nom === 'garnier'), CHAINE = TRAJETS.find(t => t.nom === 'ouest, par le boulevard').chaine;
const BOULEVARD = [[288, 1090]], PORTE = [[292, 1066], [298, 1055]], SCRIBE = [[304, 1020], [309, 985], [315, 945]], AUBER = [[322, 934], [345, 929], [380, 919], [425, 906], [445, 908]],
  HALEVY = [[463, 925], [460, 950], [451, 1000], [443, 1046]], GLUCK = [[425, 1055], [380, 1064], [352, 1073.5]], EPINGLE = [[300, 1058], [308, 1064], [318, 1069.5], [330, 1073], [343, 1075.5]];
const env = l => [...l].reverse(), tour = async (points, v) => rouler(await poser(330, 1108, Math.PI + 0.248, v, CHAINE), points, v, { porte: [G.x, G.y] });
describe('en voiture autour de l\'Opéra', () => {
  it('le catalogue l\'ouvre aux voitures, au niveau de serveur qui les y admet', () => { expect([G.pietons, G.aCote, G.proto]).toEqual([undefined, true, 15]); });
  for (const v of [8, 14]) {
    it(`du boulevard, tout le tour à ${v} m/s : aucun choc`, async () => {
      const r = await tour([...BOULEVARD, ...PORTE, ...SCRIBE, ...AUBER, ...HALEVY, ...GLUCK], v); expect([r.chocs, r.arrive]).toEqual([[], true]);
    }, 60000);
    // l'épingle de la rue Gluck est étroite : on peut y frotter sa barrière, qui se voit ; nulle part ailleurs
    it(`l'autre sens à ${v} m/s : aucun choc hors de l'épingle, et la voiture ressort sur le boulevard`, async () => {
      const r = await tour([...BOULEVARD, PORTE[0], ...EPINGLE, ...env(GLUCK), ...env(HALEVY), ...env(AUBER), ...env(SCRIBE), ...env(PORTE), ...BOULEVARD], v);
      expect([r.chocs.filter(c => c.x > 348 || c.y < 1050), r.arrive]).toEqual([[], true]);
    }, 60000);
  }
  // en venant de la place de l'Opéra, `fayette` tenait la seconde place jusqu'à 150 m de sa porte et la barrière de la rue Scribe ne s'ouvrait qu'à 2 m du
  // capot (trouvé par `npm run raccord`) : `cedeA` au catalogue de `fayette`, et la règle `aCote` de cycle.ts. Échoue sans l'un ou sans l'autre
  it('à 8 m/s depuis la porte de la rue La Fayette : la barrière est ouverte bien avant la voiture', async () => {
    const [p] = portesEntre('opera', 'garnier'), C = chemin(p, monterDuo(await charger(p.a), await charger(p.b)), false, recul(p)), A = allures(C, 8), O = ZONES.find(z => z.nom === 'opera');
    const loin = z => z.aire.flatMap(([x, y, , h, a = 0]) => [1, -1].map(q => [x - q * (h - 4) * Math.sin(a * Math.PI / 180), y + q * (h - 4) * Math.cos(a * Math.PI / 180)])).reduce((m, q) => (Math.hypot(q[0] - z.x, q[1] - z.y) > Math.hypot(m[0] - z.x, m[1] - z.y) ? q : m));
    const chaine = [...lignee(O).slice(0, -1).flatMap(z => [[...depuis(z.nom, 20, 0), z.nom], [...loin(z), z.nom, 26]]), 'opera'];
    const points = C.slice(0, C.porte + 51).map((q, i) => [...versPorte(p, ...q), A[i]]).filter((_, i) => i % 2 === 0), t = await passer({ nom: p, vers: 'garnier', chaine, points, v: A[0] });
    expect([t.chocs, t.arrive, t.deja, t.frein, t.trop]).toEqual([[], true, false, 1, '']); expect(t.ouverte).toBeGreaterThan(25); expect(t.attente).toBe(0);
  }, 120000);
});
