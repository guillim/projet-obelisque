// B878 (T580) : la rive gauche vue des quais du Louvre. Avant : un mur lisse au bord de l'eau, trois façades répétées, deux péniches contre le mur, à 150 m.
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

/** Repère du paquet (x, hauteur, -y) déjà posé dans le jeu : triangles [x, y, z] et images d'un maillage. */
const lire = m => { const p = m.att.position.a, u = m.att.uv?.a, T = []; for (let i = 0; i < m.idx.length; i += 3) T.push([0, 1, 2].map(k => { const v = m.idx[i + k]; return [p[v * 3], -p[v * 3 + 2], p[v * 3 + 1], u ? u[v * 2] : 0, u ? u[v * 2 + 1] : 0]; })); return T; };
/** Le bord de l'eau d'OpenStreetMap, en quelques points, où aucun pont ne passe. */
const PORT = [[260, -302.4], [330, -300.7], [480, -297.9], [540, -296.8], [650, -304], [745, -316.7], [900, -312.9], [1000, -309.7], [1160, -293.4], [1240, -283.3], [1390, -252.7]];
const eau = x => -2.6 - 3.9 * Math.min(1, Math.max(0, (x - 110) / 220));
const lieux = {}, arbres = {};
beforeAll(async () => { for (const n of ['quai', 'galerie']) { const { paquet } = await charger(n); arbres[n] = paquet.inst.filter(l => /arbres/.test(l.nom)).flatMap(l => Array.from({ length: l.poses.length / 5 }, (_, i) => l.poses.slice(i * 5, i * 5 + 5))).map(([x, h, y, , e]) => ({ x, y: -y, h, e })).filter(t => t.x > 90 && t.x < 1600 && t.y < -240); lieux[n] = paquet.mailles.filter(m => m.att.position && m.idx).map(m => ({ nom: m.nom, uv: !!m.att.uv, T: lire(m) })); } });

