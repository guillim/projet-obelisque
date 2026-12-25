// T383 : la rue Tronchet derrière la place de la Madeleine. Les deux paquets se rejoignent à la porte (y = 662) sans marche ni couture,
// et chacun redessine l'autre de loin aux mêmes cotes : au relais, rien ne change de forme.
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { niveauZones, ZONES_PROTO } from '@shared/proto';
import { ZONES } from '@shared/zones';
import { charger, lignee, preparer } from './lieu/index.mjs';

const Y = 662;
let R, T;
beforeAll(async () => { [R, T] = await Promise.all(['royale', 'tronchet'].map(charger)); });
const maille = (p, n) => { const m = p.mailles.find(q => q.nom === n); expect(m, n).toBeTruthy(); return m; };
/** Le sol dessiné en (x, y) : hauteur, clarté et ombre lues dans la feuille du paquet, matière dominante. `null` : du vide. */
function sol(paquet, noms, x, y) {
  let r = null;
  for (const n of noms) { const m = maille(paquet, n), P = m.att.position.a, U = m.att.uv.a;
    for (let k = 0; k < m.idx.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map(q => m.idx[k + q]), X = i => P[i * 3], Z = i => -P[i * 3 + 2], d = (Z(b) - Z(c)) * (X(a) - X(c)) + (X(c) - X(b)) * (Z(a) - Z(c));
      if (Math.abs(d) < 1e-6) continue;
      const u = ((Z(b) - Z(c)) * (x - X(c)) + (X(c) - X(b)) * (y - Z(c))) / d, v = ((Z(c) - Z(a)) * (x - X(c)) + (X(a) - X(c)) * (y - Z(c))) / d, w = 1 - u - v;
      if (Math.min(u, v, w) < -1e-6) continue;
      const h = u * P[a * 3 + 1] + v * P[b * 3 + 1] + w * P[c * 3 + 1]; if (h > 1 || (r && h <= r.h)) continue;
      const lire = nom => { const t = paquet.tex.find(q => q.nom === nom), s = i => u * U[a * 2 + i] + v * U[b * 2 + i] + w * U[c * 2 + i], f = (q, l) => Math.floor((q - Math.floor(q)) * l) % l, o = (f(s(1), t.h) * t.l + f(s(0), t.l)) * t.c; return Array.from(t.data.subarray(o, o + t.c)); };
      const [clarte, ombre] = lire('sol'), M = lire('sol-m'); r = { h, clarte, ombre, matiere: M.slice(0, 3).indexOf(Math.max(...M.slice(0, 3))) };
    } }
  return r;
}
/** Clarté moyenne sur un mètre en travers (le grain des pavés change d'un texel à l'autre). */
const moyenne = (p, n, x, y) => { let s = 0; for (let k = -4; k <= 4; k++) s += sol(p, n, x + k / 8, y).clarte; return s / 9; };

