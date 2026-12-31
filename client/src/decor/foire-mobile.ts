// Ce qui bouge à la foire (T930) : roue et nacelles, wagons, autos tamponneuses, mannequins de crash-test, monstres du tunnel. Moulés par
// `Moule`, dans le repère que posent shared/foire.ts et jeu/foire.ts : cotes à garder, les passagers assis en dépendent.
import * as THREE from 'three';
import { BASSIN, ROUE } from '@shared/foire';
import { ZONE } from './foire-atlas';
import { ACIER_M, add, CHROME, CUIR, ENSEIGNE, fois, LAQUE, type Lampions, MAT, Moule, TEINTEE, TOILE, type Matiere, type V } from './foire-moule';
import { ACIER, BLANC, BLEU, CREME, NOIRC, OR, ROUGE } from './foire-fixe';

const TAU = Math.PI * 2, DORE: Matiere = [0.9, 0.85, 0, 0.5];

/** La roue dans son plan, moyeu à l'origine : deux couronnes en treillis, haubans, étoile du moyeu. */
export function roueMobile(t: Moule, L: Lampions, cercle = 50): void {
  const n = 40, r = ROUE.r, b0 = r - 2.2, at = (k: number, q: number, z: number): V => [Math.sin(k / n * TAU) * q, -Math.cos(k / n * TAU) * q, z], anneau = (q: number, z: number, e: number, m = cercle, s = 5): void => t.tube(Array.from({ length: m }, (_, k): V => [Math.sin(k / m * TAU) * q, -Math.cos(k / m * TAU) * q, z]), e, s, true);
  for (const s of [-1, 1]) {
    const y = s * 1.35; t.en(BLANC, LAQUE); anneau(r, y, 0.13); t.en(ROUGE, LAQUE); anneau(b0, y, 0.085); t.en(BLEU, LAQUE); anneau(r * 0.45, y * 1.06, 0.06, 40, 5);
    t.en(BLANC, LAQUE); for (let k = 0; k < n; k++) { t.tube([at(k, r, y), at(k + (k % 2 ? 1 : -1), b0, y)], 0.045, 4); if (k % 2) continue; t.tube([at(k, 1.3, y * 1.2), at(k, b0, y)], 0.055, 5); }
    // étoile du moyeu : disque et vingt rayons plats, dorés et rouges
    t.en(BLEU, LAQUE).tour([0, 0, y * 1.24], [[1.9, 0], [1.9, 0.08], [1.7, 0.12], [0, 0.12]], 20, [0, 0, s]); t.en(OR, DORE).tour([0, 0, y * 1.24], [[1.96, 0], [2.02, 0.05], [1.96, 0.1]], 20, [0, 0, s]);
    for (let k = 0; k < n / 2; k++) { const a = at(k * 2 - 0.7, 1.9, y * 1.26), b = at(k * 2 + 0.7, 1.9, y * 1.26), p = at(k * 2, k % 2 ? 4.6 : 6.2, y * 1.14); t.en(k % 2 ? OR : ROUGE, LAQUE); t.pan(a, b, p, p, null, true); }
    for (let k = 0; k < n; k++) L.pose(at(k + 0.5, r + 0.05, y * 1.12), 0.1, k % 2 ? 0xffc46a : 0xff4a3a, (k % 8) / 8); for (let k = 0; k < n; k += 2) for (let j = 0; j < 9; j++) L.pose(at(k, 6.6 + j * 1.35, y * 1.07), 0.085, [0xffc46a, 0xff70b8, 0x62d8ff][(k / 2) % 3], j / 9); for (let k = 0; k < 20; k++) L.pose(at(k * 2, 1.78, y * 1.36), 0.09, 0xffe0a0, (k % 4) / 4);
  }
  t.en(ACIER, ACIER_M); for (let k = 0; k < ROUE.n; k++) t.tube([at(k * 2, r, -1.4), at(k * 2, r, 1.4)], 0.075, 6); t.en(BLANC, LAQUE); for (let k = 1; k < n; k += 2) { t.tube([at(k, b0, -1.35), at(k, b0, 1.35)], 0.05, 4); t.tube([at(k, r, -1.35), at(k, r, 1.35)], 0.05, 4); }
}
/** Coquille ovale : anneau de demi-axes (ax, az) à la hauteur h. */
const ovale = (a: number, ax: number, az: number, p: number, h: number, dx = 0): V => { const c = Math.cos(a), s = Math.sin(a); return [dx + Math.sign(c) * Math.abs(c) ** p * ax, h, -Math.sign(s) * Math.abs(s) ** p * az]; };
/** Une nacelle, origine à son axe : baquet galbé, filets dorés, banquettes capitonnées, dais rayé. */
export function nacelleGeo(grain = 1): Moule {
  const t = new Moule(grain), pas = grain < 1 ? 1 : 3, h = -ROUE.pend, P = 0.5, prof: [number, number][] = [[0.45, -0.14], [0.82, -0.1], [0.97, 0.06], [1.02, 0.4], [1, 0.72], [1.04, 0.84]], flanc = (b: number, k: number): [number, number] => { const q = b * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(q)), f = q - i; return [(prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f) * k, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f]; };
  t.en(0xffffff, TEINTEE).nappe((a, b) => { const [q, z] = flanc(b, 1); return ovale(a * TAU, 0.95 * q, 0.75 * q, P, h + z); }, 18, 5, { ferme: true });
  t.en(0x7a4a2c, CUIR).nappe((a, b) => ovale(a * TAU, 0.93 * (1 - 0.02 * b), 0.72, P, h + 0.02 + 0.82 * b), 14, 1, { ferme: true, inv: true }); t.en(0x6a4a34, CUIR).nappe((a, b) => ovale(a * TAU, 0.93 * (1 - b), 0.72 * (1 - b), P, h + 0.02), 14, 1, { ferme: true });
  t.en(OR, DORE).tube(Array.from({ length: 20 }, (_, k) => ovale(k / 20 * TAU, 0.985, 0.78, P, h + 0.85)), 0.037, 3, true); t.fin(() => t.tube(Array.from({ length: 20 }, (_, k) => ovale(k / 20 * TAU, 0.985, 0.785, P, h + 0.42)), 0.02, 3, true)); if (grain === 1) t.boule([0, h - 0.18, 0], 0.13, 0.1, 0.13, 8, 4);
  // médaillon sur chaque flanc
  t.fin(() => { for (const s of [-1, 1]) { t.en(CREME, LAQUE).tour([0, h + 0.62, s * 0.765], [[0.16, 0], [0.13, 0.025], [0, 0.025]], 12, [0, 0, s]); t.en(ROUGE, LAQUE); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + Math.PI / 2, o: V = [0, h + 0.62, s * 0.793], q = (u: number, r: number): V => add(o, [Math.cos(u) * r, Math.sin(u) * r, 0]); t.pan(q(a - 0.63, 0.045), q(a, 0.115), q(a + 0.63, 0.045), o, null, true); } } });
  // banquettes : assise, dossier, boutons
  for (const s of [-1, 1]) { t.en(0xa01c2c, CUIR); t.boite([s * 0.64, h + 0.36, 0], [0.24, 0, 0], [0, 0.085, 0], [0, 0, 0.6]); t.boite([s * 0.85, h + 0.63, 0], [0.05, 0.02 * s, 0], [-0.02 * s, 0.22, 0], [0, 0, 0.56]); t.fin(() => { t.en(OR, DORE); for (let k = -1; k <= 1; k++) t.boule([s * 0.795, h + 0.66, k * 0.3], 0.02, 0.02, 0.02, 4, 2); }); }
  // volant central, montants cintrés, dais
  t.fin(() => { t.en(ACIER, CHROME).tube([[0, h, 0], [0, h + 0.62, 0]], 0.03, 5); t.tour([0, h + 0.62, 0], [[0.2, 0], [0.235, 0.02], [0.2, 0.04], [0, 0.03]], 10); }); for (const x of [-1, 1]) for (const z of [-1, 1]) t.en(OR, DORE).tube(Array.from({ length: pas + 1 }, (_, k): V => { const q = k / pas; return [x * (0.83 + 0.05 * Math.sin(q * Math.PI)), h + 0.84 + q * 1.14, z * (0.56 + 0.05 * Math.sin(q * Math.PI))]; }), 0.024, 4);
  const m = grain < 1 ? 8 : 16, bord = (a: number, b: number): V => { const k = Math.cos(b * Math.PI / 2), c = 1 + 0.06 * (1 - b) ** 3; return [Math.cos(a) * 1.2 * k * c, h + 1.97 + 0.44 * Math.sin(b * Math.PI / 2) ** 1.25, -Math.sin(a) * 1 * k * c]; };
  for (let k = 0; k < m; k++) { t.en(k % 2 ? CREME : 0xffffff, k % 2 ? TOILE : TEINTEE); for (const inv of [false, true]) t.nappe((a, b) => bord((k + a) / m * TAU, b), 1, inv ? 1 : 3, { inv }); const a = bord(k / m * TAU, 0), b = bord((k + 1) / m * TAU, 0); t.feston(a, b, 0.17, 1, k % 2 ? CREME : 0xffffff, 0, k % 2 ? TOILE : TEINTEE); }
  t.en(OR, DORE).boule([0, h + 2.44, 0], 0.07, 0.1, 0.07, 6, 4); return t;
}
/** Wagon : origine au plancher, avant vers +x ; `tete` : le wagon de tête et sa figure de dragon. */
export function wagonGeo(tete: boolean): Moule {
  const t = new Moule(), haut = (x: number): number => 0.62 - 0.17 * Math.exp(-(((x - 0.12) / 0.42) ** 2)) + (x < -0.5 ? 0.42 * Math.min(1, (-0.5 - x) / 0.5) ** 1.5 : 0) + (x > 0.7 ? 0.05 : 0), larg = (x: number, b: number): number => (0.72 - 0.05 * (1 - b) ** 2 + 0.035 * Math.sin(b * Math.PI)) * (1 - (x > 0.75 ? 0.35 * ((x - 0.75) / 0.6) ** 2 : 0) - (x < -0.9 ? 0.25 * ((-0.9 - x) / 0.4) ** 2 : 0)), X = (a: number): number => -1.2 + 2.45 * a, BAS = -0.14;
  // flancs peints, capot, dos ; doublure noire
  for (const s of [-1, 1]) { t.en(0xffffff, LAQUE).nappe((a, b) => { const x = X(a); return [x, BAS + (haut(x) - BAS) * b, s * larg(x, b)]; }, 16, 5, { inv: s < 0, z: ZONE.wagon }); t.en(0x17181e, CUIR).nappe((a, b) => { const x = X(a) * 0.97; return [x, 0.02 + (haut(x) - 0.02) * b, s * (larg(x, b) - 0.06)]; }, 12, 2, { inv: s > 0 }); t.en(OR, DORE).tube(Array.from({ length: 17 }, (_, k): V => { const x = X(k / 16); return [x, haut(x) + 0.01, s * (larg(x, 1) - 0.02)]; }), 0.035, 6); }
  t.en(tete ? ROUGE : 0x1a3690, LAQUE).nappe((a, b) => { const z = (a * 2 - 1), x = 1.25 - 0.55 * b, w = larg(x, 1); return [x + 0.32 * (1 - z * z) * (1 - b), haut(1.2) - 0.14 * (1 - b) ** 2 + 0.16 * Math.sin(b * 2.2) * (1 - z * z * 0.6), z * w * -1]; }, 10, 5); t.nappe((a, b) => { const z = a * 2 - 1, w = larg(1.25, b); return [1.25 + 0.32 * (1 - z * z) * (0.45 + 0.55 * b), BAS + (haut(1.2) - 0.14 - BAS) * b, -z * w]; }, 10, 4); t.nappe((a, b) => { const z = a * 2 - 1; return [-1.2 - 0.12 * (1 - z * z), BAS + (haut(-1.2) - BAS + 0.08 * (1 - z * z)) * b, z * larg(-1.2, b)]; }, 8, 4);
  t.en(NOIRC, MAT); t.boite([0, 0, 0], [1.2, 0, 0], [0, 0.05, 0], [0, 0, 0.64]);
  // sièges : deux baquets, appuie-tête, harnais ; barre de maintien molletonnée
  for (const z of [-0.32, 0.32]) { t.en(0x2a2d36, CUIR).boite([-0.52, 0.3, z], [0.33, 0.03, 0], [-0.01, 0.1, 0], [0, 0, 0.27], 0); t.nappe((a, b) => { const A = a * Math.PI, w = 0.27 * (1 - 0.35 * b ** 3); return [-0.98 + 0.12 * Math.sin(A) - 0.08 * b, 0.32 + 0.92 * b, z + Math.cos(A) * w]; }, 6, 4); t.nappe((a, b) => [-0.98 - 0.08 * b, 0.32 + 0.92 * b, z + (a * 2 - 1) * 0.27 * (1 - 0.35 * b ** 3)], 1, 3, { inv: true }); t.en(ROUGE, CUIR).boule([-0.9, 1.17, z], 0.08, 0.1, 0.16, 7, 4); t.fin(() => { for (const s of [-1, 1]) t.en(0xf2b705, CUIR).tube([[-0.86, 1.0, z + s * 0.1], [-0.84, 0.72, z + s * 0.1], [-0.78, 0.42, z + s * 0.13]], 0.018, 4); }); }
  t.en(ACIER, CHROME); for (const s of [-1, 1]) t.tube([[0.42, 0.34, s * 0.56], [0.3, 0.72, s * 0.57], [0.12, 0.78, s * 0.54]], 0.024, 5); t.en(0x14151a, CUIR).tube([[0.12, 0.78, -0.54], [0.12, 0.78, 0.54]], 0.055, 8, false, true);
  // roues pincées sur les rails, attelage
  for (const s of [-1, 1]) for (const x of [-0.8, 0.8]) { t.en(ACIER, CHROME).tour([x, -0.08, s * 0.5], [[0.13, 0], [0.13, 0.1], [0.05, 0.12], [0, 0.12]], 6, [0, 0, s]); t.en(NOIRC, CUIR).boite([x, -0.02, s * 0.6], [0.24, 0, 0], [0, 0.05, 0], [0, 0, 0.05]); } t.en(ACIER, CHROME).tube([[-1.15, -0.03, 0], [-1.5, -0.03, 0]], 0.04, 6);
  if (tete) dragon(t); else for (const s of [-1, 1]) { t.en(ACIER, CHROME).tour([1.38, 0.34, s * 0.4], [[0.1, -0.05], [0.11, 0.03], [0.09, 0.04]], 8, [1, 0, 0.25 * s]); t.en(0xfff0c0, ENSEIGNE).tour([1.38, 0.34, s * 0.4], [[0.09, 0.03], [0, 0.055]], 8, [1, 0, 0.25 * s]); }
  return t;
}
/** Figure de proue : tête de dragon moulée, gueule ouverte. */
function dragon(t: Moule): void {
  const V1 = 0x1f8a48, V2 = 0x12602f, CORNE = 0xe8d6a4, PEAU: Matiere = [0.8, 0, 0, 0.5], crane = (b: number): number => 0.42 - 0.2 * b + 0.05 * Math.sin(b * 9), L = 1.45;
  t.en(V1, PEAU).nappe((a, b) => { const A = a * TAU, q = b, r = q > 0.93 ? crane(q) * Math.sqrt(Math.max(0, 1 - ((q - 0.93) / 0.07) ** 2)) : crane(q), y = Math.sin(A); return [1.25 + L * q * 0.86, 0.5 - 0.06 * q + (y > 0 ? y * r * 0.82 : y * r * 0.28) + 0.05 * Math.exp(-(((q - 0.88) / 0.09) ** 2)), -Math.cos(A) * r * 1.04]; }, 16, 16, { ferme: true, inv: true, teinte: (a, b) => 0.85 + 0.25 * Math.abs(Math.sin(a * 44) * Math.sin(b * 40)) });
  t.nappe((a, b) => { const A = a * TAU, r = (0.32 - 0.13 * b) * (b > 0.9 ? Math.sqrt(Math.max(0, 1 - ((b - 0.9) / 0.1) ** 2)) : 1); return [1.25 + 1.02 * b, 0.12 - 0.17 * b + Math.sin(A) * r * (Math.sin(A) > 0 ? 0.18 : 0.5), -Math.cos(A) * r]; }, 14, 9, { ferme: true, inv: true }); t.en(0x7a1020, PEAU).boule([1.75, 0.2, 0], 0.5, 0.09, 0.2, 10, 6); t.en(0xe0304a, PEAU).tube([[1.7, 0.2, 0], [2.05, 0.2, 0], [2.3, 0.12, 0], [2.42, 0.16, 0]], q => 0.09 * (1 - q * 0.75), 7);
  for (const s of [-1, 1]) {
    t.en(CORNE, LAQUE); for (let k = 0; k < 6; k++) { const x = 1.75 + k * 0.13, z = s * (0.31 - k * 0.022), g = k === 4 ? 0.17 : 0.1; t.tube([[x, 0.4, z], [x + 0.02, 0.4 - g, z * 0.97]], q => 0.035 * (1 - q) + 0.003, 5); if (k < 4) t.tube([[x - 0.1, 0.13 - k * 0.02, z * 0.82], [x - 0.09, 0.22 - k * 0.02, z * 0.84]], q => 0.03 * (1 - q) + 0.003, 5); }
    t.tube([[1.5, 0.74, s * 0.24], [1.25, 0.95, s * 0.36], [0.98, 1.05, s * 0.47], [0.72, 1.26, s * 0.5]], q => 0.09 * (1 - q) + 0.008, 8); t.tube([[1.4, 0.45, s * 0.38], [1.15, 0.46, s * 0.6], [1.0, 0.56, s * 0.7]], q => 0.055 * (1 - q) + 0.005, 6);
    t.en(0xffd23c, [1, 0, 0.5, 0.6]).boule([1.82, 0.74, s * 0.24], 0.13, 0.12, 0.1, 11, 7); t.en(0x090506, LAQUE).boule([1.905, 0.75, s * 0.275], 0.05, 0.095, 0.045, 8, 5); t.en(V2, PEAU).tube([[1.98, 0.8, s * 0.14], [1.86, 0.88, s * 0.24], [1.66, 0.86, s * 0.33]], q => 0.06 * Math.sin(Math.PI * (0.2 + 0.7 * q)) + 0.01, 7); t.boule([2.4, 0.57, s * 0.1], 0.07, 0.055, 0.055, 7, 5); t.en(0x0a0606, MAT).boule([2.46, 0.57, s * 0.11], 0.025, 0.025, 0.025, 5, 4);
  }
  t.en(OR, LAQUE); for (let k = 0; k < 5; k++) t.tube([[1.72 - k * 0.14, 0.76 + 0.02 * k, 0], [1.6 - k * 0.15, 0.95 + 0.04 * k, 0]], q => 0.06 * (1 - q) + 0.004, 5);
}
/** Mannequin de crash-test assis, origine au plancher ; `leve` : bras en l'air. */
export function mannequin(leve: boolean, grain = 1): Moule {
  const t = new Moule(grain), J = 0xf2b20a, N = 0x1c1c22, P: Matiere = [0.55, 0, 0, 0.45], mire = (o: V, r: number, n: V): void => t.fin(() => { for (let k = 0; k < 4; k++) { const u: V = Math.abs(n[1]) > 0.5 ? [1, 0, 0] : [0, 1, 0], v: V = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], q = (a: number): V => add(add(o, u, Math.sin(a) * r), v, Math.cos(a) * r), a = k * Math.PI / 2; t.en(k % 2 ? N : BLANC, P).pan(o, q(a), q(a + Math.PI / 4), q(a + Math.PI / 2), null, true); } });
  t.en(J, P).nappe((a, b) => { const A = a * TAU, y = 0.4 + 0.6 * b, w = 0.15 + 0.075 * Math.sin(b * 2.4) - 0.1 * Math.max(0, b - 0.82) * 5 * 0.6; return [-0.5 - 0.03 * b + Math.cos(A) * w * 0.72, y, -Math.sin(A) * w]; }, 10, 6, { ferme: true }); t.en(N, P).tour([-0.52, 0.52, 0], [[0.165, -0.03], [0.175, 0], [0.165, 0.03]], 10); t.tube([[-0.52, 0.98, 0], [-0.49, 1.13, 0]], 0.055, 7);
  t.en(J, P).boule([-0.465, 1.25, 0], 0.125, 0.155, 0.112, 11, 7); t.boule([-0.4, 1.17, 0], 0.085, 0.07, 0.075, 7, 4); t.en(N, P).tube([[-0.36, 1.27, -0.085], [-0.337, 1.27, 0], [-0.36, 1.27, 0.085]], 0.022, 5); mire([-0.47, 1.28, 0.114], 0.055, [0, 0, 1]); mire([-0.47, 1.28, -0.114], 0.055, [0, 0, -1]); mire([-0.372, 0.76, 0], 0.075, [1, 0, 0]);
  for (const s of [-1, 1]) {
    t.en(J, P).tube([[-0.5, 0.46, s * 0.12], [-0.28, 0.49, s * 0.135], [-0.08, 0.5, s * 0.14]], q => 0.085 - 0.02 * q, 6); t.tube([[-0.06, 0.47, s * 0.14], [0.0, 0.3, s * 0.14], [0.03, 0.1, s * 0.14]], q => 0.062 - 0.02 * q, 6); t.en(N, P).boule([-0.06, 0.5, s * 0.14], 0.072, 0.072, 0.066, 6, 4); t.boite([0.09, 0.07, s * 0.14], [0.13, 0, 0], [0, 0.04, 0], [0, 0, 0.05], 0.025); t.boule([-0.52, 0.93, s * 0.21], 0.07, 0.07, 0.07, 6, 4);
    const [e, c, m]: V[] = leve ? [[-0.52, 0.93, s * 0.22], [-0.4, 1.24, s * 0.35], [-0.3, 1.56, s * 0.4]] : [[-0.52, 0.93, s * 0.22], [-0.24, 0.72, s * 0.28], [0.08, 0.82, s * 0.15]]; t.en(J, P).tube([e, c], q => 0.052 - 0.01 * q, 5); t.tube([c, m], q => 0.043 - 0.01 * q, 5); t.en(N, P).boule(c, 0.05, 0.05, 0.05, 6, 4); t.boule(m, 0.045, 0.055, 0.04, 6, 4);
  }
  return t;
}
/** Auto tamponneuse, origine au sol, avant vers +x : boudin de caoutchouc, coque laquée à flammes, capot chromé, baquet, volant, perche. */
export function autoGeo(grain = 1): Moule {
  const t = new Moule(grain), P = 0.72, h1 = 0.78, dedans = (a: number, h: number, k = 1): V => ovale(a, 0.66 * k, 0.5 * k, 0.7, h, -0.26), bord = (a: number): number => h1 + 0.05 * Math.cos(a) + (Math.cos(a) < -0.3 ? 0.1 * (-0.3 - Math.cos(a)) : 0);
  t.en(0x1a1a1e, [0.3, 0, 0, 0.4]).tube(Array.from({ length: 26 }, (_, k) => ovale(k / 26 * TAU, 0.97, 0.71, P, 0.27)), 0.125, 6, true); t.en(ACIER, CHROME).tube(Array.from({ length: 26 }, (_, k) => ovale(k / 26 * TAU, 0.985, 0.725, P, 0.405)), 0.026, 3, true); t.en(0x101014, MAT).nappe((a, b) => ovale(a * TAU, 0.95 * (1 - b * 0.1), 0.7, P, 0.05 + 0.15 * b), 20, 1, { ferme: true });
  // coque : du boudin au bord du baquet, galbée ; deux moitiés pour que les flammes partent du nez
  for (const s of [-1, 1]) t.en(0xffffff, TEINTEE).nappe((u, b) => { const a = Math.PI * (1 - u) * -s, e = ovale(a, 0.95, 0.69, P, 0.4), i = dedans(a, bord(a)), q = 1 - Math.cos(b * Math.PI / 2), g = Math.sin(b * Math.PI / 2); return [e[0] + (i[0] - e[0]) * (q * 0.85 + b * 0.15), 0.4 + (bord(a) - 0.4) * g ** 0.9 + 0.05 * Math.sin(b * Math.PI) * Math.max(0, Math.cos(a)), e[2] + (i[2] - e[2]) * (q * 0.85 + b * 0.15)]; }, 16, 6, { inv: s < 0, z: ZONE.flammes });
  t.en(ACIER, CHROME).tube(Array.from({ length: 22 }, (_, k) => { const a = k / 22 * TAU; return dedans(a, bord(a) + 0.005); }), 0.026, 3, true); t.en(0x24262d, CUIR).nappe((a, b) => dedans(a * TAU, bord(a * TAU) - (bord(a * TAU) - 0.2) * b, 1 - 0.06 * b), 20, 2, { ferme: true }); t.en(0x1b1c21, MAT).nappe((a, b) => dedans(a * TAU, 0.2, 0.94 * (1 - b)), 16, 1, { ferme: true });
  // banquette capitonnée
  t.en(0xb01a26, CUIR).boite([-0.42, 0.37, 0], [0.25, 0.02, 0], [-0.01, 0.08, 0], [0, 0, 0.38], 0.06); for (let k = 0; k < 5; k++) t.nappe((a, b) => { const z = (k + a - 2.5) * 0.152, w = Math.sin(a * Math.PI); return [-0.72 + 0.05 * w ** 0.6 - 0.1 * b + 0.03 * Math.sin(b * Math.PI), 0.4 + 0.72 * b * (1 - 0.1 * (z / 0.38) ** 2), -z]; }, 4, 3); t.nappe((a, b) => { const z = (a * 2 - 1) * 0.38; return [-0.74 - 0.12 * b, 0.4 + 0.72 * b * (1 - 0.1 * (z / 0.38) ** 2), z]; }, 6, 2); t.en(ACIER, CHROME).tube(Array.from({ length: 9 }, (_, k): V => { const z = (k / 4 - 1) * 0.38; return [-0.82, 0.4 + 0.73 * (1 - 0.1 * (z / 0.38) ** 2), z]; }), 0.026, 6, false, true);
  // colonne et volant, tableau de bord
  t.fin(() => { t.en(ACIER, CHROME).tube([[0.42, 0.62, 0], [0.17, 0.85, 0]], 0.028, 6); const o: V = [0.17, 0.86, 0], w: V = [-0.68, 0.73, 0], u: V = [0.73, 0.68, 0], c = Array.from({ length: 16 }, (_, k): V => add(add(o, u, Math.sin(k / 16 * TAU) * 0.165), [0, 0, 1], Math.cos(k / 16 * TAU) * 0.165)); t.en(0x141418, CUIR).tube(c, 0.021, 6, true); t.en(ACIER, CHROME); for (let k = 0; k < 3; k++) t.tube([o, c[[0, 8, 12][k]]], 0.012, 4); t.en(ROUGE, LAQUE).tour(o, [[0.045, 0], [0.03, 0.02], [0, 0.025]], 8, w); });
  // phares, calandre, numéro rond, ailerons
  for (const s of [-1, 1]) { const o: V = [0.79, 0.64, s * 0.33], w: V = [0.9, 0.25, s * 0.2]; t.en(ACIER, CHROME).tour(o, [[0.05, -0.08], [0.1, 0], [0.105, 0.05], [0.085, 0.06]], 10, w); t.en(0xfff2c8, [1, 0, 0.7, 0.4]).tour(o, [[0.088, 0.05], [0.05, 0.078], [0, 0.085]], 10, w); t.en(0xff2a1a, [1, 0, 0.8, 0.4]).boule([-0.86, 0.62, s * 0.33], 0.05, 0.055, 0.06, 8, 5); t.en(0xffffff, TEINTEE).nappe((a, b) => [-0.45 - 0.5 * a, 0.72 + 0.03 * a + 0.2 * b * a ** 1.6, s * (0.55 - 0.08 * a + 0.05 * b)], 5, 2, { inv: s > 0 }); t.nappe((a, b) => [-0.45 - 0.5 * a, 0.72 + 0.03 * a + 0.2 * b * a ** 1.6, s * (0.53 - 0.08 * a + 0.05 * b)], 5, 2, { inv: s < 0 }); }
  t.fin(() => { t.en(ACIER, CHROME); for (let k = -2; k <= 2; k++) t.tube([[0.93 - 0.012 * k * k, 0.46, k * 0.055], [0.87 - 0.012 * k * k, 0.6, k * 0.05]], 0.012, 4); });
  // perche, archet et fanion
  t.en(ACIER, CHROME).tube([[-0.82, 0.5, 0], [-0.82, 1.4, 0], [-0.84, 3.2, 0], [-0.82, 5.02, 0]], q => 0.03 - 0.012 * q, 6); t.boule([-0.82, 0.68, 0], 0.07, 0.07, 0.07, 8, 5); t.en(OR, DORE).tube([[-0.96, 5.03, 0], [-0.82, 5.07, 0], [-0.68, 5.03, 0]], 0.022, 5); t.en(0xffffff, [0.2, 0, 3 / 255, 0.4]).pan([-0.83, 1.95, 0], [-1.18, 1.83, 0], [-1.18, 1.83, 0.001], [-0.83, 1.68, 0], null, true);
  return t;
}

