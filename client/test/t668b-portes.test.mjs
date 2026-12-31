// T668b : les portes de la salle des pas perdus (`lazare`) et de la rue d'Amsterdam (`amsterdam`) sont à 110 m l'une de l'autre, au bord du même lieu
// (`havre`). La salle est percée dans une façade : du nord de la cour, on la voit de trop biais (`rasante`) ; du sud, l'angle de l'hôtel la cache. Vrai moteur, vrais paquets (maillages réduits), vrai catalogue.
import { expect, it, vi } from 'vitest';
vi.mock('../src/jeu/monde', () => ({ cars: [], pedSt: [{ x: 0, y: 0 }], PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/net', () => ({ net: { online: false } }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));
import { makeWalker } from '@shared/walker';
import { PORTES, ZONES } from '@shared/zones';
import { defautsChaine } from './lieu/chaine.mjs';
import { aller, B, DT, E, NOMS, rang, rester } from './lieu/chaine-reelle.mjs';

const salle = [[-230, 1192.5], [-236.5, 1200], [-240.5, 1204]], sortie = [[-236.5, 1196.5], [-230.5, 1189], [-227, 1185.5]];
const passage = [[-222, 1187], [-207, 1200], [-187, 1219.5], [-177, 1226.5], [-137, 1227], [-131, 1227], [-130.2, 1237.5], [-150.8, 1283.1]];
const retour = [...passage].reverse();

it('de la salle à la rue d’Amsterdam et retour, à pied et en courant : jamais trois lieux chargés, moins de 1,5 s devant une barrière, rien ne part en vue', async () => {
  // de la place à la rue du Havre, posé près de chaque porte
  const s = makeWalker(0, 150, 0);
  for (const nom of ['royale', 'madeleine', 'tronchet', 'haussmann', 'havre']) {
    const p = PORTES[rang(nom)]; s.x = p.x - p.nx * 12; s.y = p.y - p.ny * 12; await rester(s, 6); s.x = p.x + p.nx * 12; s.y = p.y + p.ny * 12; await rester(s, 3); expect(['ouverte', 'dedans'], nom).toContain(E(rang(nom)).etat);
  }
  s.x = -226; s.y = 1185; B.retard = 1.5; await rester(s, 6); B.retraits = [];
  // sans `rasante`, `lazare` ne cédait jamais du côté nord de la cour : la rue d'Amsterdam restait fermée, joueur bloqué
  let attente = 0, pire = 0, vus = '', n = 0, x = s.x, y = s.y, v = 3.2;
  B.voir = () => {
    const l = NOMS.filter((_, k) => !['repos', 'echec'].includes(E(k).etat)); if (l.length > pire) { pire = l.length; vus = l.join(' '); }
    const m = Math.hypot(s.x - x, s.y - y); x = s.x; y = s.y; n = m < 0.3 * v * DT ? n + 1 : 0; attente = Math.max(attente, n * DT);
  };
  for (v of [3.2, 7]) {
    await aller(s, salle, v); expect(NOMS[B.ici]).toBe('lazare');
    await aller(s, [...sortie, ...passage], v); expect(NOMS[B.ici]).toBe('amsterdam'); expect(E(rang('lazare')).etat).toBe('repos');
    await aller(s, [...retour, ...salle], v); expect(NOMS[B.ici]).toBe('lazare'); expect(E(rang('amsterdam')).etat).toBe('repos'); await aller(s, sortie, v);
  }
  expect(pire, vus).toBe(2); expect(attente).toBeLessThan(1.5); expect(B.retraits).toEqual([]);
}, 120000);

it('les deux portes se cachent l’une à l’autre (témoins : sans la porte vue de biais, `rasante`, et l’aire au ras de l’hôtel, les deux portes sont en vue)', () => {
  const faute = z => defautsChaine(z, () => true).filter(t => /porte à \d+ m de celle de/.test(t));
  expect(faute(ZONES)).toEqual([]);
  const ras = { 11: [-166.506, 1202.307, 10.925, 23.65, 37.2], 17: [-222.683, 1181.915, 47, 3.925, 37.2] };
  expect(faute(ZONES.map(z => z.nom === 'havre' ? { ...z, aire: z.aire.map((b, i) => ras[i] ?? b) } : { ...z, rasante: undefined })).join()).toContain('110 m');
});
