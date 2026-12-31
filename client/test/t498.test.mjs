// T498 : la cour Carrée, lue dans son paquet : arcades vraiment creusées sur les quatre fronts, passages qu'on parcourt et que ferme une grille,
// vestibules ouverts, douze bancs au devant libre, et la vue lointaine de la cour Napoléon.
import { beforeAll, describe, expect, it } from 'vitest';
import { charger, preparer } from './lieu/index.mjs';
import { PLAFONDS } from './lieu/regles.mjs';
import { ZONES } from '../../shared/zones.ts';

const CX = 1398.26, CY = 45.3, A = 6.76 * Math.PI / 180, ca = Math.cos(A), sa = Math.sin(A);
const jeu = (u, v) => [CX + u * ca - v * sa, CY + u * sa + v * ca];
let L, K, T;
beforeAll(async () => {
  L = await charger('carree'); K = preparer(L.cat, L.paquet); T = [];
  for (const m of L.paquet.mailles.filter(m => m.nom !== 'porte')) {
    const p = m.att.position.a, S = i => { const x = p[3 * i] - CX, y = -p[3 * i + 2] - CY; return [x * ca + y * sa, y * ca - x * sa, p[3 * i + 1]]; };
    for (let i = 0; i < m.idx.length; i += 3) T.push([S(m.idx[i]), S(m.idx[i + 1]), S(m.idx[i + 2])]);
  }
}, 60_000);
/** Distance du centre de la cour à la première face touchée vers le front `f` (0 est, 1 nord, 2 ouest, 3 sud), à `s` m de son milieu et `z` m de haut. */
function fond(f, s, z) {
  const c = [1, 0, -1, 0][f], d = [0, 1, 0, -1][f]; let r = Infinity;
  for (const t of T) {
    const [a, b, e] = t.map(q => [q[1] * c - q[0] * d, q[2], q[0] * c + q[1] * d]), D = (b[0] - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (b[1] - a[1]); if (Math.abs(D) < 1e-9) continue;
    const u = ((s - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (z - a[1])) / D, v = ((b[0] - a[0]) * (z - a[1]) - (s - a[0]) * (b[1] - a[1])) / D, p = a[2] + u * (b[2] - a[2]) + v * (e[2] - a[2]);
    if (u >= 0 && v >= 0 && u + v <= 1 && p > 40 && p < r) r = p;
  }
  return r;
}
const atteint = (u, v) => K.g[K.G.c(...jeu(u, v))] === 2;

it.each([0, 1, 2, 3])('front %i : la fenêtre du rez est au fond d\'une arcade creusée, le pilastre devant le mur', f => {
  // travée centrée à 24,25 m, trumeau au droit du pilastre à 21,85 m
  for (const s of [-1, 1]) expect(fond(f, s * 24.3, 4) - fond(f, s * 21.85, 4), `côté ${s}`).toBeGreaterThan(0.5);
});
it('les quatre passages se parcourent ; au nord et au sud la grille arrête, à l\'est on sort vers la Colonnade (T823)', () => {
  for (const [u, v] of [[-70, 0], [63, 0], [66, 0], [0, 63], [0, -63]]) expect(atteint(u, v), `${u},${v}`).toBe(true);
  for (const [u, v] of [[0, 68], [0, -68]]) expect(atteint(u, v), `${u},${v}`).toBe(false);
});
it('douze bancs du relevé, chacun abordable du côté de la cour', () => {
  const bancs = L.paquet.sim.solides.filter(s => s.tag === 'zone-banc'); expect(bancs.length).toBe(12);
  for (const b of bancs) { const x = b.x - CX, y = b.y - CY, r = Math.hypot(x, y); expect(K.g[K.G.c(b.x - x / r * 1.6, b.y - y / r * 1.6)], `${b.x},${b.y}`).toBe(2); }
});
// étape 2 : les trois baies de chaque pavillon ouvrent sur un vestibule à colonnes
const FRONTS = ['est', 'nord', 'ouest', 'sud'], lieu = (f, s, r) => { const c = [1, 0, -1, 0][f], d = [0, 1, 0, -1][f]; return [r * c - s * d, r * d + s * c]; };
it.each([0, 1, 2, 3])('front %i : les baies latérales sont ouvertes, on y entre, les colonnes et la porte du fond arrêtent', f => {
  for (const s of [-1, 1]) {
    // l'œil passe la façade (59,35) et ne s'arrête qu'à la porte du fond (66,5) ; témoin : la pile, à côté
    expect(fond(f, s * 6.07, 3), `${FRONTS[f]} baie ${s}`).toBeGreaterThan(66); expect(fond(f, s * 4.3, 3), `${FRONTS[f]} pile ${s}`).toBeLessThan(60);
    expect(atteint(...lieu(f, s * 6.07, 64)), `${FRONTS[f]} vestibule ${s}`).toBe(true); expect(atteint(...lieu(f, s * 6.07, 67)), `${FRONTS[f]} fond ${s}`).toBe(false);
    for (const p of [61.7, 62.85, 64.65, 65.8]) expect(atteint(...lieu(f, s * 3.02, p)), `${FRONTS[f]} colonne ${s} ${p}`).toBe(false);
  }
});
it('la vue lointaine de la cour Napoléon tient dans les budgets : le lieu sous 53 000 triangles et 36 maillages, Colonnade de loin comprise', () => {
  const tri = L.paquet.mailles.reduce((n, m) => n + m.idx.length / 3, 0); expect(tri).toBeLessThanOrEqual(53_000); expect(tri + 3000).toBeLessThanOrEqual(PLAFONDS.triangles); expect(L.paquet.mailles.length).toBeLessThanOrEqual(36);
});
// B883 (T580) : ce que `carree` montre de `louvre` fermé doit être ce qu'on verra ouvert. Découpée de la v4, la vue changeait le pavé du passage, le dessin de la pyramide et l'ombre de l'arcade.
describe('B883 : la vue lointaine de `louvre`, comme ouverte', () => {
  const g = ZONES.find(z => z.nom === 'carree'), porte = (d, l) => [g.x + g.nx * d - g.ny * l, g.y + g.ny * d + g.nx * l];
  let louvre; const ici = n => L.paquet.mailles.find(m => m.nom === n), la = n => louvre.mailles.find(m => m.nom === n);
  beforeAll(async () => { louvre = (await charger('louvre')).paquet; }, 60_000);
  /** Triangles d'une maille, chacun nommé par ses trois sommets au décimètre. */
  const cles = m => Array.from({ length: m.idx.length / 3 }, (_, t) => [0, 1, 2].map(k => { const i = m.idx[3 * t + k] * 3; return [0, 1, 2].map(a => m.att.position.a[i + a].toFixed(1)).join(','); }).join(' '));
  const hauteur = (m, x, y) => {
    const p = m.att.position.a; let z = null;
    for (let t = 0; t < m.idx.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map(k => { const i = m.idx[t + k] * 3; return [p[i], -p[i + 2], p[i + 1]]; }), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) continue;
      const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) z = Math.max(z ?? -Infinity, u * a[2] + v * b[2] + (1 - u - v) * c[2]);
    }
    return z;
  };
  it('le dallage clair avance d\'autant dans le passage, assez bas pour y marcher', () => {
    // son bord, à 2,5 ou 2,65 m de la porte selon le côté, est coupé droit à 2,55 : 10 cm d'écart admis là
    const faux = []; let bande = 0;
    for (let d = -12; d < 6; d += 0.31) if (Math.abs(d - 2.55) > 0.12) for (const l of [-2.2, -1, 0.1, 1.2, 2.2]) {
      const [x, y] = porte(d, l), ouvert = hauteur(la('louvre-sol'), x, y) > 0, z = hauteur(ici('repli-sol'), x, y); if (ouvert && d > -3) bande++;
      if (ouvert !== (z !== null)) faux.push(`d ${d.toFixed(2)} l ${l}`);
      else if (z !== null && (d > -2.6 ? Math.abs(z - 0.02) > 0.006 : z < 0.015)) faux.push(`d ${d.toFixed(2)} l ${l} : ${z.toFixed(3)} m`);
    }
    expect(bande).toBeGreaterThan(60); expect(faux).toEqual([]);
  });
  it.each(['verre', 'chassis', 'ossature', 'eau'])('la pyramide a tout son %s', n => { expect(cles(ici('repli-' + n)).sort()).toEqual(cles(la('louvre-' + n)).sort()); });
  it('chaque pan de mur garde la matière qu\'il a ouvert (sinon l\'ombre de l\'arcade blanchit)', () => {
    const teinte = (P, m) => P.mats.find(q => q.nom === m.mat)?.coul?.join(' '), vrai = new Map(), faux = []; let vus = 0;
    for (const m of louvre.mailles) if (/^louvre-mur-/.test(m.nom)) for (const c of cles(m)) vrai.set(c, (vrai.get(c) ?? new Set()).add(teinte(louvre, m)));
    for (const m of L.paquet.mailles) if (/^repli-palais/.test(m.nom)) for (const c of cles(m)) { const v = vrai.get(c); if (!v) continue; vus++; if (!v.has(teinte(L.paquet, m))) faux.push(m.nom + ' ' + c); }
    // 432 depuis carree v6 : la vue est retirée de louvre v11, dont les pans cachés sont ôtés
    expect(vus).toBeGreaterThan(400); expect(faux).toEqual([]);
  });
});
