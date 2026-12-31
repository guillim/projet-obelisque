// T847 : volumes, murs et sol de `montmartre` sur son vrai paquet, sans écran (docs/details-montmartre.md).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

// lieu hors jeu : absent du catalogue, sa version est dans sa fiche
const { version, style } = JSON.parse(readFileSync(new URL('../../tools/lieux/montmartre/fiche.json', import.meta.url), 'utf8')).paquet;
const f = process.env.T847_PAQUET ?? new URL(`../public/zones/montmartre-v${version}.txt`, import.meta.url);
const b = inflateSync(Buffer.from(readFileSync(f, 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)), o = b.subarray(8 + n);
const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
const sommets = nom => { const m = d.mailles.find(q => q.nom === nom), [de, n, t] = m.att.position, s = o.subarray(de, de + 4 * n), v = m.plans ? remettre(s, 4 * t) : s; return Array.from({ length: n / t }, (_, i) => [0, 1, 2].map(j => v.readFloatLE(4 * (i * t + j)))); };
// repère du lieu (style.repere) : x en travers du bd des Italiens, y le long
const [RX, RY, cap] = style.repere, C = Math.cos(cap * Math.PI / 180), S = Math.sin(cap * Math.PI / 180);
const lieu = ([X, h, z]) => { const dx = X - RX, dy = -z - RY; return [dx * S - dy * C, dx * C + dy * S, h]; };
const jeu = (x, y) => [RX + y * C + x * S, RY + y * S - x * C];
const murs = ['montmartre-murs', 'montmartre-murs-dos', 'montmartre-murs-ombre'].flatMap(sommets).map(lieu);
const haut = (x0, x1, y0, y1) => Math.max(...murs.filter(p => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1).map(p => p[2]));

/** Ce qu'un joueur atteint depuis (0, 20) par pas de 0,25 m : il reste à 0,35 m en dedans de chaque boîte de l'aire. */
const PAS = 0.25, cle = (i, j) => i * 10000 + j;
const dedans = (x, y) => { const [X, Y] = jeu(x, y); return d.sim.aire.some(([cx, cy, a, b, t = 0]) => { const r = t * Math.PI / 180, u = X - cx, v = Y - cy; return Math.abs(u * Math.cos(r) + v * Math.sin(r)) <= a - 0.35 && Math.abs(v * Math.cos(r) - u * Math.sin(r)) <= b - 0.35; }); };
const vus = new Map(), pile = [[0, 80]]; vus.set(cle(0, 80), [0, 80]);
while (pile.length) { const [i, j] = pile.pop(); for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (!vus.has(cle(a, b)) && dedans(a * PAS, b * PAS)) { vus.set(cle(a, b), [a, b]); pile.push([a, b]); } }
const atteint = (x, y) => vus.has(cle(Math.round(x / PAS), Math.round(y / PAS)));

/** [entrée au nu des façades, fond] de chaque rue de côté, repère du lieu. */
const RUES = [[[-19, 60], [-48, 70.6]], [[17, 13], [45, 2.3]], [[17, 58], [47, 47.1]], [[17, 187], [44, 165.9]], [[-18, 206], [-42, 230.9]], [[-46, 152], [-69, 163.6]], [[76, 290], [99, 270.7]]];

describe('T847 : montmartre', () => {
  it.each([[-19, -16.5, 0, 45, 24.5], [-19, -16.5, 72, 110, 25.5], [16.5, 19, 25, 50, 25], [16.5, 19, 112, 176, 22]])('front x %d..%d, y %d..%d à l\'égout mesuré de %d m', (x0, x1, y0, y1, h) => {
    expect(Math.abs(haut(x0, x1, y0, y1) - h)).toBeLessThan(0.3);
  });
  it('aucune terrasse vitrée montée en corps de façade sur les trottoirs', () => {
    // (16,0 ; 173,8) bd des Italiens, (-7,8 ; 220,6) et (44,5 ; 247,8) bd Montmartre : emprises sans égout au relevé
    for (const [x, y, r] of [[15.6, 173.8, 1.1], [-4.5, 224.5, 1.5], [44.5, 247.8, 1.2]]) expect(murs.filter(p => Math.hypot(p[0] - x, p[1] - y) < r), `${x} ; ${y}`).toEqual([]);
  });
  it('les sept rues de côté se remontent à pied sur 25 m au moins', () => {
    // [entrée au nu des façades, fond] de chaque rue
    for (const [a, z] of RUES) {
      expect(Math.hypot(a[0] - z[0], a[1] - z[1]), `${z}`).toBeGreaterThan(25);
      for (let k = 0; k <= 40; k++) expect(atteint(a[0] + (z[0] - a[0]) * k / 40, a[1] + (z[1] - a[1]) * k / 40), `${a} vers ${z}, ${k}/40`).toBe(true);
    }
  });
  it('B1203 : l\'aire n\'entre dans aucun immeuble, petit ou grand', () => {
    // l'immeuble de 84 m² du bd des Italiens
    expect(atteint(18.5, 106)).toBe(false);
    // chaque bas de mur dessiné reste hors de ce qu'on atteint
    expect(murs.filter(p => p[2] < 0.6 && dedans(p[0], p[1]) && atteint(p[0], p[1])).map(p => p.map(v => +v.toFixed(1)))).toEqual([]);
  });
});
