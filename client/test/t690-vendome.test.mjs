// T690 : seconde passe des façades de la place Vendôme, lue dans son paquet. Les murs tournés vers le soleil ne sont plus à l'ombre de leur propre
// immeuble (dents de scie du pan coupé nord-est, grand côté est éteint) ; les commerces ont une niche en volume derrière leur vitrage, jamais la
// même d'une arcade à sa voisine ; le dessus des stores est assez raide pour recevoir le renvoi chaud à l'ombre ; le bronze de la colonne est terne.
import { beforeAll, expect, it } from 'vitest';
import fs from 'node:fs';
import { charger } from './lieu/index.mjs';

const ST = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/vendome/fiche.json', import.meta.url), 'utf8')).paquet.style, O = ST.ordonnance;
const [CX, CY, CAP] = ST.repere, A = (CAP - 90) * Math.PI / 180, ca = Math.cos(A), sa = Math.sin(A);
const lieu = (x, y) => [(x - CX) * ca + (y - CY) * sa, (y - CY) * ca - (x - CX) * sa];
const TRAVEES = { L: 27, C: 5, D: 9 }, NORD_EST = 7, EST = 8, CREUX = 0.4, PROF = 0.5;
// abscisse le long du front et écart au nu du mur (positif vers la place) d'un point du lieu
const sur = (k, x, y) => { const [x0, y0, x1, y1] = O.fronts[k], l = Math.hypot(x1 - x0, y1 - y0), t = [(x1 - x0) / l, (y1 - y0) / l]; return [(x - x0) * t[0] + (y - y0) * t[1], (x - x0) * t[1] - (y - y0) * t[0], l]; };
let L, M;
beforeAll(async () => { L = await charger('vendome'); M = Object.fromEntries(L.paquet.mailles.map(m => [m.nom, m])); }, 60_000);

// aire des triangles d'un maillage posés sur le front `k`, sous la corniche
const aire = (m, k) => {
  const p = m.att.position.a, I = m.idx; let s = 0;
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [I[i], I[i + 1], I[i + 2]].map(j => [p[j * 3], p[j * 3 + 1], p[j * 3 + 2]]), g = [0, 1, 2].map(n => (a[n] + b[n] + c[n]) / 3), [u, e, l] = sur(k, ...lieu(g[0], -g[2]));
    if (u < 0 || u > l || Math.abs(e) > 1.6 || g[1] > 19) continue;
    const U = [0, 1, 2].map(n => b[n] - a[n]), V = [0, 1, 2].map(n => c[n] - a[n]); s += Math.hypot(U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]) / 2;
  }
  return s;
};

it('le pan coupé nord-est et le grand côté est, face au soleil, ne sont plus à l\'ombre de leur propre immeuble', () => {
  for (const k of [NORD_EST, EST]) {
    const soleil = aire(M['vendome-murs'], k), ombre = aire(M['vendome-murs-ombre'], k);
    expect(soleil, `mur au soleil du front ${k}`).toBeGreaterThan(200);
    // v4 : 12 % de l'aire du pan coupé à l'ombre portée (mesuré par cet essai), le grand côté est éteint sur 77 % de sa longueur (sonde du constructeur)
    expect(ombre / (soleil + ombre), `part du front ${k} à l'ombre portée`).toBeLessThan(0.02);
  }
});

// sommets du relief dans la niche d'une arcade : derrière le vitrage, à hauteur de vitrine ; rendus par front et par arcade
const niches = () => {
  const p = M['vendome-pierre'].att.position.a, N = new Map();
  for (let i = 0; i < p.length; i += 3) {
    if (p[i + 1] < 0.45 || p[i + 1] > 3.4) continue;
    const [x, y] = lieu(p[i], -p[i + 2]);
    for (let k = 0; k < O.fronts.length; k++) {
      const [u, e, l] = sur(k, x, y), pas = l / TRAVEES[O.fronts[k][4]];
      if (u < 0 || u > l || e > -(CREUX + 0.05) + 1.35 || e < -(CREUX + PROF + 0.02)) continue;
      // un avant-corps avance de 1,3 m au plus : la niche se compte depuis son propre vitrage, on ne garde que ce qui est derrière un vitrage possible
      const cle = k + ':' + Math.floor(u / pas); if (!N.has(cle)) N.set(cle, []);
      N.get(cle).push([Math.round((u % pas) * 50), Math.round(p[i + 1] * 50)].join(','));
    }
  }
  return N;
};

