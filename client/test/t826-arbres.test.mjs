// T826, étape « arbres et vie » de `notredame` : les arbres du relevé à leur place, les massifs de buis pleins et leur creux ouvert, les bancs, et du monde sur le parvis sans boucher les portails.
import { describe, expect, it } from 'vitest';
import { charger, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('notredame'), k = preparer(cat, paquet);
const libre = (x, y) => k.g[k.G.c(x, y)] === 2;
const lot = nom => { const p = paquet.inst.find(i => i.nom === nom)?.poses ?? [], P = p.a ?? p, L = []; for (let i = 0; i < P.length; i += 5) L.push({ x: P[i], z: P[i + 1], y: -P[i + 2], e: P[i + 4] }); return L; };
const arbres = ['arbres-pres', 'tilleuls', 'cerisiers'].flatMap(lot), L = k.monde.peuple.liste, gens = paquet.vie.gens;
/** Quatre arbres du relevé de la Ville : deux marronniers du parvis, un du bloc ouest, un tilleul du chevet. */
const RELEVE = [[2365.8, -291.7], [2339.4, -298.1], [2300.6, -330.0], [2610.7, -367.1]];
/** Massifs [x0, y0, x1, y1] et le milieu du creux des deux U. */
const MASSIFS = [[2332.7, -350.2, 2350.9, -346.4], [2354.7, -350.2, 2373.0, -346.4], [2330.0, -337.7, 2333.1, -311.4]], CREUX = [[2341.7, -353.2], [2363.8, -353.2]];

describe('notredame, les arbres et la vie', () => {
  it('les arbres du relevé, posés au sol, un tronc plein chacun', () => {
    expect(arbres.length).toBeGreaterThanOrEqual(130); expect(paquet.inst.some(i => i.modele === 'platane')).toBe(false);
    for (const [x, y] of RELEVE) expect(Math.min(...arbres.map(a => Math.hypot(a.x - x, a.y - y))), `${x} ${y}`).toBeLessThan(0.1);
    for (const a of arbres) { expect(a.z).toBe(0); expect(libre(a.x, a.y), `tronc ${a.x} ${a.y}`).toBe(false); }
  });
  it('plus d’une silhouette, et aucun houppier à hauteur de tête', () => {
    expect(new Set(paquet.inst.filter(i => i.modele === 'arbre').map(i => i.large ?? 1)).size).toBe(3);
    // le bas du houppier est à 3,7 m à l'échelle 1
    for (const a of arbres) expect(a.e * 3.7, `${a.x} ${a.y}`).toBeGreaterThan(2.0);
  });
  it('buis : pleins sur toute leur emprise, creux ouvert au sud', () => {
    const P = paquet.mailles.find(m => m.nom === 'buis')?.att.position, p = P?.a ?? P ?? []; expect(p.length).toBeGreaterThan(0);
    // les massifs du parvis seuls : la haie du chevet, plus haute, est dans le même maillage
    let haut = 0; for (let i = 0; i < p.length; i += 3) if (p[i] < 2440) haut = Math.max(haut, p[i + 1]); expect(haut).toBeGreaterThan(0.8); expect(haut).toBeLessThan(0.95);
    for (const [x0, y0, x1, y1] of MASSIFS) for (let x = x0 + 0.3; x < x1; x += 0.8) for (let y = y0 + 0.3; y < y1; y += 0.8) expect(libre(x, y), `buis ${x} ${y}`).toBe(false);
    for (const [x, y] of CREUX) for (const d of [0, -2, -3.5]) expect(libre(x, y + d), `creux ${x} ${y + d}`).toBe(true);
  });
  it('bancs : les blocs de pierre côté Hôtel-Dieu, et un corps tient devant chaque siège', () => {
    const B = paquet.vie.mobilier.filter(m => m[0] === 'banc' || m[0] === 'banc-pierre');
    expect(B.filter(m => m[0] === 'banc-pierre' && m[2] > -303).length).toBe(8); expect(B.filter(m => m[4] === 'pierre').length).toBeGreaterThanOrEqual(12);
    // les cinq du relevé, à découvert au milieu du parvis (B1386)
    for (const x of [2341.5, 2352.1, 2362.5, 2372.6, 2382.3]) { expect(B.some(b => Math.hypot(b[1] - x, b[2] + 312.8) < 0.05), `banc du parvis ${x}`).toBe(true); expect(k.monde.sieges.some(s => Math.hypot(s.x - x, s.y + 312.8) < 1), `siège ${x}`).toBe(true); }
    for (const [, x, y, h] of B) expect(libre(x + Math.cos(h) * 0.85, y + Math.sin(h) * 0.85), `devant ${x} ${y}`).toBe(true);
  });
  it('du monde sur le parvis, chacun à sa place, les portails dégagés', () => {
    expect(L.filter(p => p.x > 2300 && p.x < 2436 && p.y > -358 && p.y < -288).length).toBeGreaterThanOrEqual(75);
    for (const [x, y] of gens) expect(L.some(p => Math.hypot(p.x - x, p.y - y) < 0.05), `absent ${x} ${y}`).toBe(true);
    for (const [x, y] of gens) expect(x > 2431.5 && x < 2445 && y > -360 && y < -305, `devant un portail ${x} ${y}`).toBe(false);
  });
  it('les passages entre les marronniers et l’arrivée par le quai restent libres', () => {
    for (const x of [2326.5, 2357.3]) for (let y = -302; y <= -290; y += 0.5) expect(libre(x, y), `passage ${x} ${y}`).toBe(true);
    for (let x = 2272; x < 2284; x += 0.5) expect(libre(x, -360.4), `quai ${x}`).toBe(true);
  });
});
