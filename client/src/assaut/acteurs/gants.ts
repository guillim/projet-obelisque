// Mains gantées et manches (T1434), dessinées déjà refermées sur une prise, dans le repère des armes (−z canon, y haut, x droite).
// Mêmes mains pour la vue à la première personne (`fin`) et, allégées, pour les soldats.
import type { Camp } from '@shared/assaut/types';
import * as THREE from 'three';
import type { Fini, Mailleur, V3 } from './mailleur';

export const TENUE = {
  attaque: { manche: '#6a5843', taches: 0.45, gant: '#4c4336', plaque: '#2b2926', paume: '#1f1c19', veste: '#6f5638', pantalon: '#7e6a4a', echarpe: '#b9a37c', gilet: '#5d4a33', botte: '#4a3422' },
  defense: { manche: '#434c57', taches: 0.5, gant: '#2c3136', plaque: '#191b1e', paume: '#141618', veste: '#455363', pantalon: '#36414f', echarpe: '#2b333d', gilet: '#272e37', botte: '#1b1d21' },
} as const;
/** Poignets, par rapport au centre de la prise. */
export const POIGNET_D: V3 = [0.03, -0.038, 0.098], POIGNET_COUPE: V3 = [-0.066, -0.066, 0.066], POIGNET_POING: V3 = [-0.04, -0.05, 0.1];

