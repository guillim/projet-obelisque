// T715 : ce que la relecture de `vignon` demandait, lu dans les paquets livrés et dans la liste des commerces.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const COMMUN = new URL('../../tools/lieux/commun/', import.meta.url), lire = f => fs.readFileSync(new URL(f, COMMUN), 'utf8');
const LISTE = lire('boutiques_vignon.py').split('\n').filter(l => /^ {4}\('/.test(l)).join('\n');
// B1094 : les lignes qu'un numéro reprend ou ajoute (`LIGNES` de `numeros/*.py`), lues après la liste : la dernière l'emporte, comme au paquet
const NUMEROS = fs.readdirSync(new URL('numeros/', COMMUN)).filter(f => f.endsWith('.py')).map(f => lire(`numeros/${f}`)).filter(s => /^LIEU = 'vignon'/m.test(s)).flatMap(s => s.split('\n').filter(l => /^ {4}'\w+': \('/.test(l))).join('\n');
const { paquet } = await charger('vignon');
/** Triangles [[x, y, z] × 3] des maillages dont le nom commence ainsi. */
const triangles = (p, debut) => p.mailles.filter(m => m.nom.startsWith(debut)).flatMap(m => { const P = m.att.position.a, r = []; for (let k = 0; k < m.idx.length; k += 3) r.push([0, 1, 2].map(j => { const i = 3 * m.idx[k + j]; return [P[i], -P[i + 2], P[i + 1]]; })); return r; });
const lum = c => { const [r, g, b] = c.map(v => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [u, v] = [lum(a), lum(b)].sort((x, y) => y - x); return (u + 0.05) / (v + 0.05); };

describe('vignon après relecture (T715)', () => {
  it('une enseigne se lit : lettres et fond à 2,5 de contraste au moins, quand la liste donne les deux couleurs', () => {
    const T = Object.fromEntries([...`${LISTE}\n${NUMEROS}`.matchAll(/'(\w+)', (?:'[^']+'|"[^"]+"), '\w[\w-]*', '\w', '\w', dict\(([^\n]*?)\)\)/g)].map(m => [m[1], m[2]])), TEINTES = { BLANC: [240, 238, 232], ECRU: [228, 220, 200], ROUGE: [178, 40, 36], OR: [214, 180, 100], N_: [24, 24, 26] }, couleur = (s, k) => { const n = s.match(new RegExp(`(?:^|\\W)${k}=(\\w+)`)); if (n && TEINTES[n[1]]) return TEINTES[n[1]]; const m = s.match(new RegExp(`(?:^|\\W)${k}=\\((\\d+), (\\d+), (\\d+)`)); return m && m.slice(1).map(Number); };
    const lus = Object.entries(T).map(([n, s]) => [n, couleur(s, 'f') ?? couleur(s, 'st') ?? couleur(s, 'c'), couleur(s, 'l')]).filter(q => q[1] && q[2]);
    expect(lus.length).toBeGreaterThan(30); expect([...NUMEROS.matchAll(/^ {4}'(\w+)'/gm)].map(m => m[1])).toContain('dramaturge'); expect(lus.map(q => q[0])).toEqual(expect.arrayContaining(['titi', 'assiette', 'riz']));
    expect(lus.filter(q => contraste(q[1], q[2]) < 2.5).map(q => [q[0], +contraste(q[1], q[2]).toFixed(2)])).toEqual([]);
  });
  it('quatre hôtels ont leur marquise ou leur auvent : un toit en pente d\'un mètre au moins, au-dessus de la porte', () => {
    const T = triangles(paquet, 'vignon-mobilier').filter(t => { const z = t.map(q => q[2]); return Math.min(...z) > 3.4 && Math.max(...z) < 4.3 && Math.max(...z) - Math.min(...z) > 0.25; });
    const la = (x, y) => T.filter(t => t.every(q => Math.hypot(q[0] - x, q[1] - y) < 3.2) && Math.max(...t.flatMap((a, i) => t.slice(i + 1).map(b => Math.hypot(a[0] - b[0], a[1] - b[1])))) > 1.2).length;
    for (const [nom, x, y] of [['Vignes', 40.6, 789.6], ['Céruléen', 26.4, 838.6], ['Équerre', 134, 677], ['Sylvestre', 99.8, 796]]) expect(la(x, y), nom).toBeGreaterThan(3);
    expect(la(45, 800), 'témoin : la chaussée').toBe(0);
  });
  it('la mosaïque du Rucher est au sol, sur le trottoir', () => {
    const T = triangles(paquet, 'vignon-boutiques').filter(t => t.every(q => q[2] > 0.1 && q[2] < 0.14) && Math.max(...t.map(q => q[0])) - Math.min(...t.map(q => q[0])) > 0.8);
    expect(T).toHaveLength(2); for (const q of T.flat()) expect(Math.hypot(q[0] - 53.5, q[1] - 780)).toBeLessThan(6);
  });
  it('les corbeilles des trottoirs sont à moins de 80 cm d\'une bordure', async () => {
    const C = paquet.sim.solides.filter(s => s.tag === 'zone-corbeille'), T = paquet.sim.trottoirs; expect(C.length).toBeGreaterThan(20);
    const bord = c => Math.min(...T.flatMap(t => { const p = t.pts ?? t; return p.map((a, i) => { const b = p[(i + 1) % p.length], [ax, ay, bx, by] = [a[0] ?? a.x, a[1] ?? a.y, b[0] ?? b.x, b[1] ?? b.y], l = (bx - ax) ** 2 + (by - ay) ** 2, k = l ? Math.max(0, Math.min(1, ((c.x - ax) * (bx - ax) + (c.y - ay) * (by - ay)) / l)) : 0; return Math.hypot(c.x - ax - k * (bx - ax), c.y - ay - k * (by - ay)); }); }));
    expect(C.map(c => [c.x, c.y, +bord(c).toFixed(2)]).filter(q => !(q[2] < 0.8))).toEqual([]);
  });
  it('porte fermée, la rue de Sèze a ses balcons filants : la place et vignon les mettent à la même hauteur', async () => {
    const { paquet: place } = await charger('madeleine'), hauteurs = (p, noms) => new Set(noms.flatMap(n => triangles(p, n)).filter(t => { const z = t.map(q => q[2]), h = Math.max(...z) - Math.min(...z), x = t.map(q => q[0]); return h > 0.8 && h < 1.1 && t.every(q => q[1] > 671.4 && q[1] < 672.4 && q[0] > 48 && q[0] < 73.6) && Math.max(...x) - Math.min(...x) > 3; }).map(t => Math.round(Math.min(...t.map(q => q[2])))));
    const la = hauteurs(place, ['madeleine-murs']), ici = hauteurs(paquet, ['vignon-murs']); expect(la.size).toBeGreaterThan(1); expect([...la].sort()).toEqual([...ici].sort());
  });
  it('à la bouche de la rue des Mathurins, le sol va jusqu\'à celui de `tronchet` (x 13,5) : pas de fente bleue au pied des façades', () => {
    const [sol] = paquet.mailles.filter(m => m.nom === 'vignon-sol'), garde = triangles(paquet, 'vignon-sol').slice(0, sol.idx.length / 3 - sol.coupes.reduce((n, c) => n + c[1], 0));
    const T = garde.filter(t => t.every(q => q[2] < 0.4 && q[0] > 5 && q[0] < 90 && q[1] > 900));
    const pose = (x, y) => T.some(([a, b, c]) => { const d = (p, q) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]), u = [d(a, b), d(b, c), d(c, a)]; return u.every(v => v > -1e-3) || u.every(v => v < 1e-3); });
    const vides = []; for (const x of [13.6, 13.9, 14.2]) for (const y of [925, 930, 935, 940, 945, 958.5, 959.5]) if (!pose(x, y)) vides.push([x, y]);
    expect(vides).toEqual([]); expect(pose(12, 935), 'témoin : ce sol-là est à tronchet').toBe(false);
  });
});
