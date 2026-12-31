// T925 : le passage Jouffroy et le musée de cire sur le vrai paquet de `montmartre`, sans écran : silhouette, renfoncements, devantures voisines dégagées
// (docs/details-montmartre.md, « Musée de cire et passage Jouffroy »). Les pièces entrent au paquet après la v4 : d'ici là, T925_PAQUET désigne un paquet rebâti.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const { version } = JSON.parse(readFileSync(new URL('../../tools/lieux/montmartre/fiche.json', import.meta.url), 'utf8')).paquet;
const f = process.env.T925_PAQUET ?? new URL(`../public/zones/montmartre-v${version}.txt`, import.meta.url), pret = version > 4 || !!process.env.T925_PAQUET;
const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
/** Repère du mur nord du boulevard Montmartre : le long du mur (y de marche), devant lui, la hauteur. */
const RAD = Math.PI / 180, a = 40.5 * RAD, c = Math.cos(28.3 * RAD), s = Math.sin(28.3 * RAD);
const lieu = (X, Y) => { const dx = X - 783, dy = Y - 1126; return [dx * Math.sin(a) - dy * Math.cos(a), dx * Math.cos(a) + dy * Math.sin(a)]; };
const marche = (x, y) => [195 + x * s + (y - 195) * c, x * c - (y - 195) * s], [s0, w0] = marche(-11.2, 215.4), [s1, w1] = marche(65.6, 355.3);
const mur = ([X, h, z]) => { const [u, w] = marche(...lieu(X, -z)); return [u, w - w0 - (w1 - w0) * (u - s0) / (s1 - s0), h]; };

function triangles() {
  const b = inflateSync(Buffer.from(readFileSync(f, 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)), o = b.subarray(8 + n), T = [];
  const lu = (m, [de, n], pas, t) => { const q = o.subarray(de, de + pas * n); return m.plans ? remettre(q, pas * t) : q; };
  for (const m of d.mailles.filter(m => !m.modele && !/platanes/.test(m.nom))) {
    const [, q, t] = m.att.position, p = lu(m, m.att.position, 4, t), P = Array.from({ length: q / t }, (_, i) => mur([0, 1, 2].map(k => p.readFloatLE(4 * (i * t + k)))));
    const [, ni] = m.idx, e = lu(m, m.idx, m.u32 ? 4 : 2, 1), I = Array.from({ length: ni }, (_, i) => (m.u32 ? e.readUInt32LE(4 * i) : e.readUInt16LE(2 * i)));
    for (let i = 0; i < ni; i += 3) { const t = [P[I[i]], P[I[i + 1]], P[I[i + 2]]]; if (t.every(v => v[0] > 300 && v[0] < 370 && v[1] > -7 && v[1] < 3)) T.push({ nom: m.nom, t }); }
  }
  return T;
}
const T = pret ? triangles() : [];
/** Ce qu'on voit en premier, de face, au point (u, z) du mur : [avancée, maillage]. */
function devant(u, z, max = 3) {
  let r = [-99, null];
  for (const { nom, t: [A, B, C] } of T) {
    const d = (B[0] - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (B[2] - A[2]); if (Math.abs(d) < 1e-6) continue;
    const p = ((u - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (z - A[2])) / d, q = ((B[0] - A[0]) * (z - A[2]) - (u - A[0]) * (B[2] - A[2])) / d; if (p < 0 || q < 0 || p + q > 1) continue;
    const w = A[1] + (B[1] - A[1]) * p + (C[1] - A[1]) * q; if (w > r[0] && w < max) r = [w, nom];
  }
  return r;
}
const nu = (u, z) => devant(u, z)[0];

describe.skipIf(!pret)('T925 : passage Jouffroy', () => {
  it('une arcade ouverte sur 2,4 m de profondeur, cintrée à 5,8 m', () => {
    for (const [u, z] of [[338.5, 1.6], [339.72, 3], [340.9, 4], [339.72, 5.6]]) expect(nu(u, z), `${u} ; ${z}`).toBeCloseTo(-2.38, 1);
    for (const [u, z] of [[338.4, 5.6], [341.05, 5.6], [339.72, 5.95]]) expect(nu(u, z), `${u} ; ${z}`).toBeGreaterThan(-0.05);
  });
  it('un portillon là où les pas s\'arrêtent, deux socles bleus de moins de 0,5 m', () => {
    expect(nu(339.72, 1.1)).toBeCloseTo(-0.27, 1);
    for (const u of [337.6, 341.85]) { expect(nu(u, 1.2)).toBeGreaterThan(0.4); expect(nu(u, 1.2)).toBeLessThan(0.5); }
  });
  it('la dalle au nom avance d\'un mètre au-dessus des têtes, son nom sur elle', () => {
    for (const u of [336.7, 339.7, 342.6]) expect(nu(u, 7.4)).toBeCloseTo(0.98, 1);
    const [w, nom] = devant(339.7, 6.95); expect(w).toBeCloseTo(0.99, 1); expect(nom).toMatch(/boutiques/);
  });
  it('l\'hôtel : un corps en retrait de 4,5 m derrière sa terrasse, entre deux ailes au bord du trottoir', () => {
    for (const u of [328, 334, 345]) { expect(nu(u, 9)).toBeGreaterThan(-0.36); expect(nu(u, 14)).toBeGreaterThan(-4.6); expect(nu(u, 14)).toBeLessThan(-4.2); }
    for (const u of [323.2, 353]) expect(nu(u, 14), `aile à ${u}`).toBeGreaterThan(-0.3);
    expect(nu(339.72, 19.7)).toBeGreaterThan(-4.3); expect(nu(330, 19.7)).toBeLessThan(-4.6);
  });
});

describe.skipIf(!pret)('T925 : musée de cire', () => {
  it('un porche en arc surbaissé, profond de 1,7 m, sous une marquise d\'un mètre', () => {
    for (const [u, z] of [[351.95, 1.5], [351.2, 2.6], [351.95, 3.2]]) expect(nu(u, z), `${u} ; ${z}`).toBeCloseTo(-1.68, 1);
    expect(nu(351.05, 3.25)).toBeGreaterThan(0); expect(nu(351.95, 3.5)).toBeGreaterThan(0); expect(nu(351.95, 6.3)).toBeCloseTo(1.05, 1);
  });
  it('le nom, le relief et l\'arc de marbre sont des plaques peintes', () => { for (const z of [5.8, 5.3, 4.1, 3.5]) expect(devant(351.5, z)[1], `z ${z}`).toMatch(/boutiques/); });
});

it.skipIf(!pret)('T925 : rien ne recouvre les devantures du 10, du 12 et du 14', () => {
  // part des points d'où l'on voit d'abord la plaque ou la glace de la boutique : 100 et 98 % avant T925, les mêmes après
  for (const [nom, u0, u1, z1, part] of [['Kilo Chop', 343.3, 349.5, 5.8, 0.99], ['café', 325.6, 336.4, 2.6, 0.97]]) {
    let n = 0, k = 0; for (let u = u0; u < u1; u += 0.4) for (let z = 0.6; z < z1; z += 0.4) { n++; if (/boutiques|vitrine/.test(devant(u, z)[1] ?? '')) k++; }
    expect(k / n, nom).toBeGreaterThan(part);
  }
  // le 14, fermé, est une palissade de relief : rien ne se pose devant elle
  for (let u = 306; u < 322; u += 0.4) for (let z = 0.6; z < 2.6; z += 0.4) { expect(nu(u, z), `14 à ${u}`).toBeLessThan(0.2); expect(nu(u, z), `14 à ${u}`).toBeGreaterThan(-0.4); }
});
