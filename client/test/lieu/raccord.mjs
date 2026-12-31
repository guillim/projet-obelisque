// T383, T389 : ce que deux paquets voisins dessinent au même endroit (essais des raccords).
import fs from 'node:fs';
import { expect } from 'vitest';

export const maille = (p, n) => { const m = p.mailles.find(q => q.nom === n); expect(m, n).toBeTruthy(); return m; };
/** Le sol dessiné en (x, y) : hauteur, clarté et ombre lues dans la feuille du paquet, matière dominante. `null` : du vide. `feuille` : la texture lue. */
export function sol(paquet, noms, x, y, feuille = 'sol') {
  let r = null;
  for (const n of noms) { const m = maille(paquet, n), P = m.att.position.a, U = m.att.uv.a;
    for (let k = 0; k < m.idx.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map(q => m.idx[k + q]), X = i => P[i * 3], Z = i => -P[i * 3 + 2], d = (Z(b) - Z(c)) * (X(a) - X(c)) + (X(c) - X(b)) * (Z(a) - Z(c));
      if (Math.abs(d) < 1e-6) continue;
      const u = ((Z(b) - Z(c)) * (x - X(c)) + (X(c) - X(b)) * (y - Z(c))) / d, v = ((Z(c) - Z(a)) * (x - X(c)) + (X(a) - X(c)) * (y - Z(c))) / d, w = 1 - u - v;
      if (Math.min(u, v, w) < -1e-6) continue;
      const h = u * P[a * 3 + 1] + v * P[b * 3 + 1] + w * P[c * 3 + 1]; if (h > 1 || (r && h <= r.h)) continue;
      const lire = nom => { const t = paquet.tex.find(q => q.nom === nom), s = i => u * U[a * 2 + i] + v * U[b * 2 + i] + w * U[c * 2 + i], f = (q, l) => Math.floor((q - Math.floor(q)) * l) % l, o = (f(s(1), t.h) * t.l + f(s(0), t.l)) * t.c; return Array.from(t.data.subarray(o, o + t.c)); };
      const [clarte, ombre] = lire(feuille), M = lire(`${feuille}-m`); r = { h, clarte, ombre, matiere: M.slice(0, 3).indexOf(Math.max(...M.slice(0, 3))) };
    } }
  return r;
}
/** Clarté moyenne sur un mètre en travers (le grain des pavés change d'un texel à l'autre). */
export const moyenne = (p, n, x, y) => { let s = 0; for (let k = -4; k <= 4; k++) s += sol(p, n, x + k / 8, y).clarte; return s / 9; };
/** Bandes de rangées ôtées de la feuille `feuille` du lieu quand elle a cédé sa place aux photos des boutiques (T901, `simple_pres.py`) : [[début, fin]…], en texels de la feuille entière. */
export const otees = (nom, feuille = 'facade') => { const f = new URL(`../../../tools/lieux/${nom}/simple.json`, import.meta.url); return (fs.existsSync(f) && JSON.parse(fs.readFileSync(f, 'utf8')).otees?.[feuille]) || []; };
/** Rangée de la feuille entière que lit `v` dans la feuille resserrée. */
export const rangee = (v, h, B) => B.reduce((y, [a, b]) => (y >= a ? y + b - a : y), v * h);
/** Faîte du front du côté `s` (-1 ouest, 1 est) de la rue Tronchet, par tranche de 8 m, entre y0 et y1. */
export const profil = (p, noms, s, y0, y1, dx = 0) => { const f = new Map(); for (const n of noms) { const m = p.mailles.find(q => q.nom === n); if (!m) continue; const P = m.att.position.a, N = m.att.normal.a, U = m.att.uv.a, H = p.tex.find(q => q.nom === 'facade')?.h ?? 1, B = otees(n.split('-')[0]), entiere = H + B.reduce((q, [a, b]) => q + b - a, 0);
  // les lucarnes en relief (rangée d'ardoise de l'atlas, 40,2 à 43,9 m sur 46) ne sont pas le mur : de loin elles sont peintes
  // un pan de mur compte dans chaque tranche qu'il traverse, pas seulement là où il a un sommet
  for (let t = 0; t < m.idx.length; t += 3) { const q = [0, 1, 2].map(k => m.idx[t + k]), i = q[0], v = rangee(U[i * 2 + 1], H, B) / entiere * 46; if (v > 40.2 && v < 43.9) continue;
    const x = P[i * 3] + dx, ys = q.map(k => -P[k * 3 + 2]), a = Math.max(y0, Math.min(...ys)), b = Math.min(y1, Math.max(...ys)), h = Math.max(...q.map(k => P[k * 3 + 1]));
    if (a > b || Math.abs(x - s * 14.3) > 0.45 || Math.abs(N[i * 3]) < 0.9) continue;
    for (let k = Math.round((a + 0.5) / 8); k <= Math.round((b - 0.5) / 8); k++) f.set(k, Math.max(f.get(k) ?? 0, h)); } } return f; };