const tissu = { rug: 0.9, metal: 0, plis: 0.45, taches: 0.1 }, cuir = { rug: 0.72, metal: 0, plis: 0.3 }, dur = { rug: 0.5, metal: 0.05 };
/** Ligne lissée, `n` segments. */
const lisse = (pts: readonly V3[], n: number): V3[] => new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))).getPoints(n).map(q => [q.x, q.y, q.z]);
/** Un doigt ganté : phalanges renflées, plis aux jointures, bout renforcé, coussinets sur le dos des deux premières phalanges. */
function doigt(m: Mailleur, pts: V3[], r: number, t: typeof TENUE[Camp], dos: V3): void {
  const K = pts.length; if (!m.fin) { m.encre(t.gant, tissu, 0.92).tube(pts, pts.map((_, k) => r * (1 - k / K * 0.2)), 8, [0, 1, 0]); return; }
  const n = 9, q = lisse(pts, n), pli = [1, 1.04, 1.07, 0.93, 1.03, 1.02, 0.91, 0.98, 0.94, 0.86], c = new THREE.Vector3(...dos);
  m.encre(t.gant, tissu, 0.95).tube(q, q.map((_, k) => r * pli[k]), 7, [0, 1, 0]);
  m.encre(t.paume, cuir, 0.85).tube([q[7], q[8], q[9]], [r * 1.0, r * 0.98, r * 0.88], 7, [0, 1, 0]);
  // coussinets : la normale du doigt côté dos, tirée de la courbure
  for (const [a, b, l] of [[0, 2, 0.78], [3.6, 5, 0.66]] as const) {
    const A = q[Math.floor(a)], B = q[b], M = q[Math.round((a + b) / 2)], tx = B[0] - A[0], ty = B[1] - A[1], tz = B[2] - A[2], L = Math.hypot(tx, ty, tz), N = new THREE.Vector3(ty * 0 - tz, 0, tx).normalize(); if (Math.abs(dos[1]) > 0.5) N.set(ty, -tx, 0).normalize();
    if (N.dot(c) < 0) N.negate(); c.copy(N);
    const o = r * 0.74, e = 0.34 / L * L; m.encre(t.plaque, dur).tube([[M[0] + N.x * o - tx * e, M[1] + N.y * o - ty * e, M[2] + N.z * o - tz * e], [M[0] + N.x * o * 1.12, M[1] + N.y * o * 1.12, M[2] + N.z * o * 1.12], [M[0] + N.x * o + tx * e, M[1] + N.y * o + ty * e, M[2] + N.z * o + tz * e]], [[r * l * 0.9, r * 0.38], [r * l, r * 0.42], [r * l * 0.86, r * 0.36]], 6, Math.abs(dos[1]) > 0.5 ? [0, 0, 1] : [0, 1, 0]);
  }
}
/** Main droite refermée sur une poignée verticale ; `detente` : l'index est sur la détente, sinon il serre aussi. `gros` : rayon de la prise (gauche par-dessus la droite). */
export function mainDroite(m: Mailleur, camp: Camp, detente = true, gros = 0): void {
  const t = TENUE[camp], g = gros;
  if (!m.fin) {
    // au loin et sur les soldats : paume, trois doigts d'un bloc, index, pouce
    m.encre(t.gant, tissu).tube([[0.031 + g, -0.038, 0.1], [0.037 + g, -0.036, 0.04], [0.037 + g, -0.035, -0.008]], [[0.03, 0.024], [0.042, 0.02], [0.04, 0.013]], 10, [0, 1, 0]);
    m.tube([[0.04 + g, -0.048, 0.002], [0.03 + g, -0.05, -0.022], [-0.004, -0.052, -0.026], [-0.026 - g, -0.05, 0.004]], [[0.03, 0.012], [0.03, 0.011], [0.029, 0.011], [0.026, 0.009]], 8, [0, 1, 0]).tube([[0.038, -0.007, -0.008], [0.03, -0.005, -0.05], [0, -0.008, -0.061]], [0.0105, 0.0105, 0.009], 6).tube([[0.026, -0.02, 0.06], [-0.01, -0.002, 0.036], [-0.026, -0.008, -0.022]], [0.017, 0.013, 0.01], 6); return;
  }
  m.encre(t.gant, tissu).tube([[0.031 + g, -0.038, 0.1], [0.033 + g, -0.037, 0.078], [0.037 + g, -0.036, 0.045], [0.038 + g, -0.036, 0.012], [0.037 + g, -0.035, -0.012]], [[0.029, 0.023], [0.031, 0.022], [0.039, 0.0185], [0.042, 0.0165], [0.039, 0.0115]], 12, [0, 1, 0]);
  // éminence du pouce, puis pouce couché sur le flanc gauche
  m.encre(t.paume, cuir, 0.9).tube([[0.028 + g, -0.03, 0.075], [0.021 + g, -0.012, 0.05], [0.008, -0.004, 0.04 + g]], [0.018, 0.018, 0.0135], 9);
  m.encre(t.gant, tissu).tube([[0.014 + g, -0.008, 0.045 + g], [-0.006, -0.002, 0.038 + g], [-0.022 - g, -0.003, 0.018], [-0.0265 - g, -0.006, -0.008], [-0.026 - g, -0.01, -0.03]], [0.013, 0.0122, 0.0112, 0.0102, 0.0088], 9);
  for (let k = detente ? 1 : 0; k < 4; k++) {
    const y = [-0.008, -0.029, -0.05, -0.0695][k], s = -y * 0.2, r = [0.0102, 0.0104, 0.0099, 0.0088][k];
    doigt(m, [[0.038 + g, y, -0.006 + s], [0.0335 + g, y - 0.001, -0.029 + s - g], [0.007, y - 0.002, -0.0365 + s - g], [-0.0175 - g, y - 0.002, -0.029 + s - g], [-0.0255 - g, y - 0.002, -0.007 + s]], r, t, [0.8, 0, -0.6]);
  }
  if (detente) doigt(m, [[0.038, -0.007, -0.008], [0.0335, -0.006, -0.036], [0.0235, -0.005, -0.056], [0.012, -0.007, -0.0605], [0.003, -0.009, -0.0575]], 0.0097, t, [1, 0, 0]);
  if (m.fin) {
    // coque des articulations, dos matelassé, patte de serrage
    m.encre(t.plaque, dur).tube([[0.0505 + g, 0.0, -0.007], [0.054 + g, -0.022, -0.006], [0.054 + g, -0.046, -0.001], [0.049 + g, -0.07, 0.006]], [[0.012, 0.0065], [0.0125, 0.0075], [0.0125, 0.0075], [0.011, 0.006]], 10, [0, 0, 1]);
    for (let k = 0; k < 3; k++) m.encre(t.paume, cuir, 0.9).tube([[0.0545 + g, -0.014 - k * 0.021, 0.024], [0.0535 + g, -0.016 - k * 0.019, 0.058]], [[0.008, 0.0035], [0.0065, 0.003]], 8, [0, 1, 0]);
  }
  m.encre(t.paume, cuir).tube([[0.0315 + g, -0.038, 0.076], [0.031 + g, -0.038, 0.096]], [[0.0335, 0.0262], [0.0325, 0.0262]], 14, [0, 1, 0]); if (m.fin) m.encre(t.plaque, dur).pave(0.058 + g, -0.038, 0.086, 0.006, 0.026, 0.013, 0.002);
}
/** Main gauche en coupe sous un garde-main. */
export function mainCoupe(m: Mailleur, camp: Camp): void {
  const t = TENUE[camp], cote: V3 = [0.55, 0, 0.83];
  if (!m.fin) {
    m.encre(t.gant, tissu).tube([[-0.066, -0.066, 0.066], [-0.03, -0.051, 0.026], [0.009, -0.043, -0.002]], [[0.029, 0.023], [0.04, 0.019], [0.039, 0.013]], 10, cote);
    m.tube([[0.004, -0.0435, -0.004], [0.027, -0.037, -0.006], [0.038, -0.015, -0.008], [0.03, 0.013, -0.009]], [[0.04, 0.012], [0.041, 0.011], [0.04, 0.011], [0.036, 0.009]], 8, [0, 0, 1]).tube([[-0.05, -0.044, 0.04], [-0.04, -0.014, 0.006], [-0.034, 0.008, -0.034]], [0.017, 0.012, 0.009], 6); return;
  }
  m.encre(t.gant, tissu).tube([[-0.066, -0.066, 0.066], [-0.052, -0.06, 0.05], [-0.032, -0.051, 0.028], [-0.01, -0.045, 0.008], [0.009, -0.042, -0.001]], [[0.028, 0.022], [0.03, 0.021], [0.037, 0.0175], [0.04, 0.0155], [0.037, 0.0115]], 12, cote);
  m.encre(t.paume, cuir, 0.9).tube([[-0.052, -0.05, 0.048], [-0.043, -0.036, 0.03], [-0.039, -0.022, 0.012]], [0.0165, 0.0155, 0.0125], 9);
  m.encre(t.gant, tissu).tube([[-0.043, -0.032, 0.024], [-0.0395, -0.014, 0.006], [-0.036, 0.0, -0.014], [-0.0335, 0.009, -0.034]], [0.0125, 0.0115, 0.0105, 0.009], 9);
  for (let k = 0; k < 4; k++) { const z = [-0.037, -0.0155, 0.006, 0.026][k], r = [0.0101, 0.0104, 0.0099, 0.0088][k]; doigt(m, [[0.004, -0.0435, z + 0.004], [0.0265, -0.038, z], [0.0385, -0.018, z - 0.002], [0.0365, 0.003, z - 0.003], [0.0285, 0.015, z - 0.003]], r, t, [0.5, -0.85, 0]); }
  if (m.fin) { m.encre(t.plaque, dur).tube([[0.012, -0.0545, -0.039], [0.015, -0.0575, -0.016], [0.013, -0.0575, 0.008], [0.006, -0.0545, 0.03]], [[0.0115, 0.006], [0.012, 0.007], [0.012, 0.007], [0.0105, 0.006]], 10, [1, 0, 0]); }
  m.encre(t.paume, cuir).tube([[-0.051, -0.06, 0.05], [-0.064, -0.065, 0.064]], [[0.0325, 0.025], [0.0315, 0.0255]], 14, cote);
}
/** Main gauche refermée (par-dessus la droite au pistolet, sur une poignée avant ou un chargeur). */
export function mainPoing(m: Mailleur, camp: Camp, gros = 0.004): void { m.dans([0, 0, 0], [0, 0, 0], () => mainDroite(m, camp, false, gros), [-1, 1, 1]); }
/** Avant-bras : du poignet (origine) vers le coude, le long de +z. Manche à plis modelés ; `montre` : bracelet au poignet gauche. */
export function avantBras(m: Mailleur, camp: Camp, montre = false): void {
  const t = TENUE[camp], toile: Fini = { rug: 0.95, metal: 0, plis: 0.95, taches: t.taches };
  if (!m.fin) { m.encre(t.manche, toile); m.grain = 2.2; m.tube([[0, 0, -0.006], [0, 0, 0.16], [0, -0.006, 0.33]], [[0.0365, 0.0335], [0.047, 0.044], [0.0565, 0.0545]], 10, [1, 0, 0], false); m.grain = 3; return; }
  // plis en crêtes douces, serrés au poignet et au coude, couchés en biais
  const crete = (v: number): number => { const k = 1 - Math.abs(Math.sin(v)); return k * k; }, P = (u: number, a: number, o: THREE.Vector3): THREE.Vector3 => {
    const serre = Math.exp(-u * 7) + 0.5 * u, creux = 0.45 + 0.55 * Math.sin(a * 1 + 2.2 + u * 5), R = 0.0385 + 0.0225 * Math.pow(u, 0.72), d = 0.012 * serre * creux * crete(u * 19 + 0.9 * Math.sin(a + 0.7) + a * 0.5 * Math.sin(u * 3)) + 0.0075 * crete(u * 11 - 1.2 * Math.cos(a * 1 - 0.4) + 1.3) + 0.0022 * Math.sin(a * 3 + u * 14);
    return o.set(Math.cos(a) * (R + d), Math.sin(a) * (R * 0.93 + d) - u * 0.006, -0.004 + u * 0.33);
  }, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), NZ = 24, NA = 18; let prec: number[] = [];
  m.encre(t.manche, toile); m.grain = 2.2;
  for (let k = 0; k <= NZ; k++) { const ligne: number[] = [], u = Math.pow(k / NZ, 1.15); for (let j = 0; j <= NA; j++) { const a = j / NA * Math.PI * 2; P(u, a, A); P(u, a + 0.05, B).sub(A); P(u + 0.008, a, C).sub(A); B.cross(C).normalize(); const fond = Math.hypot(A.x, A.y + u * 0.006) - (0.0385 + 0.0225 * Math.pow(u, 0.72)); ligne.push(m.som(A.x, A.y, A.z, B.x, B.y, B.z, A.z, a * 0.045, Math.min(1, 0.5 + fond * 46))); } if (k) for (let j = 0; j < NA; j++) m.quad(prec[j], prec[j + 1], ligne[j + 1], ligne[j]); prec = ligne; }
  m.grain = 3;
  // ourlet piqué et patte de serrage
  m.encre(t.manche, { rug: 0.95, metal: 0, plis: 0.3, taches: 0.1 }, 0.85).tube([[0, 0, -0.014], [0, 0, -0.01], [0, 0, 0.001], [0, 0, 0.004], [0, 0, 0.016], [0, 0, 0.02]], [[0.034, 0.031], [0.0405, 0.0375], [0.0412, 0.0382], [0.0402, 0.0372], [0.0415, 0.0385], [0.037, 0.034]], 18, [1, 0, 0], false);
  m.encre(t.plaque, { rug: 0.9, metal: 0, plis: 0.2 }).pave(0.006, 0.0392, 0.003, 0.036, 0.0042, 0.02, 0.0012);
  if (montre) { m.encre('#1b1c1e', { rug: 0.6, metal: 0.05 }).tube([[0, 0, 0.03], [0, 0, 0.032], [0, 0, 0.05], [0, 0, 0.052]], [[0.041, 0.038], [0.0452, 0.0422], [0.0452, 0.0422], [0.041, 0.038]], 18, [1, 0, 0], false).pave(0.004, 0.0465, 0.041, 0.034, 0.009, 0.036, 0.003); m.encre('#0b1216', { rug: 0.12, metal: 0.2 }).pave(0.004, 0.0512, 0.041, 0.025, 0.0012, 0.025, 0.0004); }
  else if (camp === 'attaque') m.encre(t.echarpe, { rug: 0.95, metal: 0, plis: 0.5 }).tube([[0, -0.001, 0.07], [0, -0.001, 0.075], [0, -0.001, 0.088], [0, -0.001, 0.101], [0, -0.001, 0.106]], [[0.044, 0.041], [0.0505, 0.0475], [0.0495, 0.0465], [0.0515, 0.0485], [0.045, 0.042]], 18, [1, 0, 0], false);
}
