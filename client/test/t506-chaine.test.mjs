// T506 : dans la cour du Louvre, courir en rond changeait de porte voulue à chaque demi-tour, et deux paquets s'abandonnaient tour à tour (jusqu'à 96
// chargements en une minute, relevés sur la base). Vrai moteur, vrai catalogue ; `retard` : durée d'un téléchargement (s).
import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/jeu/monde', () => ({ cars: [], pedSt: [{ x: 0, y: 0 }], PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/net', () => ({ net: { online: false } }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));
import { writeFileSync } from 'node:fs';
import { SPRINT } from '@shared/sprint';
import { makeWalker } from '@shared/walker';
import { PORTES } from '@shared/zones';
import { aller, B, DT, E, NOMS, rester } from './lieu/chaine-reelle.mjs';

const RUE = [[104, 165], [140, 179], [560, 179], [760, 178], [1040, 177], [1067, 170]], COUR = [[1068.3, 160], [1070, 138], [1072, 122], [1080, 100], [1088, 60]], SUD = [[1086, -30], [1078, -60], [1064, -100], [1063, -116], [1064.5, -131], [1062, -152]];
/** De la place à la cour, par le nord (Rohan ouvert) ou en revenant du sud (Galerie ouverte). */
async function dansLaCour(cote) {
  const s = makeWalker(60, 150, 0); await rester(s, 1); await aller(s, RUE, 12); await rester(s, 10); await aller(s, COUR, SPRINT.v);
  if (cote === 'sud') { await aller(s, [[1092, 0], ...SUD], 12); await rester(s, 10); await aller(s, [...SUD].reverse(), 7); }
  return s;
}
describe('la cour du Louvre, entre trois portes', () => {
  for (const [cote, x, y0, y1, v, retard] of [['sud', 1095, 17, 45, 7, 8], ['sud', 1095, 10, 29, SPRINT.v, 4], ['nord', 1094, 11, -15, SPRINT.v, 4], ['nord', 1086, -36, -6, 7, 8]]) it(`en venant du ${cote}, huit allers-retours de y ${y0} à ${y1} : trois chargements au plus`, async () => {
    const s = await dansLaCour(cote), av = NOMS.map((_, k) => E(k).etat), n = []; B.retard = retard;
    B.voir = () => NOMS.forEach((nom, k) => { const e = E(k).etat; if (e !== av[k] && e === 'charge') n.push(nom); av[k] = e; });
    for (let i = 0; i < 8; i++) await aller(s, [[x, y0], [x, y1]], v);
    expect(n.length, n.join(' ')).toBeLessThanOrEqual(3); expect(n.length).toBeGreaterThan(0);
  }, 60000);
  it('vers le quai puis vers la rue, aucune attente à la barrière (B882)', async () => {
    const R = [];
    for (const retard of [0.3, 2]) for (const v of [3.2, SPRINT.v]) {
      const s = await dansLaCour('nord'); B.retard = retard; await aller(s, [[1092, 0]], v);
      for (const P of [SUD, [...SUD].reverse().concat([[1092, 0]], [...COUR].reverse(), [[1067, 170]])]) {
        let n = 0, pire = 0, x = s.x, y = s.y; B.voir = () => { const m = Math.hypot(s.x - x, s.y - y); x = s.x; y = s.y; if (m < 0.3 * v * DT && PORTES.some(p => Math.hypot(s.x - p.x, s.y - p.y) < 22)) pire = Math.max(pire, ++n); else n = 0; };
        await aller(s, P, v); R.push(+(pire * DT).toFixed(2)); B.voir = null;
      }
      B.force = true; await rester(s, 0.1); B.force = false;
    }
    if (process.env.VOIR) writeFileSync(process.env.VOIR, R.join(' '));
    R.forEach((a, i) => expect(a, `cas ${i} : ${R.join(' ')}`).toBeLessThanOrEqual(0.15));
  }, 120000);
});