/** Les monstres du tunnel, chacun face à +x (d'où vient le train), origine au sol ; leur éclairage est peint. */
export const MONSTRES = ['yeux', 'araignee', 'squelette', 'gluant', 'gueule'] as const;
const FEU: Matiere = [0, 0, 1, 0], VIF: Matiere = [0.9, 0, 0, 0], MOU: Matiere = [0.35, 0, 0, 0];
export function monstre(nom: typeof MONSTRES[number]): Moule {
  const t = new Moule(), dent = (a: V, b: V, r: number): void => { const m = fois(add(a, b), 0.5); t.tube([a, add(m, [0.06 * r * 4, 0, 0]), b], q => r * (1 - q) ** 0.65 + 0.004, 7); };
  if (nom === 'yeux') for (let k = 0; k < 26; k++) {
    // paires d'yeux tapies dans le noir : globe luisant, iris, fente, paupière lourde
    const s = k % 2 ? 1 : -1, x = -k * 1.05, h = 1 + (k * 37 % 17) / 17 * 4.4, z = s * (3.2 + (k * 13 % 7) / 7 * 0.7), c = [0xff2a1a, 0xffc21a, 0x9dff2a][k % 3], q = 0.12 + (k * 5 % 4) * 0.035;
    for (const d of [-1, 1]) { const w = z + d * q * 1.35; t.en(0xfff0c0, FEU, 0.6).boule([x, h, w], q, q * 0.86, q, 6, 4); t.en(c, FEU).boule([x + q * 0.42, h, w], q * 0.66, q * 0.6, q * 0.62, 5, 3); t.en(0, MAT).boule([x + q * 0.92, h, w], q * 0.2, q * 0.5, q * 0.16, 4, 2); t.en(0x2c1030, MOU).nappe((a, b) => { const A = (a - 0.5) * Math.PI, B = b * 0.9 + 0.35; return [x + q * 1.1 * Math.cos(A) * Math.cos(B), h + q * 1.05 * Math.sin(B) - d * q * 0.35 * Math.sin(A) * s, w + q * 1.12 * Math.sin(A) * -1 * Math.cos(B)]; }, 5, 2); }
  }
  if (nom === 'araignee') {
    const C = 0x4a2470, poil = (a: number, b: number): number => 0.72 + 0.5 * Math.abs(Math.sin(a * 57 + b * 8) * Math.sin(b * 31)); t.en(C, MOU).nappe((a, b) => { const A = a * TAU, B = b * Math.PI, w = 1 + 0.03 * Math.sin(A * 9) * Math.sin(B * 7); return [-1.45 + 1.65 * w * Math.sin(B) * Math.cos(A), 0.15 - 1.3 * w * Math.cos(B), -1.45 * w * Math.sin(B) * Math.sin(A)]; }, 22, 14, { ferme: true, teinte: poil }); t.en(0x5d3490, MOU).nappe((a, b) => { const A = a * TAU, B = b * Math.PI; return [0.35 + 0.88 * Math.sin(B) * Math.cos(A), -0.08 - 0.72 * Math.cos(B), -0.88 * Math.sin(B) * Math.sin(A)]; }, 16, 10, { ferme: true, teinte: poil });
    t.en(0xff7a1a, VIF); for (let k = 0; k < 5; k++) t.boule([-1.1 - k * 0.32, 1.33 - k * k * 0.05, 0], 0.16, 0.07, 0.3 - k * 0.04, 8, 5);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) { const a = 0.55 + k * 0.62, x = Math.cos(a), z = s * Math.sin(a), p: V[] = [[x * 0.55, -0.1, z * 0.6], [x * 1.25, 0.85, z * 1.25], [x * 1.95, 1.4, z * 1.95], [x * 2.55, 0.35, z * 2.55], [x * 2.95, -0.9, z * 2.95], [x * 3.15, -1.55, z * 3.1]]; t.en(C, MOU).tube(p, q => 0.17 * (1 - q * 0.82) + 0.035 * Math.cos(q * 5 * TAU) * (1 - q), 8); t.en(0xff7a1a, MOU); for (const j of [2, 4]) t.boule(p[j], 0.13 - j * 0.015, undefined, undefined, 7, 5); t.en(0x1a0c26, VIF); for (let j = 1; j < 9; j++) { const q = j / 9 * 5, i = Math.min(4, Math.floor(q)), f = q - i, o = add(p[i], add(p[i + 1], p[i], -1), f); t.tube([o, add(o, [x * 0.1, 0.2, z * 0.1])], u => 0.02 * (1 - u) + 0.002, 3); } }
      for (let k = 0; k < 4; k++) { const o: V = [1.1 - k * 0.15, 0.08 + k * 0.17, s * (0.17 + k * 0.13)], q = 0.17 - k * 0.028; t.en(0xff1a14, FEU).boule(o, q, q, q, 9, 6); t.en(0xffffff, FEU).boule(add(o, [q * 0.75, q * 0.45, 0]), q * 0.24, undefined, undefined, 5, 4); }
      t.en(0x6d42a0, MOU).boule([0.98, -0.42, s * 0.24], 0.27, 0.32, 0.2, 9, 6); t.en(0xf4e6c0, VIF).tube([[1.1, -0.6, s * 0.26], [1.3, -0.95, s * 0.27], [1.18, -1.28, s * 0.12]], q => 0.12 * (1 - q) + 0.008, 8);
    }
    t.en(0xb8b8c4, MAT).tube([[-1.4, 1.3, 0], [-1.4, 9, 0]], 0.025, 4);
  }
  if (nom === 'squelette') {
    const O = 0xeee2bd, OS: Matiere = [0.4, 0, 0, 0], os = (a: V, b: V, r: number): void => { t.tube([a, add(a, add(b, a, -1), 0.12), add(a, add(b, a, -1), 0.5), add(a, add(b, a, -1), 0.88), b], q => r * (0.75 + 0.75 * Math.abs(2 * q - 1) ** 3), 7); t.boule(b, r * 1.55, undefined, undefined, 7, 5); };
    // crâne : voûte, tempes creusées, pommettes, orbites, nez, dents, mâchoire tombante
    t.en(O, OS).nappe((a, b) => { const A = a * TAU, B = b * Math.PI, c = Math.cos(A), s = Math.sin(A), v = -Math.cos(B), r = Math.sin(B), bas = Math.max(0, -v), w = 1 - 0.3 * bas - 0.1 * Math.exp(-(((v + 0.1) / 0.3) ** 2)) * Math.abs(s) ** 3; return [-0.08 + 0.92 * r * c * (1 - 0.12 * bas) + 0.06, 3.42 + 0.9 * v, -0.76 * w * r * s]; }, 24, 16, { ferme: true, teinte: (a, b) => 0.86 + 0.18 * b - 0.14 * Math.abs(Math.sin(a * 31 + b * 13)) ** 9 });
    for (const s of [-1, 1]) { t.en(O, OS).tube([[0.66, 2.95, s * 0.2], [0.68, 2.98, s * 0.42], [0.42, 3.05, s * 0.64], [0.05, 3.1, s * 0.68]], q => 0.1 - 0.03 * q, 7); t.tube([[0.83, 3.62, s * 0.08], [0.8, 3.7, s * 0.34], [0.58, 3.62, s * 0.58]], 0.075, 7); t.en(0x050308, MAT).boule([0.63, 3.33, s * 0.32], 0.24, 0.27, 0.235, 12, 8); t.en(0x35ffc8, FEU).boule([0.82, 3.32, s * 0.31], 0.09, 0.1, 0.09, 9, 6); t.en(0x050308, MAT).tube([[0.88, 3.06, s * 0.04], [0.83, 2.9, s * 0.09]], 0.055, 6); }
    t.en(O, OS).tube(Array.from({ length: 11 }, (_, k): V => { const a = (k / 10 - 0.5) * Math.PI; return [0.28 + 0.44 * Math.cos(a), 2.18 + 0.4 * Math.abs(k / 5 - 1) ** 4, Math.sin(a) * 0.5]; }), 0.13, 8, false, true); for (let k = -4; k <= 4; k++) { const a = k * 0.23, x = Math.cos(a), z = Math.sin(a) * 0.5; t.en(k % 3 ? 0xfaf2d8 : 0xe0cf9a, VIF).boule([0.3 + 0.48 * x, 2.69, z], 0.05, 0.11, 0.055, 7, 5); t.boule([0.28 + 0.45 * x, 2.35, z * 0.95], 0.045, 0.095, 0.05, 7, 5); }
    t.en(O, OS); for (let k = 0; k < 8; k++) t.tour([-0.12, 0.62 + k * 0.19, 0], [[0.07, 0], [0.13, 0.03], [0.13, 0.1], [0.07, 0.13]], 9); for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) { const y = 1.95 - k * 0.2, r = 0.62 - 0.045 * Math.abs(k - 2.5); t.tube(Array.from({ length: 8 }, (_, j): V => { const a = j / 7 * 2.75; return [-0.12 + r * 0.6 * (1 - Math.cos(a)) * 0.95, y + 0.08 * Math.sin(a) - 0.12 * j / 7, s * r * Math.sin(a)]; }), 0.048, 6); } t.tube([[0.3, 2.02, 0], [0.12, 2.1, s * 0.35], [0, 2.06, s * 0.72]], 0.055, 6); os([0, 2.02, s * 0.72], [1.1, 2.45, s * 1.3], 0.075); os([1.1, 2.45, s * 1.3], [2.1, 2.9, s * 0.95], 0.06); t.boule([2.18, 2.93, s * 0.93], 0.12, 0.07, 0.13, 8, 5); for (let k = -2; k <= 2; k++) { const a: V = [2.2, 2.93, s * 0.93 + k * 0.05], b: V = [2.48, 3.02 - Math.abs(k) * 0.03, s * 0.93 + k * 0.13]; t.tube([a, b, [2.68, 2.86, s * 0.93 + k * 0.17]], q => 0.036 - 0.018 * q, 6); t.boule(b, 0.042, undefined, undefined, 6, 4); } t.boule([-0.05, 0.55, s * 0.24], 0.2, 0.26, 0.24, 9, 6); os([-0.05, 0.45, s * 0.3], [0.1, 0, s * 0.35], 0.08); }
    t.tube([[0.42, 1.2, 0], [0.5, 1.6, 0], [0.34, 2, 0]], 0.07, 7);
    // lambeaux de cape
    t.en(0x3a1f5c, MAT); for (const inv of [false, true]) t.nappe((a, b) => { const A = (a - 0.5) * 3.4, r = 0.85 + 0.35 * b + 0.07 * Math.sin(a * 40); return [-0.25 - r * 0.55 * Math.cos(A), 2.3 - b * (1.75 + 0.3 * Math.sin(a * 33)), r * Math.sin(A) * 1.05]; }, 22, 6, { inv });
  }
  if (nom === 'gluant') {
    const V1 = 0x55c926, SL: Matiere = [1, 0, 0, 0], corps = (a: number, b: number): V => { const A = a * TAU, h = b * 3.35, r = 1.5 * (1 - b ** 3.2) ** 0.5 + 0.55 * (1 - b) ** 6 + 0.09 * Math.sin(A * 5 + b * 9) * (1 - b); return [Math.cos(A) * r * 0.9, h, -Math.sin(A) * r * 1.05]; };
    t.en(V1, SL).nappe(corps, 28, 18, { ferme: true, teinte: (a, b) => 0.78 + 0.35 * b + 0.12 * Math.sin(a * 63 + b * 21) }); t.en(0x7ee23c, SL); for (let k = 0; k < 13; k++) { const p = corps(k / 13 + 0.02, 0.16 + (k * 5 % 9) / 14); t.boule(p, 0.12 + (k % 3) * 0.05, undefined, undefined, 8, 5); }
    // gueule : creux sombre, bourrelet, deux rangs de crocs, langue, filets de bave
    t.en(0x25030c, MAT).boule([0.92, 1.28, 0], 0.5, 0.56, 0.92, 16, 9); t.en(0x3f9c1c, SL).tube(Array.from({ length: 24 }, (_, k): V => { const a = k / 24 * TAU; return [1.24 - 0.22 * Math.cos(a) ** 2, 1.28 + Math.sin(a) * 0.58, Math.cos(a) * 0.96]; }), 0.12, 8, true); for (let k = -4; k <= 4; k++) { const z = k * 0.2, e = Math.sqrt(1 - (k / 5) ** 2) * 0.52; t.en(0xfff6dc, VIF); dent([1.38 - 0.012 * k * k, 1.3 + e, z], [1.42 - 0.012 * k * k, 1.3 + e - 0.34 - (k % 2 ? 0 : 0.12), z], 0.085); if (k % 2) dent([1.36 - 0.012 * k * k, 1.26 - e, z], [1.4 - 0.012 * k * k, 1.26 - e + 0.3, z], 0.075); }
    t.en(0xe2436e, VIF).tube([[0.9, 0.95, 0], [1.4, 0.92, 0.05], [1.75, 0.62, 0.12], [1.85, 0.2, 0.18]], q => 0.26 - 0.15 * q, 9); t.en(0xa6f05a, VIF); for (const z of [-0.5, 0.36, 0.66]) t.tube([[1.36, 1.7, z], [1.42, 1.3, z], [1.42, 0.95, z]], q => 0.035 - 0.015 * Math.sin(q * Math.PI) + 0.03 * q ** 8, 6);
    // yeux au bout de tiges
    for (const [z, h, q] of [[0, 3.75, 0.46], [-0.85, 3.2, 0.3], [0.9, 3.35, 0.34]] as const) { t.en(V1, SL).tube([[0.1, 2.6, z * 0.6], [0.3, h - 0.55, z * 0.95], [0.55, h, z]], u => 0.24 - 0.08 * u, 9); t.en(0xfff3c4, VIF, 1.2).boule([0.62, h, z], q, q, q, 14, 9); t.en(0xff5a1a, VIF, 1.2).boule([0.62 + q * 0.5, h, z], q * 0.58, q * 0.6, q * 0.6, 11, 7); t.en(0x050505, MAT).boule([0.62 + q * 0.96, h, z], q * 0.16, q * 0.3, q * 0.28, 8, 5); t.en(V1, SL, 0.8).nappe((a, b) => { const A = a * TAU, B = b * 1.05; return [0.62 - q * 0.12 + q * 1.1 * Math.sin(B) * Math.cos(A), h + q * 1.08 * Math.cos(B), z + q * 1.1 * Math.sin(B) * Math.sin(A)]; }, 12, 4, { ferme: true, inv: false }); }
    for (const s of [-1, 1]) { t.en(V1, SL).tube([[0.2, 1.8, s * 1.2], [0.9, 2.35, s * 1.85], [1.6, 2.5, s * 2], [2.4, 2.1, s * 1.75]], q => 0.3 - 0.12 * q + 0.03 * Math.sin(q * 19), 9); for (let k = -1; k <= 2; k++) { t.en(V1, SL).tube([[2.35, 2.12, s * 1.76], [2.62, 2.2, s * 1.75 + k * 0.17 - 0.08], [2.85, 2.02, s * 1.72 + k * 0.23 - 0.1]], q => 0.11 - 0.03 * q, 7); t.en(0xf2e4be, VIF); dent([2.83, 2.04, s * 1.72 + k * 0.23 - 0.1], [2.99, 1.72, s * 1.7 + k * 0.23 - 0.1], 0.06); } }
  }
  if (nom === 'gueule') {
    const C = 0xb4242a, GO: Matiere = [0.8, 0, 0, 0], anneau = (q: number, e: number, x: number, s: number): void => t.tube(Array.from({ length: 32 }, (_, k): V => { const a = k / 32 * TAU; return [x + 0.06 * Math.sin(a * 7), 2.6 + Math.sin(a) * q * 0.9, Math.cos(a) * q]; }), e, s, true);
    t.en(C, GO); anneau(2.65, 0.68, 0, 11); t.en(0xe2586a, GO); anneau(2.12, 0.3, 0.42, 9); t.en(0x8a141c, GO); for (let k = 0; k < 24; k++) { const a = k * 2.399, r = 2.75 + 0.4 * Math.sin(k * 3.1); t.boule([0.4 - (r - 2.6) * 0.5, 2.6 + Math.sin(a) * r * 0.92, Math.cos(a) * r], 0.17 + (k % 4) * 0.045, undefined, undefined, 8, 5); }
    for (let k = 0; k < 22; k++) { const a = (k + 0.5) / 22 * TAU, l = k % 2 ? 0.95 : 1.35; t.en(0xfff0cc, VIF); t.tube([[0.5, 2.6 + Math.sin(a) * 1.85, Math.cos(a) * 2.07], [0.82, 2.6 + Math.sin(a) * (1.85 - l * 0.5), Math.cos(a) * (2.07 - l * 0.5)], [0.86, 2.6 + Math.sin(a) * (1.85 - l), Math.cos(a) * (2.07 - l)]], q => 0.24 * (1 - q) ** 0.7 + 0.008, 8); }
    for (const s of [-1, 1]) { t.en(C, GO).boule([-0.1, 5.75, s * 1.5], 0.85, 0.95, 0.95, 14, 9); t.en(0xffdf30, FEU).boule([0.3, 5.75, s * 1.48], 0.64, 0.6, 0.66, 16, 10); t.en(0xff5a10, FEU).boule([0.66, 5.73, s * 1.42], 0.32, 0.42, 0.36, 12, 8); t.en(0, MAT).boule([0.92, 5.73, s * 1.38], 0.08, 0.36, 0.1, 9, 6); t.en(0x6a0f14, GO).tube([[0.95, 5.95, s * 0.5], [0.95, 6.25, s * 1.2], [0.55, 6.75, s * 2.4]], q => 0.34 * Math.sin(Math.PI * (0.2 + 0.7 * q)) + 0.05, 9); t.en(0xe0cc98, VIF).tube(Array.from({ length: 11 }, (_, k): V => { const q = k / 10; return [-0.4 + 0.3 * q, 6 + 1.9 * q ** 1.5, s * (2.2 + 1.2 * Math.sin(q * 1.9))]; }), q => (0.46 * (1 - q) + 0.02) * (1 + 0.08 * Math.cos(q * 10 * Math.PI)), 10); }
    t.en(C, GO).nappe((a, b) => { const A = a * TAU, B = b * Math.PI; return [-0.7 + 1 * Math.sin(B) * Math.cos(A), 5.6 - 1.2 * Math.cos(B), -2.5 * Math.sin(B) * Math.sin(A)]; }, 18, 10, { ferme: true });
  }
  return t.peindre([0.72, -0.42, 0.34], 0.16, 1.9);
}

