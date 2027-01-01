// T1326 : la Maison dorée (20 boulevard des Italiens) sur les vrais paquets de `capucines` et de `montmartre`, sans écran : façade, creux, terrasse, rien qui la dépasse (docs/details-capucines.md, « Maison dorée »).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
const a = 40.17 * Math.PI / 180, lieu = ([X, h, z]) => { const dx = X - 507, dy = -z - 893; return [dx * Math.sin(a) - dy * Math.cos(a), dx * Math.cos(a) + dy * Math.sin(a), h]; };
/** Les sommets d'un lieu, dans le repère du boulevard des Italiens (x < 0 au nord, y le long). */
function sommets(nom, garder) {
  const { version } = JSON.parse(readFileSync(new URL(`../../tools/lieux/${nom}/fiche.json`, import.meta.url), 'utf8')).paquet;
  const b = inflateSync(Buffer.from(readFileSync(new URL(`../public/zones/${nom}-v${version}.txt`, import.meta.url), 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)), o = b.subarray(8 + n);
  return d.mailles.filter(m => garder.test(m.nom) && !m.modele).flatMap(m => {
    const [de, nb, t] = m.att.position, q = o.subarray(de, de + 4 * nb), v = m.plans ? remettre(q, 4 * t) : q;
    return Array.from({ length: nb / t }, (_, i) => lieu([0, 1, 2].map(k => v.readFloatLE(4 * (i * t + k)))));
  });
}
const P = sommets('capucines', /^capucines-/), NU = -17.92;
const face = (y0, y1, z0, z1) => P.filter(([x, y, z]) => x > NU - 0.7 && x < NU + 1.2 && y > y0 && y < y1 && z > z0 && z < z1);
const travee = i => 322.79 + 0.5 + (17.81 - 1) / 6 * i;

describe('T1326 : Maison dorée', () => {
  it('six travées sur le boulevard : arcade en retrait au pied, baie cintrée à l\'étage noble, fenêtre au second', () => {
    for (let i = 0; i < 6; i++) for (const [z0, z1, creux] of [[0.5, 3.95, 0.4], [8.3, 11.1, 0.27], [12.55, 14.5, 0.2]])
      expect(NU - Math.min(...face(travee(i) + 0.3, travee(i + 1) - 0.3, z0, z1).map(p => p[0])), `travée ${i}, de ${z0} à ${z1} m`).toBeGreaterThan(creux);
  });
  it('le grand balcon et la corniche courent d\'un bout à l\'autre, en saillie ; au sol rien n\'avance de plus de 20 cm', () => {
    const avance = q => Math.max(...q.map(p => p[0])) - NU;
    for (const [y0, y1] of [[322, 324], [339, 342]]) { expect(avance(face(y0, y1, 7.9, 8.15))).toBeGreaterThan(0.85); expect(avance(face(y0, y1, 15.4, 16))).toBeGreaterThan(0.65); }
    expect(avance(face(324, 340, 0.05, 2.2))).toBeLessThan(0.2);
  });
  // le noyau de l'ancien immeuble (22,2 m) et les pignons du voisin de la rue Taitbout (25,7 m) dépassaient de la terrasse
  it.each([['capucines', P], ['montmartre', sommets('montmartre', /^montmartre-/)]])('rien de `%s` ne dépasse des buis de la terrasse derrière le boulevard', (_, Q) => {
    expect(Q.filter(([x, y, z]) => x > -26 && x < -17.5 && y > 324 && y < 341 && z > 19.2)).toHaveLength(0);
  });
});
