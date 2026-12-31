// T623 : le palais Garnier a ses façades, lues dans le paquet : arcades et loggia creusées au sud, travées sur les côtés, rotondes, rampe, « La Danse ».
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

// le repère du palais (`repere` et `axe` de la fiche) : x vers l'ouest (rue Scribe), y vers le sud (le front), z la hauteur
const F = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/garnier/fiche.json', import.meta.url), 'utf8')).paquet.style;
const [RX, RY, RC] = F.repere, [AX, AY, AC] = F.volumes.find(v => v.genre === 'garnier').axe;
const CAP = (RC - 90) * Math.PI / 180, OX = RX + AX * Math.cos(CAP) - AY * Math.sin(CAP), OY = RY + AX * Math.sin(CAP) + AY * Math.cos(CAP), A = CAP + AC * Math.PI / 180;
const TRAVEE = 7.24, AVANT = 10.4, DANSE = [98 / 512, 144 / 640];
let P, M, T = [], xc = 0;
beforeAll(async () => {
  P = (await charger('garnier')).paquet; M = P.mailles.find(m => m.mat === 'z-mur-garnier'); if (!M) return;
  const p = M.att.position.a, S = i => { const x = p[3 * i] - OX, y = -p[3 * i + 2] - OY; return [x * Math.cos(A) + y * Math.sin(A), y * Math.cos(A) - x * Math.sin(A), p[3 * i + 1]]; };
  T = Array.from({ length: M.idx.length / 3 }, (_, k) => [0, 1, 2].map(j => S(M.idx[3 * k + j])));
  const X = T.flat().filter(q => q[1] > 137).map(q => q[0]); xc = (Math.min(...X) + Math.max(...X)) / 2;
});
/** Première face vue en regardant le long de l'axe `axe` (1 : du sud, 0 : de l'ouest si `sens` 1, de l'est si -1), au point (u, z) : { d, k }. */
function vue(axe, u, z, sens = 1) {
  let r = { d: -Infinity, k: -1 }; const o = 1 - axe;
  T.forEach(([a, b, c], k) => {
    const d = (b[o] - a[o]) * (c[2] - a[2]) - (c[o] - a[o]) * (b[2] - a[2]); if (Math.abs(d) < 1e-9) return;
    const s = ((u - a[o]) * (c[2] - a[2]) - (c[o] - a[o]) * (z - a[2])) / d, t = ((b[o] - a[o]) * (z - a[2]) - (u - a[o]) * (b[2] - a[2])) / d;
    if (s < 0 || t < 0 || s + t > 1) return;
    const v = sens * (a[axe] + s * (b[axe] - a[axe]) + t * (c[axe] - a[axe])); if (v > r.d) r = { d: v, k };
  });
  return r;
}
const centres = () => [-2, -1, 0, 1, 2].map(i => xc + i * TRAVEE), avants = () => [-1, 1].map(s => xc + s * (2.5 * TRAVEE + AVANT / 2));

describe('T623 : les façades du palais Garnier', () => {
  it('a son maillage sur l\'atlas `garnier`, une matière dérivée de celle des vitres, aucun programme', () => {
    expect(T.length).toBeGreaterThan(600);
    expect(P.mats.find(m => m.nom === 'z-mur-garnier').base).toBe('t38-vitres');
    expect(P.tex.map(t => t.nom)).toEqual(expect.arrayContaining(['garnier', 'garnier-m']));
  });
  it('sept arcades creusées d\'au moins 1 m dans le mur du perron', () => {
    for (const x of [...centres(), ...avants()]) expect(vue(1, x + 2.6, 4).d - vue(1, x, 4).d, `arcade en x ${x.toFixed(1)}`).toBeGreaterThan(1.0);
  });
  it('une loggia creuse de plus de 2,5 m derrière seize colonnes jumelées', () => {
    for (const x of centres()) expect(vue(1, x + 2.6, 4).d - vue(1, x, 15).d, `loggia en x ${x.toFixed(1)}`).toBeGreaterThan(2.5);
    let n = 0;
    for (const x of [-1.5, -0.5, 0.5, 1.5].map(k => xc + k * TRAVEE)) for (const d of [-0.62, 0.62]) n += vue(1, x + d, 15).d - vue(1, x + TRAVEE / 2, 15).d > 2.5 ? 1 : 0;
    for (const x of avants()) for (const k of [-4, 4]) for (const d of [-0.62, 0.62]) n += vue(1, x + k + d, 15).d - vue(1, x, 15).d > 0.9 ? 1 : 0;
    expect(n).toBe(16);
  });
  it('des travées sur les deux murs de côté, sans pan laissé nu', () => {
    for (const s of [-1, 1]) for (let y = 88; y <= 126; y += 2) expect(vue(0, y, 12, s).d, `côté ${s}, y ${y}`).toBeGreaterThan(33);
  });
  it('deux rotondes, et la double rampe du seul pavillon de l\'Empereur, à l\'ouest', () => {
    for (const s of [-1, 1]) expect(vue(0, 70.4, 20, s).d).toBeGreaterThan(50);
    expect(vue(0, 70.4, 2, 1).d).toBeGreaterThan(52.5);
    expect(vue(0, 70.4, 2, -1).d).toBeLessThan(51.5);
  });
  it('« La Danse » sur l\'avant-corps de droite, à gauche de son arcade ; les trois autres groupes ne la répètent pas', () => {
    const uv = M.att.uv.a, carreau = x => { const { k } = vue(1, x, 4); return [0, 1, 2].map(j => [uv[2 * M.idx[3 * k + j]], uv[2 * M.idx[3 * k + j] + 1]]); };
    const [est, ouest] = avants(), dans = c => c.every(([u, v]) => u < DANSE[0] && v < DANSE[1]);
    expect(dans(carreau(est + 3.55))).toBe(true);
    for (const x of [est - 3.55, ouest + 3.55, ouest - 3.55]) expect(dans(carreau(x)), `groupe en x ${x.toFixed(1)}`).toBe(false);
  });
});
