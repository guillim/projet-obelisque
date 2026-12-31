// T716 : le bilan d'avant raccord (`lieu.mjs --raccord`) refuse un parent plein, passe un parent libre et voit le voisin qui ne cède pas.
import { describe, expect, it } from 'vitest';
import { BORNE_M, ZONES } from '@shared/zones';
import { charger } from './lieu/monde.mjs';
import { avantRaccord, ecartsAtlas, RESERVE, restes } from './lieu/raccord-avant.mjs';

const porte = { x: 300, y: -200, nx: 0, ny: -1 };
const bilan = o => avantRaccord({ zones: ZONES, porte, sansAtlas: true, ...o });

describe('avant un raccord (T716)', () => {
  it('passe un parent libre, et demande d\'alléger le même une fois rempli', async () => {
    const { cat, paquet } = await charger('quai'), libre = restes(cat, paquet);
    expect(libre.triangles).toBeGreaterThan(RESERVE.parent.triangles);
    const ok = await bilan({ parent: 'quai', paquet });
    expect(ok.code).toBe(0);
    expect(ok.lignes.at(-1)).toBe('VERDICT : POSSIBLE');
    // le même paquet, un maillage grossi jusqu'à ne laisser que 100 triangles sous le plafond
    const m = paquet.mailles.find(q => !q.modele && !q.annexe && !q.portee);
    const plein = { ...paquet, mailles: paquet.mailles.map(q => (q === m ? { ...q, tri: q.tri + libre.triangles - 100 } : q)) };
    const non = await bilan({ parent: 'quai', paquet: plein });
    expect(non.code).toBe(1);
    expect(non.lignes.at(-1)).toMatch(new RegExp(`^VERDICT : À ALLÉGER D'ABORD \\(quai : ${(RESERVE.parent.triangles - 100).toLocaleString('fr-FR').replace(/\s/g, ' ')} triangles\\)$`));
  });

  it('dit d\'où le voisin reste en vue (le cas de `lazare`, avec et sans `rasante`)', async () => {
    // la porte de la rue d'Amsterdam, au bout de `havre`, et la porte des intérieurs de la gare à 110 m
    const porteAmsterdam = { x: -127, y: 1228, nx: -0.411, ny: 0.912 }, part = r => Number(/en vue de (\d+) %/.exec(r.lignes.find(l => l.startsWith('voisin lazare')))[1]);
    expect(part(await bilan({ parent: 'havre', porte: porteAmsterdam }))).toBe(0);
    expect(part(await bilan({ zones: ZONES.map(z => (z.nom === 'lazare' ? { ...z, rasante: undefined } : z)), parent: 'havre', porte: porteAmsterdam }))).toBeGreaterThan(20);
  });

  it('refuse une porte en vue d\'une autre quand le carrefour est plein', async () => {
    // à 30 m dans la rue Tronchet vue de `madeleine`, qui a déjà quatre voisines
    const t = ZONES.find(z => z.nom === 'tronchet'), pres = { x: t.x - t.nx * 30, y: t.y - t.ny * 30, nx: t.nx, ny: t.ny };
    const r = await bilan({ parent: 'madeleine', porte: pres });
    expect(r.code).toBe(3);
    expect(r.lignes.at(-1)).toContain('le carrefour de madeleine est plein');
    const libre = await bilan({ zones: ZONES.map(z => (z.nom === 'madeleine' ? { ...z, carrefour: [] } : z)), parent: 'madeleine', porte: pres });
    expect(libre.code).not.toBe(3);
  });

  it('refuse une porte au-delà de BORNE_M', async () => {
    const r = await bilan({ parent: 'quai', porte: { ...porte, x: BORNE_M + 50 } });
    expect(r.code).toBe(3);
    expect(r.lignes.at(-1)).toContain('au-delà de BORNE_M');
  });

  it('ne réclame pas la réserve d\'un raccord déjà dessiné', async () => {
    const r = await avantRaccord({ zones: ZONES, parent: 'havre', enfant: 'amsterdam', sansAtlas: true });
    expect(r.lignes.filter(l => l.includes('déjà dessiné')).length).toBe(10);
    expect(r.code).toBe(0);
  });

  // sans python3, numpy et Pillow (GitHub), la comparaison est sautée et la commande le dit. T1270 : `malesherbes`, celui de `haussmann` est sali
  it('compare deux atlas de façades', async () => {
    const atlas = async n => (await charger(n, false)).paquet.tex.find(t => t.nom === 'facade').data;
    const e = ecartsAtlas(await atlas('havre'), [await atlas('malesherbes'), await atlas('amsterdam')]);
    if (e === null) return;
    expect(e[0]).toBe(0);
    expect(e[1]).toBeGreaterThan(1);
  });
});
