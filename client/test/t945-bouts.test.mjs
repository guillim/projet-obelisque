// T945 : au bout de chaque rue fermée de `montmartre`, la clôture arrête le joueur et la caméra, 4,7 m derrière lui, reste dans l'aire (`style.recul`) :
// dehors, `devant.ts` ouvrait tout ce qu'elle avait devant elle et l'on voyait le ciel jusqu'au sol.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { desinscrire, inscrire } from '@shared/zones';
import { charger } from './lieu/index.mjs';
import { lirePaquet } from '../src/zones/paquet';
import { dehors } from '../src/decor/devant';
import { dansBoite } from '../src/zones/camera-mur';
import { cameraPied } from './camera-pied';
import { foot } from '../src/tuning';

const R = 0.35, rad = Math.PI / 180;
// [nom, milieu de la clôture, cap vers le dehors, demi-largeur de la rue de mur à mur, avance d'une clôture en deux pans]
const BOUTS = [
  ['boulevard Haussmann, nord', 861.59, 1286.85, 104, 5.8], ['boulevard Haussmann, ouest', 859.06, 1239.94, 192.1, 11.4], ['rue Drouot', 926.82, 1309.73, 99, 5.5], ['rue Vivienne', 1057.16, 1224.83, -81, 5.2],
  ['rue Le Peletier', 809.16, 1210.98, 99, 6.1], ['rue de Richelieu', 943.24, 1201.83, -77.8, 4.6, 1.9], ['rue Favart', 847.46, 1118.29, -81, 4.4], ['bout est', 1113.37, 1293.2, 12.2, 17.1],
];
let cat, sim;
// `T945_PAQUET=<…-v9.txt>` : le même essai sur un autre paquet (la v9 échoue)
beforeAll(async () => { const l = await charger('montmartre'), f = process.env.T945_PAQUET; cat = l.cat; sim = f ? lirePaquet(inflateSync(Buffer.from(readFileSync(f, 'utf8'), 'base64').subarray(4)), { ...cat, version: +f.match(/-v(\d+)\.txt$/)[1] }).sim : l.paquet.sim; inscrire(sim); });
afterAll(() => desinscrire(sim.nom));

const dansAire = (x, y) => sim.aire.some(b => dansBoite(b, x, y));
/** Le joueur (rayon R) tient-il en (x, y) ? */
const libre = (x, y) => dansAire(x, y) && !sim.solides.some(b => { const dx = x - b.x, dy = y - b.y; if (b.r) return Math.hypot(dx, dy) < b.r + R; const ca = b.ca ?? 1, sa = b.sa ?? 0; return Math.hypot(Math.max(0, Math.abs(dx * ca + dy * sa) - b.hw), Math.max(0, Math.abs(dy * ca - dx * sa) - b.hh)) < R; });
/** Les places atteintes à pied, par pas de 10 cm, depuis le milieu de la rue 8 m avant la clôture ; [s vers le dehors, t en travers, x, y]. */
function marche([, bx, by, cap, demi]) {
  const c = Math.cos(cap * rad), s = Math.sin(cap * rad), P = (i, j) => [bx + c * i / 10 - s * j / 10, by + s * i / 10 + c * j / 10], vus = new Set(), places = [], file = [];
  for (let j = -20; j <= 20; j += 5) file.push([-80, j]);
  while (file.length) { const [i, j] = file.pop(), k = i * 4096 + j; if (vus.has(k) || i < -90 || i > 80 || Math.abs(j) > demi * 10 + 20) continue; vus.add(k); const [x, y] = P(i, j); if (!libre(x, y)) continue; places.push([i / 10, j / 10, x, y]); file.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  return places;
}

describe('T945 : bouts des rues de montmartre', () => {
  for (const b of BOUTS) it(`${b[0]} : la clôture arrête le joueur, la caméra reste dans l'aire`, () => {
    const p = marche(b); expect(p.length).toBeGreaterThan(2000);
    expect(Math.max(...p.map(q => q[0])), 'au-delà de la clôture').toBeLessThan((b[5] ?? 0) + 0.1);
    const sorties = []; let poses = 0;
    // à moins d'un mètre d'une façade la caméra lui rentre dedans et elle s'ouvre, comme partout
    for (const [s, t, x, y] of p) { if (s < -6 || Math.abs(t) > b[4] - 1 || Math.round(s * 10) % 4 || Math.round(t * 10) % 4) continue;
      for (const d of [-24, -12, 0, 12, 24]) {
        const h = (b[3] + 180 + d) * rad, cx = Math.cos(h), cy = Math.sin(h), X = x - cx * foot.camDist, Y = y - cy * foot.camDist;
        // la caméra derrière une façade de côté : la règle ordinaire des murs, pas celle du bout
        if (Math.abs(-(X - b[1]) * Math.sin(b[3] * rad) + (Y - b[2]) * Math.cos(b[3] * rad)) > b[4] - 0.4) continue;
        const c = cameraPied({ aire: sim.aire, cat }, x, y, h); poses++;
        if (dehors(c, { x, y, z: 0 }, false)) sorties.push(`${x.toFixed(1)}, ${y.toFixed(1)}, écart ${d}`);
      } }
    expect(poses).toBeGreaterThan(200); expect(sorties.slice(0, 6), `${sorties.length} sur ${poses} poses`).toEqual([]);
  }, 60000);
});
