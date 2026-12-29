// T652, étape 5 : la porte `fayette`/`peletier` passée en voiture à 8 et 14 m/s, dans les deux sens (banc de porte-voiture.mjs, moteur et
// paquets réels) : le lieu d'après est ouvert avant la voiture, aucune barrière ne la freine, aucun choc, deux lieux chargés au plus, et aucune
// façade de vue lointaine n'est dessinée à moins de 35 m. Au retour, `fayette` refermé est rouvert de loin : c'est `retourA` au catalogue de
// `peletier` (sans lui, demandé à 60 m ou à 9 s de route, il s'ouvre à moins de 100 m de la porte : l'essai échoue).
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
// décompresser une fois chaque paquet
vi.mock('../src/zones/paquet', async o => { const m = await o(), vus = new Map(); return { ...m, decompresser: async f => { const k = f.length + ':' + f[9]; if (!vus.has(k)) vus.set(k, await m.decompresser(f)); return vus.get(k); } }; });
import { brancher, H, poser, rouler } from './t550-conduite.mjs';
import { cat, depuis, facadeLointaine, JUSQU_A_OPERA, passer } from './porte-voiture.mjs';
beforeAll(() => brancher(vi)); afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Le milieu de la file libre de la rue La Fayette, 1,8 m à droite de l'axe : les potelets et les feux de la piste cyclable vont jusqu'à 0,2 m à
 *  sa gauche, les voitures garées commencent à 3,6 m. Le retour part à plus de 150 m de la porte : `fayette` s'est refermé pendant la halte. */
const FILE = 1.8, ALLER = [[-140, FILE], [100, FILE]], RETOUR = [[178, FILE], [-110, FILE]];
const AVANT = [...JUSQU_A_OPERA, 'fayette'], APRES = [...JUSQU_A_OPERA, [521.5, 1245.5, 'fayette', 26], 'peletier'];
/** Distance à la porte d'où le parent refermé doit être rouvert au retour (m) : au-delà de ce que donnent 60 m ou 9 s de route. */
const RETOUR_OUVERT = 100;
/** Milieu de la chaussée libre de la rue La Fayette jusqu'au boulevard (celui de t651-portes, dans l'autre sens, sans son bout : un refuge), en mètres du jeu ; `versPorte` : le même point vu de la porte du lieu `nom`. */
const VOIE = [[500.2, 1222.3], [473.1, 1192.8], [456.6, 1174.1], [446.6, 1160.2], [433.9, 1150.1], [420.6, 1130.9], [411, 1128.5], [396.4, 1124.8]];
const versPorte = (nom, [x, y]) => { const c = cat(nom); return [(x - c.x) * c.nx + (y - c.y) * c.ny, (x - c.x) * c.ny - (y - c.y) * c.nx]; };
/** Le bout de `maubeuge4` (sa seconde boîte) : t m le long de son axe, d m à droite. Des voitures y sont garées sur l'axe de t = -100 à -28 (B1018) : on passe à leur gauche. */
const bout = (t, d) => [1389.034 - 0.1097 * t + 0.994 * d, 2814.997 + 0.994 * t + 0.1097 * d];
/** Toute la rue, du boulevard à 25 m du viaduc : la file libre de chaque lieu (celles de t651-, t654- et t655-portes) ; `vif` : la ligne droite, où l'on tient 14 m/s ;
 *  aux carrefours tournants, 8 m/s (à 14, la voiture du banc y sort trop large : B1016). */
const RUE = [[true, [...VOIE].reverse()], [true, [[-150, FILE], [170, FILE]].map(q => depuis('peletier', ...q))],
  [false, [depuis('peletier', 188, 2.6), depuis('peletier', 196, 1.2), ...[[-92, -1.7], [-40, -1.7], [36, -1.7], [64.6, 15.1], [103.8, 46]].map(q => depuis('maubeuge1', ...q))]],
  [true, [depuis('maubeuge1', 166.6, 95.6), ...[[-140, -1.2], [-60, -1.2], [20, -1.2], [110, -1.2], [150, -2.2], [188.9, 5.7]].map(q => depuis('maubeuge2', ...q)), ...[[-140, 1.5], [-60, 1.5], [20, 1.5], [100, 1.5], [170, 1.5]].map(q => depuis('maubeuge3', ...q))]],
  [false, [...[[-125.6, -21.5], [-78.3, -5.5], [-36, 0.4], [20, 0.4], [50, -2.6], [92, -2.6], [108, 0.5]].map(q => depuis('maubeuge4', ...q)), bout(-125, 0), bout(-104, -3.2), bout(-34, -3.2), bout(-15, 0), bout(105, 0)]]]
  .flatMap(([vif, pts]) => pts.map(p => ({ p, vif })));

