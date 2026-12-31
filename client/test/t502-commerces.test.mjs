// T502, étape 2 : ce qui se loge sous les arcades de Rivoli, lu dans les paquets et dans la table du constructeur ; sans la galerie (paquets v1), les trois premiers essais échouent.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GATES } from '../../shared/world.ts';
import { charger, preparer } from './lieu/index.mjs';
import { cite, fauteLigne, MARQUE } from './lieu/marques.mjs';

const lire = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const A = -0.302 * Math.PI / 180, SRC = lire('tools/lieux/commun/galerie_rivoli.py'), TABLE = lire('docs/details-rivoli-commerces.md');
const lieu = (x, y) => { x -= 584.2; y -= 187.89; return [x * Math.cos(A) + y * Math.sin(A), y * Math.cos(A) - x * Math.sin(A)]; };
const jeu = (u, n) => [584.2 + u * Math.cos(A) - n * Math.sin(A), 187.89 + u * Math.sin(A) + n * Math.cos(A)];
/** Travées du front : les îlots du constructeur et leurs clefs. */
const ILOTS = { rivoli: [[-419.8, -357.6], [-347.8, -279.4], [-267.3, -180.1], [-157.5, -9.6]], rohan: [[0.4, 56.6], [66.5, 156.4], [168.0, 202.9], [245.4, 350.1], [372.3, 471.8]] };
const RANGS = [...SRC.matchAll(/\('(rivoli|rohan)', (\d)\): '([^']+)'/g)].map(([, nom, i, s]) => ({ nom, i: +i, cles: s.split(' ').map(q => q.split('.')) }));
const travees = nom => RANGS.filter(r => r.nom === nom).flatMap(({ i, cles }) => { const [a, b] = ILOTS[nom][i], w = (b - a - 1.1) / cles.length; return cles.map((c, k) => ({ cle: c[0], bache: c[1], u: a + 0.55 + (k + 0.5) * w, w })); });
/** Angles où la galerie tourne (Castiglione, place des Pyramides) : les deux dernières ou premières travées n'ont pas de fond. */
const ANGLES = { rivoli: [-182.4, -155.2, -151.6], rohan: [196.7, 200.5, 247.7, 251.3] };
/** Triangles d'un maillage : centre (u, n, z) dans le repère de la rue. */
function centres(paquet, nom) {
  const m = paquet.mailles.find(q => q.nom === nom), p = m.att.position.a, r = [];
  for (let i = 0; i < m.idx.length; i += 3) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const v = m.idx[i + k] * 3; x += p[v] / 3; y -= p[v + 2] / 3; z += p[v + 1] / 3; } r.push([...lieu(x, y), z]); }
  return r;
}

describe.each(['rivoli', 'rohan'])('%s', nom => {
  it('autant de clefs que d’arcades, au pas de 3,6 m', () => { for (const t of travees(nom)) expect(Math.abs(t.w - 3.6), t.cle).toBeLessThan(0.16); });
  it('chaque travée a sa devanture ou sa porte, au fond de la galerie', async () => {
    const { paquet } = await charger(nom), C = centres(paquet, nom + '-boutiques-ombre');
    for (const t of travees(nom)) if (!ANGLES[nom].some(u => Math.abs(u - t.u) < 0.5)) expect(C.filter(([u, n, z]) => Math.abs(u - t.u) < t.w / 2 && n > 4.2 && n < 6.2 && z < 3.5).length, `${t.cle} à u = ${t.u.toFixed(1)}`).toBeGreaterThan(1);
  });
  it('une bâche ferme le haut des arcades qui en portent une, et d’elles seules', async () => {
    const { paquet } = await charger(nom), C = centres(paquet, nom + '-boutiques-ombre'), T = travees(nom); expect(T.filter(t => t.bache).length).toBeGreaterThan(12);
    for (const t of T) expect(C.filter(([u, n, z]) => Math.abs(u - t.u) < 1.3 && n > 0.6 && n < 0.8 && z > 3).length > 8, `${t.cle} à u = ${t.u.toFixed(1)}`).toBe(!!t.bache);
  });
});

it('noms : chacun dans le tableau du relevé, selon la règle de T722 ; le vrai nom d’une marque n’est nulle part dans le code', () => {
  const nu = s => s.normalize('NFD').replace(/[^A-Za-z0-9]/g, '').toLowerCase(), L = TABLE.split('\n').filter(l => /^\| \d/.test(l)).map(l => l.split('|').map(c => c.trim())), vus = L.map(c => nu(c[4].replace(MARQUE, '')));
  const noms = [...SRC.matchAll(/^ {4}.*$/gm)].flatMap(([l]) => [...l.matchAll(/'[a-z0-9]+': \(E\((?:'([^']+)'|"([^"]+)")/g)].map(m => nu(m[1] ?? m[2]))); expect(noms.length).toBeGreaterThan(50);
  for (const n of noms) expect(vus, n).toContain(n);
  for (const c of L) if (/[A-Z]/.test(c[3]) && c[3] !== '—') { expect(fauteLigne(c[3], c[4]), `${c[3]} et ${c[4]}`).toBeNull(); if (c[3].length > 6 && !/ \(réel\)$/.test(c[4])) expect(cite(SRC, c[3]), c[3]).toBe(false); }
});

it('l’avenue plonge pour de vrai : le sol est percé, la rampe descend sous le niveau de la rue, et on n’y entre pas', async () => {
  const { cat, paquet } = await charger('rohan'), k = preparer(cat, paquet), m = paquet.mailles.find(q => q.nom === 'rohan-sol'), p = m.att.position.a;
  const couvert = (X, Y) => { for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map(j => { const v = m.idx[i + j] * 3; return [p[v], -p[v + 2]]; }), s = (q, r) => (r[0] - q[0]) * (Y - q[1]) - (r[1] - q[1]) * (X - q[0]), d = [s(a, b), s(b, c), s(c, a)]; if (d.every(v => v > 1e-4) || d.every(v => v < -1e-4)) return true; } return false; };
  expect(couvert(...jeu(224.3, -32.3))).toBe(false); expect(couvert(...jeu(224.3, -20.3))).toBe(true);
  expect(centres(paquet, 'rohan-pierre').filter(([u, n, z]) => u > 216 && u < 233 && n < -25 && z < -1.5).length).toBeGreaterThan(4); expect(k.g[k.G.c(...jeu(224.3, -32.3))]).not.toBe(2);
});

it('la fiche dit la porte où elle est', async () => { const { cat } = await charger('rivoli'), g = GATES[3]; expect([cat.x, cat.y]).toEqual([g.x ?? g[0], g.y ?? g[1]]); });
