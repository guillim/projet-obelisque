// T828 : les volumes de `capucines` sur son vrai paquet, sans écran (docs/details-capucines.md).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

// lieu hors jeu : absent du catalogue, sa version est dans sa fiche
const { version } = JSON.parse(readFileSync(new URL('../../tools/lieux/capucines/fiche.json', import.meta.url), 'utf8')).paquet;
const f = process.env.T828_PAQUET ?? new URL(`../public/zones/capucines-v${version}.txt`, import.meta.url);
const b = inflateSync(Buffer.from(readFileSync(f, 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), Z = { d: JSON.parse(b.subarray(8, 8 + n)), o: b.subarray(8 + n) };
const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
/** Un attribut d'un maillage, en triplets ; ses indices. */
const attribut = ({ d, o }, nom, cle) => { const m = d.mailles.find(q => q.nom === nom), [de, n, t] = m.att[cle], b = o.subarray(de, de + 4 * n), v = m.plans ? remettre(b, 4 * t) : b; return Array.from({ length: n / t }, (_, i) => Array.from({ length: t }, (_, k) => v.readFloatLE(4 * (i * t + k)))); };
// repère du lieu (style.repere) : x en travers du boulevard, y le long
const a = 40.17 * Math.PI / 180, lieu = ([X, h, z]) => { const dx = X - 507, dy = -z - 893; return [dx * Math.sin(a) - dy * Math.cos(a), dx * Math.cos(a) + dy * Math.sin(a), h]; };
const murs = ['capucines-murs', 'capucines-murs-dos', 'capucines-murs-ombre'].flatMap(m => attribut(Z, m, 'position')).map(lieu);
const haut = (x0, x1, y0, y1) => Math.max(...murs.filter(p => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1).map(p => p[2]));

describe('T828 : volumes de capucines', () => {
  it('les fronts montent à l\'égout mesuré, au-delà des 23 m des étages entiers', () => {
    expect(haut(16, 19, 255, 306), 'sud, égout relevé à 34,5 m').toBeCloseTo(34.5, 0);
    expect(haut(16, 19, 345, 360), 'sud, égout relevé à 28 m').toBeCloseTo(28, 0);
  });
  it('aucune terrasse vitrée du relevé montée en corps de façade sur le trottoir sud', () => {
    expect(murs.filter(p => p[0] > 14.8 && p[0] < 16.6 && p[1] > 168 && p[1] < 239)).toEqual([]);
  });
});
