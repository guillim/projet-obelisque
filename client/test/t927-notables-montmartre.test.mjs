// T927 : l'hôtel de Mercy-Argenteau, les bureaux des Italiens, le 2 bd Haussmann et les flancs de l'Opéra-Comique sur le vrai paquet de `montmartre`, sans écran : silhouette, reliefs, murs pleins, commerces libres (docs/details-montmartre.md, « Quatre édifices de T927 »).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const fiche = JSON.parse(readFileSync(new URL('../../tools/lieux/montmartre/fiche.json', import.meta.url), 'utf8'));
const f = process.env.T927_PAQUET ?? new URL(`../public/zones/montmartre-v${fiche.paquet.version}.txt`, import.meta.url);
const b = inflateSync(Buffer.from(readFileSync(f, 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)), o = b.subarray(8 + n);
const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
const attribut = (m, cle) => { const [de, n, t] = m.att[cle], b = o.subarray(de, de + 4 * n), v = m.plans ? remettre(b, 4 * t) : b; return Array.from({ length: n / t }, (_, i) => Array.from({ length: t }, (_, k) => v.readFloatLE(4 * (i * t + k)))); };
/** Les sommets du lieu dans son repère : x, y, hauteur. */
const cap = 40.5 * Math.PI / 180, local = (X, Y) => [(X - 783) * Math.sin(cap) - (Y - 1126) * Math.cos(cap), (X - 783) * Math.cos(cap) + (Y - 1126) * Math.sin(cap)];
const V = d.mailles.filter(m => m.nom.startsWith('montmartre-') && m.att.position && !/sol|loin|repli/.test(m.nom)).flatMap(m => attribut(m, 'position').map(([X, h, z]) => [...local(X, -z), h]));
/** Un front : le long du mur, en avant de lui, hauteur. */
const mur = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0), t = [(x1 - x0) / l, (y1 - y0) / l], S = V.map(([x, y, h]) => [(x - x0) * t[0] + (y - y0) * t[1], (x - x0) * t[1] - (y - y0) * t[0], h]);
  return { s: (x, y) => (x - x0) * t[0] + (y - y0) * t[1], devant: (x, y) => (x - x0) * t[1] - (y - y0) * t[0], boite: (s0, s1, a0, a1, z0 = -1, z1 = 99) => S.filter(([s, a, z]) => s > s0 && s < s1 && a > a0 && a < a1 && z > z0 && z < z1) }; };
const haut = L => Math.max(...L.map(v => v[2])), creux = L => Math.min(...L.map(v => v[1])), avance = L => Math.max(...L.map(v => v[1]));
const MERCY = mur(-11.2, 215.4, 65.6, 355.3), BUREAUX = mur(17.5, 180.8, 17.7, 66.4), HAUSSMANN = mur(-37.8, 162.2, -20.1, 198.0), MARIVAUX = mur(18.8, 20.5, 68.0, -8.2), FAVART = mur(83.0, 18.1, 20.4, 54.1);
/** Combien de places différentes, à 20 cm près, le long du mur. */
const places = L => { const s = L.map(v => v[0]).sort((a, b) => a - b); return s.filter((v, i) => !i || v - s[i - 1] > 0.2).length; };

