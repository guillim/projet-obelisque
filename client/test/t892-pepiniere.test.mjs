// T892 : la caserne et les toits de `pepiniere` sont entiers vus des lieux voisins. Ses faces « jamais vues » (`caches.py`) n'avaient été jugées que depuis ses propres rues :
// d'`augustin` il manquait une bande de mur de la caserne, de `havre` une joue de toit, et l'on voyait le ciel à travers. Même défaut que Marigny (T855). Pas d'écran.
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

// chaque mur : ses deux bouts (l'extérieur est à droite en allant de a vers b), le bas et le haut, en mètres
const MURS = [
  { nom: 'le mur de pierre vu d’augustin, à (-321 ; 951,7)', a: [-327.48, 976.36], b: [-315.79, 979.09], bas: 12, haut: 19.9 },
  { nom: 'la joue de toit vue de havre, à (-295 ; 1099,2)', a: [-314.56, 1075.9], b: [-316.88, 1074.52], bas: 25.7, haut: 28.3 },
];

/** La part des points du mur (tous les 25 cm) où le paquet dessine une face, à 5 cm près, tournée vers le dehors. */
function couvert(mailles, { a, b, bas, haut }) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), c = (b[0] - a[0]) / L, s = (b[1] - a[1]) / L, T = [];
  for (const { att, idx } of mailles) {
    const p = att.position?.a;
    if (!p) continue;
    for (let i = 0; i < idx.length; i += 3) {
      // dans le repère du mur : u le long, z la hauteur, d l'écart
      const t = [0, 1, 2].map(j => { const v = idx[i + j] * 3, x = p[v] - a[0], y = -p[v + 2] - a[1]; return [x * c + y * s, p[v + 1], y * c - x * s]; });
      if (t.every(q => Math.abs(q[2]) < 0.05)) T.push(t);
    }
  }
  const aire = ([o, q, r]) => (q[0] - o[0]) * (r[1] - o[1]) - (q[1] - o[1]) * (r[0] - o[0]);
  const devant = T.filter(t => aire(t) > 1e-3), dedans = (t, m) => [0, 1, 2].every(i => aire([t[i], t[(i + 1) % 3], m]) >= -1e-2);
  let vus = 0, n = 0;
  for (let u = 0.15; u < L - 0.1; u += 0.25) for (let z = bas + 0.15; z < haut - 0.1; z += 0.25) { n++; if (devant.some(t => dedans(t, [u, z]))) vus++; }
  return vus / n;
}

describe('T892 : pepiniere, entière vue de ses voisins', () => {
  for (const mur of MURS) it(`${mur.nom} : aucun trou (témoin : le paquet v16)`, async () => {
    expect(+couvert((await charger('pepiniere')).paquet.mailles, mur).toFixed(2)).toBe(1);
  });
});