describe('T383 : la place de la Madeleine et la rue Tronchet', () => {
  it('à la porte, chaussée et trottoirs ont la même hauteur, la même matière et la même clarté des deux côtés (témoin : un mètre à côté de la bordure, non)', () => {
    for (const noms of [['tronchet-sol'], null]) for (let x = -13; x <= 13; x += 1) {
      if (Math.abs(Math.abs(x) - 7) < 0.6) continue;
      const p = noms ? T.paquet : R.paquet, n = noms ?? ['loin-tronchet-sol'], a = sol(R.paquet, ['royale-sol'], x, Y - 0.1), b = sol(p, n, x, Y + 0.1);
      expect(a.h, `x ${x}`).toBeCloseTo(Math.abs(x) < 7 ? 0 : 0.1, 3); expect(b.h, `x ${x}`).toBeCloseTo(a.h, 3); expect(b.matiere, `x ${x}`).toBe(a.matiere);
      if (Math.abs(Math.abs(x) - 7) > 1.2 && Math.abs(x) < 12.4) expect(Math.abs(moyenne(p, n, x, Y + 0.3) / moyenne(R.paquet, ['royale-sol'], x, Y - 0.3) - 1), `x ${x}`).toBeLessThan(0.09);
    }
    expect(sol(R.paquet, ['royale-sol'], 8, Y - 0.1).matiere).not.toBe(sol(T.paquet, ['tronchet-sol'], 6, Y + 0.1).matiere);
  });
  // un feu tient le coin du trottoir (x = 8)
  it('on marche de la place de la Madeleine au bout de la rue : rien dans l\u2019ouverture, le refuge se passe des deux côtés', () => {
    const r = preparer(R.cat, R.paquet), t = preparer(T.cat, T.paquet), en = (k, x, y) => k.g[k.G.c(x, y)];
    for (let x = -13; x <= 13; x += 0.5) for (const y of [659.5, 661]) if (Math.abs(x - 8) > 1) expect(en(r, x, y), `${x} ; ${y}`).toBe(2);
    for (const [x, y] of [[-5, 668], [5, 668], [0, 668], [0, 700], [0, 958]]) expect(en(t, x, y), `${x} ; ${y}`).toBe(2);
    // témoin : derrière un front, on n'arrive pas
    expect(en(r, 20, 664)).not.toBe(2);
  });
  it('la rue vue de loin a les façades de la vraie : même front, même faîte par tranche de 8 m (témoin : décalée de 2 m, non)', () => {
    const profil = (p, noms, s, dx = 0) => { const f = new Map(); for (const n of noms) { const m = p.mailles.find(q => q.nom === n); if (!m) continue; const P = m.att.position.a, N = m.att.normal.a, U = m.att.uv.a;
      // les lucarnes en relief (rangée d'ardoise de l'atlas, 40,2 à 43,9 m sur 46) ne sont pas le mur : de loin elles sont peintes
      // un pan de mur compte dans chaque tranche qu'il traverse, pas seulement là où il a un sommet
      for (let t = 0; t < m.idx.length; t += 3) { const q = [0, 1, 2].map(k => m.idx[t + k]), i = q[0], v = U[i * 2 + 1] * 46; if (v > 40.2 && v < 43.9) continue;
        const x = P[i * 3] + dx, ys = q.map(k => -P[k * 3 + 2]), a = Math.max(663, Math.min(...ys)), b = Math.min(958, Math.max(...ys)), h = Math.max(...q.map(k => P[k * 3 + 1]));
        if (a > b || Math.abs(x - s * 14.3) > 0.45 || Math.abs(N[i * 3]) < 0.9) continue;
        for (let k = Math.round((a + 0.5) / 8); k <= Math.round((b - 0.5) / 8); k++) f.set(k, Math.max(f.get(k) ?? 0, h)); } } return f; };
    const V = ['murs', 'murs-dos', 'murs-b', 'murs-dos-b'], loin = V.map(v => `loin-tronchet-${v}`), vrai = T.paquet.mailles.map(m => m.nom).filter(n => n.startsWith('tronchet-murs'));
    let communs = 0;
    for (const s of [-1, 1]) { const a = profil(R.paquet, loin, s), b = profil(T.paquet, vrai, s); expect(a.size).toBeGreaterThan(5); for (const [k, h] of a) if (b.has(k)) { communs++; expect(Math.abs(h - b.get(k)), `côté ${s}, y ${k * 8}`).toBeLessThan(0.6); } }
    expect(communs).toBeGreaterThan(12); expect(profil(R.paquet, loin, 1, 2).size).toBe(0);
  });
  it('les fronts sont bâtis d\u2019un bout à l\u2019autre : pas de ciel à l\u2019angle de deux rues', () => {
    const { rangees } = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/tronchet/rangees.json', import.meta.url), 'utf8')); let n = 0;
    for (const [x0, y0, x1, y1, , , , lots] of rangees) { if (Math.min(y0, y1) > 690 || Math.min(Math.abs(x0), Math.abs(x1)) > 15) continue;
      n++; expect(lots[0][0], `${x0} ; ${y0}`).toBeCloseTo(0, 1); expect(Math.abs(lots.at(-1)[1] - Math.hypot(x1 - x0, y1 - y0)), `${x0} ; ${y0}`).toBeLessThan(0.15); }
    expect(n).toBeGreaterThan(5);
  });
  it('l\u2019église de derrière est la même dans les deux paquets : colonnade et fronton du nord, sommet pour sommet (témoin : décalée de 10 cm, non)', () => {
    const cle = (x, y, z) => `${Math.round(x * 20)} ${Math.round(y * 20)} ${Math.round(z * 20)}`, vrais = new Set();
    for (const n of ['royale-eglise-nord', 'royale-eglise-dos-nord']) { const P = maille(R.paquet, n).att.position.a; for (let i = 0; i < P.length; i += 3) for (const e of [-0.02, 0, 0.02]) for (const g of [-0.02, 0, 0.02]) for (const w of [-0.02, 0, 0.02]) vrais.add(cle(P[i] + e, P[i + 1] + g, P[i + 2] + w)); }
    const P = maille(T.paquet, 'repli-eglise-dos').att.position.a; let vus = 0, tous = 0, faux = 0, haut = 0;
    for (let i = 0; i < P.length; i += 3) { if (-P[i + 2] < 592) continue; tous++; vus += vrais.has(cle(P[i], P[i + 1], P[i + 2])); faux += vrais.has(cle(P[i] + 0.1, P[i + 1] + 0.1, P[i + 2])); haut = Math.max(haut, P[i + 1]); }
    expect(tous).toBeGreaterThan(1000); expect(vus / tous).toBeGreaterThan(0.99); expect(faux / tous).toBeLessThan(0.2); expect(haut).toBeGreaterThan(35);
  });
  it('un serveur du niveau d\u2019avant (2) laisse la rue Tronchet fermée et les autres lieux ouverts', () => {
    const permis = z => ZONES.filter(c => niveauZones({ z }) >= c.proto).map(c => c.nom);
    expect(permis(2)).toEqual(['royale', 'tuileries']); expect(permis(ZONES_PROTO)).toContain('tronchet');
  });
  it('le contrôle ouvre un lieu en chaîne par les lieux qu\u2019on traverse, de la place vers lui', () => { expect(lignee(T.cat).map(z => z.nom)).toEqual(['royale', 'tronchet']); expect(lignee(R.cat).map(z => z.nom)).toEqual(['royale']); });
});
