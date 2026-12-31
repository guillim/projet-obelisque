// T939 : arbres et vie de `montmartre` sur son vrai paquet, sans écran (docs/details-montmartre.md, « Arbres et vie »).
// `T939_PAQUET=<fichier>` : le même essai sur un autre paquet (celui d'avant, v6, doit échouer partout sauf à la sortie des voitures).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const { version } = JSON.parse(readFileSync(new URL('../../tools/lieux/montmartre/fiche.json', import.meta.url), 'utf8')).paquet;
const f = process.env.T939_PAQUET ?? new URL(`../public/zones/montmartre-v${version}.txt`, import.meta.url);
const b = inflateSync(Buffer.from(readFileSync(f, 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n));
const A = 40.5 * Math.PI / 180, S = Math.sin(A), C = Math.cos(A), K = 28.3 * Math.PI / 180, SK = Math.sin(K), CK = Math.cos(K);
/** Point du jeu -> [rive, u le long du trottoir, t en travers de l'axe, négatif au nord] ; le boulevard Montmartre tourne de 28,3° après 195 m. */
const lieu = (X, Y) => {
  const x = (X - 783) * S - (Y - 1126) * C, y = (X - 783) * C + (Y - 1126) * S;
  const [r, u, t] = y < 195 ? ['I', y, x] : ['M', 195 + x * SK + (y - 195) * CK, x * CK - (y - 195) * SK];
  return [r + (t < 0 ? 'N' : 'S'), u, t];
};
const jeu = (r, u, t) => { const [x, y] = r[0] === 'I' ? [t, u] : [t * CK + (u - 195) * SK, 195 - t * SK + (u - 195) * CK]; return [783 + C * y + S * x, 1126 + S * y - C * x]; };
const solides = d.sim.solides.map(s => ({ ...s, p: lieu(s.x, s.y) })), de = (...t) => solides.filter(s => t.includes(s.tag.slice(5)));

// places des troncs des deux boulevards au relevé de la Ville (u, m)
// T941 : aucun tronc à moins de 20 m de la porte (u 0) ; ceux du relevé qui y sont ne sont pas plantés
const PORTE_LIBRE = 20;
const RELEVE = {
  IN: [4.6, 20.4, 26.1, 32.3, 38, 43.4, 68.7, 74.1, 79.8, 85.7, 91.9, 96.9, 102.2, 107.6, 113.3],
  IS: [2.8, 8.1, 12.8, 39, 45.4, 51.5, 74.2, 79.4, 86, 91.4, 97.9, 103.6, 108.6, 115.2, 120.7, 126.5, 132.2, 137.9, 154.6, 162.1, 167.7, 173.1],
  MN: [208.8, 215.8, 222.6, 231.6, 238.2, 244.5, 255.6, 264.3, 271.3, 280.2, 286.5, 292.3, 298.5, 305.5, 312.4, 318.4, 327.6, 332.5, 346.2, 351.8, 360.6, 367.4, 377.3],
  MS: [209.4, 220.6, 227.4, 236.5, 243.4, 254.4, 265, 271, 280.7, 287.2, 298, 306.8, 325.6, 331.6, 345.8, 352.8, 362.7, 372.2, 380.9],
};
// noms à lire depuis l'axe et la file opposée : [rive, nom, u0, u1, t du panneau]
const NOMS = [
  ['IS', '11, Marivaux', 25.4, 29.3, 17.3], ['IS', '11, cartouche du caviste', 33.3, 36.9, 17.4], ['IS', '11, boulangerie', 44.4, 46.8, 17.3], ['IS', '5', 128.2, 132.7, 17.1],
  ['IS', '1, café', 164.5, 169.2, 17.4], ['IS', '3, écran', 142.3, 149.5, 17.5], ['MN', '20, CHIPOTLA', 210.7, 216.7, -19.5], ['MN', '20, plaque', 216.9, 218.4, -18.5],
  ['MN', '20, KFD', 225.3, 226.6, -18.5], ['MN', '20, KFD noir', 227.9, 229.1, -19.3], ['MN', '18, Novettino', 231.7, 235.1, -19.3], ['MN', '18, STARBOCKS', 238, 242.6, -19.2],
  ['MN', '18, Indiano', 256.4, 259.6, -19.1], ['MN', '18, rond', 252.2, 253, -19], ['MN', '12, nom', 330.3, 333.6, -18.4], ['MN', '12, lambrequin', 329.8, 333.3, -16.8],
  ['MN', '12, BRASSERIE', 333.6, 335, -16.8], ['MN', '12, BILLARD', 328.6, 329.7, -16.8], ['MN', 'passage Jouffroy', 337.6, 342, -18.2], ['MN', '10, vitrine gauche', 343.2, 344.9, -18.4],
  ['MN', '10, vitrine droite', 347.7, 349.4, -18.3], ['MN', '10, nom', 345.7, 347.1, -17.7], ['MN', 'musée', 350.6, 353, -18], ['MN', '8, CAFE OX', 376.3, 378.2, -18.8],
  ['MN', '8, BAR', 383, 386.2, -18.7], ['MS', '23, Fursak', 205.8, 208.1, 15.3], ['MS', '23, porte Fursak', 209.8, 212.2, 15.5], ['MS', '23, Phénix', 218.4, 223.6, 15.3],
  ['MS', '21, Taqueria', 238, 243.3, 15.3], ['MS', '19, Dindin\' ouest', 245.8, 247.4, 15.4], ['MS', '19, Dindin\' est', 250.5, 252.1, 15.4], ['MS', '17, P\'tit Paname', 257.1, 261.1, 15.4],
  ['MS', '17, tabac', 263.4, 267.4, 14.7], ['MS', '17, japonais', 268.4, 273, 15.5], ['MS', '15, Subwai', 279.1, 281.4, 15.3], ['MS', '15, MianFan', 284.9, 290, 14.8],
  ['MS', '15, banque', 293.8, 298.2, 15.6], ['MS', '13, or', 303, 306.5, 15.6], ['MS', '13, Boemia', 327.7, 329.3, 15.7], ['MS', 'passage des Panoramas', 333.2, 336.4, 15.6],
  ['MS', '11, thé', 339.6, 342.2, 15.6], ['MS', '9, wagon', 343.7, 348.6, 15.6], ['MS', '9, Mezzencore', 352.4, 354.8, 15.9], ['MS', 'théâtre', 358.6, 364.8, 15.6],
  ['MS', '5, maison', 373.7, 376.4, 16.5],
];
/** Part d'un panneau cachée par un fût à (u ; t), l'œil à 4,7 m derrière un joueur en `pt`, de face. */
const cachee = ([, u, t], ray, [, , u0, u1, T], pt) => {
  const c = pt - Math.sign(T) * 4.7, m0 = (u0 + u1) / 2, k = (T - c) / (t - c), m = m0 + (u - m0) * k;
  return Math.max(0, Math.min(u1, m + ray * k) - Math.max(u0, m - ray * k)) / (u1 - u0);
};
// terrasses : [numéro, rive, u0, u1, chaises au moins]
const TERRASSES = [['11 Italiens', 'IS', 23.4, 32, 6], ['18', 'MN', 252.4, 263.6, 6], ['12', 'MN', 327.2, 334.8, 4], ['19', 'MS', 244.6, 253.4, 6], ['17', 'MS', 254.9, 262.7, 6], ['11', 'MS', 337.6, 342.4, 3], ['9, wagon', 'MS', 344.4, 350, 3], ['9, Mezzencore', 'MS', 351.2, 355.8, 3]];

/** Un disque de 1 m de rayon (demi-largeur de voiture) parti de (u ; t) atteint-il l'autre côté de l'axe ? Pas de 0,3 m, 8 m au plus le long du trottoir. */
const sort = (r, u, t, tous) => {
  const P = 0.3, vu = new Set(), file = [[0, 0]], [X0, Y0] = jeu(r, u, t), pres = tous.filter(s => Math.hypot(s.x - X0, s.y - Y0) < 25);
  const pris = (a, e) => { const [x, y] = jeu(r, e, a); return pres.some(s => {
    const X = x - s.x, Y = y - s.y, ca = s.ca ?? 1, sa = s.sa ?? 0;
    return Math.hypot(Math.max(Math.abs(X * ca + Y * sa) - s.hw, 0), Math.max(Math.abs(Y * ca - X * sa) - s.hh, 0)) < 1;
  }); };
  for (let q; (q = file.shift());) {
    const [i, j] = q, a = t + i * P, e = u + j * P;
    if (Math.abs(j) > 27 || Math.abs(a) > Math.abs(t) + 1 || vu.has(`${i},${j}`)) continue;
    vu.add(`${i},${j}`);
    if (pris(a, e)) continue;
    if (a * t <= 0) return true;
    file.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return false;
};

describe('T939 : arbres et vie de montmartre', () => {
  it('chaque tronc reste à 2 m au plus de sa place du relevé (2,7 m pour un seul), aucun ne manque, à 3,5 m au moins du suivant', () => {
    let bouges = 0;
    for (const [r, toutes] of Object.entries(RELEVE)) {
      const places = toutes.filter(u => u > PORTE_LIBRE), l = de('arbre').filter(s => s.p[0] === r && Math.abs(s.p[2]) < 14).map(s => s.p[1]).sort((a, b) => a - b); expect(l.length, r).toBe(places.length);
      l.forEach((u, i) => {
        const e = Math.abs(u - places[i]); if (e > 0.25) bouges++;
        expect(e, `${r}, u ${u.toFixed(1)}`).toBeLessThan(places[i] === 332.5 ? 2.72 : 2.05); if (i) expect(u - l[i - 1], `${r}, u ${u.toFixed(1)}`).toBeGreaterThan(3.5);
      });
    }
    expect(bouges).toBe(21);
  });
  it('aucun tronc, réverbère, kiosque ni colonne devant un nom vu de face, de l\'axe et de la file opposée', () => {
    const futs = [...de('arbre').map(s => [s.p, 0.28]), ...de('reverbere').map(s => [s.p, 0.1]), ...de('kiosque').map(s => [s.p, Math.max(s.hw, s.hh)])], caches = [];
    for (const q of NOMS) for (const pt of [0, -5 * Math.sign(q[4])]) {
      const v = futs.filter(([p]) => p[0] === q[0] && Math.abs(p[2]) < 14).reduce((t, [p, r]) => t + cachee(p, r, q, pt), 0);
      if (v > 0.05) caches.push(`${q[1]}, joueur à ${pt} : ${v.toFixed(2)}`);
    }
    expect(caches).toEqual([]);
  });
  it('chaque tronc est sur un trottoir, ni dans la chaussée ni sur un passage piéton', () => {
    const dedans = (P, x, y) => P.reduce((r, [a, b], i) => { const [c, e] = P[(i + 1) % P.length]; return (b > y) !== (e > y) && x < (c - a) * (y - b) / (e - b) + a ? !r : r; }, false), sur = (x, y) => d.sim.trottoirs.filter(t => dedans(t, x, y)).length % 2 === 1;
    for (const q of de('arbre')) if (Math.abs(q.p[2]) < 14) for (const du of [-0.3, 0.3]) expect(sur(...jeu(q.p[0], q.p[1] + du, q.p[2])), `${q.p[0]}, u ${q.p[1].toFixed(1)}`).toBe(true);
    expect(sur(...jeu('IS', 40, 5))).toBe(false);
  });
  it('de vraies chaises devant chaque café, et un passage libre de 1,2 m entre la terrasse et la chaussée', () => {
    for (const [nom, r, u0, u1, mini] of TERRASSES) {
      const la = l => l.filter(q => q.p[0] === r && Math.abs(q.p[2]) < 20 && q.p[1] > u0 - 0.5 && q.p[1] < u1 + 0.5), ch = la(de('chaise'));
      expect(ch.length, nom).toBeGreaterThanOrEqual(mini);
      for (const c of ch) for (const q of la(de('arbre', 'reverbere', 'borne', 'abri', 'kiosque', 'banc', 'feu'))) {
        if (Math.abs(q.p[1] - c.p[1]) > 1 + q.hh) continue;
        expect(Math.abs(c.p[2]) - Math.abs(q.p[2]) - 0.35 - Math.max(q.hw, q.hh), `${nom}, u ${c.p[1].toFixed(1)}, ${q.tag}`).toBeGreaterThan(1.2);
      }
    }
  });
  it('le mobilier du relevé est là : trois abris, cinq kiosques et colonnes, deux bancs et les trois ajoutés par T945, des réverbères sur les deux boulevards', () => {
    const n = k => d.vie.mobilier.filter(q => q[0] === k).length;
    expect([n('abri'), n('kiosque'), n('banc')]).toEqual([3, 5, 5]);
    for (const r of ['IN', 'IS', 'MN', 'MS']) expect(de('reverbere').filter(s => s.p[0] === r).length, r).toBeGreaterThanOrEqual(4);
  });
  it('chaque voiture garée rejoint l\'axe de la chaussée ; une file de poteaux tous les 1,5 m l\'en empêcherait', () => {
    expect(d.vie.garees.length).toBeGreaterThanOrEqual(35);
    const poteaux = ['I', 'M'].flatMap(r => Array.from({ length: 280 }, (_, i) => [-1.5, 1.5].map(t => { const [x, y] = jeu(r, 1.5 * i - 20, t); return { x, y, hw: 0.1, hh: 0.1 }; })).flat());
    for (const [X, Y] of d.vie.garees) {
      const [r, u, t] = lieu(X, Y), ou = `voiture en ${r} (${u.toFixed(1)} ; ${t.toFixed(1)})`;
      expect(sort(r, u, t, d.sim.solides), ou).toBe(true);
      expect(sort(r, u, t, poteaux), ou).toBe(false);
    }
  });
});
