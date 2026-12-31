// T690 (seconde moitié) : les étages de la place Vendôme recalés sur une photo de face, lus dans le paquet. Lucarnes de pierre à fronton cintré
// une travée sur deux, dalle des balcons de 2,6 m, rampants du fronton en saillie devant le tympan. Les trois cases d'arrêt de l'angle
// nord-ouest (B933) sont tenues par la règle `marche-mur-invisible` de `lieu-banc.mjs`, sans exception depuis cette passe.
import { beforeAll, expect, it } from 'vitest';
import fs from 'node:fs';
import { charger } from './lieu/index.mjs';

const ST = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/vendome/fiche.json', import.meta.url), 'utf8')).paquet.style, O = ST.ordonnance;
const [CX, CY, CAP] = ST.repere, A = (CAP - 90) * Math.PI / 180, ca = Math.cos(A), sa = Math.sin(A), EST = 8, TRAVEES = 27, SOUS_FRONTON = 3;
const lieu = (x, y) => [(x - CX) * ca + (y - CY) * sa, (y - CY) * ca - (x - CX) * sa];
// abscisse le long du front et écart au nu du mur (positif vers la place) d'un point du lieu
const sur = (k, x, y) => { const [x0, y0, x1, y1] = O.fronts[k], l = Math.hypot(x1 - x0, y1 - y0), t = [(x1 - x0) / l, (y1 - y0) / l]; return [(x - x0) * t[0] + (y - y0) * t[1], (x - x0) * t[1] - (y - y0) * t[0], l]; };
// les sommets du grand côté est : [écart au nu, hauteur]
let S;
beforeAll(async () => {
  const L = await charger('vendome'); S = [];
  for (const m of L.paquet.mailles) {
    const p = m.att?.position?.a; if (!p) continue;
    for (let i = 0; i < p.length; i += 3) { const [u, e, l] = sur(EST, ...lieu(p[i], -p[i + 2])); if (u > -1 && u < l + 1 && e > -2.5 && e < 3) S.push([e, p[i + 1]]); }
  }
}, 60_000);
const entre = (z0, z1, e0, e1) => S.filter(([e, z]) => z > z0 && z < z1 && e > e0 && e < e1).length;

it('une lucarne sur deux est une croisée haute sous un fronton cintré, dont la pointe est à 23,85 m', () => {
  // v5 : aucune lucarne au-dessus de 23,42 m
  expect(entre(23.75, 23.95, -1, 1)).toBeGreaterThanOrEqual((TRAVEES - SOUS_FRONTON) / 2);
});

it('la dalle des balcons, recomptée à 2,6 m, a son dessous à 7,96 m devant chaque travée', () => {
  // v5 : dessous à 7,98 m ; la position est rangée au 1/128 m
  expect(entre(7.953, 7.967, 0, 2.5)).toBeGreaterThanOrEqual(TRAVEES * 4);
});

it('les rampants du fronton sont en saillie de 0,45 m devant le tympan, et montent à 23,42 m', () => {
  // v5 : un triangle plat, pointe à 23,07 m, rien à plus de 2 m devant le nu du mur à cette hauteur
  expect(entre(23.36, 23.48, 2.0, 2.4)).toBeGreaterThanOrEqual(2);
});
