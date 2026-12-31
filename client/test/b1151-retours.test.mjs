// B1151 : bas des maisons dans `peletier` et `maubeuge1` à `maubeuge4`. `style.rdc_sobre` « retours » met refends, croisées et portes au bas des fronts
// comme des retours sur les rues de côté. Échoue sur les paquets d'avant : de 20 rangées sur 21 (`maubeuge4`) à 76 sur 90 (`maubeuge3`) y gardaient
// des arcades ou des boutiques peintes.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

// l'atlas des façades : 23 m sur 46, le rez-de-chaussée dessiné de 0 à 3,56 m, les vitrines à 35,5 m (six boutiques, deux portes), les refends à 38,9 m
const AL = 23, AH = 46;

describe('B1151 : aucun retour à boutique peinte', () => {
  it.each(['peletier', 'maubeuge1', 'maubeuge2', 'maubeuge3', 'maubeuge4'])('%s', async lieu => {
    const { paquet: P } = await charger(lieu), murs = P.mailles.filter(q => q.nom.startsWith(`${lieu}-murs`));
    const { rangees } = JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${lieu}/rangees.json`, import.meta.url), 'utf8'));
    // T1296 : dans un lieu sali, le premier rang lit les refends éclaboussés (27,1 m), et eux seuls
    const { salete } = JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${lieu}/fiche.json`, import.meta.url), 'utf8')).paquet.style, bas = salete ? 27.1 : 38.9;
    const peintes = []; let refends = 0;
    // les rangées à toit de 3,4 m ferment la vue au bout des îlots : on ne les longe pas
    const maisons = rangees.filter(r => r[8] !== 3.4);
    for (const [x0, y0, x1, y1, nx0, ny0, graine] of maisons) {
      const L = Math.hypot(x1 - x0, y1 - y0), tx = (x1 - x0) / L, ty = (y1 - y0) / L, g = Math.sign(ty * nx0 - tx * ny0), nx = g * ty, ny = -g * tx;
      let n = 0, pied = false;
      for (const { att } of murs) {
        const p = att.position.a, uv = att.uv.a, d = att.normal.a;
        for (let i = 0; i < p.length / 3; i++) {
          const x = p[3 * i] - x0, y = -p[3 * i + 2] - y0, a = x * tx + y * ty, z = p[3 * i + 1];
          if (z >= 3.5 || a < -0.05 || a > L + 0.05 || Math.abs(x * nx + y * ny) >= 0.3 || d[3 * i] * nx - d[3 * i + 2] * ny <= 0.9) continue;
          const u = uv[2 * i] * AL, v = uv[2 * i + 1] * AH;
          if (v < 3.5 || v > 35.4 && v < 38.89 && u < 6 * AL / 8) n++;
          if (z < 0.02 && v > bas - 0.01 && v < bas + 1.31) pied = true;
        }
      }
      // moins de quatre sommets : le coin d'une rangée voisine, pas un panneau
      if (n > 3) peintes.push(`${graine} : ${n}`);
      if (pied) refends++;
    }
    expect(peintes).toEqual([]);
    expect(refends).toBeGreaterThanOrEqual(maisons.length - 1);
  });
});