/** Gerbe de la chute d'eau : filets d'eau de part et d'autre du wagon, posés par `poserGerbe`. Un filet est un fuseau à trois pans (cinq sommets :
 *  queue, anneau, tête), étiré le long de sa vitesse ; des gouttes rondes se lisaient comme des billes grises. */
const FILETS = 720, gd = new Float32Array(FILETS * 5);
export function gerbeGeo(): THREE.BufferGeometry {
  const t = new Moule(); for (let i = 0; i < FILETS; i++) {
    const s = t.p.length / 3, k = i * 5, bleu = i % 4 === 0, c = (v: number): number[] => bleu ? [0.62 * v, 0.82 * v, 0.95 * v] : [0.9 * v, 0.97 * v, v]; for (const v of [0.8, 1, 0.92, 0.78, 1]) { t.p.push(0, -5, 0); t.c.push(...c(v)); }
    for (let j = 0; j < 3; j++) { const m = 1 + j, n = 1 + (j + 1) % 3; t.i.push(s, s + n, s + m, s + 4, s + m, s + n); } gd[k] = (i * 0.618) % 1; gd[k + 1] = (i * 0.7548) % 1; gd[k + 2] = i % 2 ? 1 : -1; gd[k + 3] = 0.018 + 0.045 * ((i * 0.5698) % 1) ** 2; gd[k + 4] = (i * 0.3247) % 1;
  }
  const g = t.geo(false); (g.getAttribute('position') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage); g.boundingBox!.set(new THREE.Vector3(BASSIN.x0 - 8, 0, -BASSIN.y1 - 8), new THREE.Vector3(BASSIN.x1 + 8, 8, -BASSIN.y0 + 8)); g.boundingBox!.getBoundingSphere(g.boundingSphere!); return g;
}
/** La gerbe à l'âge `t` (s), le wagon étant entré dans l'eau à x0 et rendu à x (l'écume le suit) ; fausse quand elle est retombée. Un filet
 *  s'amincit en approchant de `oeil` et disparaît à 1,5 m : près de la caméra du passager, il barrait l'écran d'une lame blanche. */
