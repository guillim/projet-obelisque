// T426 : l'immeuble qui s'ouvre ou se referme ne saute pas. Le jeu à 60 images par seconde : un tour du pouce à 120°/s près des murs de chaque lieu,
// et la marche hors du porche de la rue du Havre ; part de l'image qui change d'état d'une image à la suivante (`suivre`, test/lieu/cadre.mjs).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { desinscrire, zonesOuvertes } from '@shared/zones';
import { etatDevant } from '../src/decor/devant';
import { chargerLieux, mesurer, ouvrir, points, poser, suivre, voisinDe } from './lieu/cadre.mjs';

const D = Math.PI / 180, IMAGE = 1 / 60, POSITIONS = 14;
beforeAll(chargerLieux, 60000);
afterAll(() => { for (const z of [...zonesOuvertes()]) desinscrire(z.nom); });
/** Plus grand changement d'une image à la suivante, plafond par lieu. Un fondu plein cadre en prend 0,076 par image ; avant T426 : 0,27 à 0,56.
 *  T455 : 0,15 au boulevard. L'aire agrandie déplace les 14 poses, et l'une tombe à (70 ; 1054), où le paquet d'avant faisait déjà 0,1495 (0,1301 ici). */
const PLAFONDS = { royale: 0.13, madeleine: 0.13, tronchet: 0.13, haussmann: 0.15, opera: 0.15, havre: 0.13, place: 0.1 };
describe('T426 : la façade suit en fondu', () => {
  for (const z in PLAFONDS) it(`un tour à 120°/s, dans les deux sens : ${z}`, () => {
    const P = points(z, 3, 0), pires = []; let ouvertures = 0;
    for (let i = 0; i < POSITIONS; i++) {
      const [x, y] = P[Math.floor((i + 0.5) * P.length / POSITIONS)], o = ouvrir(z, voisinDe(z, x, y)); poser(o, x, y, 0);
      for (const s of [1, -1]) for (let a = 2; a <= 360; a += 2) { const c = suivre(o, x, y, s * a * D, IMAGE); if (etatDevant().facade === 1) ouvertures++; if (c > PLAFONDS[z]) pires.push(`${x.toFixed(1)}, ${y.toFixed(1)}, cap ${s * a} : ${c.toFixed(2)}`); }
    }
    expect(ouvertures).toBeGreaterThan(100); expect(pires).toEqual([]);
  });
  it('les cas de la relecture : quatre rues au tour, le porche du Havre à 3 m/s dans les deux sens', () => {
    const pires = [];
    for (const [z, x, y, cap] of [['royale', 20.3, 410, 254], ['tronchet', -13.4, 754, 82], ['havre', -84, 1202, 296], ['opera', 387.9, 1107.3, 190]]) for (const s of [1, -1]) {
      const o = ouvrir(z, voisinDe(z, x, y)); let pire = 0; poser(o, x, y, (cap - s * 60) * D); for (let a = -58; a <= 60; a += 2) pire = Math.max(pire, suivre(o, x, y, (cap + s * a) * D, IMAGE)); if (pire > 0.13) pires.push(`${z} sens ${s} : ${pire.toFixed(2)}`); }
    const o = ouvrir('havre', 'haussmann'), L = Math.hypot(2, 1.7);
    for (const cap of [-36, -41, -46]) for (const s of [1, -1]) { let pire = 0, couvert = 0; for (let k = 0; k <= 112; k++) { const t = (s > 0 ? k : 112 - k) * 0.05 / L, x = -91.7 + 2 * t, y = 1153.2 - 1.7 * t; if (k) pire = Math.max(pire, suivre(o, x, y, cap * D, IMAGE)); else poser(o, x, y, cap * D); couvert = Math.max(couvert, mesurer(o, x, y, 14, 8).couvert); } if (pire > 0.1 || couvert > 0.3) pires.push(`porche cap ${cap} sens ${s} : ${pire.toFixed(2)}, mur sur ${couvert.toFixed(2)}`); }
    expect(pires).toEqual([]);
  });
  it('l\'ouverture ne traîne pas : rue ouverte ou refermée 0,3 s après que la caméra s\'est arrêtée', () => {
    const o = ouvrir('royale', null), x = 20.3, y = 410; poser(o, x, y, 270 * D);
    let n = 0; while (etatDevant().facade < 1 && n < 60) { suivre(o, x, y, 180 * D, IMAGE); n++; } expect(n).toBeGreaterThan(5); expect(n).toBeLessThan(40);
    n = 0; while (etatDevant().facade > 0 && n < 60) { suivre(o, x, y, 270 * D, IMAGE); n++; } expect(n).toBeGreaterThan(5); expect(n).toBeLessThan(40);
  });
});
