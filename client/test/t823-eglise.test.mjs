// T823, étape 3 : les façades de l'église, du beffroi et de l'ancienne mairie, sur le paquet livré. Un rayon tiré de la place ne s'arrête que sur
// une face tournée vers lui, comme à l'écran : un mur dessiné à l'envers se traverse (le beffroi l'était jusqu'à la v4), une baie peinte s'arrête au nu.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nomPaquet } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { charger } from './lieu/index.mjs';

const { cat } = await charger('colonnade'), texte = fs.readFileSync(new URL(`../public/zones/${nomPaquet(cat)}`, import.meta.url), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), cat, texte.length), A = 6.76 * Math.PI / 180, C = Math.cos(A), S = Math.sin(A);
/** Triangles des masses dans le repère du lieu : u vers l'est, v vers le nord, z en haut. */
const FACES = paquet.mailles.filter(m => m.nom.startsWith('colonnade-masses')).flatMap(m => {
  const p = m.att.position.a, P = i => { const x = p[i * 3] - 1541.5, y = -p[i * 3 + 2] - 53; return [x * C + y * S, y * C - x * S, p[i * 3 + 1]]; };
  return Array.from({ length: m.idx.length / 3 }, (_, k) => [0, 1, 2].map(j => P(m.idx[k * 3 + j])));
}).filter(t => Math.max(...t.map(p => p[0])) > 40);
/** Premier point touché en marchant vers l'est à (v, z) : seules comptent les faces tournées vers la place. */
function touche(v, z, F = FACES) {
  let u = Infinity;
  for (const [a, b, c] of F) {
    const nu = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    if (nu > -1e-6) continue;
    const s = ((b[1] - v) * (c[2] - z) - (b[2] - z) * (c[1] - v)) / nu, t = ((c[1] - v) * (a[2] - z) - (c[2] - z) * (a[1] - v)) / nu, r = 1 - s - t;
    if (s >= -1e-6 && t >= -1e-6 && r >= -1e-6) u = Math.min(u, s * a[0] + t * b[0] + r * c[0]);
  }
  return u;
}
/** Profondeur d'une baie : du nu du mur, pris à côté, à ce qui la ferme. */
const fond = ([v, z], [w, h]) => touche(v, z) - touche(w, h);

describe('T823 : église, beffroi et ancienne mairie du 1er', () => {
  it('le beffroi se voit de la place, du pied à la couronne', () => {
    for (const [v, z] of [[12.2, 9], [9.5, 12.2], [9.5, 34], [9.5, 36.2], [11, 19]]) expect(touche(v, z), `v ${v}, z ${z}`).toBeLessThan(42.5);
  });
  it('les trois arches du milieu ouvrent sur une salle, celles de la mairie aussi', () => {
    for (const v of [-20.6, -24.6, -16.6]) expect(touche(v, 3), `église, v ${v}`).toBeGreaterThan(46);
    for (const v of [39.5, 34.4, 44.6]) expect(touche(v, 5), `mairie, v ${v}`).toBeGreaterThan(45);
  });
  it('les baies sont en creux de 0,3 à 0,45 m, rose et horloge comprises', () => {
    const baies = { 'rose de l\'église': [[-20.6, 16.3], [-16.6, 13]], 'rose de la mairie': [[39.5, 16.2], [42.9, 15]], 'grande baie du bas-côté': [[-6.7, 5], [-2.2, 5]], 'fenêtre d\'aile': [[60.93, 8], [59.24, 8]], 'horloge': [[9.5, 17.7], [11.5, 17.7]], 'baie de l\'octogone': [[9.5, 28], [10.75, 28]] };
    for (const [nom, [b, m]] of Object.entries(baies)) { expect(fond(b, m), nom).toBeGreaterThan(0.29); expect(fond(b, m), nom).toBeLessThan(0.47); }
  });
  it('aucun jour entre le mur et ses baies : tout rayon tiré sur les trois façades s\'arrête, sauf dans les deux petites portes', () => {
    const trous = []; for (let v = -31.4; v < 65; v += 0.37) if (v < -0.7 || v > 18.9 || (v > 5.7 && v < 13.3)) for (let z = 0.43; z < 9.6; z += 0.41) if (touche(v, z) > 48) trous.push([+v.toFixed(2), +z.toFixed(2)]);
    expect(trous).toEqual([]); expect(touche(1.5, 2)).toBeGreaterThan(46); expect(touche(17, 2)).toBeGreaterThan(46);
  });
});