it('les commerces de la place ont une niche en volume, et deux arcades voisines n\'ont jamais le même étalage', () => {
  const N = niches(), pleines = [...N].filter(([, v]) => v.length >= 40);
  // v4 : aucune (les vitrines étaient peintes à plat) ; 37 arcades de commerce au relevé, dont celles des rues, hors de ces fronts
  expect(pleines.length, 'arcades à niche sur les dix fronts').toBeGreaterThanOrEqual(20);
  let paires = 0;
  for (const [cle, v] of pleines) {
    const [k, i] = cle.split(':').map(Number), w = N.get(k + ':' + (i + 1)); if (!w || w.length < 40) continue;
    paires++; expect([...v].sort().join(' '), `arcades ${i} et ${i + 1} du front ${k}`).not.toBe([...w].sort().join(' '));
  }
  expect(paires, 'paires d\'arcades voisines à niche (rang P)').toBeGreaterThanOrEqual(5);
});

it('le dessus des stores est raide (il reçoit le renvoi) et chaud à l\'ombre', () => {
  const m = M['vendome-pierre'], p = m.att.position.a, n = m.att.normal.a, c = m.att.color.a, q = c.length / (p.length / 3), parFront = new Map(); let plats = 0;
  for (let i = 0; i < p.length; i += 3) {
    const j = i / 3, clair = c[j * q] > 0.25 && c[j * q + 1] > 0.2;
    if (p[i + 1] < 3.2 || p[i + 1] > 5.0 || !clair) continue;
    const [x, y] = lieu(p[i], -p[i + 2]);
    for (let k = 0; k < O.fronts.length; k++) {
      const [u, e, l] = sur(k, x, y); if (u < 0 || u > l || e < -0.2 || e > 2.2) continue;
      if (n[i + 1] > 0.76 && n[i + 1] < 0.9) plats++;
      if (n[i + 1] > 0.68 && n[i + 1] <= 0.76) { if (!parFront.has(k)) parFront.set(k, []); parFront.get(k).push(c[j * q] / c[j * q + 2]); }
    }
  }
  expect(plats, 'dessus de store à la pente de T659 (lu comme un sol, sans renvoi)').toBe(0);
  // fronts 0 à 4 : dos au soleil (hôtel au front 3) ; le rouge sur le bleu du blanc cassé au soleil est 1,37
  const ombre = [0, 1, 2, 3, 4].flatMap(k => parFront.get(k) ?? []);
  expect(ombre.length, 'sommets de dessus de store à l\'ombre').toBeGreaterThanOrEqual(28);
  expect(Math.min(...ombre), 'rouge sur bleu du dessus d\'un store à l\'ombre').toBeGreaterThan(2.0);
});

it('le bronze de la colonne est un gris-vert terne', () => {
  const m = M.colonne, c = m.att.color.a, q = c.length / (m.att.position.a.length / 3); let s = 0, nb = 0;
  for (let i = 0; i < c.length; i += q) { const mx = Math.max(c[i], c[i + 1], c[i + 2]), mn = Math.min(c[i], c[i + 1], c[i + 2]); if (mx > 0.03) { s += (mx - mn) / mx; nb++; } }
  // v4 : 0,6 (émeraude) ; la teinte de T690 donne 0,32 par le calcul, en linéaire
  expect(nb).toBeGreaterThan(1000); expect(s / nb, 'saturation moyenne du bronze').toBeLessThan(0.45);
});