export function poserGerbe(o: THREE.Mesh, t: number, x0: number, x: number, y: number, oeil: THREE.Vector3): boolean {
  const p = o.geometry.getAttribute('position') as THREE.BufferAttribute, a = p.array as Float32Array; let vivante = false;
  for (let i = 0; i < FILETS; i++) {
    const k = i * 5, j = i * 15, age = t - gd[k] * 1.1, vh = 3 + 7.5 * gd[k + 1] ** 1.6, vl = 0.7 + 4 * gd[k + 4] * (1 - 0.4 * gd[k + 1]), h = 0.4 + vh * age - 4.9 * age * age;
    if (age <= 0 || h <= 0.3) { vivante ||= age <= 0; a.fill(-5, j, j + 15); continue; } vivante = true;
    const vx = -1.5 - 3 * gd[k + 1], vy = vh - 9.8 * age, vz = -gd[k + 2] * vl, v = Math.hypot(vx, vy, vz), dx = vx / v, dy = vy / v, dz = vz / v, l = Math.hypot(dx, dz);
    const X = x0 + (x - x0) * gd[k] + vx * age, Z = -(y + gd[k + 2] * (0.8 + vl * age)), pres = Math.hypot(X - oeil.x, h - oeil.y, Z - oeil.z), r = Math.min(gd[k + 3] * (1.3 - 0.5 * Math.min(1, age)), 0.006 * Math.max(0, pres - 1.5)), long = (0.05 + 0.028 * v) * Math.min(1, pres / 6), ux = -dz / l, uz = dx / l, wx = -uz * dy, wy = uz * dx - ux * dz, wz = ux * dy;
    a[j] = X - dx * long; a[j + 1] = h - dy * long; a[j + 2] = Z - dz * long; a[j + 12] = X + dx * long * 0.4; a[j + 13] = h + dy * long * 0.4; a[j + 14] = Z + dz * long * 0.4;
    for (let m = 0; m < 3; m++) { const q = m * TAU / 3, c = Math.cos(q) * r, s = Math.sin(q) * r, n = j + 3 + 3 * m; a[n] = X + ux * c + wx * s; a[n + 1] = h + wy * s; a[n + 2] = Z + uz * c + wz * s; }
  }
  p.needsUpdate = true; return vivante;
}
