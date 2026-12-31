// T824, étape 4 : les arbres et la vie du Pont Neuf. Les arbres du relevé à leur place, un tronc plein au sol, le square en contrebas, bancs, étals fermés ou ouverts, du monde partout.
import { describe, expect, it } from 'vitest';
import { charger, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('pontneuf'), k = preparer(cat, paquet);
const pris = (x, y) => k.g[k.G.c(x, y)] === 2;
const poses = paquet.inst.find(i => i.nom === 'arbres-pres')?.poses ?? [], P = poses.a ?? poses;
const arbres = []; for (let i = 0; i < P.length; i += 5) arbres.push({ x: P[i], z: P[i + 1], y: -P[i + 2], e: P[i + 4] });
const dans = (L, x0, x1, y0, y1) => L.filter(a => a.x > x0 && a.x < x1 && a.y > y0 && a.y < y1);
const place = dans(arbres, 1795, 1880, -240, -189), square = dans(arbres, 1574, 1692, -215, -180);
/** Le parapet du quai du Louvre, du raccord avec `arts` au pont. */
const MUR = [[1496.4, -79.2], [1544.4, -66.4], [1554.5, -63.6], [1580.3, -59.2], [1594, -56.5], [1618.2, -52.2], [1667.7, -43.5], [1689.2, -39.6], [1727.9, -33.5]];
/** Trois marronniers, pris dans le relevé de la Ville. */
const RELEVE = [[1875.4, -229.3], [1867.6, -214.7], [1845.3, -229.8]];
const mur = x => { const i = Math.max(1, MUR.findIndex(p => p[0] >= x)), [a, b] = [MUR[i - 1], MUR[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
const bancs = paquet.vie.mobilier.filter(m => m[0] === 'banc' && m[4] !== 'pierre');

describe('pontneuf, les arbres et la vie (T824, étape 4)', () => {
  it('les marronniers de la place Dauphine : 43 au relevé, un tronc plein chacun', () => {
    expect(place.length).toBeGreaterThanOrEqual(40); expect(place.length).toBeLessThanOrEqual(43);
    for (const a of place) { expect(a.z).toBe(0); expect(pris(a.x, a.y), `tronc ${a.x} ${a.y}`).toBe(false); }
    // trois arbres du relevé : au milieu et dans la rangée du fond
    for (const [x, y] of RELEVE) expect(Math.min(...place.map(a => Math.hypot(a.x - x, a.y - y))), `${x} ${y}`).toBeLessThan(0.1);
  });
  it('le square du Vert-Galant : ses arbres poussent au niveau du jardin, sous le terre-plein', () => {
    expect(square.length).toBeGreaterThanOrEqual(24);
    for (const a of square) expect(Math.min(Math.abs(a.z + 4.85), Math.abs(a.z + 5.7)), `${a.x} : ${a.z}`).toBeLessThan(0.01);
  });
  it('le quai : une rangée derrière le parapet, aucun tronc dans la Seine ni deux arbres confondus', () => {
    const quai = arbres.filter(a => a.z === 0 && a.x < 1728 && a.y > mur(a.x) && a.y < mur(a.x) + 9).sort((a, b) => a.x - b.x);
    expect(quai.length).toBeGreaterThanOrEqual(16); expect(quai[0].x).toBeGreaterThan(1520);
    for (const a of arbres) for (const b of arbres) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.x} ${a.y}`).toBeGreaterThan(2.9);
  });
  it('aucun arbre enfoncé sous un trottoir : ceux du quai bas sont côté Seine', () => {
    // les lignes d'un quai bas, prolongées au-delà de son bout, prenaient les arbres d'en face
    for (const a of arbres) if (a.z < -5 && a.y > -100 && a.x < 1728) expect(a.y - mur(a.x), `${a.x} ${a.y}`).toBeLessThan(0);
  });
  it('les bancs de la place : un corps tient devant', () => {
    const B = dans(bancs.map(m => ({ x: m[1], y: m[2], h: m[3] })), 1795, 1868, -240, -189); expect(B.length).toBeGreaterThanOrEqual(9);
    for (const b of B) expect(pris(b.x + Math.cos(b.h) * 0.85, b.y + Math.sin(b.h) * 0.85), `devant ${b.x} ${b.y}`).toBe(true);
  });
  it('les boîtes des bouquinistes : posées sur le parapet, rien sur le trottoir', () => {
    const V = []; for (const m of paquet.mailles.filter(q => /^pontneuf-mobilier/.test(q.nom))) { const p = m.att.position.a, c = m.att.color.a; for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 1.1 && p[i + 1] < 1.8 && c[i + 1] > 1.4 * c[i] && c[i + 1] > 1.2 * c[i + 2] && p[i] > 1515 && p[i] < 1700 && Math.abs(-p[i + 2] - mur(p[i])) < 1.3) V.push([p[i], -p[i + 2]]); }
    expect(new Set(V.map(q => Math.round(q[0] / 10))).size).toBeGreaterThanOrEqual(12);
    for (const [x, y] of V) expect(y - mur(x), `${x}`).toBeLessThan(0.45);
  });
  it('du monde sur le quai, sur le pont et sous les marronniers', () => {
    const L = k.monde.peuple.liste;
    expect(L.filter(p => p.x < 1728 && p.y > mur(p.x) && p.y < -20).length).toBeGreaterThanOrEqual(15);
    expect(L.filter(p => p.x > 1725 && p.x < 1765 && p.y < -45 && p.y > -170).length).toBeGreaterThanOrEqual(25);
    expect(dans(L, 1797, 1880, -240, -189).length).toBeGreaterThanOrEqual(15);
  });
});
