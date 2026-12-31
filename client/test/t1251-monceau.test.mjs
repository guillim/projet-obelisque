// T1251 : ce qui fait reconnaître le boulevard de Courcelles entre Villiers et le parc Monceau, lu dans son vrai paquet, sans écran (docs/details-monceau.md).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const { version, style } = JSON.parse(readFileSync(new URL('../../tools/lieux/monceau/fiche.json', import.meta.url), 'utf8')).paquet;
const b = inflateSync(Buffer.from(readFileSync(new URL(`../public/zones/monceau-v${version}.txt`, import.meta.url), 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)), o = b.subarray(8 + n);
const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
// repère du lieu (style.repere) : x en travers du boulevard, y le long
const [ox, oy, cap] = style.repere, a = cap * Math.PI / 180, lieu = (X, Y) => { const dx = X - ox, dy = Y - oy; return [dx * Math.sin(a) - dy * Math.cos(a), dx * Math.cos(a) + dy * Math.sin(a)]; };
const points = noms => d.mailles.filter(m => noms.test(m.nom)).flatMap(m => { const [de, n, t] = m.att.position, q = o.subarray(de, de + 4 * n), v = m.plans ? remettre(q, 4 * t) : q; return Array.from({ length: n / t }, (_, i) => { const p = k => v.readFloatLE(4 * (i * t + k)); return [...lieu(p(0), -p(2)), p(1)]; }); });
const pieces = points(/^monceau-(mobilier|volumes)/), murs = points(/^monceau-(murs|pierre)/), feuilles = points(/^monceau-platanes/);
const dans = (P, x0, x1, y0, y1) => P.filter(p => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1), haut = (...q) => Math.max(0, ...dans(...q).map(p => p[2]));
const solides = d.sim.solides.map(s => [...lieu(s.x, s.y), s]);

describe('T1251 : boulevard de Courcelles, de Villiers au parc Monceau', () => {
  it('la rotonde : colonnes en couronne, dôme plus haut que les grilles, plus bas que les immeubles d’en face', () => {
    const [x, y, R] = style.volumes.find(v => v.genre === 'rotonde').centre, r = p => Math.hypot(p[0] - x, p[1] - y), P = pieces.filter(p => r(p) < R + 1.5);
    const dome = Math.max(...P.map(p => p[2])); expect(dome).toBeGreaterThan(11); expect(dome).toBeLessThan(haut(murs, 17, 24, 380, 430));
    // seize fûts : la couronne à mi-hauteur a seize amas d'angles
    const angles = new Set(P.filter(p => r(p) > R * 0.8 && p[2] > 1 && p[2] < 5).map(p => Math.round(Math.atan2(p[1] - y, p[0] - x) / (Math.PI / 8)))); expect(angles.size).toBeGreaterThanOrEqual(16);
    expect(solides.filter(s => Math.hypot(s[0] - x, s[1] - y) < 1).length).toBeGreaterThanOrEqual(4);
  });
  it('le parc : ni immeuble, ni trou dans la grille du boulevard, des massifs derrière', () => {
    expect(dans(murs, -40, -18.5, 262, 440)).toEqual([]);
    for (let y = 262; y < 438; y += 4) {
      expect(haut(pieces, -18.8, -17.2, y - 3, y + 3), `grille en y ${y}`).toBeGreaterThan(1.4);
      expect(dans(feuilles, -30, -18, y - 6, y + 6).length, `massif en y ${y}`).toBeGreaterThan(0);
    }
  });
  it('deux portails de part et d’autre de la rotonde, plus hauts que la grille', () => {
    expect(style.parc.portails).toHaveLength(2);
    for (const [y0, y1] of [[440.6, 452.6], [467, 478]]) expect(haut(pieces, -21, -15, y0, y1)).toBeGreaterThan(4);
  });
});