export const portes = () => describe('T652 : la porte de la rue Le Peletier en voiture', () => {
  it('le catalogue ouvre la rue entière, chaque lieu derrière le précédent', () => {
    const rue = ['fayette', 'peletier', 'maubeuge1', 'maubeuge2', 'maubeuge3', 'maubeuge4'];
    expect(rue.slice(1).map(n => cat(n).parent)).toEqual(rue.slice(0, -1));
    expect(cat('peletier').retourA).toBe(170);
  });
  for (const v of [8, 14]) it(`fayette / peletier à ${v} m/s, aller et retour : ouverte à temps, sans frein ni choc, vue lointaine à plus de 35 m`, async () => {
    for (const [sens, points, chaine, vers] of [['aller', ALLER, AVANT, 'peletier'], ['retour', RETOUR, APRES, 'fayette']]) {
      const r = await passer({ nom: 'peletier', vers, chaine, points, v }), ou = `peletier ${sens} à ${v} m/s`;
      console.log(`${ou} : ouverte à ${r.ouverte?.toFixed(0)} m de la porte, vitesse la plus basse près d'elle ${r.vmin.toFixed(1)} m/s, façade lointaine dessinée au plus près à ${r.pres.toFixed(0)} m (${r.presDe})`);
      expect(r.deja, `${ou} : lieu d'arrivée déjà ouvert au départ`).toBe(false);
      expect([ou, r.chocs, r.arrive]).toEqual([ou, [], true]);
      expect(r.frein, ou).toBe(1); expect(r.attente, ou).toBe(0); expect(r.lieux, ou).toBeLessThanOrEqual(2);
      expect(r.ouverte, ou).toBeGreaterThan(sens === 'retour' ? RETOUR_OUVERT : v);
      expect(r.vmin, ou).toBeGreaterThan(v * 0.9);
      expect(Number.isFinite(r.pres), ou).toBe(true); expect(r.pres, ou).toBeGreaterThan(35);
    }
  }, 240000);
  // T652 : `opera` est la parente de `fayette`, mais `peletier` ouvert derrière soi prend la seconde place : elle ne se recharge qu'une fois `peletier` rendu
  for (const v of [8, 14]) it(`de \`peletier\` à \`opera\` d'une traite à ${v} m/s : \`opera\` est rouvert avant qu'on longe ses façades lointaines`, async () => {
    const r = await passer({ nom: 'fayette', vers: 'opera', chaine: APRES, points: [depuis('peletier', 100, 1.8), depuis('peletier', -110, FILE), depuis('peletier', -150, FILE), ...VOIE].map(p => versPorte('fayette', p)), v });
    console.log(`peletier → opera à ${v} m/s : ouverte à ${r.ouverte?.toFixed(0)} m de la porte, façade lointaine dessinée au plus près à ${r.pres.toFixed(0)} m (${r.presDe})`);
    expect(r.deja).toBe(false); expect([r.chocs, r.arrive, r.frein]).toEqual([[], true, 1]); expect(r.lieux).toBeLessThanOrEqual(2);
    expect(Number.isFinite(r.pres)).toBe(true); expect(r.pres).toBeGreaterThan(35);
  }, 240000);
});

/** Loin de la porte dans chaque lieu : le temps que celui d'avant se ferme et que le suivant s'ouvre. */
const HALTES = [['peletier', 178, 1.8], ['maubeuge1', 166.6, 95.6], ['maubeuge2', 188.9, 5.7], ['maubeuge3', 170, 1.5], ['maubeuge4', 108, 0.5]];
export const rueEntiere = v => describe('T652 : la porte de la rue Le Peletier en voiture', () => {
  it(`la rue entière d'une traite à ${v} m/s, du boulevard au viaduc puis demi-tour : aucun choc, aucun frein, deux lieux, vues lointaines à plus de 35 m`, async () => {
    const lieux = ['fayette', 'peletier', 'maubeuge1', 'maubeuge2', 'maubeuge3', 'maubeuge4'];
    for (const [sens, R, Q] of [['aller', RUE], ['retour', [...RUE].reverse()]].map(([n, q]) => [n, q.map(e => e.p), q])) {
      const h = Math.atan2(R[1][1] - R[0][1], R[1][0] - R[0][0]), pres = {}, bilan = { chocs: [], lieux: 0, frein: 1, arrive: true };
      const chaine = sens === 'aller' ? [...JUSQU_A_OPERA, [...R[0], 'opera', 2]] : [...JUSQU_A_OPERA, [521.5, 1245.5, 'fayette', 26], ...HALTES.flatMap(([n, sm, dm]) => [[...depuis(n, 20, 0), n], [...depuis(n, sm, dm), n, 26]]), [...R[0], 'maubeuge4', 26]];
      const s = await poser(...R[0], h, v, chaine);
      H.image = () => { for (const n of lieux) { const c = cat(n); if (Math.hypot(c.x - s.x, c.y - s.y) > 260) continue; const [d, quoi] = facadeLointaine(n, s.x, s.y); if (d < (pres[n]?.d ?? Infinity)) pres[n] = { d: +d.toFixed(1), quoi, x: Math.round(s.x), y: Math.round(s.y) }; } };
      // point par point : `rouler` s'arrête à 120 s, et la vitesse change aux carrefours
      for (let i = 1; i < R.length; i++) { const r = await rouler(s, [R[i]], Q[i].vif && Q[i - 1].vif ? v : 8, { porte: [0, 0] }); bilan.chocs.push(...r.chocs); bilan.lieux = Math.max(bilan.lieux, r.lieux); bilan.frein = Math.min(bilan.frein, r.frein); bilan.arrive &&= r.arrive; }
      H.image = null; console.log(`RUE ${sens} à ${v} m/s ${JSON.stringify(bilan)} ${JSON.stringify(pres)}`);
      expect([sens, bilan]).toEqual([sens, { chocs: [], lieux: 2, frein: 1, arrive: true }]);
      expect(Object.keys(pres).length, sens).toBe(lieux.length); for (const n of lieux) expect(pres[n].d, `${sens} ${n} ${pres[n].quoi}`).toBeGreaterThan(35);
    }
  }, 600000);
});
