// T651, étape 5 (docs/lieux/fayette.md) : la porte entre `opera` et `fayette` en voiture, à 8 et 14 m/s, dans les deux sens. Le moteur, la voiture
// et les paquets sont les vrais (outils de T550) ; la rue part à 33° de la porte : on y tourne (pas de vitesse minimale exigée). À l'aller on part de la
// porte d'`opera`, `haussmann` encore ouvert derrière soi : `fayette` ne peut se charger qu'une fois `haussmann` rendu, à 150 m de sa porte.
import fs from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
vi.mock('../src/zones/paquet', async o => { const m = await o(), vus = new Map(); return { ...m, decompresser: async f => { const k = f.length + ':' + f[9]; if (!vus.has(k)) vus.set(k, await m.decompresser(f)); return vus.get(k); } }; });
import { brancher, poser, rouler, zone } from './t550-conduite.mjs';
import { TRAJETS } from './t550-trajets.mjs';
beforeAll(() => brancher(vi)); afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const LEVANT = 0.248, RUE = 47.45 * Math.PI / 180, PORTE = [411.2, 1127.5];
/** Le boulevard, à u m de la rue Tronchet vers l'est ; la rue La Fayette, à s m de son origine et t m à droite de son axe (la piste cyclable est à gauche). */
const bd = u => [u * Math.cos(LEVANT) + 2 * Math.sin(LEVANT), 1022.5 + u * Math.sin(LEVANT)], fy = (s, t = 2) => [412.27 + Math.cos(RUE) * s + Math.sin(RUE) * t, 1126.52 + Math.sin(RUE) * s - Math.cos(RUE) * t];
/** La chaîne du trajet « ouest, par le boulevard » de T550 : jusqu'au bout est du boulevard, les lieux d'avant refermés (`EST`) ; sans son dernier point,
 *  on est encore à la porte d'`opera`, côté `haussmann`, les deux ouverts : c'est d'où l'on arrive en roulant. */
const EST = TRAJETS.find(t => t.nom === 'ouest, par le boulevard').chaine, BOULEVARD = EST.slice(0, -1);
/** Milieu de la chaussée libre, du boulevard à la rue, relevé sur les solides et les voitures garées des deux paquets (dégagement 2.4 m). */
const VOIE = [[352.9, 1113.3], [377.1, 1119.4], [396.4, 1124.8], [411.0, 1128.5], [420.6, 1130.9], [433.9, 1150.1], [446.6, 1160.2], [456.6, 1174.1], [473.1, 1192.8], [500.2, 1222.3], [526.1, 1252.8]];
const ALLER = { nom: 'fayette, par le boulevard', chaine: BOULEVARD, depart: [...bd(225), LEVANT], points: [bd(260), bd(310), ...VOIE] };
const RETOUR = { nom: 'fayette, retour', chaine: [...EST, [...fy(40), 'fayette', 26]], depart: [...VOIE.at(-1), RUE + Math.PI], points: [...VOIE].reverse().slice(1).concat([bd(300)]) };

describe('T651 : la porte de la rue La Fayette en voiture', () => {
  for (const v of [8, 14]) it(`à ${v} m/s, aller et retour : aucun choc, la porte est ouverte à temps, deux lieux au plus`, async () => {
    for (const T of [ALLER, RETOUR]) {
      const s = await poser(...T.depart, v, T.chaine), r = await rouler(s, T.points, v, { porte: PORTE });
      expect([T.nom, r.chocs, r.arrive]).toEqual([T.nom, [], true]); expect(r.lieux, T.nom).toBeLessThanOrEqual(2); expect([T.nom, r.frein]).toEqual([T.nom, 1]);
    }
  }, 180000);
  /** Au retour, les fronts du carrefour sont ceux d'`opera` (`fayette` n'en a que le repli, en couleurs de sommet) : ses premiers murs le long de la rue sont à
   *  104,8 m (à gauche) et 92,8 m (à droite) de l'origine de la rue, relevés sur `opera` v5. Refermé (20 s à plus de 150 m), il doit être rouvert MARGE m avant
   *  qu'on y arrive : c'est `retourA` au catalogue de `fayette`. Échoue sans lui : demandé à 60 m de la porte, ou à 9 s de route, il s'ouvrait après ses fronts. */
  const FRONTS = 104.8, MARGE = 20, abscisse = s => (s.x - 412.27) * Math.cos(RUE) + (s.y - 1126.52) * Math.sin(RUE);
  /** On repart du bout relevé de la voie (170 m), à 171 m de la porte, après 24 s passées à 250 m : `opera` est au repos. */
  const LOIN = { chaine: [...RETOUR.chaine, [...fy(250), 'fayette', 24]], depart: RETOUR.depart, points: RETOUR.points };
  for (const v of [5, 14]) it(`au retour à ${v} m/s, \`opera\` refermé est rouvert ${MARGE} m avant ses premiers fronts, sans choc ni frein, deux lieux au plus`, async () => {
    const etat = () => zone('opera').etat;
    const s = await poser(...LOIN.depart, v, LOIN.chaine), vu = { v, depart: etat(), demande: null, ouvert: null };
    const r = await rouler(s, LOIN.points, v, { porte: PORTE, apres: q => { const e = etat(); if (vu.demande === null && e !== 'repos') vu.demande = +abscisse(q).toFixed(1); if (vu.ouvert === null && (e === 'ouverte' || e === 'dedans')) vu.ouvert = +abscisse(q).toFixed(1); } });
    if (process.env.T651_MESURES) fs.appendFileSync(process.env.T651_MESURES, JSON.stringify({ retour: vu, lieux: r.lieux, frein: r.frein, chocs: r.chocs.length, arrive: r.arrive }) + '\n');
    expect(vu.depart).toBe('repos'); expect([r.chocs, r.arrive, r.frein]).toEqual([[], true, 1]); expect(r.lieux).toBeLessThanOrEqual(2);
    expect(vu.ouvert).toBeGreaterThan(FRONTS + MARGE);
  }, 240000);
});
