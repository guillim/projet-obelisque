// T823, étape 6 : les arcs-boutants de l'église et les barrières des pelouses, sur le paquet livré. Un rayon tiré de la place vers l'est passe sous
// un arc, touche sa volée au-dessus, passe entre deux pinacles : tout cela échoue sur le paquet v7, où la nef sortait nue d'un seul bloc.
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

describe('T823 : arcs-boutants et pelouses', () => {
  it('chaque flanc a une volée au-dessus du vide, de la nef à la pile', () => {
    for (const [nom, v, z, u, creux] of [['sud', -28.5, 16, 51.2, 14.2], ['nord', -11.5, 17, 49.3, 15.5]]) {
      expect(Math.abs(touche(v, z) - u), `${nom}, la volée`).toBeLessThan(0.4);
      expect(touche(v, creux), `${nom}, le vide dessous`).toBeGreaterThan(u + 5);
      expect(touche(v, z + 2), `${nom}, le vide dessus`).toBeGreaterThan(u + 3);
    }
  });
  it('piles et culées portent un pinacle, le ciel passe à côté', () => {
    for (const [nom, v, z] of [['pile du sud', -30.62, 18], ['culée du sud', -37.58, 15.5], ['pile du nord', -9.76, 20]]) {
      expect(touche(v, z), nom).toBeLessThan(53);
      for (const d of [-1.1, 1.1]) expect(touche(v + d, z), `${nom}, à côté`).toBeGreaterThan(53);
    }
  });
  it('les chapelles du sud ferment la rue des Prêtres au nu relevé, leur baie est en creux', () => {
    expect(Math.abs(touche(-36.3, 5) - 51.1)).toBeLessThan(0.4);
    expect(touche(-33.8, 5) - touche(-31.6, 5)).toBeGreaterThan(0.2);
  });
  it('les pelouses ont leur barrière, basse, touchable, et sans ouverture', () => {
    const grille = paquet.mailles.find(m => m.nom === 'colonnade-grille').att.position.a, dedans = [];
    for (let i = 0; i < grille.length; i += 3) { const x = grille[i] - 1541.5, y = -grille[i + 2] - 53, u = x * C + y * S, v = y * C - x * S; if (u > 9 && u < 28) dedans.push([u, v, grille[i + 1]]); }
    expect(dedans.length).toBeGreaterThan(200);
    expect(Math.max(...dedans.map(p => p[2]))).toBeLessThan(1.2);
    // on marche vers chaque pelouse depuis les quatre côtés : un solide arrête avant son milieu
    const solide = (u, v) => { const x = 1541.5 + u * C - v * S, y = 53 + u * S + v * C; return paquet.sim.solides.some(s => { const a = s.ca ?? 1, b = s.sa ?? 0, dx = x - s.x, dy = y - s.y; return Math.abs(dx * a + dy * b) <= s.hw + 0.05 && Math.abs(dy * a - dx * b) <= s.hh + 0.05; }); };
    for (const [u, v] of [[21, -14], [23, 0], [18.7, -25], [22, 19], [21, 45]]) for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const bute = Array.from({ length: 700 }, (_, i) => i / 20).find(d => solide(u + du * d, v + dv * d));
      expect(bute, `de (${u}, ${v}) vers (${du}, ${dv})`).toBeDefined();
    }
  });
});