/** Bateaux : triangles de couleur au-dessus de l'eau, au large du bord, regroupés le long du quai, sans la culée du pont du Carrousel et ses statues (trou de plus de 2 m entre deux). */
const bateaux = nom => {
  const bord = x => { const k = Math.max(1, PORT.findIndex(q => q[0] > x)), [a, b] = [PORT[k - 1], PORT[k]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }, I = [];
  for (const m of lieux[nom]) if (!m.uv) for (const t of m.T) { const x = t.map(p => p[0]), y = Math.max(...t.map(p => p[1])), z = t.map(p => p[2]); if (Math.min(...x) < 262 || Math.max(...x) > 1385 || y > -200) continue; const c = (x[0] + x[1] + x[2]) / 3; if (Math.min(...t.map(p => p[1])) > bord(c) + 1.2 && Math.max(...z) > eau(c) + 0.3 && Math.max(...x) - Math.min(...x) < 60) I.push([Math.min(...x), Math.max(...x), Math.max(...z) - eau(c), y]); }
  I.sort((a, b) => a[0] - b[0]); const B = []; for (const [a, b, h, y] of I) { const q = B.at(-1); if (q && a < q.b + 2) { q.b = Math.max(q.b, b); q.h = Math.max(q.h, h); q.y = Math.max(q.y, y); } else B.push({ a, b, h, y }); }
  return B.filter(q => q.b - q.a > 15 && q.h > 2.5 && q.h < 15);
};

describe('B878 : la rive gauche a ses quais bas, ses bateaux et ses maisons', () => {
  it('un quai bas s\'étend entre l\'eau et le mur, dans les deux lieux', () => {
    for (const nom of ['quai', 'galerie']) for (const [x, y] of PORT) {
      const px = x, py = y - 2.5, z = eau(x) + 0.7 + 0.65 * Math.min(1, (x - 110) / 220); let dessus = false;
      for (const m of lieux[nom]) for (const [a, b, c] of m.T) { const s = (p, q) => (q[0] - p[0]) * (py - p[1]) - (q[1] - p[1]) * (px - p[0]), k = [s(b, c), s(c, a), s(a, b)]; if ((k.every(v => v >= 0) || k.every(v => v <= 0)) && k[0] + k[1] + k[2] && Math.abs((k[0] * a[2] + k[1] * b[2] + k[2] * c[2]) / (k[0] + k[1] + k[2]) - z) < 0.12) dessus = true; }
      expect(dessus, `${nom}, quai bas en x ${x}`).toBe(true);
    }
  });
  it('des bateaux de vraie taille, à moins de 130 m de la promenade, les mêmes dans les deux lieux', () => {
    const [q, g] = ['quai', 'galerie'].map(bateaux);
    for (const B of [q, g]) { expect(B.length).toBeGreaterThanOrEqual(12); expect(Math.max(...B.map(b => b.h))).toBeGreaterThan(8); for (const b of B) expect(b.b - b.a).toBeGreaterThan(20); expect(B.filter(b => b.b - b.a > 36).length).toBeGreaterThanOrEqual(8); expect(B.filter(b => b.a < 800 && -184 - b.y > 130)).toEqual([]); }
    expect(q.map(b => Math.round((b.a + b.b) / 2))).toEqual(g.map(b => Math.round((b.a + b.b) / 2)));
  });
  it('les maisons du quai Voltaire ne se répètent pas de voisine en voisine', () => {
    // une maison : les panneaux posés au sol sur sa ligne de façade, d'une même hauteur et d'une même image
    for (const nom of ['quai', 'galerie']) {
      const M = new Map(); for (const m of lieux[nom]) if (m.uv) for (const t of m.T) { const z = t.map(p => p[2]), y = t.map(p => p[1]), x = t.map(p => p[0]); if (Math.min(...x) < 834 || Math.max(...x) > 1118 || Math.max(...y) > -341.5 || Math.min(...y) < -348.5 || Math.max(...y) - Math.min(...y) > 0.3 || Math.min(...z) > 0.05 || Math.max(...z) < 12) continue; const u = Math.min(...t.map(p => p[3])), v = Math.min(...t.map(p => p[4])), c = Math.round(Math.min(...x)); M.set(c, `${u.toFixed(2)}/${v.toFixed(2)} ${Math.max(...z).toFixed(1)}`); }
      const S = [...M].sort((a, b) => a[0] - b[0]).map(q => q[1]), maisons = S.filter((s, k) => s !== S[k - 1]); expect(maisons.length, nom).toBeGreaterThanOrEqual(17); expect(new Set(maisons.map(s => s.split(' ')[0])).size, `images, ${nom}`).toBeGreaterThanOrEqual(6); expect(new Set(maisons).size, `maisons différentes, ${nom}`).toBeGreaterThanOrEqual(15);
    }
  });
  it('chaque arbre a un tronc, de son sol à son feuillage, et aucun ne pousse dans un escalier ni un bac', () => {
    const dans = ([a, b, c], x, y) => { const s = (p, q) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]), k = [s(b, c), s(c, a), s(a, b)], d = k[0] + k[1] + k[2]; return Math.abs(d) > 1e-3 && k.every(v => v * d >= 0) ? (a[2] * k[0] + b[2] * k[1] + c[2] * k[2]) / d : null; };
    for (const nom of ['quai', 'galerie']) {
      // chaque copie est en double, ici et au loin de l'autre lieu : les 149 mêmes dans les deux
      expect(arbres[nom].length, nom).toBe(149); const T = lieux[nom].filter(m => !m.uv).flatMap(m => m.T), Tout = lieux[nom].flatMap(m => m.T), fautes = [];
      for (const { x, y, h, e } of arbres[nom]) {
        const ici = `${nom} ${x.toFixed(0)},${y.toFixed(1)}`, tronc = T.filter(t => t.every(p => Math.hypot(p[0] - x, p[1] - y) < 0.5 * e) && Math.max(...t.map(p => p[2])) - Math.min(...t.map(p => p[2])) > 2 * e), z = tronc.flat().map(p => p[2]);
        // pied du bois peint dans l'image : au-dessous, l'image de l'arbre est vide
        const bois = h + 4.5 * (e < 0.8 ? 0.25 * e : 1 - e) + 4.5 * e;
        if (tronc.length < 4 || Math.abs(Math.min(...z) - h) > 0.1 || Math.max(...z) < bois) fautes.push(`${ici} : ${tronc.length} triangles de tronc`);
        // sous le pied et tout autour : un sol dessiné à sa hauteur, et rien de dessiné entre 0,3 et 4 m au-dessus
        const dessus = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].flatMap(([a, b]) => Tout.filter(t => !tronc.includes(t)).map(t => dans(t, x + a, y + b)).filter(v => v !== null).map(v => v - h));
        if (!dessus.some(v => Math.abs(v) < 0.25)) fautes.push(`${ici} : pas de sol`); if (dessus.some(v => v > 0.3 && v < 4)) fautes.push(`${ici} : dans une volée ou un bac`);
      }
      expect(fautes).toEqual([]);
    }
  }, 60000);
});
