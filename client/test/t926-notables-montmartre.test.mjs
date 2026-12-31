// T926 : le théâtre des Variétés et l'entrée du passage des Panoramas sur le vrai paquet de `montmartre`, sans écran : silhouette, retraits, voisines, coût (docs/details-montmartre.md, « Édifices notables »).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const fiche = JSON.parse(readFileSync(new URL('../../tools/lieux/montmartre/fiche.json', import.meta.url), 'utf8'));
const f = process.env.T926_PAQUET ?? new URL(`../public/zones/montmartre-v${fiche.paquet.version}.txt`, import.meta.url);
const b = inflateSync(Buffer.from(readFileSync(f, 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)), o = b.subarray(8 + n);
const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
const attribut = (m, cle) => { const [de, n, t] = m.att[cle], b = o.subarray(de, de + 4 * n), v = m.plans ? remettre(b, 4 * t) : b; return Array.from({ length: n / t }, (_, i) => Array.from({ length: t }, (_, k) => v.readFloatLE(4 * (i * t + k)))); };
/** Repère du front : le long du mur depuis la rue Vivienne, en avant de lui, hauteur ; 11 mm ôtés, l'arrondi des bouts relevés. */
const cap = 40.5 * Math.PI / 180, [x0, y0, x1, y1] = [74.1, 299.4, 114.5, 372.9], long = Math.hypot(x1 - x0, y1 - y0), t = [(x1 - x0) / long, (y1 - y0) / long];
const front = ([X, h, z]) => { const dx = X - 783, dy = -z - 1126, x = dx * Math.sin(cap) - dy * Math.cos(cap) - x0, y = dx * Math.cos(cap) + dy * Math.sin(cap) - y0; return [x * t[0] + y * t[1] - 0.011, -x * t[1] + y * t[0] - 0.011, h]; };
const M = d.mailles.filter(m => m.nom.startsWith('montmartre-') && m.att.position && !/sol|loin|repli/.test(m.nom));
const V = M.flatMap(m => { const c = m.att.color && attribut(m, 'color'); return attribut(m, 'position').map((p, i) => ({ p: front(p), c: c?.[i], peint: /mobilier/.test(m.nom) })); });
const boite = (s0, s1, a0, a1, z0 = -1, z1 = 99) => V.filter(({ p: [s, a, z] }) => s > s0 && s < s1 && a > a0 && a < a1 && z > z0 && z < z1);
const THEATRE = [35.937, 43.337], PASSAGE = [10.537, 14.9], milieu = (THEATRE[0] + THEATRE[1]) / 2;

describe('T926 : théâtre des Variétés', () => {
  it('un fronton à 12,85 m entre deux immeubles plus hauts, et plus rien de l\'ancienne maison', () => {
    const h = Math.max(...boite(THEATRE[0] + 0.3, THEATRE[1] - 0.3, -5, 1).map(v => v.p[2])); expect(h).toBeCloseTo(12.85, 1);
    expect(Math.max(...boite(milieu - 0.1, milieu + 0.1, 0.3, 0.5, 11).map(v => v.p[2]))).toBeCloseTo(12.85, 1);
    for (const [a, b] of [[28, 35.5], [43.8, 52]]) expect(Math.max(...boite(a, b, -1, 1).map(v => v.p[2]))).toBeGreaterThan(17);
  });
  it('deux colonnes rondes à chaque niveau : douze pans en bas, dix en haut', () => {
    for (const v of [-1.09, 1.09]) for (const [a, z, r, pans] of [[-0.42, 4.36, 0.31, 12], [-0.24, 10.1, 0.225, 10]]) {
      const c = boite(milieu + v - 0.5, milieu + v + 0.5, a - 0.5, a + 0.5, z - 0.01, z + 0.01).filter(({ p }) => Math.abs(Math.hypot(p[0] - milieu - v, p[1] - a) - r) < 0.015);
      expect(new Set(c.map(({ p }) => Math.round(Math.atan2(p[1] - a, p[0] - milieu - v) / (2 * Math.PI) * pans + pans) % pans)).size, `colonne ${v}, à ${z} m`).toBe(pans);
    }
  });
  it('un porche de 2,6 m et une loge de 1,7 m en creux', () => {
    expect(Math.min(...boite(37, 42.3, -6, 0, 0.4, 4.7).map(v => v.p[1]))).toBeCloseTo(-2.6, 1);
    expect(Math.min(...boite(...THEATRE, -6, 0, 6.15, 10.5).map(v => v.p[1]))).toBeCloseTo(-1.7, 1);
  });
  it('les lettres rouges tiennent toute la largeur, en avant des colonnes', () => {
    const L = boite(...THEATRE, 0.1, 0.3, 8.9, 9.7).filter(({ c }) => c && c[0] > 0.6 && c[1] < 0.1); expect(L.length).toBeGreaterThan(150);
    const s = L.map(v => v.p[0]); expect(Math.max(...s) - Math.min(...s)).toBeGreaterThan(4.8);
  });
});

describe('T926 : passage des Panoramas', () => {
  it('un couloir de 9 m, sous le balcon de la maison qui reste', () => {
    expect(Math.min(...boite(11.2, 14.3, -12, 0, -1, 7.4).map(v => v.p[1]))).toBeCloseTo(-9, 1);
    expect(boite(...PASSAGE, -0.1, 1, 8.34, 9.7).some(v => !v.peint)).toBe(true);
    // ni mur ni croisée de la maison devant l'ouverture
    expect(boite(11.1, 14.3, -0.6, 0.05, 0.3, 6.5).filter(v => !v.peint)).toHaveLength(0);
    // la grille montre ce qui arrête : aucun vide de plus de 25 cm entre deux barreaux
    const g = boite(...PASSAGE, -0.28, -0.22, 0.05, 3).map(v => v.p[0]).sort((a, b) => a - b); expect(g.length).toBeGreaterThan(50); expect(Math.max(...g.slice(1).map((s, i) => s - g[i]))).toBeLessThan(0.25);
  });
  it('le nom en lettres sombres sur le bandeau', () => {
    const L = boite(...PASSAGE, 0.06, 0.1, 6.75, 7.2).filter(({ c }) => c && Math.max(...c) < 0.12); expect(L.length).toBeGreaterThan(150);
  });
});

describe('T926 : le trottoir et les voisines', () => {
  it('rien n\'avance de plus de 40 cm au sol', () => {
    for (const q of [THEATRE, PASSAGE]) { const a = boite(...q, -0.05, 1.2, 0.05, 2.2).map(v => v.p[1]); expect(a.length).toBeGreaterThan(8); expect(Math.max(...a)).toBeLessThan(0.4); }
  });
  it('aucune devanture des 5, 9, 11 et 13 ne passe sous l\'un des deux', () => {
    const S = fiche.paquet.style.commerces.filter(c => /^mon(5|9|11|13)-/.test(c[2])); expect(S.length).toBe(6);
    for (const [[x, y], l, id] of S) { const s = (x - x0) * t[0] + (y - y0) * t[1]; for (const [a, b] of [THEATRE, PASSAGE]) expect(s + l / 2 < a + 0.02 || s - l / 2 > b - 0.02, `${id} à ${s.toFixed(2)} m`).toBe(true); }
  });
});
