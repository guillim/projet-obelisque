// B882 : de la cour du Louvre au quai par les guichets du sud, la barrière tenait le joueur (1,6 s à 3,2 m/s avec un paquet reçu en 2 s) : le Carrousel,
// caché, gardait la seconde place jusqu'à 140 m de sa porte, soit à 9 m de la barrière. Vrai moteur, vrai catalogue ; `retard` : durée d'un téléchargement (s).
import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/jeu/monde', () => ({ cars: [], pedSt: [{ x: 0, y: 0 }], PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/net', () => ({ net: { online: false } }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));
import { SPRINT } from '@shared/sprint';
import { makeWalker } from '@shared/walker';
import { PORTES } from '@shared/zones';
import { aller, B, DT, E, NOMS, rang, rester } from './lieu/chaine-reelle.mjs';

const RUE = [[104, 165], [140, 179], [560, 179], [760, 178], [1040, 177], [1067, 170]], COUR = [[1068.3, 160], [1070, 138], [1072, 122], [1080, 100], [1088, 60]];
const SUD = [[1092, 0], [1086, -30], [1078, -60], [1064, -100], [1063, -116], [1064.5, -131], [1062, -152]];
const dansLaCour = async () => { const s = makeWalker(60, 150, 0); await rester(s, 1); await aller(s, RUE, 12); await rester(s, 10); await aller(s, COUR, 7); return s; };
/** Le plus long arrêt (s) à moins de 22 m d'une porte, et les chargements demandés, pendant le trajet. */
async function trajet(s, points, v) {
  let n = 0, pire = 0, x = s.x, y = s.y; const charges = [], av = NOMS.map((_, k) => E(k).etat);
  B.voir = () => {
    const m = Math.hypot(s.x - x, s.y - y); x = s.x; y = s.y; if (m < 0.3 * v * DT && PORTES.some(p => Math.hypot(s.x - p.x, s.y - p.y) < 22)) pire = Math.max(pire, ++n); else n = 0;
    NOMS.forEach((nom, k) => { const e = E(k).etat; if (e !== av[k] && e === 'charge') charges.push(nom); av[k] = e; });
  };
  await aller(s, points, v); B.voir = null;
  return { attente: +(pire * DT).toFixed(2), charges };
}
describe('les guichets du sud sans attendre', () => {
  for (const [nom, v, retard] of [['au pas', 1.5, 5], ['en courant', 3.2, 2], ['en courant, paquet lent', 3.2, 5], ['au sprint', SPRINT.v, 2], ['en voiture', 14, 0.3]]) it(`${nom} (${v} m/s, paquet en ${retard} s)`, async () => {
    const s = await dansLaCour(); B.retard = retard; B.roule = nom === 'en voiture';
    // au repos au milieu de la cour : rien n'est chargé d'avance pour le sprint par un cap déjà pris
    await aller(s, [[1092, 0]], 3.2); await rester(s, 8);
    const r = await trajet(s, SUD.slice(1), v); B.roule = false;
    expect(r.attente, JSON.stringify(r)).toBeLessThanOrEqual(0.15); expect(E(rang('galerie')).etat).not.toBe('repos'); expect(B.retraits).toEqual([]);
  }, 60000);
  it('demi-tour une fois le Carrousel rendu : il revient avant sa barrière, sans ping-pong', async () => {
    const s = await dansLaCour(); B.retard = 2;
    await trajet(s, [[1092, 0], [1086, -30], [1078, -60], [1064, -100]], 3.2);
    expect(E(rang('carrousel')).etat).toBe('repos');
    const va = await trajet(s, [[1078, -60], [1064, -100], [1078, -60], [1064, -100], [1078, -60], [1064, -100], [1078, -60], [1064, -100]], SPRINT.v);
    expect(va.charges.length, va.charges.join(' ')).toBeLessThanOrEqual(2);
    const retour = await trajet(s, [[1078, -60], [1086, -30], [1072, -20], [1016, -20], [1008, 3], [975, 0.8], [930, 0.8]], 3.2);
    expect(retour.attente, JSON.stringify(retour)).toBeLessThanOrEqual(0.15); expect(E(rang('carrousel')).vue).toBe(true); expect(B.retraits).toEqual([]);
  }, 90000);
  it('le paquet demandé d\'avance et arrivé n\'est pas redemandé, même sans cache', async () => {
    const s = await dansLaCour(), demandes = [], f = globalThis.fetch;
    globalThis.fetch = u => { demandes.push(String(u).split('/').pop()); return f(u); };
    B.retard = 0.3; await aller(s, [[1092, 0]], 3.2); await rester(s, 8); await aller(s, SUD.slice(1), 3.2); globalThis.fetch = f;
    expect(demandes.filter(n => n.startsWith('galerie')).length, demandes.join(' ')).toBe(1);
  }, 60000);
});
