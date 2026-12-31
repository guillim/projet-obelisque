// T1210 : ce qui fait reconnaître le boulevard entre les métros Rome et Villiers, lu dans son vrai paquet, sans écran (docs/details-villiers.md).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const { version, style } = JSON.parse(readFileSync(new URL('../../tools/lieux/villiers/fiche.json', import.meta.url), 'utf8')).paquet;
const b = inflateSync(Buffer.from(readFileSync(new URL(`../public/zones/villiers-v${version}.txt`, import.meta.url), 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)), o = b.subarray(8 + n);
const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
// repère du lieu (style.repere) : x en travers du boulevard, y le long
const [ox, oy, cap] = style.repere, a = cap * Math.PI / 180, lieu = (X, Y) => { const dx = X - ox, dy = Y - oy; return [dx * Math.sin(a) - dy * Math.cos(a), dx * Math.cos(a) + dy * Math.sin(a)]; };
const points = noms => d.mailles.filter(m => noms.test(m.nom)).flatMap(m => { const [de, n, t] = m.att.position, q = o.subarray(de, de + 4 * n), v = m.plans ? remettre(q, 4 * t) : q; return Array.from({ length: n / t }, (_, i) => { const p = k => v.readFloatLE(4 * (i * t + k)); return [...lieu(p(0), -p(2)), p(1)]; }); });
const pieces = points(/^villiers-(mobilier|volumes)/), murs = points(/^villiers-murs/), sol = points(/^villiers-sol/);
const dans = (P, x0, x1, y0, y1) => P.filter(p => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1), haut = (...q) => Math.max(0, ...dans(...q).map(p => p[2]));

describe('T1210 : boulevard des Batignolles, de Rome à Villiers', () => {
  it('les voies passent sous le boulevard : sol percé des deux côtés, fond à plus de six mètres', () => {
    for (const { trou } of style.terre_plein.voies) {
      const xs = trou.map(p => p[0]), ys = trou.map(p => p[1]), q = [Math.min(...xs) + 1, Math.max(...xs) - 1, Math.min(...ys), Math.max(...ys)];
      expect(Math.min(...dans(pieces, ...q).map(p => p[2]))).toBeLessThan(-6);
      expect(dans(sol, Math.min(...xs) + 6, Math.max(...xs) - 6, 20, 34)).toEqual([]);
    }
  });
  it('le lycée Chaptal : pavillons plus hauts que les ailes, dôme au milieu, aucun immeuble à sa place', () => {
    const aile = haut(pieces, -30, -20, 78, 92), angle = haut(pieces, -30, -20, 60, 67), centre = haut(pieces, -30, -20, 112, 122);
    expect(aile).toBeGreaterThan(17); expect(aile).toBeLessThan(19); expect(angle).toBeGreaterThan(aile + 4); expect(centre).toBeGreaterThan(aile + 4);
    expect(dans(murs, -29, -20.5, 62, 172)).toEqual([]);
  });
  it('le théâtre Hébertot reste plus bas que les immeubles voisins', () => {
    expect(haut(pieces, 20, 40, 149, 167)).toBeCloseTo(13.3, 0); expect(dans(murs, 20.5, 40, 150, 166)).toEqual([]);
  });
  it('le manège, le buste et l’horloge sont sur la place et arrêtent le joueur', () => {
    const T = style.terre_plein;
    for (const [x, y, h] of [[...T.manege.slice(0, 2), 4.9], [...T.buste, 3.3], [...T.horloge, 4.3]]) {
      expect(Math.abs(haut(pieces, x - 0.7, x + 0.7, y - 0.7, y + 0.7) - h), `pièce en ${x}, ${y}`).toBeLessThan(0.35);
      expect(d.sim.solides.some(s => { const [u, v] = lieu(s.x, s.y); return Math.hypot(u - x, v - y) < 0.2; }), `solide en ${x}, ${y}`).toBe(true);
    }
  });
});