describe('T927 : quatre édifices de montmartre', () => {
  it('Mercy-Argenteau : balcon filant sur consoles, deux corniches, lucarnes', () => {
    // la dalle à 5,35 m avance de 75 cm d'un bout à l'autre
    const D = MERCY.boite(56, 95.5, 0.7, 0.8, 5.3, 5.4).map(v => v[0]); expect(Math.min(...D)).toBeLessThan(57); expect(Math.max(...D)).toBeGreaterThan(94.5);
    expect(places(MERCY.boite(57, 94.5, 0.1, 0.17, 4.35, 4.45))).toBeGreaterThan(20);
    expect(MERCY.boite(57, 94.5, 0.35, 0.62, 13.9, 18.3).length).toBeGreaterThan(10);
    // plus bas que ses deux voisines
    const H = haut(MERCY.boite(57, 94.5, 0.2, 0.35, 19, 30)); expect(H).toBeCloseTo(21, 1); for (const [a, b] of [[46, 55], [96, 110]]) expect(haut(MERCY.boite(a, b, -0.1, 0.1))).toBeGreaterThan(H + 3);
  });
  it('bureaux : toit plat, dernier étage en retrait, vitres derrière leur cadre', () => {
    const H = haut(BUREAUX.boite(23, 61, -0.8, 0.5)); expect(H).toBeGreaterThan(20); expect(haut(BUREAUX.boite(23, 61, -5, 1))).toBeLessThan(H + 0.05);
    expect(haut(BUREAUX.boite(23, 61, -0.1, 1))).toBeLessThan(H - 1.2); expect(creux(BUREAUX.boite(23, 61, -3, 0, H - 2, H))).toBeCloseTo(-1.5, 1);
    expect(places(BUREAUX.boite(22.5, 62, -0.36, -0.32, 5, H - 2.6))).toBeGreaterThan(20);
  });
  it('2 boulevard Haussmann : une rotonde à tambour et mât à chaque coin, le front entre les deux', () => {
    const H = haut(HAUSSMANN.boite(5, 32, 0.2, 0.35)); expect(H).toBeGreaterThan(24);
    for (const [x, y, r] of [[-42.6, 161.6, 4.5], [-24.5, 198.4, 4.4]]) {
      const de = (z0, z1) => V.filter(([X, Y, h]) => Math.hypot(X - x, Y - y) < r + 1 && h > z0 && h < z1), tour = de(H + 0.05, H + 3.65).map(([X, Y]) => Math.hypot(X - x, Y - y));
      expect(haut(de(0, 99)), 'mât').toBeGreaterThan(H + 7.5); expect(tour.filter(q => Math.abs(q - r + 0.9) < 0.03).length, 'tambour').toBeGreaterThan(16);
      // le rond ne commence qu'au-dessus des commerces
      expect(V.filter(([X, Y, h]) => Math.abs(Math.hypot(X - x, Y - y) - r) < 0.02 && h > 4.1 && h < 4.2).length).toBeGreaterThan(5);
    }
    expect(haut(HAUSSMANN.boite(-0.65, 0.05, -0.1, 0.1))).toBeGreaterThan(20); expect(haut(HAUSSMANN.boite(36.5, 37.1, -0.1, 0.1))).toBeGreaterThan(20);
  });
  it('Opéra-Comique : balcon à 6,6 m, avancé d\'un mètre, et arcs au-dessus, des deux côtés', () => {
    for (const [M, a, b, n] of [[MARIVAUX, 2.74, 56.6, 12], [FAVART, 12.4, 54, 8]]) {
      const D = M.boite(a - 0.1, b + 0.1, 0.95, 1.05, 6.5, 6.8).map(v => v[0]); expect(Math.max(...D) - Math.min(...D)).toBeCloseTo(b - a, 0);
      expect(creux(M.boite(a, b, -0.6, 0.1, 7, 13))).toBeCloseTo(-0.4, 1); expect(places(M.boite(a, b, 0.26, 0.34, 11.5, 14.5))).toBeGreaterThanOrEqual(n);
    }
  });
  it.each([['Mercy-Argenteau', 'mon16-livres', MERCY], ['2 boulevard Haussmann', 'mhau2-bazar', HAUSSMANN]])('%s : pas de jour entre la devanture et le mur au-dessus (T938, B1423 ; T939, B1430)', (_, id, R) => {
    const [p, large] = fiche.paquet.style.commerces.find(c => c[2] === id), s0 = R.s(...p), T = [];
    for (const m of d.mailles) {
      if (!m.nom.startsWith('montmartre-') || /sol|loin|repli/.test(m.nom)) continue;
      const P = attribut(m, 'position').map(([X, h, z]) => { const [x, y] = local(X, -z); return [R.s(x, y), h, R.devant(x, y)]; });
      const pas = m.u32 ? 4 : 2, q = o.subarray(m.idx[0], m.idx[0] + m.idx[1] * pas), r = m.plans ? remettre(q, pas) : q, I = i => pas === 4 ? r.readUInt32LE(4 * i) : r.readUInt16LE(2 * i);
      for (let k = 0; k < m.idx[1]; k += 3) { const F = [P[I(k)], P[I(k + 1)], P[I(k + 2)]]; if (F.every(v => Math.abs(v[0] - s0) < 25 && v[2] > -1.5 && v[2] < 2)) T.push(F); }
    }
    // un rayon droit vers le mur, tous les 20 cm en long et 5 cm en haut : une face à moins de 1,5 m derrière le nu
    const couvert = (s, z) => T.some(([a, b, c]) => { const D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(D) < 1e-7) return false; const e = ((s - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (z - a[1])) / D, g = ((b[0] - a[0]) * (z - a[1]) - (s - a[0]) * (b[1] - a[1])) / D; return e > -1e-4 && g > -1e-4 && e + g < 1.0001; });
    const jours = []; for (let z = 2.52; z < 5.6; z += 0.05) for (let s = s0 - large / 2 - 0.5; s < s0 + large / 2 + 0.5; s += 0.2) if (!couvert(s, z)) jours.push([+(s - s0).toFixed(1), +z.toFixed(2)]);
    expect(jours).toEqual([]);
  });
  it('rien n\'avance de plus de 45 cm au sol, et aucun commerce n\'est recouvert', () => {
    for (const [M, a, b] of [[MERCY, 56.5, 94.5], [HAUSSMANN, 0.2, 25.4], [MARIVAUX, 3, 56], [FAVART, 13, 53.5]]) { const L = M.boite(a, b, -0.05, 1.2, -0.05, 2.2); expect(L.length).toBeGreaterThan(8); expect(avance(L)).toBeLessThan(0.45); }
    const C = fiche.paquet.style.commerces, ici = (id) => C.find(c => c[2] === id);
    for (const [id, M] of [['mon16-livres', MERCY], ['mhau2-bazar', HAUSSMANN]]) {
      const c = ici(id); expect(c, id).toBeTruthy(); const s = M.s(...c[0]);
      // les piles et les tableaux de T927 n'y descendent pas : au plan exact du mur et de ses vitres, rien sous le linteau
      expect(M.boite(s - c[1] / 2 + 0.6, s + c[1] / 2 - 0.6, -0.365, -0.335, 0.3, 4).length, id).toBe(0);
    }
  });
});
