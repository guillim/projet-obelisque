// T914 : l'ancien siège du Crédit lyonnais et le Palais Berlitz sur le vrai paquet de `capucines`, sans écran : silhouette, retraits, coût (docs/details-capucines.md, « Édifices notables »).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const { version } = JSON.parse(readFileSync(new URL('../../tools/lieux/capucines/fiche.json', import.meta.url), 'utf8')).paquet;
const f = process.env.T914_PAQUET ?? new URL(`../public/zones/capucines-v${version}.txt`, import.meta.url);
const b = inflateSync(Buffer.from(readFileSync(f, 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)), o = b.subarray(8 + n);
const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
const attribut = (m, cle) => { const [de, n, t] = m.att[cle], b = o.subarray(de, de + 4 * n), v = m.plans ? remettre(b, 4 * t) : b; return Array.from({ length: n / t }, (_, i) => Array.from({ length: t }, (_, k) => v.readFloatLE(4 * (i * t + k)))); };
const a = 40.17 * Math.PI / 180, lieu = ([X, h, z]) => { const dx = X - 507, dy = -z - 893; return [dx * Math.sin(a) - dy * Math.cos(a), dx * Math.cos(a) + dy * Math.sin(a), h]; };
const M = d.mailles.filter(m => /^capucines-(murs|mobilier)/.test(m.nom));
const P = M.flatMap(m => attribut(m, 'position')).map(lieu);
const boite = (x0, x1, y0, y1, z0 = -1, z1 = 99) => P.filter(([x, y, z]) => x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1);
const haut = q => q.reduce((m, p) => Math.max(m, p[2]), 0);
/** Repère de la rue Louis-le-Grand : le long du front depuis la proue, et en retrait de lui. */
const L = Math.hypot(51.98 - 20.32, 104.25 - 136.62), t = [(51.98 - 20.32) / L, (104.25 - 136.62) / L];
const rue = P.map(([x, y, z]) => [(x - 20.32) * t[0] + (y - 136.62) * t[1], (x - 20.32) * -t[1] + (y - 136.62) * t[0], z]).filter(([s, r]) => s > 1 && s < 44 && r > -1 && r < 6);

describe('T914 : Crédit lyonnais', () => {
  it('un dôme carré de 40 m au milieu, des ailes à 26 m, rien qui dépasse d\'elles', () => {
    const dome = haut(boite(16, 32, 272, 287)); expect(dome).toBeGreaterThan(39); expect(dome).toBeLessThan(41.5);
    for (const [y0, y1] of [[251, 270], [290, 309]]) { const h = haut(boite(16, 32, y0, y1)); expect(h).toBeGreaterThan(25.5); expect(h).toBeLessThan(27); }
  });
  it('l\'avant-corps avance sur les ailes : balcon et corniche', () => {
    const avance = (y0, y1, z0, z1) => 17.8 - Math.min(...boite(14, 19, y0, y1, z0, z1).map(p => p[0]));
    expect(avance(273, 286, 9, 12.5)).toBeGreaterThan(0.9); expect(avance(255, 270, 9, 12.5)).toBeLessThan(0.75);
  });
  it('au sol, rien n\'avance de plus de 60 cm devant le mur : on ne traverse aucune saillie', () => {
    expect(Math.min(...boite(16.4, 19, 251.5, 307, 0.05, 2.2).map(p => p[0]))).toBeGreaterThan(17.1);
  });
});

describe('T940 : le Crédit lyonnais de près', () => {
  const murs = d.mailles.filter(m => /^capucines-murs/.test(m.nom)).flatMap(m => attribut(m, 'position')).map(lieu);
  it('chaque travée du boulevard a sa pierre appareillée et ses croisées au rez-de-chaussée, le vitrage au fond d\'un tableau de 30 cm', () => {
    for (const [y0, y1] of [[254.5, 272.5], [286.5, 304.5]]) for (let y = y0; y < y1; y += 3.6) {
      const q = murs.filter(p => p[1] > y && p[1] < y + 3.6 && p[0] > 17 && p[0] < 19 && p[2] > 0.45 && p[2] < 2.6);
      expect(q.length, `pierre et vitres, y ${y}`).toBeGreaterThan(12);
      expect(Math.max(...q.map(p => p[0])) - Math.min(...q.map(p => p[0])), `creux des fenêtres, y ${y}`).toBeGreaterThan(0.3);
    }
  });
  it('au retour vers `garnier`, aucune voiture garée au nord dans les 25 derniers mètres', () => {
    const autos = d.vie.garees.map(([X, Y]) => lieu([X, 0, -Y])).filter(([x]) => x < 0);
    expect(autos.filter(([, y]) => y > 25).length).toBeGreaterThan(8);
    expect(autos.filter(([, y]) => y > -5 && y < 25)).toHaveLength(0);
  });
});

describe('T914 : Palais Berlitz', () => {
  it('quatre bandeaux de fenêtres au même pas de 3,35 m sur toute la rue', () => {
    for (const z of [6.05, 9.4, 12.75, 16.1]) for (const y of [z, z + 1.65]) for (let s = 2; s < 42; s += 7)
      expect(rue.some(p => p[0] > s && p[0] < s + 7 && Math.abs(p[2] - y) < 0.03), `z ${y}, à ${s} m`).toBe(true);
  });
  it('deux étages en retrait, le second sur la proue seulement', () => {
    expect(haut(rue.filter(p => p[0] < 14.5))).toBeCloseTo(27.6, 1); expect(haut(rue.filter(p => p[0] > 14.5))).toBeCloseTo(25, 1);
    // le second retrait est à 3,1 m du nu : aucun sommet du dernier étage en avant de 2,8 m
    expect(rue.filter(p => p[2] > 25.2 && p[1] < 2.8)).toHaveLength(0);
  });
});

it('T914 : aucune glace sombre ne vire au violet sur les deux édifices', () => {
  const T = M.filter(m => m.att.color).flatMap(m => { const p = attribut(m, 'position').map(lieu); return attribut(m, 'color').map((c, i) => [p[i], c]); })
    .filter(([[x, y]]) => x > 16 && x < 53 && ((y > 241 && y < 318) || (y > 103 && y < 151)));
  expect(T.length).toBeGreaterThan(5000);
  expect(T.filter(([, c]) => Math.max(...c) < 0.13 && Math.min(c[0], c[2]) > c[1] * 1.3).length).toBe(0);
});
