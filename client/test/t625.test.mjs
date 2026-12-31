// T625 : le Rond-Point des Champs-Élysées, lu dans son paquet et ses rangées. Lu dans les rangées de rondpoint v2, avant la tâche : le théâtre
// s'arrêtait à 19 m, l'abri du relevé y était trois rangées de 19,9 m à y -41, les corniches n'avaient que cinq hauteurs (7,5 à 23 m) et le mur
// du sud-ouest manquait ; les essais n'ont pas été relancés sur ce paquet-là.
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const RANGEES = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/rondpoint/rangees.json', import.meta.url), 'utf8')).rangees;

describe('T625 : le Rond-Point', () => {
  let sommets;
  beforeAll(async () => {
    const P = (await charger('rondpoint')).paquet; sommets = [];
    // murs, pierre et mobilier (le théâtre y est cuit), dans le repère du rendu (x, z, -y) ; ni feuilles ni sol
    for (const m of P.mailles) { const p = m.att?.position?.a; if (!p || !/^rondpoint-(murs|pierre|mobilier)/.test(m.nom)) continue; for (let i = 0; i < p.length; i += 3) sommets.push([p[i], -p[i + 2], p[i + 1]]); }
  });
  const dans = (x0, x1, y0, y1) => sommets.filter(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1);

  it('le théâtre est une rotonde : flèche à 26 m dans l’axe, comble conique qui se resserre, rien d’aussi haut ailleurs', () => {
    const [cx, cy] = [-779.3, -101.5], r = ([x, y]) => Math.hypot(x - cx, y - cy), T = dans(-816, -753, -123, -80);
    expect(Math.max(...T.map(v => v[2]))).toBeCloseTo(26, 1);
    expect(Math.max(...T.filter(v => v[2] > 20.8).map(r))).toBeLessThan(0.2);
    // le comble : à 14 m on est à 11 m de l'axe, à 18 m à moins de 2,5 m
    expect(Math.max(...T.filter(v => v[2] > 17.9 && v[2] < 19).map(r))).toBeLessThan(2.5);
    expect(Math.max(...T.filter(v => v[2] > 14 && v[2] < 14.3).map(r))).toBeGreaterThan(10.5);
    expect(Math.max(...T.filter(v => v[2] > 10.5).map(r))).toBeLessThan(21.5);
  });

  it('B935 : l’abri du relevé n’est plus un immeuble dans le jardin du sud (rien au-dessus de 3 m, hors des arbres)', () => {
    expect(dans(-812, -768, -44.6, -41.4).filter(v => v[2] > 3 && v[2] < 21).length).toBe(0);
    expect(RANGEES.filter(r => Math.abs(r[1] + 41) < 1.5 && Math.abs(r[3] + 41) < 1.5 && r[0] > -820 && r[0] < -760).length).toBe(0);
  });

  it('les fronts sont à la hauteur de leur immeuble : au moins huit corniches différentes, de 9 à 29 m', () => {
    const h = [...new Set(RANGEES.flatMap(r => r[7].map(m => m[2])))].sort((a, b) => a - b);
    expect(h.length).toBeGreaterThanOrEqual(8); expect(h.at(-1)).toBeGreaterThan(28); expect(h.at(-1)).toBeLessThan(29); expect(h[0]).toBeLessThan(9.5);
  });

  it('le mur du sud-ouest, que le plan ne rendait pas, ferme son immeuble : une rangée de (-955 ; -77) à (-976 ; -68), tournée vers le rond-point', () => {
    const r = RANGEES.filter(q => Math.hypot(q[0] + 955, q[1] + 77) < 2 && Math.hypot(q[2] + 976, q[3] + 68) < 2);
    expect(r.length).toBe(1); expect(r[0][5]).toBeGreaterThan(0.85);
    // et le mur est dessiné : des sommets le long de lui, jusqu'à sa corniche
    const m = sommets.filter(([x, y, z]) => z > 8 && Math.abs((x + 955) * r[0][4] + (y + 77) * r[0][5]) < 0.6 && x < -957 && x > -974);
    expect(m.length).toBeGreaterThan(20);
  });
});
