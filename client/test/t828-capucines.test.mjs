// T828 : les volumes de `capucines` sur son vrai paquet, sans écran (docs/details-capucines.md).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

/** Le paquet d'un lieu, à la version de sa fiche. */
const lire = (nom, fichier) => {
  const { version } = JSON.parse(readFileSync(new URL(`../../tools/lieux/${nom}/fiche.json`, import.meta.url), 'utf8')).paquet;
  const b = inflateSync(Buffer.from(readFileSync(fichier ?? new URL(`../public/zones/${nom}-v${version}.txt`, import.meta.url), 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4);
  return { d: JSON.parse(b.subarray(8, 8 + n)), o: b.subarray(8 + n) };
};
const Z = lire('capucines', process.env.T828_PAQUET);
const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
/** Un attribut d'un maillage, en triplets ; ses indices. */
const attribut = ({ d, o }, nom, cle) => { const m = d.mailles.find(q => q.nom === nom), [de, n, t] = m.att[cle], b = o.subarray(de, de + 4 * n), v = m.plans ? remettre(b, 4 * t) : b; return Array.from({ length: n / t }, (_, i) => Array.from({ length: t }, (_, k) => v.readFloatLE(4 * (i * t + k)))); };
// repère du lieu (style.repere) : x en travers du boulevard, y le long
const a = 40.17 * Math.PI / 180, lieu = ([X, h, z]) => { const dx = X - 507, dy = -z - 893; return [dx * Math.sin(a) - dy * Math.cos(a), dx * Math.cos(a) + dy * Math.sin(a), h]; };
// tous les maillages de mur, second ton de pierre compris (T853)
const noms = Z.d.mailles.map(m => m.nom).filter(m => m.startsWith('capucines-murs')), murs = noms.flatMap(m => attribut(Z, m, 'position')).map(lieu);
/** Les pièces d'un maillage : ses sommets réunis par les triangles qu'ils partagent (même place : même sommet). */
const pieces = nom => {
  const m = Z.d.mailles.find(q => q.nom === nom), P = attribut(Z, nom, 'position').map(lieu), [de, n] = m.idx, t = m.u32 ? 4 : 2, b = Z.o.subarray(de, de + t * n), v = m.plans ? remettre(b, t) : b;
  const pere = P.map((_, i) => i), chef = i => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; }, places = new Map();
  P.forEach((p, i) => { const k = p.map(c => c.toFixed(2)).join(); if (places.has(k)) pere[chef(i)] = chef(places.get(k)); else places.set(k, i); });
  for (let k = 0; k < n; k += 3) { const [i, j, l] = [0, 1, 2].map(q => t === 4 ? v.readUInt32LE(4 * (k + q)) : v.readUInt16LE(2 * (k + q))); pere[chef(i)] = chef(j); pere[chef(l)] = chef(j); }
  const r = new Map(); P.forEach((p, i) => { const c = chef(i); if (!r.has(c)) r.set(c, []); r.get(c).push(p); });
  return [...r.values()];
};
// l'égout est le haut d'un pan de mur : une lucarne de pierre, posée sur le comble au-dessus, fait 1,2 m de large et n'en est pas un (vraies lucarnes depuis T853) ;
// lu dans le plan du mur (x 17,1 à 19) : le garde-corps d'un dernier étage en retrait, posé sur la corniche, est 0,5 m en avant
const pans = noms.flatMap(pieces).filter(q => { const y = q.map(p => p[1]); return Math.max(...y) - Math.min(...y) > 2; }).flat();
const haut = (x0, x1, y0, y1) => Math.max(...pans.filter(p => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1).map(p => p[2]));

describe('T828 : volumes de capucines', () => {
  it('les fronts montent à l\'égout mesuré, au-delà des 23 m des étages entiers', () => {
    // T914 : l'égout relevé à 34,5 m est celui de l'avant-corps du 19 Italiens (cotes sur photo à 1 m près) ; ses ailes sont bien plus basses, le relevé n'a qu'un chiffre
    const tout = Z.d.mailles.map(m => m.nom).filter(m => /^capucines-(murs|mobilier)/.test(m)).flatMap(m => attribut(Z, m, 'position')).map(lieu);
    const front = (y0, y1) => Math.max(...tout.filter(p => p[0] > 16 && p[0] < 19 && p[1] > y0 && p[1] < y1).map(p => p[2]));
    expect(Math.abs(front(273, 286) - 34.5), 'sud, avant-corps relevé à 34,5 m').toBeLessThan(1);
    for (const [y0, y1] of [[255, 271], [288, 306]]) expect(front(y0, y1), `aile, y ${y0} à ${y1}`).toBeLessThan(25);
    // relevé, sud : 27,5 m de y 331 à 351, puis 28 m de 351 à 369. Depuis T941 `capucines` s'arrête à y 353,9 et `montmartre` dessine l'immeuble de 28 m
    expect(haut(17.1, 19, 345, 353.9), 'sud, égout relevé à 27,5 m').toBeCloseTo(27.5, 1);
    const suite = attribut(lire('montmartre'), 'montmartre-murs-b', 'position').map(lieu).filter(p => p[0] > 17.1 && p[0] < 19 && p[1] > 353.8 && p[1] < 360);
    expect(Math.max(...suite.map(p => p[2])), 'sud, égout relevé à 28 m, dans `montmartre`').toBeCloseTo(28, 0);
  });
  it('aucune terrasse vitrée du relevé montée en corps de façade sur le trottoir sud', () => {
    expect(murs.filter(p => p[0] > 14.8 && p[0] < 16.6 && p[1] > 168 && p[1] < 239)).toEqual([]);
  });
});
