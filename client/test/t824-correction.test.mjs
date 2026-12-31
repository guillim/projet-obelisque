// T824, correction après relecture : vues du sol, les perspectives du Pont-Neuf se ferment sur du bâti posé sur un sol, sans bande de brume ;
// la Colonnade du lointain reste entière, et `arts` montre la rive que `pontneuf` montre.
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { charger } from './lieu/index.mjs';

const OEIL = 1.7, LOIN = 900, VUES = [[1741, -26, 90], [1734, -290, 268], [1538, -47, 100], [1752, -22, 10], [1705, -33, 95], [1700, -30, 20]];
const fiche = nom => JSON.parse(readFileSync(new URL(`../../tools/lieux/${nom}/fiche.json`, import.meta.url), 'utf8')).paquet.style.fleuve;
const haut = m => (m.pied ?? 0) + m.egout;
let ici, arts;
/** Les triangles d'un paquet dans le repère du plan : [x, y, z] × 3. */
const triangles = (paquet, garde) => paquet.mailles.filter(m => !m.modele && garde(m.nom)).flatMap(m => {
  const p = m.att.position.a, T = [];
  for (let k = 0; k < m.idx.length; k += 3) T.push([0, 1, 2].flatMap(q => { const i = m.idx[k + q] * 3; return [p[i], -p[i + 2], p[i + 1]]; }));
  return T;
});
/** Distance du premier triangle sur un rayon, Infinity pour le ciel. */
function touche(T, o, d) {
  let loin = LOIN;
  for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of T) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz;
    if (Math.abs(det) < 1e-9) continue;
    const sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, a = (sx * px + sy * py + sz * pz) / det; if (a < -1e-6 || a > 1 + 1e-6) continue;
    const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, b = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (b < -1e-6 || a + b > 1 + 1e-6) continue;
    const t = (vx * qx + vy * qy + vz * qz) / det; if (t > 0.3 && t < loin) loin = t;
  }
  return loin < LOIN ? loin : Infinity;
}
/** Les rayons d'une vue (55° de large, un par demi-degré) qui ne rencontrent rien, à `pente` degrés au-dessus de l'horizon. */
function trous(T, [x, y, cap], pente) {
  const c = Math.cos(pente * Math.PI / 180), s = Math.sin(pente * Math.PI / 180), R = [];
  for (let a = -27.5; a <= 27.5; a += 0.5) { const h = (cap + a) * Math.PI / 180; if (touche(T, [x, y, OEIL], [Math.cos(h) * c, Math.sin(h) * c, s]) === Infinity) R.push(+(cap + a).toFixed(1)); }
  return R;
}
beforeAll(async () => { ici = (await charger('pontneuf')).paquet; arts = (await charger('arts')).paquet; });

describe('T824 : correction après relecture', () => {
  it('aux six vues, ni le sol ni le bâti ne manquent à l\'horizon', () => {
    const T = triangles(ici, n => !/^(porte|fermee)/.test(n));
    const M = VUES.map(v => `${v} : ${trous(T, v, -0.6).length} sous l'horizon, ${trous(T, v, 0.8).length} au-dessus`);
    expect(M).toEqual(VUES.map(v => `${v} : 0 sous l'horizon, 0 au-dessus`));
  });
  it('la Colonnade du lointain garde son corps central des deux côtés', () => {
    // le milieu (12 m de part et d'autre) porte autant de faces qu'un tronçon courant de même longueur, à la moitié près
    const [[a, b]] = fiche('pontneuf').colonnades, l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (const [nom, p, pre] of [['pontneuf', ici, 'repli'], ['arts', arts, 'arts-volumes']]) {
      const S = triangles(p, n => n.startsWith(pre)).map(t => [(t[0] + t[3] + t[6]) / 3 - a[0], (t[1] + t[4] + t[7]) / 3 - a[1], (t[2] + t[5] + t[8]) / 3]).filter(q => q[2] > 7 && Math.abs(q[0] * u[1] - q[1] * u[0]) < 6).map(q => q[0] * u[0] + q[1] * u[1]);
      const n = (d, e) => S.filter(s => s > d && s < e).length;
      expect(n(l / 2 - 12, l / 2 + 12), nom).toBeGreaterThan(n(l / 4 - 12, l / 4 + 12) / 2); expect(n(l / 4 - 12, l / 4 + 12), nom).toBeGreaterThan(20);
    }
  });
  it('`arts` montre la rive de `pontneuf` : mêmes emprises, mêmes égouts', () => {
    const la = new Map(fiche('pontneuf').masses.map(m => [JSON.stringify(m.poly), haut(m)])), M = fiche('arts').masses.filter(m => m['//'] === 'T824, comme `pontneuf` le montre' && m.poly.length > 4);
    expect(M.length).toBeGreaterThan(4); for (const m of M) if (la.has(JSON.stringify(m.poly))) expect(haut(m), JSON.stringify(m.poly)).toBeCloseTo(la.get(JSON.stringify(m.poly)), 0);
    expect(M.filter(m => la.has(JSON.stringify(m.poly))).length).toBe(M.length);
  });
});
