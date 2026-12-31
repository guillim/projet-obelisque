// T880 : ce qui fait reconnaître le boulevard des Batignolles, lu dans son vrai paquet, sans écran (docs/details-batignolles.md).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const { version, style } = JSON.parse(readFileSync(new URL('../../tools/lieux/batignolles/fiche.json', import.meta.url), 'utf8')).paquet;
const b = inflateSync(Buffer.from(readFileSync(new URL(`../public/zones/batignolles-v${version}.txt`, import.meta.url), 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)), o = b.subarray(8 + n);
const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
// repère du lieu (style.repere) : x en travers du boulevard, y le long
const [ox, oy, cap] = style.repere, a = cap * Math.PI / 180, lieu = (X, Y) => { const dx = X - ox, dy = Y - oy; return [dx * Math.sin(a) - dy * Math.cos(a), dx * Math.cos(a) + dy * Math.sin(a)]; };
const points = noms => d.mailles.filter(m => noms.test(m.nom)).flatMap(m => { const [de, n, t] = m.att.position, q = o.subarray(de, de + 4 * n), v = m.plans ? remettre(q, 4 * t) : q; return Array.from({ length: n / t }, (_, i) => { const p = k => v.readFloatLE(4 * (i * t + k)); return [...lieu(p(0), -p(2)), p(1)]; }); });
const pieces = points(/^batignolles-(mobilier|volumes)/), murs = points(/^batignolles-murs/);
const haut = (P, x0, x1, y0, y1) => Math.max(0, ...P.filter(p => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1).map(p => p[2]));

describe('T880 : boulevard des Batignolles', () => {
  it('le temple : flèche à droite de la façade, pignon bien plus bas, aucun immeuble à sa place', () => {
    expect(haut(pieces, 20, 26, 276.5, 280.4)).toBeGreaterThan(28);
    expect(haut(pieces, 20, 26, 282, 293)).toBeGreaterThan(14);
    expect(haut(pieces, 20, 26, 282, 293)).toBeLessThan(19);
    expect(murs.filter(p => p[0] > 20 && p[0] < 45 && p[1] > 278 && p[1] < 292)).toEqual([]);
  });
  it('la fontaine Wallace a sa hauteur', () => { const [[x, y]] = style.terre_plein.wallace; expect(haut(pieces, x - 0.7, x + 0.7, y - 0.7, y + 0.7)).toBeCloseTo(2.84, 1); });
  it('les voitures garées longent le terre-plein, aucune sur la piste ni devant les façades', () => {
    const G = d.vie.garees ?? d.sim.garees; expect(G.length).toBeGreaterThan(40);
    for (const [X, Y] of G) { const [x] = lieu(X, Y); expect(Math.abs(x), `voiture en ${X}, ${Y}`).toBeGreaterThan(8.8); expect(Math.abs(x)).toBeLessThan(11.5); }
  });
});
