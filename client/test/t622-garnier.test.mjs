// T622 : le tour du palais Garnier, lu dans la fiche et le paquet : commerces à leur place et en creux, sous leur nom de jeu ; bouche à entourage
// Guimard, monument et colonnes rostrales ; ordonnance de la place. Chaque essai échoue sur la v2 (ni commerces, ni ordonnance, ni ces solides).
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { cite, marqueDe } from './lieu/marques.mjs';

const lire = c => fs.readFileSync(new URL('../../' + c, import.meta.url), 'utf8');
const FICHE = JSON.parse(lire('tools/lieux/garnier/fiche.json')).paquet, F = FICHE.style, [RX, RY, RC] = F.repere, CAP = (RC - 90) * Math.PI / 180;
const jeu = ([x, y]) => [RX + x * Math.cos(CAP) - y * Math.sin(CAP), RY + x * Math.sin(CAP) + y * Math.cos(CAP)];
const RANGEES = JSON.parse(lire('tools/lieux/garnier/rangees.json')).rangees, DETAILS = lire('docs/details-garnier.md');
// mesuré sur la v2 (docs/lieux/garnier.md) ; la part de T622, donnée par son brief
// T1291 : la saleté des façades pèse 37 540 octets (v11 à v12), comptés à part de T622
const SALETE = 37540, V2 = { octets: 1414448, triangles: 42365 }, PART = { octets: 330000, triangles: 7500 };
let P, S = [];
beforeAll(async () => {
  P = (await charger('garnier')).paquet;
  // sommets des devantures dans le repère du jeu : [x, y, hauteur]
  for (const m of P.mailles.filter(m => /^garnier-boutiques-(soleil|ombre|relief)$/.test(m.nom))) { const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) S.push([p[i], -p[i + 2], p[i + 1]]); }
});
/** Le front relevé le plus proche qui porte le point `c` : tangente, normale vers la rue, écart. */
function front(c) {
  let r = { d: 1e9 };
  for (const [x0, y0, x1, y1, nx, ny] of RANGEES) {
    const L = Math.hypot(x1 - x0, y1 - y0), t = [(x1 - x0) / L, (y1 - y0) / L], s = (c[0] - x0) * t[0] + (c[1] - y0) * t[1], d = Math.abs((c[0] - x0) * nx + (c[1] - y0) * ny);
    if (s > 0 && s < L && d < r.d) r = { t, n: [nx, ny], d };
  }
  return r;
}
const dansBoite = (b, x, y) => b[0] < x && x < b[2] && b[1] < y && y < b[3];

describe('T622 : le tour du palais Garnier', () => {
  it('chaque commerce de la fiche est sur un front relevé et a sa vitrine en creux d\'au moins 0,3 m', () => {
    expect(F.commerces.length).toBeGreaterThanOrEqual(20);
    for (const [c, L, cle] of F.commerces) {
      const C = jeu(c), f = front(C); expect(f.d, `${cle} : écart à son mur`).toBeLessThan(2);
      const creux = S.filter(v => Math.abs((v[0] - C[0]) * f.t[0] + (v[1] - C[1]) * f.t[1]) < L / 2 && v[2] > 0.2 && v[2] < 3.2).map(v => -((v[0] - C[0]) * f.n[0] + (v[1] - C[1]) * f.n[1])).filter(d => d >= 0.3 && d <= 1.45);
      expect(creux.length, `${cle} : sommets en creux`).toBeGreaterThanOrEqual(4);
    }
  });
  it('deux voisines ne sont jamais la même boutique (le café de la place, en deux devantures, mis à part)', () => {
    const B = F.commerces.map(([c, L, cle]) => ({ C: jeu(c), L, cle }));
    for (const a of B) for (const b of B) if (a !== b && a.cle === b.cle && a.cle !== 'entente') expect(Math.hypot(a.C[0] - b.C[0], a.C[1] - b.C[1]), a.cle).toBeGreaterThan((a.L + b.L) / 2 + 1.5);
    expect(B.filter(b => b.cle === 'entente').length).toBe(2);
  });
  it('aucune marque du tableau des commerces sous son vrai nom, ni dans les enseignes ni dans la fiche', () => {
    // T624 : sans commerces dans la fiche (v2), l'essai passait à tort : il ne lisait que le fichier des enseignes
    expect(F.commerces.length).toBeGreaterThanOrEqual(20);
    const lignes = DETAILS.slice(DETAILS.indexOf('## Commerces du tour')).split('\n').filter(l => l.startsWith('|')).slice(2);
    // T722 : un petit indépendant garde son vrai nom ; seules les marques de la table unique sont cherchées
    const reels = lignes.flatMap(l => l.split('|')[3].split(/[,;]/)).map(s => s.replace(/\(.*?\)/g, '').trim()).filter(s => marqueDe(s));
    expect(reels.length).toBeGreaterThanOrEqual(12);
    const texte = lire('tools/lieux/commun/boutiques_garnier.py') + JSON.stringify(F.commerces);
    for (const n of reels) expect(cite(texte, n), n).toBe(false);
  });
  it('la bouche du métro relevée comme édicule Guimard a ses deux candélabres en tige, à 1,9 m l\'un de l\'autre', () => {
    const [, x, y] = DETAILS.match(/édicule Guimard \((\d+) ; (\d+)\)/).map(Number);
    const T = P.sim.solides.filter(s => s.tag === 'zone-potelet' && s.z === 3.7 && Math.hypot(s.x - x, s.y - y) < 9);
    expect(T.length).toBe(2); expect(Math.hypot(T[0].x - T[1].x, T[0].y - T[1].y)).toBeCloseTo(1.9, 1);
  });
  it('le monument à Garnier et deux colonnes rostrales ont leur solide, côté rue Scribe', () => {
    const B = P.sim.solides.filter(s => s.tag === 'zone-borne'), M = B.filter(s => s.z === 2.95), R = B.filter(s => s.z === 7.5);
    expect(M.length).toBe(1); expect(R.length).toBe(2);
    for (const r of R) expect(Math.hypot(r.x - M[0].x, r.y - M[0].y)).toBeLessThan(30);
    // la rue Scribe borde le palais à l'ouest : le monument est du côté des x faibles de l'emprise (316 à 451)
    expect(M[0].x).toBeLessThan(360);
  });
  it('place de l\'Opéra et rue Halévy : toutes les maisons des fronts ordonnés ont le même dessin', () => {
    const O = F.ordonnance, R = RANGEES.filter(r => O.boites.some(b => dansBoite(b, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2)) && r[7].length);
    expect(R.length).toBeGreaterThanOrEqual(5);
    for (const r of R) for (const m of r[7]) expect(m[3], `front (${r[0]} ; ${r[1]})`).toBe(O.dessin);
  });
  // T924 : la vue lointaine et la barrière de `capucines` sont la part du raccord, pas celle de T622 ; le plafond du lieu entier est gardé par `budget-triangles`
  it('reste dans sa part du budget : octets et triangles ajoutés à la v2', () => {
    const octets = fs.statSync(new URL(`../public/zones/garnier-v${FICHE.version}.txt`, import.meta.url)).size, triangles = P.mailles.filter(m => !/^(loin|porte)-capucines/.test(m.nom)).reduce((s, m) => s + m.idx.length / 3, 0);
    expect(FICHE.version).toBeGreaterThanOrEqual(3);
    expect(octets - V2.octets - SALETE).toBeLessThanOrEqual(PART.octets); expect(triangles - V2.triangles).toBeLessThanOrEqual(PART.triangles);
  });
});
