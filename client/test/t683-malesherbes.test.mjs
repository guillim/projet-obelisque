// T683 : l'angle de la banque du boulevard Malesherbes (docs/lieux/malesherbes.md). Sa parcelle était un rectangle derrière le front du boulevard : le pan coupé
// et le retour sur la rue de côté n'avaient plus aucune façade (un mur nu au-dessus du soubassement). Sur le vrai paquet, les trois fronts de l'immeuble portent
// maintenant les étages de l'atlas, leur relief et le soubassement moderne ; chaque seuil est une part de ce que porte le front du boulevard, le témoin.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/monde.mjs';

const fiche = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/malesherbes/fiche.json', import.meta.url), 'utf8')).paquet.style;
const [ox, oy, cap] = fiche.repere, a = (cap - 90) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
/** Mètres du jeu -> repère de la rue (x en travers, y le long). */
const rue = (x, y) => [(x - ox) * c + (y - oy) * s, (y - oy) * c - (x - ox) * s];
const banque = fiche.volumes.find(v => v.genre === 'banque');
/** Les trois fronts de la banque, la rue à droite : [x0, y0, x1, y1]. Le front du boulevard part du bout du pan coupé. */
const fronts = { retour: banque.retour, pan: banque.pan, boulevard: [banque.pan[2], banque.pan[3], banque.pan[2], banque.parcelle[2]] };

/** Triangles des maillages retenus posés sur un front : leurs trois sommets de `d0` à `d1` m devant lui, et ils recouvrent de plus de 0,3 m sa longueur
 *  (0,3 m en deçà des bouts) et de plus de 0,3 m les hauteurs de z0 à z1. */
function sur(paquet, garde, [x0, y0, x1, y1], z0, z1, d0, d1) {
  const L = Math.hypot(x1 - x0, y1 - y0), t = [(x1 - x0) / L, (y1 - y0) / L], n = [t[1], -t[0]];
  let k = 0;
  for (const m of paquet.mailles) {
    if (!garde(m)) continue;
    const p = m.att.position.a;
    for (let i = 0; i < m.idx.length; i += 3) {
      const S = [0, 1, 2].map(q => { const j = m.idx[i + q], [x, y] = rue(p[3 * j], -p[3 * j + 2]); return [(x - x0) * t[0] + (y - y0) * t[1], (x - x0) * n[0] + (y - y0) * n[1], p[3 * j + 1]]; });
      if (S.some(q => q[1] < d0 || q[1] > d1)) continue;
      const l = S.map(q => q[0]), z = S.map(q => q[2]);
      if (Math.min(L - 0.3, Math.max(...l)) - Math.max(0.3, Math.min(...l)) > 0.3 && Math.min(z1, Math.max(...z)) - Math.max(z0, Math.min(...z)) > 0.3) k++;
    }
  }
  return k;
}
/** Aire (m²) des triangles des maillages retenus posés dans le plan d'un front (à 0,15 m près), entre ses deux bouts (0,3 m au-delà : les onglets) et de z0 à z1. */
function aire(paquet, garde, [x0, y0, x1, y1], z0, z1) {
  const L = Math.hypot(x1 - x0, y1 - y0), t = [(x1 - x0) / L, (y1 - y0) / L], n = [t[1], -t[0]];
  let A = 0;
  for (const m of paquet.mailles) {
    if (!garde(m)) continue;
    const p = m.att.position.a;
    for (let i = 0; i < m.idx.length; i += 3) {
      const S = [0, 1, 2].map(q => { const j = m.idx[i + q], [x, y] = rue(p[3 * j], -p[3 * j + 2]); return [(x - x0) * t[0] + (y - y0) * t[1], (x - x0) * n[0] + (y - y0) * n[1], p[3 * j + 1]]; });
      if (S.some(q => Math.abs(q[1]) > 0.15 || q[0] < -0.3 || q[0] > L + 0.3 || q[2] < z0 || q[2] > z1)) continue;
      A += Math.abs((S[1][0] - S[0][0]) * (S[2][2] - S[0][2]) - (S[2][0] - S[0][0]) * (S[1][2] - S[0][2])) / 2;
    }
  }
  return A;
}
const atlas = m => /^malesherbes-murs/.test(m.nom), pierre = m => /^malesherbes-pierre/.test(m.nom);
const long = f => Math.hypot(f[2] - f[0], f[3] - f[1]);

describe('T683 : angle de la banque du boulevard Malesherbes', () => {
  it('la fiche dit trois fronts qui se suivent, et une parcelle à la forme de l\'emprise', () => {
    expect(banque.emprise[0]).toBeLessThan(Math.min(banque.pan[1], banque.retour[3])); expect(banque.emprise[1]).toBe(banque.parcelle[2]);
    expect(Math.hypot(banque.retour[2] - banque.pan[0], banque.retour[3] - banque.pan[1])).toBeLessThan(0.3);
    expect(Math.abs(banque.pan[3] - banque.parcelle[1])).toBeLessThan(0.3);
    expect(long(fronts.pan)).toBeGreaterThan(4); expect(long(fronts.retour)).toBeGreaterThan(20);
  });

  it('pan coupé et retour : les étages de l\'atlas couvrent le mur au-dessus du soubassement, comme sur le front du boulevard, et rien de l\'atlas dessous', async () => {
    // part du mur de 6,1 m à la corniche (23 m) que couvrent les panneaux de l'atlas posés sur le front ; le nombre de triangles, lui, suit la taille de l'ombre
    const { paquet } = await charger('malesherbes'), part = f => aire(paquet, atlas, f, 5.9, 24.5) / (long(f) * (banque.haut - 6.1)), temoin = part(fronts.boulevard);
    expect(temoin).toBeGreaterThan(0.5);
    for (const f of [fronts.pan, fronts.retour]) { expect(part(f)).toBeGreaterThan(0.8 * temoin); expect(sur(paquet, atlas, f, 0, 5.9, -0.15, 0.15)).toBe(0); }
  });

  it('pan coupé et retour : le soubassement moderne, à la densité de celui du front du boulevard', async () => {
    const { paquet } = await charger('malesherbes'), par = f => sur(paquet, pierre, f, 0, 6.2, -0.6, 1.5) / long(f), temoin = par(fronts.boulevard);
    expect(temoin).toBeGreaterThan(1);
    for (const f of [fronts.pan, fronts.retour]) expect(par(f)).toBeGreaterThan(temoin / 2);
  });

  it('pan coupé de la rue de côté (y 430), que le relevé laisse sans façade : l\'atlas le couvre comme le front voisin, du trottoir à la corniche', async () => {
    // le front voisin descend le boulevard depuis le bout du pan : 3,3 m de lui, à la même hauteur, servent de témoin
    const { paquet } = await charger('malesherbes'), [x0, y0, x1, y1] = fiche.pans[0], a = rue(x0, y0), b = rue(x1, y1), pan = [...a, ...b], l = long(pan);
    expect(l).toBeGreaterThan(3);
    const temoin = aire(paquet, atlas, [b[0], b[1], b[0], b[1] - 18.3], 0, 24.5) / 18.3;
    expect(temoin).toBeGreaterThan(10); expect(aire(paquet, atlas, pan, 0, 24.5) / l).toBeGreaterThan(0.8 * temoin);
  });
});
