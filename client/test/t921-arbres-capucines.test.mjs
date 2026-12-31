// T921 : arbres et vie de `capucines` sur son vrai paquet, sans écran (docs/details-capucines.md, « Arbres et vie »).
// `T921_PAQUET=<fichier>` : le même essai sur un autre paquet (celui d'avant, v6, doit échouer partout sauf à la sortie des voitures).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const { version } = JSON.parse(readFileSync(new URL('../../tools/lieux/capucines/fiche.json', import.meta.url), 'utf8')).paquet;
const f = process.env.T921_PAQUET ?? new URL(`../public/zones/capucines-v${version}.txt`, import.meta.url);
const b = inflateSync(Buffer.from(readFileSync(f, 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)), o = b.subarray(8 + n);
const A = 40.17 * Math.PI / 180, S = Math.sin(A), C = Math.cos(A);
/** Point du jeu -> repère du lieu (x en travers, négatif au nord ; y le long du boulevard). */
const lieu = (X, Y) => [(X - 507) * S - (Y - 893) * C, (X - 507) * C + (Y - 893) * S];
const lire = (m, cle) => {
  const [de, n, t] = m.att[cle], v = o.subarray(de, de + 4 * n), k = 4 * t, q = n / t;
  const octet = (i, j) => m.plans ? v[j * q + i] : v[i * k + j];
  return Array.from({ length: q }, (_, i) => Array.from({ length: t }, (_, c) => Buffer.from([0, 1, 2, 3].map(e => octet(i, 4 * c + e))).readFloatLE(0)));
};
const solides = d.sim.solides.map(s => ({ ...s, p: lieu(s.x, s.y) })), de = t => solides.filter(s => s.tag === 'zone-' + t);
const arbres = de('arbre').map(s => s.p), cote = (l, s) => l.filter(p => Math.sign(p[0]) === s).map(p => p[1]).sort((a, b) => a - b);

// places des troncs au relevé de la Ville (y, m)
const RELEVE = {
  nord: [5.5, 11.6, 17.7, 23.9, 30.1, 35.8, 47.4, 53.9, 59.5, 64.6, 70.9, 76.2, 82.2, 87.4, 93.7, 131.2, 137.2, 141.9, 147.6, 153.4, 170.4, 177.8, 183.3, 189, 201, 206.2, 213.6, 224.8, 230.2, 236.8, 246.6, 254.3, 259.6, 265.8, 272.2, 276.8, 282.6, 288.9, 294.9, 300.3, 325.8, 330.3, 335],
  sud: [8.2, 14.3, 20.8, 26.5, 32.5, 38.4, 43.9, 55.2, 60.7, 66.1, 72.2, 77.5, 83.2, 88.4, 93.8, 100.8, 108.6, 144, 169.6, 176.7, 183.7, 188.7, 194.7, 200.7, 208.7, 213.4, 219.7, 224.8, 229.1, 234.1, 239.1, 254.5, 260.2, 265.8, 271.5, 277, 283.3, 288.4, 294.7, 300.9, 306.5, 311.9, 316.7, 334.6, 341.3, 347.2, 358.4],
};
// noms à lire depuis l'axe et la file opposée : [nom, y0, y1, x du panneau]
const NOMS = [
  ['entrée du 4 Capucines', 80.82, 82.42, -14.7], ['2, cinéma', 92.5, 97.1, -16.2], ['GRAND CAFÉ CAPUCINES', 79.4, 86.4, -16], ['INSTITUT', 51.16, 53.66, -16], ['5 Capucines', 45.8, 47.5, 18.2], ['6, troisième baie', 28.05, 29.09, -16.2],
  ['Calzédono', 152.3, 154.6, -16.85], ['38, arcade', 130.95, 133.25, -16.6], ['32, hôtel', 194, 199.6, -16.9], ['30, Parady du Fruit', 228.87, 232.07, -17.3], ['28, Ma!', 270.9, 272.2, -16.1], ['28, nom', 276.05, 279.35, -17.4],
  ['24, bar', 294.5, 298.2, -13], ['24, néon', 298.2, 301.9, -13], ['29, porche', 184.52, 186.24, 17.1], ['25', 223.23, 226.13, 16.7], ['15', 333.68, 335.93, 14.4], ['15, restaurant', 337.3, 339.5, 13.3],
];
/** Part d'un panneau cachée par un fût en `p`, l'œil à 4,7 m derrière un joueur en `px`, de face. */
const cachee = (p, ray, [, y0, y1, X], px) => {
  const c = px - Math.sign(X) * 4.7, yc = (y0 + y1) / 2, k = (X - c) / (p[0] - c), m = yc + (p[1] - yc) * k;
  return Math.max(0, Math.min(y1, m + ray * k) - Math.max(y0, m - ray * k)) / (y1 - y0);
};

/** Un disque de 1 m de rayon (demi-largeur de voiture) parti de (x ; y) atteint-il la file voisine de l'axe ? Pas de 0,3 m, 8 m au plus le long du trottoir. */
const sort = (x, y, tous) => {
  const P = 0.3, vu = new Set(), file = [[0, 0]], pres = tous.filter(s => Math.hypot(...lieu(s.x, s.y).map((v, i) => v - [x, y][i])) < 25);
  const pris = (a, e) => pres.some(s => {
    const X = 507 + C * e + S * a - s.x, Y = 893 + S * e - C * a - s.y, ca = s.ca ?? 1, sa = s.sa ?? 0;
    return Math.hypot(Math.max(Math.abs(X * ca + Y * sa) - s.hw, 0), Math.max(Math.abs(Y * ca - X * sa) - s.hh, 0)) < 1;
  });
  for (let q; (q = file.shift());) {
    const [i, j] = q, a = x + i * P, e = y + j * P;
    if (Math.abs(j) > 27 || Math.abs(a) > Math.abs(x) + 1 || vu.has(`${i},${j}`)) continue;
    vu.add(`${i},${j}`);
    if (pris(a, e)) continue;
    if (Math.abs(a) < 5) return true;
    file.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return false;
};

describe('T921 : arbres et vie de capucines', () => {
  it('chaque tronc reste à 2 m au plus de sa place du relevé, et un seul arbre manque', () => {
    for (const [q, s] of [['nord', -1], ['sud', 1]]) {
      const l = cote(arbres, s);
      for (const y of l) expect(Math.min(...RELEVE[q].map(r => Math.abs(r - y))), `${q}, y ${y.toFixed(1)}`).toBeLessThan(2.05);
      // T941 : aucun arbre à moins de 20 m de la porte de `montmartre` (y 361,2 ; rangs à 9 m de l'axe) ; ceux du relevé qui y sont ne sont pas plantés
      const plantes = RELEVE[q].filter(y => Math.hypot(361.2 - y, 9) > 20);
      expect(plantes.length - l.length, q).toBe(q === 'nord' ? 1 : 0);
    }
  });
  it('aucun tronc ni réverbère devant un nom vu de face, de l\'axe et de la file opposée', () => {
    for (const q of NOMS) for (const px of [0, -5 * Math.sign(q[3])]) {
      const futs = [...arbres.map(p => [p, 0.28]), ...de('reverbere').map(s => [s.p, 0.1])].filter(([p]) => p[0] * q[3] > 0);
      expect(futs.reduce((t, [p, r]) => t + cachee(p, r, q, px), 0), `${q[0]}, joueur à x ${px}`).toBeLessThan(0.05);
    }
  });
  it('les platanes des Capucines sont plus jaunes et plus hauts que les arbres des Italiens', () => {
    const m = d.mailles.find(m => m.nom === 'capucines-platanes'), p = lire(m, 'position'), c = lire(m, 'color'), g = { cap: [], ita: [] }, h = { cap: 0, ita: 0 };
    p.forEach(([X, z, Z], i) => {
      const y = lieu(X, -Z)[1], q = y < 112 ? 'cap' : y > 165 ? 'ita' : null;
      if (!q || c[i][1] < 0.01) return;
      g[q].push(c[i][0] / c[i][1]);
    });
    const med = l => l.sort((a, b) => a - b)[l.length >> 1];
    expect(med(g.cap) / med(g.ita)).toBeGreaterThan(1.3);
    const t = d.inst.find(i => i.modele === 'platane'), [de0, k] = t.poses, ech = { cap: [], ita: [] };
    for (let i = 0; i < k; i += 5) { const v = j => o.readFloatLE(de0 + 4 * (i + j)), y = lieu(v(0), -v(2))[1]; if (y < 112) ech.cap.push(v(4)); else if (y > 165) ech.ita.push(v(4)); }
    expect(med(ech.cap)).toBeGreaterThan(1.3 * med(ech.ita));
  });
  it('de vraies chaises devant chaque café, et un passage libre de 1,2 m entre la terrasse et la chaussée', () => {
    // milieu de terrasse, le long du boulevard : 4 et 1 Capucines ; 36, 34, 30, 25, 28, 24, 15 Italiens
    for (const [nom, s, y0, y1] of [['4', -1, 75, 89.8], ['1', 1, 84.6, 104.8], ['36', -1, 178.6, 183.4], ['34', -1, 188, 191.8], ['30', -1, 217.2, 234.4], ['25', 1, 220.8, 228.8], ['28', -1, 271.2, 290.8], ['24', -1, 292.8, 301.4], ['15', 1, 332.6, 351.8]]) {
      const la = l => l.filter(q => q.p[0] * s > 0 && Math.abs(q.p[0]) < 20 && q.p[1] > y0 - 0.5 && q.p[1] < y1 + 0.5);
      const ch = la(de('chaise')); expect(ch.length, nom).toBeGreaterThanOrEqual(2);
      // bord côté chaussée de la terrasse, puis bord des troncs, bornes et réverbères
      for (const c of ch) for (const q of la([...de('arbre'), ...de('reverbere'), ...de('borne'), ...de('abri'), ...de('kiosque')])) {
        if (Math.abs(q.p[1] - c.p[1]) > 1) continue;
        expect(Math.abs(c.p[0]) - Math.abs(q.p[0]) - 0.35 - Math.max(q.hw, q.hh), `${nom}, y ${c.p[1].toFixed(1)}`).toBeGreaterThan(1.2);
      }
    }
  });
  it('le mobilier du relevé est là : deux abris, un arrêt, deux kiosques, deux colonnes, un banc', () => {
    // une colonne compte comme un kiosque dans le mobilier du paquet
    const n = k => d.vie.mobilier.filter(q => q[0] === k).length;
    expect([n('abri'), n('arret'), n('kiosque'), n('banc')]).toEqual([2, 1, 4, 1]);
  });
  it('chaque voiture garée rejoint l\'axe de la chaussée ; une file de poteaux tous les 1,5 m l\'en empêcherait', () => {
    expect(d.vie.garees.length).toBeGreaterThanOrEqual(40);
    const poteaux = Array.from({ length: 280 }, (_, i) => [-5.3, 5.3].map(x => { const y = 1.5 * i - 30; return { x: 507 + C * y + S * x, y: 893 + S * y - C * x, hw: 0.1, hh: 0.1 }; })).flat();
    for (const [X, Y] of d.vie.garees) {
      const [x, y] = lieu(X, Y), ou = `voiture en (${x.toFixed(1)} ; ${y.toFixed(1)})`;
      expect(sort(x, y, d.sim.solides), ou).toBe(true);
      expect(sort(x, y, poteaux), ou).toBe(false);
    }
  });
});
