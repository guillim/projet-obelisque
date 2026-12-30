// T826, le square Jean-XXIII de `notredame` : la fontaine de la Vierge dressée et close, sa pelouse ceinte, des allées de stabilisé, des bancs sous les tilleuls, et plus un banc au milieu du parvis.
import { describe, expect, it } from 'vitest';
import { charger, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('notredame'), k = preparer(cat, paquet);
const etat = (x, y) => k.g[k.G.c(x, y)], F = [2624, -326.5];
/** Contour extérieur de la margelle au relevé, et les quatre côtés de la pelouse. */
const MARGELLE = [[2620, -329], [2619, -324], [2624, -321], [2629, -323], [2629, -329], [2624, -332]], PELOUSE = [2611.5, -334.5, 2636, -317.8];
const tri = m => { const p = m.att.position.a ?? m.att.position, i = m.idx?.a ?? m.idx ?? Array.from({ length: p.length / 3 }, (_, n) => n), T = []; for (let n = 0; n < i.length; n += 3) T.push([0, 1, 2].map(q => [p[i[n + q] * 3], -p[i[n + q] * 3 + 2], p[i[n + q] * 3 + 1]])); return T; };
const pose = paquet.mailles.filter(m => !m.modele), pierre = pose.filter(m => m.mat === 'vcFlat').flatMap(tri);
/** Demi-largeur de la pierre autour de l'axe de la fontaine, entre deux hauteurs. */
const large = (z0, z1) => Math.max(0, ...pierre.flat().filter(([x, y, z]) => z >= z0 && z <= z1 && Math.hypot(x - F[0], y - F[1]) < 5).map(([x, y]) => Math.hypot(x - F[0], y - F[1])));
const boites = tag => paquet.sim.solides.filter(s => s.tag === tag);
const dans = (s, x, y) => { const c = s.ca ?? 1, d = s.sa ?? 0, a = x - s.x, b = y - s.y; return Math.abs(a * c + b * d) <= s.hw + 1e-6 && Math.abs(b * c - a * d) <= s.hh + 1e-6; };

describe('notredame, le square Jean-XXIII', () => {
  it('la fontaine : piédestal, colonnettes, flèche, de plus en plus minces, autour de 13 m', () => {
    const haut = Math.max(...pierre.flat().filter(([x, y]) => Math.hypot(x - F[0], y - F[1]) < 2).map(p => p[2]));
    expect(haut).toBeGreaterThan(12); expect(haut).toBeLessThan(14.5);
    const [pied, fut, fleche] = [large(1.3, 4.4), large(5.7, 8.4), large(11.6, 13.5)];
    expect(pied).toBeGreaterThan(1.5); expect(fut).toBeLessThan(pied); expect(fut).toBeGreaterThan(0.9); expect(fleche).toBeLessThan(0.6); expect(fleche).toBeGreaterThan(0.1);
  });
  it('deux plans d’eau étagés sous leur margelle, aucun au ras du sol', () => {
    const z = pose.filter(m => m.mat === 'z-eau').flatMap(tri).flat().map(p => Math.round(p[2] * 100) / 100), n = [...new Set(z)].sort((a, b) => a - b);
    expect(n.length).toBe(2); expect(n[0]).toBeGreaterThan(0.25); expect(n[1]).toBeGreaterThan(n[0] + 0.3); expect(large(n[1], n[1] + 0.2)).toBeGreaterThan(2.5);
  });
  it('la margelle est pleine sur tout son tour, sans compter sur la clôture', () => {
    const B = boites('zone-bassin'); let n = 0;
    MARGELLE.forEach((a, i) => { const b = MARGELLE[(i + 1) % 6]; for (let t = 0; t < 1; t += 0.05) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, l = Math.hypot(x - F[0], y - F[1]), q = [x + (F[0] - x) / l * 0.35, y + (F[1] - y) / l * 0.35]; n++; expect(B.some(s => dans(s, ...q)), `margelle ${q}`).toBe(true); } });
    expect(n).toBe(120);
  });
  it('la pelouse est close, l’allée en fait le tour', () => {
    const [x0, y0, x1, y1] = PELOUSE, tour = [];
    for (let x = x0; x <= x1; x += 0.5) tour.push([x, y0 - 1.2], [x, y1 + 1.2]);
    for (let y = y0; y <= y1; y += 0.5) tour.push([x0 - 1.2, y], [x1 + 1.2, y]);
    for (const [x, y] of tour) expect(etat(x, y), `allée ${x} ${y}`).toBe(2);
    for (let x = x0 + 0.5; x < x1; x += 0.5) for (let y = y0 + 0.5; y < y1; y += 0.5) {
      // les coins de la pelouse sont coupés
      if (Math.min(x - x0, x1 - x) + Math.min(y - y0, y1 - y) > 2.6) expect(etat(x, y), `pelouse ${x} ${y}`).not.toBe(2);
    }
    // les passants l'évitent aussi, dans le repère du jeu
    expect(paquet.vie.pelouses.some(p => Math.min(...p.map(q => q[0])) > x0 - 0.5 && Math.max(...p.map(q => q[1])) < y1 + 0.5)).toBe(true);
  });
  it('la porte du nord et la promenade du sud mènent au square', () => {
    for (let y = -298; y > -308; y -= 0.5) expect(etat(2593, y), `porte ${y}`).toBe(2);
    for (let y = -312; y > -392; y -= 0.5) expect(etat(2602, y), `allée ouest ${y}`).toBe(2);
  });
  it('les bancs du square sont sous les tilleuls, le parvis n’a que les cinq du relevé (B1386)', () => {
    const B = paquet.vie.mobilier.filter(m => m[0] === 'banc' && m[4] !== 'pierre'), A = paquet.inst.filter(i => i.modele === 'arbre').flatMap(i => { const P = i.poses.a ?? i.poses, L = []; for (let n = 0; n < P.length; n += 5) L.push([P[n], -P[n + 2]]); return L; });
    expect(B.filter(([, x, y]) => x > 2300 && x < 2436 && y < -303).map(b => b[2])).toEqual(Array(5).fill(-312.8));
    const S = B.filter(([, x, y]) => x > 2590 && y > -384 && y < -302); expect(S.length).toBeGreaterThanOrEqual(8);
    for (const [, x, y] of S) expect(Math.min(...A.map(a => Math.hypot(a[0] - x, a[1] - y))), `banc ${x} ${y}`).toBeLessThan(5);
  });
});
