// Les dix lévriers de la course (docs/domaines/jeu/levriers.md), en un seul maillage à squelette. Au montage, un chien au repos est sculpté :
// des tubes posés sur une même surface lisse (torse, muscles, os fondus ensemble), si bien que cuisses, épaules et cou sortent du corps sans
// couture. Ensuite rien n'est récrit que les os : 29 par chien, dans une texture, un seul appel de dessin. Repère d'un chien : x vers
// l'avant, y vers le haut, z vers sa droite, le sol à 0. Rien n'est alloué par image.
import * as THREE from 'three';
import type { Robe } from '@shared/levriers';

/** Les casaques, dans l'ordre des numéros : fond, chiffre. */
export const CASAQUES: readonly (readonly [number, number])[] = [[0xd8202c, 0xffffff], [0x1f5fd0, 0xffffff], [0xf4f4f0, 0x16171c], [0x17181d, 0xffffff], [0xf5871f, 0x16171c], [0x1f9d55, 0xffffff], [0xf6cf1c, 0x16171c], [0xe95fa6, 0xffffff], [0x7a3fc4, 0xffffff], [0x35c3d6, 0x16171c]];
export const SABLE = 0xcfae7c;
const N = 10;

// ------------------------------------------------------------------ le chien au repos
type V3 = [number, number, number];
/** Os, et l'articulation (x, y, écart au milieu) autour de laquelle chacun tourne. Les pattes : gauche, puis droite. */
const BASSIN = 0, REINS = 1, POITRAIL = 2, COU1 = 3, COU2 = 4, TETE = 5, MACHOIRE = 6, OREILLES = 7, QUEUE = 9, AVANT = 12, ARRIERE = 20, OMBRE = 28, OS = 29;
const EPAULE: V3 = [0.3, 0.54, 0.07], COUDE: V3 = [0.195, 0.405, 0.078], POIGNET: V3 = [0.225, 0.145, 0.072], DOIGT: V3 = [0.236, 0.03, 0.07];
const HANCHE: V3 = [-0.34, 0.585, 0.068], GENOU: V3 = [-0.245, 0.385, 0.092], JARRET: V3 = [-0.43, 0.205, 0.08], ORTEIL: V3 = [-0.4, 0.03, 0.08];
const COU: V3 = [0.33, 0.65, 0], NUQUE: V3 = [0.43, 0.79, 0], CRANE: V3 = [0.525, 0.895, 0], GOND: V3 = [0.57, 0.878, 0], OREILLE: V3 = [0.515, 0.94, 0.034], CROUPE: V3 = [-0.455, 0.6, 0];
const CASSE_AV: V3 = [0.1, 0.63, 0], CASSE_AR: V3 = [-0.15, 0.65, 0], DIR_QUEUE = [-0.5, -0.866] as const, L_QUEUE = 0.17;

/** Torse, de la croupe au poitrail : x, hauteur du milieu, demi-largeur, demi-hauteur. Poitrail profond, ventre levretté, reins en arche. */
const TORSE: readonly (readonly [number, number, number, number])[] = [[-0.465, 0.602, 0.034, 0.042], [-0.43, 0.606, 0.062, 0.076], [-0.36, 0.622, 0.082, 0.098], [-0.25, 0.645, 0.08, 0.088], [-0.12, 0.652, 0.077, 0.084], [0, 0.63, 0.09, 0.112], [0.12, 0.598, 0.104, 0.15], [0.23, 0.578, 0.102, 0.17], [0.33, 0.59, 0.084, 0.145], [0.4, 0.62, 0.052, 0.09], [0.435, 0.64, 0.02, 0.035]];
const cubique = (a: number, b: number, c: number, d: number, k: number): number => b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a)));
const station = (l: readonly (readonly number[])[], x: number, q: number): number => { let i = 0; while (i < l.length - 2 && x > l[i + 1][0]) i++; const k = Math.max(0, Math.min(1, (x - l[i][0]) / (l[i + 1][0] - l[i][0]))); return cubique(l[Math.max(0, i - 1)][q], l[i][q], l[i + 1][q], l[Math.min(l.length - 1, i + 2)][q], k); };
const dTorse = (x: number, y: number, z: number): number => {
  const X = Math.max(-0.465, Math.min(0.435, x)), a = Math.max(0.012, station(TORSE, X, 2)), b = Math.max(0.012, station(TORSE, X, 3)), u = z / a, v = (y - station(TORSE, X, 1)) / b;
  return (Math.sqrt(u * u + v * v) - 1) * Math.min(a, b) + Math.abs(x - X);
};
/** Un os habillé : du point a au point b, rayon ra puis rb, aplati en largeur. */
const dOs = (x: number, y: number, z: number, a: V3, b: V3, ra: number, rb: number, plat = 1): number => {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz)));
  const X = x - a[0] - t * ux, Y = y - a[1] - t * uy, Z = (z - a[2] - t * uz) / plat; return (Math.sqrt(X * X + Y * Y + Z * Z) - (ra + (rb - ra) * t)) * Math.min(1, plat);
};
interface Forme { os: number; fond: number; d: (x: number, y: number, z: number) => number; /** Entre dans la surface sous la casaque. */ gros: boolean }
const F = (os: number, fond: number, a: V3, b: V3, ra: number, rb: number, plat = 1, gros = false): Forme => ({ os, fond, d: (x, y, z) => dOs(x, y, z, a, b, ra, rb, plat), gros });
// un seul côté est décrit ; l'autre est son reflet
const FORMES: readonly Forme[] = [
  F(AVANT, 0.05, [0.2, 0.67, 0.05], EPAULE, 0.055, 0.056, 0.75, true), F(AVANT, 0.035, EPAULE, COUDE, 0.05, 0.036, 0.8, true), F(AVANT + 1, 0.02, COUDE, [0.212, 0.27, 0.075], 0.031, 0.0215), F(AVANT + 1, 0.02, [0.212, 0.27, 0.075], POIGNET, 0.0205, 0.0165), F(AVANT + 1, 0.012, POIGNET, POIGNET.map((v, i) => v + (i ? 0.002 : 0.004)) as V3, 0.0195, 0.0195), F(AVANT + 2, 0.015, POIGNET, DOIGT, 0.0155, 0.0165), F(AVANT + 3, 0.015, [0.243, 0.024, 0.07], [0.283, 0.018, 0.071], 0.0215, 0.0165, 1.12),
  F(ARRIERE, 0.05, HANCHE, [-0.3, 0.47, 0.088], 0.098, 0.074, 0.62, true), F(ARRIERE, 0.045, [-0.36, 0.52, 0.075], [-0.33, 0.42, 0.088], 0.07, 0.045, 0.62), F(ARRIERE, 0.04, [-0.3, 0.47, 0.088], GENOU, 0.066, 0.038, 0.75), F(ARRIERE + 1, 0.03, GENOU, [-0.33, 0.302, 0.088], 0.038, 0.032, 0.85), F(ARRIERE + 1, 0.025, [-0.33, 0.302, 0.088], JARRET, 0.031, 0.0155), F(ARRIERE + 1, 0.012, [-0.438, 0.215, 0.08], JARRET, 0.0185, 0.0185), F(ARRIERE + 2, 0.015, JARRET, ORTEIL, 0.0165, 0.0165), F(ARRIERE + 3, 0.015, [-0.393, 0.024, 0.08], [-0.352, 0.018, 0.081], 0.0215, 0.0165, 1.12),
  F(BASSIN, 0.05, [-0.43, 0.615, 0], [-0.475, 0.59, 0], 0.045, 0.024),
  F(COU1, 0.06, [0.31, 0.62, 0], NUQUE, 0.098, 0.062, 0.72), F(COU2, 0.04, NUQUE, [0.5, 0.88, 0], 0.062, 0.05, 0.8),
  F(TETE, 0.035, [0.52, 0.9, 0], [0.575, 0.902, 0], 0.05, 0.043, 0.95), F(TETE, 0.03, [0.59, 0.893, 0], [0.76, 0.868, 0], 0.036, 0.0185, 0.9), F(TETE, 0.006, [0.775, 0.876, 0], [0.779, 0.875, 0], 0.0125, 0.0115),
];
const fondre = (a: number, b: number, k: number): number => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; };
/** Distance signée à la surface du chien ; `gros` : sans les membres (sous la casaque). */
export function surface(x: number, y: number, z: number, gros = false): number { const Z = Math.abs(z); let d = dTorse(x, y, Z); for (const f of FORMES) if (!gros || f.gros || f.os === COU1) d = fondre(d, f.d(x, y, Z), f.fond); return d; }
const G: V3 = [0, 0, 0];
function pente(x: number, y: number, z: number, gros: boolean): void { const e = 0.003; G[0] = surface(x + e, y, z, gros) - surface(x - e, y, z, gros); G[1] = surface(x, y + e, z, gros) - surface(x, y - e, z, gros); G[2] = surface(x, y, z + e, gros) - surface(x, y, z - e, gros); const l = Math.sqrt(G[0] * G[0] + G[1] * G[1] + G[2] * G[2]) || 1; G[0] /= l; G[1] /= l; G[2] /= l; }

/** Ce que les os se partagent d'un point : l'inverse de la distance à ce que chacun porte. Le même point a les mêmes parts, quel que soit le tube. */
const hors = (x: number, a: number, b: number): number => Math.max(0, a - x, x - b) * 0.32;
function parts(x: number, y: number, z: number, veste = false): [number[], number[]] {
  const Z = Math.abs(z), cote = z > 0 ? 4 : 0, t = dTorse(x, y, Z), m = new Map<number, number>([[BASSIN, t + hors(x, -1, CASSE_AR[0])], [REINS, t + hors(x, CASSE_AR[0], CASSE_AV[0])], [POITRAIL, t + hors(x, CASSE_AV[0], 0.38)]]);
  // la casaque suit le dos, pas les pattes
  if (!veste) for (const f of FORMES) { const o = f.os >= AVANT ? f.os + cote : f.os, d = f.d(x, y, Z); m.set(o, Math.min(m.get(o) ?? 9, d)); }
  const l = [...m].sort((a, b) => a[1] - b[1]).slice(0, 4), p = l.map(q => Math.exp((l[0][1] - q[1]) / 0.016)), s = p.reduce((a, b) => a + b, 0); return [l.map(q => q[0]), p.map(q => q / s)];
}

// ------------------------------------------------------------------ le maillage
const PEAU = 0, NEZ = 1, OEIL = 2, REFLET = 3, OREILLE_P = 4, LANGUE = 5, TISSU = 6, LISERE = 7, OMBRE_P = 8, MACHOIRE_P = 9, QUEUE_P = 10;
interface Sculpture { p: number[]; n: number[]; os: number[]; part: number[]; /** Ce qu'est chaque sommet, et un réel de plus (ombre, place le long). */ quoi: number[]; plus: number[]; idx: number[] }
const vide = (): Sculpture => ({ p: [], n: [], os: [], part: [], quoi: [], plus: [], idx: [] });
function point(s: Sculpture, x: number, y: number, z: number, nx: number, ny: number, nz: number, o: number[], w: number[], quoi: number, plus = 0): number {
  const i = s.quoi.length; s.p.push(x, y, z); s.n.push(nx, ny, nz); for (let k = 0; k < 4; k++) { s.os.push(o[k] ?? 0); s.part.push(w[k] ?? 0); } s.quoi.push(quoi); s.plus.push(plus); return i;
}
/** Le dessous de la casaque est rentré : jamais deux surfaces à la même place. */
const VESTE = [-0.205, 0.165] as const;
const rentre = (x: number, y: number): number => y > 0.44 && x > VESTE[0] + 0.01 && x < VESTE[1] - 0.008 ? 0.014 : 0;
/** Un tube autour d'une ligne [x, y, z, rayon en largeur, rayon en hauteur], posé sur la surface ; ce qui est enfoui le reste. */
function tube(s: Sculpture, ligne: readonly (readonly number[])[], anneaux: number, cotes: number, quoi = PEAU, fixe?: [number[], number[]]): void {
  const L = [0]; for (let i = 1; i < ligne.length; i++) L.push(L[i - 1] + Math.hypot(ligne[i][0] - ligne[i - 1][0], ligne[i][1] - ligne[i - 1][1], ligne[i][2] - ligne[i - 1][2])); const l = ligne.map((q, i) => [L[i], ...q]), total = L[L.length - 1], d0 = s.quoi.length;
  const en = (u: number, q: number): number => station(l, u * total, q + 1);
  const poser = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number): void => {
    if (quoi === PEAU) {
      const x0 = x, y0 = y, z0 = z; let d = surface(x, y, z);
      if (d > -0.03) for (let k = 0; k < 7; k++) { pente(x, y, z, false); x -= G[0] * d * 0.9; y -= G[1] * d * 0.9; z -= G[2] * d * 0.9; d = surface(x, y, z); }
      if (Math.hypot(x - x0, y - y0, z - z0) > 0.08) { x = x0; y = y0; z = z0; }
      pente(x, y, z, false); const r = rentre(x, y), [o, w] = parts(x, y, z); point(s, x - G[0] * r, y - G[1] * r, z - G[2] * r, G[0], G[1], G[2], o, w, x > 0.762 && y > 0.8 ? NEZ : PEAU, u);
    } else point(s, x, y, z, nx, ny, nz, fixe![0], fixe![1], quoi, u);
  };
  for (let i = 0; i < anneaux; i++) {
    const u = i / (anneaux - 1), x = en(u, 0), y = en(u, 1), z = en(u, 2), a = en(u, 3), b = en(u, 4), e = 0.01; let tx = en(Math.min(1, u + e), 0) - en(Math.max(0, u - e), 0), ty = en(Math.min(1, u + e), 1) - en(Math.max(0, u - e), 1); const q = Math.hypot(tx, ty) || 1; tx /= q; ty /= q;
    for (let j = 0; j < cotes; j++) { const c = Math.cos(j / cotes * 2 * Math.PI), v = Math.sin(j / cotes * 2 * Math.PI); poser(x - ty * v * b, y + tx * v * b, z + c * a, -ty * v, tx * v, c, u); }
  }
  poser(en(0, 0), en(0, 1), en(0, 2), -1, 0, 0, 0); poser(en(1, 0), en(1, 1), en(1, 2), 1, 0, 0, 1);
  for (let i = 0; i < anneaux - 1; i++) for (let j = 0; j < cotes; j++) { const p = d0 + i * cotes + j, r = d0 + i * cotes + (j + 1) % cotes; s.idx.push(p, p + cotes, r, r, p + cotes, r + cotes); }
  const b0 = d0 + anneaux * cotes, f = d0 + (anneaux - 1) * cotes; for (let j = 0; j < cotes; j++) s.idx.push(b0, d0 + j, d0 + (j + 1) % cotes, b0 + 1, f + (j + 1) % cotes, f + j);
}
/** Un point de la casaque : sur le flanc `c`, à (x, y), à `haut` m au-dessus du poil. */
function surFlanc(s: Sculpture, x: number, y: number, c: number, haut: number, quoi: number): number {
  let a = 0, b = 0.3; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (surface(x, y, m, true) < haut) a = m; else b = m; }
  pente(x, y, a, true); const [o, w] = parts(x, y, a * c, true); return point(s, x, y, a * c, G[0], G[1], G[2] * c, o, w, quoi);
}
/** `fin` faux : le chien vu de loin, deux fois moins d'anneaux et de côtés. */
function sculpter(fin: boolean): Sculpture {
  const s = vide(), e2 = (n: number): number => fin ? n : Math.ceil(n * 0.55), D = (l: V3, k: number): number[] => [l[0], l[1], l[2] * k];
  tube(s, TORSE.map(t => [t[0], t[1], 0, t[2], t[3]]), e2(27), e2(18));
  tube(s, [[0.29, 0.6, 0, 0.05, 0.06], [0.35, 0.68, 0, 0.065, 0.088], [0.43, 0.79, 0, 0.046, 0.06], [0.495, 0.878, 0, 0.04, 0.05], [0.55, 0.905, 0, 0.044, 0.046], [0.61, 0.892, 0, 0.034, 0.038], [0.69, 0.879, 0, 0.024, 0.027], [0.75, 0.871, 0, 0.018, 0.02], [0.785, 0.873, 0, 0.007, 0.008]], e2(25), e2(14));
  for (const c of [-1, 1]) {
    tube(s, [[0.215, 0.63, 0.05 * c, 0.03, 0.05], [...D(EPAULE, c), 0.045, 0.06], [0.235, 0.45, 0.077 * c, 0.035, 0.05], [...D(COUDE, c), 0.03, 0.036], [0.212, 0.27, 0.075 * c, 0.021, 0.022], [...D(POIGNET, c), 0.018, 0.019], [0.231, 0.08, 0.071 * c, 0.016, 0.016], [0.243, 0.03, 0.07 * c, 0.02, 0.02], [0.272, 0.02, 0.071 * c, 0.022, 0.018], [0.297, 0.016, 0.071 * c, 0.008, 0.007]], e2(22), e2(10));
    tube(s, [[-0.36, 0.62, 0.05 * c, 0.03, 0.06], [-0.33, 0.52, 0.085 * c, 0.05, 0.095], [-0.27, 0.42, 0.09 * c, 0.038, 0.06], [-0.268, 0.365, 0.091 * c, 0.032, 0.042], [-0.34, 0.29, 0.087 * c, 0.027, 0.03], [...D(JARRET, c), 0.017, 0.02], [-0.418, 0.12, 0.08 * c, 0.016, 0.017], [-0.396, 0.034, 0.08 * c, 0.019, 0.02], [-0.365, 0.02, 0.081 * c, 0.022, 0.018], [-0.338, 0.016, 0.081 * c, 0.008, 0.007]], e2(23), e2(10));
    const e = c > 0 ? 1 : 0, o: [number[], number[]] = [[OREILLES + e], [1]];
    tube(s, [[0.512, 0.93, 0.03 * c, 0.013, 0.022], [0.508, 0.955, 0.037 * c, 0.009, 0.025], [0.503, 0.985, 0.044 * c, 0.006, 0.019], [0.497, 1.018, 0.05 * c, 0.003, 0.004]], e2(6), e2(7), OREILLE_P, o);
    // l'œil, sombre et bombé, et son éclat
    const ex = 0.593, ey = 0.9135, n = 7; let a = 0.02, b = 0.08; for (let k = 0; k < 20; k++) { const m = (a + b) / 2; if (surface(ex, ey, m) < 0) a = m; else b = m; }
    const centre = point(s, ex + 0.002, ey, (a + 0.0058) * c, 0.3, 0.2, 0.93 * c, [TETE], [1], OEIL); for (let j = 0; j < n; j++) { const t = j / n * 2 * Math.PI, u = Math.cos(t), v = Math.sin(t); point(s, ex + u * 0.0135, ey + v * 0.0105, (a - 0.002) * c, u * 0.7, v * 0.7, 0.6 * c, [TETE], [1], OEIL); }
    for (let j = 0; j < n; j++) { const p = centre + 1 + j, q = centre + 1 + (j + 1) % n; if (c > 0) s.idx.push(centre, p, q); else s.idx.push(centre, q, p); }
    const r = s.quoi.length; for (const [u, v] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) point(s, ex + 0.0045 + u * 0.0028, ey + 0.004 + v * 0.0028, (a + 0.0068) * c, 0.2, 0.7, 0.7 * c, [TETE], [1], REFLET); if (c > 0) s.idx.push(r, r + 1, r + 2, r, r + 2, r + 3); else s.idx.push(r, r + 2, r + 1, r, r + 3, r + 2);
  }
  // mâchoire du bas et langue
  tube(s, [[0.575, 0.874, 0, 0.022, 0.016], [0.64, 0.862, 0, 0.018, 0.012], [0.71, 0.852, 0, 0.013, 0.009], [0.752, 0.85, 0, 0.005, 0.004]], e2(7), e2(7), MACHOIRE_P, [[MACHOIRE], [1]]);
  { const d = s.quoi.length, l = [[0.62, 0.873, 0.01], [0.67, 0.868, 0.0125], [0.71, 0.8635, 0.0125], [0.738, 0.861, 0.01], [0.75, 0.86, 0.005]]; for (const f of [1, -1]) for (const [x, y, r] of l) for (const c of [-1, 1]) point(s, x, y + f * 0.0015, c * r, 0.2, f, 0, [MACHOIRE], [1], LANGUE); for (let f = 0; f < 2; f++) for (let i = 0; i < 4; i++) { const p = d + f * 10 + i * 2; if (f) s.idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); else s.idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); } }
  // queue : longue et fine, sur trois os
  { const d = s.quoi.length, l = 0.54, n = e2(13); const ligne = [0, 1, 2, 3, 4].map(i => { const u = i / 4, r = 0.021 * (1 - 0.72 * u); return [CROUPE[0] + 0.02 + DIR_QUEUE[0] * l * u, CROUPE[1] + 0.012 + DIR_QUEUE[1] * l * u, 0, r, r]; }); tube(s, ligne, n, e2(7), QUEUE_P, [[QUEUE], [1]]);
    for (let i = d; i < s.quoi.length; i++) { const u = s.plus[i] * l / L_QUEUE, k = Math.max(0, Math.min(2, u - 0.5)), a = Math.min(1, Math.floor(k)), f = k - a; s.os.splice(i * 4, 4, QUEUE + a, QUEUE + a + 1, 0, 0); s.part.splice(i * 4, 4, 1 - f, f, 0, 0); } }
  // casaque : un étui sur la même surface, un peu au large, bordé d'un liseré
  { const d = s.quoi.length, X: [number, number][] = [[VESTE[0], LISERE], [VESTE[0] + 0.013, LISERE], [VESTE[0] + 0.0131, TISSU]]; const pas = fin ? 11 : 4; for (let i = 1; i < pas; i++) X.push([VESTE[0] + 0.013 + (VESTE[1] - VESTE[0] - 0.026) * i / pas, TISSU]); X.push([VESTE[1] - 0.0131, TISSU], [VESTE[1] - 0.013, LISERE], [VESTE[1], LISERE]); const n = e2(24);
    for (const [x, quoi] of X) for (let j = 0; j < n; j++) {
      const t = j / n * 2 * Math.PI, c = Math.cos(t), v = Math.sin(t), yc = station(TORSE, x, 1), bord = x === VESTE[0] || x === VESTE[1] ? 0.001 : 0.0075; let a = 0.02, b = 0.3; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (surface(x, yc + v * m, c * m, true) < bord) a = m; else b = m; }
      const y = yc + v * a, z = c * a; pente(x, y, z, true); const [o, w] = parts(x, y, z, true); point(s, x, y, z, G[0], G[1], G[2], o, w, quoi);
    }
    for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < n; j++) { const p = d + i * n + j, r = d + i * n + (j + 1) % n; s.idx.push(p, p + n, r, r, p + n, r + n); } }
  // ombre au sol : trois anneaux, du plus sombre à rien ; transparente, elle reste juste dans l'ombre d'un immeuble
  { const d = point(s, 0, 0, 0, 0, 1, 0, [OMBRE], [1], OMBRE_P, 0.4), n = 14, R: number[][] = [[0.36, 0.1, 0.45], [0.55, 0.2, 0.62], [0.72, 0.29, 0.84], [0.88, 0.38, 1]]; for (const [a, b, k] of R) for (let j = 0; j < n; j++) { const t = j / n * 2 * Math.PI; point(s, Math.cos(t) * a, -0.0035 * k, Math.sin(t) * b, 0, 1, 0, [OMBRE], [1], OMBRE_P, k); }
    for (let j = 0; j < n; j++) { const q = (j + 1) % n; s.idx.push(d, d + 1 + q, d + 1 + j); for (let i = 0; i < R.length - 1; i++) { const p = d + 1 + i * n; s.idx.push(p + j, p + q, p + n + j, p + q, p + n + q, p + n + j); } } }
  return s;
}
/** Le trait de chaque chiffre, dans un cadre de 0,56 sur 1 : des arcs [centre x, y, rayons, de, à (tours)] et des points. */
const arc = (x: number, y: number, a: number, b: number, de: number, vers: number, n: number): number[][] => Array.from({ length: n + 1 }, (_, i) => { const t = (de + (vers - de) * i / n) * 2 * Math.PI; return [x + a * Math.cos(t), y + b * Math.sin(t)]; });
const CHIFFRES: readonly number[][][][] = [
  [arc(0.28, 0.5, 0.21, 0.43, 0, 1, 18)], [[[0.1, 0.74], [0.32, 0.93], [0.32, 0.07]]], [[...arc(0.28, 0.7, 0.2, 0.23, 0.45, -0.1, 8), [0.08, 0.08], [0.5, 0.08]]],
  [[...arc(0.26, 0.72, 0.19, 0.21, 0.42, -0.25, 9)], [...arc(0.26, 0.29, 0.22, 0.22, 0.25, -0.42, 9)]], [[[0.36, 0.93], [0.06, 0.3], [0.52, 0.3]], [[0.38, 0.56], [0.38, 0.07]]],
  [[[0.47, 0.92], [0.13, 0.92], [0.11, 0.53], ...arc(0.27, 0.34, 0.21, 0.27, 0.3, -0.42, 10)]], [[[0.42, 0.93], [0.17, 0.62], ...arc(0.28, 0.31, 0.2, 0.24, 0.42, -0.6, 14)]], [[[0.06, 0.92], [0.5, 0.92], [0.2, 0.07]]],
  [arc(0.28, 0.72, 0.17, 0.2, 0, 1, 14), arc(0.28, 0.29, 0.21, 0.22, 0, 1, 14)], [[...arc(0.28, 0.69, 0.2, 0.24, 0.92, -0.08, 14), [0.39, 0.38], [0.14, 0.07]]],
];
/** Le numéro `n`, cousu sur les deux flancs. */
function broder(n: number): Sculpture {
  const s = vide(), c = String(n), H = 0.165, w = 0.052;
  for (const flanc of [-1, 1]) for (let k = 0; k < c.length; k++) for (const t of CHIFFRES[+c[k]]) {
    const o = (k - (c.length - 1) / 2) * 0.62 - 0.28, L: number[] = []; const ferme = Math.hypot(t[0][0] - t[t.length - 1][0], t[0][1] - t[t.length - 1][1]) < 1e-6;
    // un trait droit est coupé court, pour suivre la rondeur du flanc
    const l: number[][] = []; t.forEach((q, i) => { const p = t[i - 1]; if (p) { const m = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.2); for (let j = 1; j < m; j++) l.push([p[0] + (q[0] - p[0]) * j / m, p[1] + (q[1] - p[1]) * j / m]); } l.push(q); });
    l.forEach((q, i) => {
      const a = l[i ? i - 1 : ferme ? l.length - 2 : 0], b = l[i < l.length - 1 ? i + 1 : ferme ? 1 : i]; let n1x = q[0] - a[0], n1y = q[1] - a[1], n2x = b[0] - q[0], n2y = b[1] - q[1]; const d1 = Math.hypot(n1x, n1y), d2 = Math.hypot(n2x, n2y); if (!d1) { n1x = n2x / d2; n1y = n2y / d2; } else { n1x /= d1; n1y /= d1; } if (!d2) { n2x = n1x; n2y = n1y; } else { n2x /= d2; n2y /= d2; }
      let mx = n1x + n2x, my = n1y + n2y; const m = Math.hypot(mx, my) || 1; mx /= m; my /= m; const e = Math.min(1.9, 1 / Math.max(0.3, mx * n1x + my * n1y)) * w * 1.35;
      for (const g of [-1, 1]) { const u = (o + q[0] - my * e * g) * H * flanc, v = (q[1] + mx * e * g - 0.5) * H; L.push(surFlanc(s, 0.005 + u, 0.635 + v, flanc, 0.0165, LISERE)); }
    });
    for (let i = 0; i < l.length - 1; i++) { const p = L[i * 2], q = L[i * 2 + 1], r = L[i * 2 + 2], x = L[i * 2 + 3]; s.idx.push(p, r, q, q, r, x); }
  }
  return s;
}

// ------------------------------------------------------------------ la pose
export interface PoseChien {
  x: number; y: number; z: number; /** Cap du jeu (rad), roulis (roulade), assiette ; `pench` : penché dans le virage, les pattes au sol. */ h: number; roulis: number; assiette: number; pench: number;
  /** Phase de la foulée (rad), et parts des allures (0 à 1). */ phase: number; galop: number; pas: number; assis: number; pipi: number; mou: number; /** Tête : gauche-droite, haut-bas ; queue : battement. */ tete: number; nez: number; queue: number; gueule: number; visible: boolean;
}
export const poseNeuve = (): PoseChien => ({ x: 0, y: 0, z: 0, h: 0, roulis: 0, assiette: 0, pench: 0, phase: 0, galop: 0, pas: 0, assis: 0, pipi: 0, mou: 0, tete: 0, nez: 0, queue: 0, gueule: 0, visible: false });
export const TAILLE = 1.18;
/** Mètres parcourus par foulée, selon la part de galop. */
export const foulee = (galop: number): number => 4.6 * galop + 1 * (1 - galop);
const mel = (a: number, b: number, k: number): number => a + (b - a) * k, TAU = 2 * Math.PI, sin = Math.sin, cos = Math.cos;
const longueur = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1]), angle = (a: V3, b: V3): number => Math.atan2(b[1] - a[1], b[0] - a[0]);
const AV = { a: EPAULE, b: COUDE, c: POIGNET, d: DOIGT, l: [longueur(EPAULE, COUDE), longueur(COUDE, POIGNET), longueur(POIGNET, DOIGT)], r: [angle(EPAULE, COUDE), angle(COUDE, POIGNET), angle(POIGNET, DOIGT)], plie: -1 };
const AR = { a: HANCHE, b: GENOU, c: JARRET, d: ORTEIL, l: [longueur(HANCHE, GENOU), longueur(GENOU, JARRET), longueur(JARRET, ORTEIL)], r: [angle(HANCHE, GENOU), angle(GENOU, JARRET), angle(JARRET, ORTEIL)], plie: 1 };
/** Quand chaque pied se pose, en part de foulée : gauche, droite, avant puis arrière. Galop tournant : les deux postérieurs, un vol étendu, les deux antérieurs, un vol groupé. */
export const APPUIS = { galop: { d: 0.17, avant: [0.47, 0.57], arriere: [0.09, 0] }, pas: { d: 0.6, avant: [0.25, 0.75], arriere: [0, 0.5] } } as const;

// les matrices d'un chien dans son repère : 12 réels par os (les trois lignes)
const M = new Float64Array(OS * 12), J: V3 = [0, 0, 0];
/** Où l'os `o` emmène le point au repos (x, y, z) : dans J. */
function suivre(o: number, x: number, y: number, z: number): void { const k = o * 12; J[0] = M[k] * x + M[k + 1] * y + M[k + 2] * z + M[k + 3]; J[1] = M[k + 4] * x + M[k + 5] * y + M[k + 6] * z + M[k + 7]; J[2] = M[k + 8] * x + M[k + 9] * y + M[k + 10] * z + M[k + 11]; }
/** Pose l'os `o` : son articulation au repos (rx, ry, rz) va en (X, Y, Z) ; tourné de `a` dans le plan du chien, puis de `l` à droite, puis écarté de `e`. */
function poserOs(o: number, rx: number, ry: number, rz: number, X: number, Y: number, Z: number, a: number, l = 0, e = 0): void {
  const c = cos(a), s = sin(a), cl = cos(l), sl = sin(l), ce = cos(e), se = sin(e), k = o * 12;
  // Rx(e) . Ry(l) . Rz(a)
  const m0 = cl * c, m1 = -cl * s, m2 = -sl, x0 = s, x1 = c, y0 = sl * c, y1 = -sl * s, y2 = cl;
  M[k] = m0; M[k + 1] = m1; M[k + 2] = m2; M[k + 4] = ce * x0 - se * y0; M[k + 5] = ce * x1 - se * y1; M[k + 6] = -se * y2; M[k + 8] = se * x0 + ce * y0; M[k + 9] = se * x1 + ce * y1; M[k + 10] = ce * y2;
  M[k + 3] = X - m0 * rx - m1 * ry - m2 * rz; M[k + 7] = Y - M[k + 4] * rx - M[k + 5] * ry - M[k + 6] * rz; M[k + 11] = Z - M[k + 8] * rx - M[k + 9] * ry - M[k + 10] * rz;
}
// le pied : écart à l'aplomb, hauteur, part repliée
let pX = 0, pY = 0, pR = 0;
/** Ajoute la part `w` d'une allure : posé, le pied recule à la vitesse exacte du sol ; levé, il revient d'un trait, sans à-coup au poser. */
function pied(phase: number, pose: number, d: number, course: number, leve: number, w: number): void {
  if (w <= 0) return; let u = phase - pose; u -= Math.floor(u); const S = d * course;
  if (u < d) { pX += w * S * (0.5 - u / d); return; }
  const v = (u - d) / (1 - d), v2 = v * v, v3 = v2 * v, m = -Math.min(2.7, (1 - d) / d) * S, b = 16 * v2 * (1 - v) * (1 - v);
  pX += w * ((2 * v3 - 3 * v2 + 1) * -0.5 * S + (v3 - 2 * v2 + v) * m + (3 * v2 - 2 * v3) * 0.5 * S + (v3 - v2) * m); pY += w * leve * b; pR += w * b * (1.55 - 1.1 * v);
}
const DOUX = 0.015;
/** Trois os et le pied, depuis l'attache (X, Y, Z) jusqu'au sol en (fx, fy) ; `t` : inclinaison du dernier os, `r` : pied replié. */
function patte(o: number, L: typeof AV, c: number, X: number, Y: number, Z: number, fx: number, fy: number, t: number, r: number, ecart: number): void {
  const [l0, l1, l2] = L.l; let wx = fx - sin(t) * l2, wy = fy + cos(t) * l2; const dx = wx - X, dy = wy - Y; let d = Math.sqrt(dx * dx + dy * dy); const max = (l0 + l1) * 0.995, min = Math.abs(l0 - l1) + 0.03;
  // trop loin : la patte s'étire jusqu'à sa longueur, le pied suit
  // (les quatre derniers centimètres se gagnent de plus en plus lentement : un genou qui claque droit se voit)
  const m = max - DOUX, n = min + DOUX, q = d > m ? max - DOUX * Math.exp((m - d) / DOUX) : d < n ? min + DOUX * Math.exp((d - n) / DOUX) : d; if (q !== d) { wx = X + dx * q / d; wy = Y + dy * q / d; d = q; fx = wx + sin(t) * l2; fy = wy - cos(t) * l2; }
  const base = Math.atan2(wy - Y, wx - X), a0 = base + L.plie * Math.acos(Math.max(-1, Math.min(1, (l0 * l0 + d * d - l1 * l1) / (2 * l0 * d)))), bx = X + cos(a0) * l0, by = Y + sin(a0) * l0, a1 = Math.atan2(wy - by, wx - bx), a2 = Math.atan2(fy - wy, fx - wx), z = L.a[2] * c;
  // l'écart (patte levée) tourne tout autour de l'attache
  const ce = cos(ecart), se = sin(ecart), pose = (i: number, j: V3, x: number, y: number, a: number): void => { const h = y - Y, p = j[2] * c - z; poserOs(o + i, j[0], j[1], j[2] * c, x, Y + ce * h - se * p, Z + se * h + ce * p, a, 0, ecart); };
  pose(0, L.a, X, Y, a0 - L.r[0]); pose(1, L.b, bx, by, a1 - L.r[1]); pose(2, L.c, wx, wy, a2 - L.r[2]); pose(3, L.d, fx, fy, -r);
}
/** Calcule les os d'un chien dans son repère, le sol à 0. */
export function animer(p: PoseChien): Float64Array {
  const g = p.galop, W = p.pas, S = p.assis, mou = p.mou, f = p.phase / TAU, course = foulee(g) / TAILLE, on = 1 - mou;
  // le dos : arrondi au poser des postérieurs, étiré au grand vol
  const flex = cos(TAU * (f - 0.97)), vol = cos(2 * TAU * (f - 0.37)), G2 = 2 * TAU * f;
  const y0 = 0.62 - 0.055 * g + 0.03 * g * vol - 0.022 * W + 0.007 * W * cos(G2) - 0.178 * S + p.nez * 0.02, x0 = 0.012 * g * sin(TAU * f) - 0.05 * S, th = p.assiette + 0.045 * g * sin(TAU * (f - 0.04)) + 0.6 * S + 0.012 * W * sin(G2);
  poserOs(REINS, 0, 0.62, 0, x0, y0, 0, th);
  const roule = 0.03 * W * sin(TAU * f); suivre(REINS, CASSE_AR[0], CASSE_AR[1], 0); poserOs(BASSIN, CASSE_AR[0], CASSE_AR[1], 0, J[0], J[1], J[2], th + g * (0.14 + 0.36 * flex) + 0.12 * S + 0.25 * mou, 0, roule);
  suivre(REINS, CASSE_AV[0], CASSE_AV[1], 0); const tp = th - g * (0.03 + 0.15 * flex) - 0.2 * mou; poserOs(POITRAIL, CASSE_AV[0], CASSE_AV[1], 0, J[0], J[1], J[2], tp, 0, -roule);
  // cou et tête : le cou s'allonge en course et amortit, la tête reste à plat
  const c1 = mel(0.02 + 0.03 * W * sin(G2 + 0.6), -0.5 - 0.09 * flex, g) + p.nez * 0.5 - 0.25 * S * 0.4 - 0.3 * p.pipi * 0.5, c2 = mel(0, -0.42 - 0.04 * flex, g) + p.nez * 0.7 - 0.1 * S, ct = mel(-0.02 + 0.02 * W * sin(G2), -0.02 + 0.03 * sin(TAU * f), g) + p.nez + 0.06 * S;
  suivre(POITRAIL, COU[0], COU[1], 0); poserOs(COU1, COU[0], COU[1], 0, J[0], J[1], J[2], c1, p.tete * 0.22); suivre(COU1, NUQUE[0], NUQUE[1], 0); poserOs(COU2, NUQUE[0], NUQUE[1], 0, J[0], J[1], J[2], c2, p.tete * 0.55);
  suivre(COU2, CRANE[0], CRANE[1], 0); poserOs(TETE, CRANE[0], CRANE[1], 0, J[0], J[1], J[2], ct, p.tete); suivre(TETE, GOND[0], GOND[1], 0); poserOs(MACHOIRE, GOND[0], GOND[1], 0, J[0], J[1], J[2], ct - 0.34 * p.gueule, p.tete);
  for (let e = 0; e < 2; e++) { const c = e ? 1 : -1; suivre(TETE, OREILLE[0], OREILLE[1], OREILLE[2] * c); poserOs(OREILLES + e, OREILLE[0], OREILLE[1], OREILLE[2] * c, J[0], J[1], J[2], ct + mel(0.5 + 0.1 * p.queue * c, 1.5 + 0.16 * sin(G2 + e), g), p.tete, c * mel(0.1, 0.22, g)); }
  // queue : pendante et recourbée au repos, tendue et battante en course ; chaque os suit le précédent avec un temps de retard
  let a = mel(mel(0.32, -0.62 + 0.2 * sin(TAU * f - 0.6), g), -0.62, S) + p.pipi * -0.7 - 0.12 * W, l = -p.queue * 0.5; suivre(BASSIN, CROUPE[0], CROUPE[1], 0);
  for (let i = 0; i < 3; i++) { const rx = CROUPE[0] + DIR_QUEUE[0] * L_QUEUE * i, ry = CROUPE[1] + DIR_QUEUE[1] * L_QUEUE * i; if (i) suivre(QUEUE + i - 1, rx, ry, 0); poserOs(QUEUE + i, rx, ry, 0, J[0], J[1], J[2], a, l); a += mel(-0.38, 0.12 + 0.24 * sin(TAU * f - 1.5 - i * 0.9), g) + 0.1 * S; l -= p.queue * 0.22; }
  for (let e = 0; e < 2; e++) {
    const c = e ? 1 : -1, bat = sin(p.phase * 1 + e * Math.PI), ap = APPUIS;
    pX = pY = pR = 0; pied(f, ap.galop.avant[e], ap.galop.d, course, 0.19, g); pied(f, ap.pas.avant[e], ap.pas.d, course, 0.075, W * (1 - g)); let gx = pX, r = pR;
    // l'omoplate glisse avec la patte et l'allonge
    suivre(POITRAIL, EPAULE[0], EPAULE[1], EPAULE[2] * c); const ax = J[0] + Math.max(-0.05, Math.min(0.06, gx * 0.16)), ay = J[1];
    patte(AVANT + e * 4, AV, c, ax, ay, J[2], mel(mel(DOIGT[0] + 0.045 * g, 0.225, S) + gx, ax + 0.06 + 0.12 * bat, mou), mel(0.03 + pY, ay - 0.3 + 0.07 * bat, mou), mel(0.1 + 0.85 * gx - 1.15 * r, -0.7, mou), 0.75 * r * on + 0.9 * mou, 0);
    pX = pY = pR = 0; pied(f, ap.galop.arriere[e], ap.galop.d, course, 0.15, g); pied(f, ap.pas.arriere[e], ap.pas.d, course, 0.065, W * (1 - g)); gx = pX; r = pR; const lv = e ? p.pipi : 0;
    suivre(BASSIN, HANCHE[0], HANCHE[1], HANCHE[2] * c); const hx = J[0], hy = J[1];
    patte(ARRIERE + e * 4, AR, c, hx, hy, J[2], mel(mel(mel(ORTEIL[0] + 0.1 * g, -0.12, S) + gx, hx + 0.02, lv), hx + 0.1 - 0.1 * bat, mou), mel(mel(0.03 + pY, hy - 0.33, lv), hy - 0.36 - 0.06 * bat, mou), mel(mel(mel(-0.17, 0.05, g) + 1.35 * gx - 0.8 * r, 1.5, S), -0.3, Math.max(mou, lv)), 0.8 * r * on + 0.7 * Math.max(mou, lv), -1.15 * lv);
  }
  return M;
}

// ------------------------------------------------------------------ couleurs
const teinte = new THREE.Color(), autre = new THREE.Color(), lisse = (a: number, b: number, x: number): number => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const hasard = (a: number, b: number, c: number): number => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
function nuage(x: number, y: number, z: number): number { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = lisse(0, 1, x - a), v = lisse(0, 1, y - b), w = lisse(0, 1, z - c); let s = 0; for (let i = 0; i < 8; i++) s += hasard(a + (i & 1), b + (i >> 1 & 1), c + (i >> 2)) * (i & 1 ? u : 1 - u) * (i & 2 ? v : 1 - v) * (i & 4 ? w : 1 - w); return s; }
/** La couleur d'un sommet : une robe est peinte au poil près, par la place du point sur le chien. */
function teindre(k: number, r: Robe, q: number, x: number, y: number, z: number, ny: number, nz: number, plus: number): void {
  const [fond, encre] = CASAQUES[k];
  if (q === TISSU) { teinte.setHex(fond); return; } if (q === LISERE) { teinte.setHex(encre); return; }
  if (q === NEZ || q === OEIL) { teinte.setHex(q === NEZ ? 0x17151a : 0x1c0f08); return; } if (q === REFLET) { teinte.setHex(0xffffff); return; } if (q === LANGUE) { teinte.setHex(0xe8788a); return; }
  if (q === OMBRE_P) { teinte.setRGB(0, 0, 0); return; }
  const patteB = y < 0.42, clair = r.motif === 'chaussettes' || r.motif === 'taches'; teinte.setHex(r.dos);
  if (q === OREILLE_P) { teinte.lerp(autre.setHex(r.museau), 0.75); return; } if (q === MACHOIRE_P) { teinte.setHex(r.ventre).lerp(autre.setHex(r.museau), 0.35); return; }
  if (q === QUEUE_P) { if (clair) teinte.lerp(autre.setHex(r.ventre), lisse(0.68, 0.76, plus)); return; }
  // le dessous du corps et du cou, plus clair
  const dessous = patteB ? 0 : lisse(-0.35, -0.8, ny) + lisse(0.36, 0.42, x) * lisse(0.72, 0.62, y); teinte.lerp(autre.setHex(r.ventre), Math.min(1, dessous));
  if (r.motif === 'bringe') { const o = Math.sin(x * 95 + y * 38 + 5 * nuage(x * 9, y * 9, z * 9)); teinte.multiplyScalar(1 - 0.6 * lisse(0.1, 0.75, o) * (1 - Math.min(1, dessous)) * (x > 0.6 ? 0.4 : 1)); }
  if (r.motif === 'taches') teinte.lerp(autre.setHex(r.museau), lisse(0.6, 0.64, nuage(x * 11 + k * 7, y * 11, z * 11 + (z > 0 ? 40 : 0))));
  if (clair && patteB) teinte.lerp(autre.setHex(r.ventre), lisse(0.2, 0.17, y));
  // masque du museau, liste blanche des robes à chaussettes
  if (x > 0.52 && y > 0.8) { teinte.lerp(autre.setHex(r.museau), lisse(0.64, 0.72, x) * 0.9); if (r.motif === 'chaussettes' && Math.abs(z) < 0.012) teinte.lerp(autre.setHex(r.ventre), 0.9); }
  // creux : l'intérieur des pattes et le bas du ventre prennent moins de jour
  if (patteB && Math.abs(z) < 0.075) teinte.multiplyScalar(1 - 0.22 * lisse(0, -0.7, nz * Math.sign(z))); if (y < 0.035) teinte.multiplyScalar(0.8); else if (!patteB) teinte.multiplyScalar(1 - 0.18 * lisse(0, -1, ny));
}

export interface Meute { maille: THREE.Mesh; /** Les corps allégés, quand aucun chien n'est près de l'œil. */ deLoin(oui: boolean): void; /** Les robes des partants. */ habiller(l: readonly Robe[]): void; /** Pose tous les os ; `sol` : hauteur du sable. */ poser(l: readonly PoseChien[], sol: number): void; /** Le leurre, sur la lice. */ leurre(x: number, y: number, z: number, h: number, t: number): void; /** À appeler après l'image écrite. */ finir(): void }
/** Le chien sculpté et les dix numéros, gardés d'une ouverture de l'esplanade à la suivante. */
interface Sculptures { corps: Sculpture; /** Le même, vu de loin. */ loin: Sculpture; numeros: Sculpture[] }
let sculpte: Sculptures | null = null;
export const sculpture = (): Sculptures => sculpte ??= { corps: sculpter(true), loin: sculpter(false), numeros: Array.from({ length: N }, (_, i) => broder(i + 1)) };
/** Le leurre : un saucisson et son étiquette, sur les deux derniers os. */
function saucisson(): Sculpture {
  const s = vide(), l = [-1, -0.92, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 0.92, 1].map(u => { const r = 0.115 * Math.sqrt(Math.max(0.04, 1 - u * u * u * u)); return [u * 0.42, 0.3 + 0.06 * u * u, 0, r, r]; }); tube(s, l, 15, 12, MACHOIRE_P, [[N * OS], [1]]);
  for (let f = 0; f < 2; f++) { const n = f ? -1 : 1, d = s.quoi.length; for (const [x, y] of [[0, 0.02], [0, -0.03], [-0.28, -0.06], [-0.28, 0.06]]) point(s, x, y, 0, 0, 0, n, [N * OS + 1], [1], REFLET); if (f) s.idx.push(d, d + 2, d + 1, d, d + 3, d + 2); else s.idx.push(d, d + 1, d + 2, d, d + 2, d + 3); } return s;
}
/** Le squelette dans le nuanceur : le jeu retire celui de Three.js de tous ses programmes (`elague.ts`), les chiens portent donc le leur. */
function squelette(tex: THREE.DataTexture): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true }); m.name = 'levriers'; m.userData.devant = false;
  m.onBeforeCompile = sh => {
    sh.uniforms.uOs = { value: tex };
    sh.vertexShader = `uniform highp sampler2D uOs; attribute vec4 aOs; attribute vec4 aPart;
mat4 unOs( float k ) { int i = int( k + 0.5 ), x = ( i % ${OS} ) * 4, y = i / ${OS}; return mat4( texelFetch( uOs, ivec2( x, y ), 0 ), texelFetch( uOs, ivec2( x + 1, y ), 0 ), texelFetch( uOs, ivec2( x + 2, y ), 0 ), texelFetch( uOs, ivec2( x + 3, y ), 0 ) ); }
` + sh.vertexShader.replace('#include <beginnormal_vertex>', 'mat4 mOs = unOs( aOs.x ) * aPart.x + unOs( aOs.y ) * aPart.y + unOs( aOs.z ) * aPart.z + unOs( aOs.w ) * aPart.w;\nvec3 objectNormal = mat3( mOs ) * normal;').replace('#include <begin_vertex>', 'vec3 transformed = ( mOs * vec4( position, 1.0 ) ).xyz;');
  };
  m.customProgramCacheKey = () => 'levriers'; return m;
}
export function creerMeute(): Meute {
  // dans l'ordre : les corps de près, les numéros et le leurre, les corps de loin ; de près on dessine les deux premières parts, de loin les deux dernières
  const { corps, loin, numeros } = sculpture(), lure = saucisson(), blocs: { s: Sculpture; chien: number }[] = [], chiens = (f: (k: number) => Sculpture): void => { for (let k = 0; k < N; k++) blocs.push({ s: f(k), chien: k }); };
  chiens(() => corps); chiens(k => numeros[k]); blocs.push({ s: lure, chien: -1 }); chiens(() => loin);
  const debutLoin = N * corps.idx.length, finPres = debutLoin + numeros.reduce((a, s) => a + s.idx.length, lure.idx.length);
  const n = blocs.reduce((a, b) => a + b.s.quoi.length, 0), pos = new Float32Array(3 * n), nor = new Float32Array(3 * n), cou = new Float32Array(4 * n), os = new Uint16Array(4 * n), part = new Float32Array(4 * n), idx: number[] = []; let d = 0;
  for (const { s, chien } of blocs) { pos.set(s.p, 3 * d); nor.set(s.n, 3 * d); part.set(s.part, 4 * d); const b = Math.max(0, chien) * OS; for (let i = 0; i < s.os.length; i++) os[4 * d + i] = s.os[i] + b; for (const i of s.idx) idx.push(i + d); d += s.quoi.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); const couleur = new THREE.BufferAttribute(cou, 4); g.setAttribute('color', couleur); g.setAttribute('aOs', new THREE.BufferAttribute(os, 4)); g.setAttribute('aPart', new THREE.BufferAttribute(part, 4)); g.setIndex(idx); g.setDrawRange(0, finPres);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 0.1, 1));
  // les matrices des os, écrites ici directement : une ligne de la texture par chien, une de plus pour le leurre
  const B = new Float32Array(OS * 16 * (N + 1)), tex = new THREE.DataTexture(B, OS * 4, N + 1, THREE.RGBAFormat, THREE.FloatType); g.addEventListener('dispose', () => tex.dispose());
  const matiere = squelette(tex), maille = new THREE.Mesh(g, matiere); maille.name = 'zone-esplanade-levriers-meute'; maille.matrixAutoUpdate = false; maille.castShadow = false; maille.receiveShadow = false; maille.frustumCulled = false; maille.visible = false;
  { const i0 = n - N * loin.quoi.length - lure.quoi.length; for (let i = i0; i < i0 + lure.quoi.length; i++) { const e = lure.quoi[i - i0] === REFLET, u = Math.floor((i - i0) / 12) % 4; teinte.setHex(e ? 0xf3f0e8 : u === 1 ? 0x7c2a22 : 0xa63f2f); couleur.setXYZW(i, teinte.r, teinte.g, teinte.b, 1); } }
  return {
    maille,
    deLoin(oui) { if (oui) g.setDrawRange(debutLoin, idx.length - debutLoin); else g.setDrawRange(0, finPres); },
    habiller(l) { let o = 0; for (const { s, chien } of blocs) { if (chien >= 0) for (let i = 0; i < s.quoi.length; i++) { teindre(chien, l[chien], s.quoi[i], s.p[3 * i], s.p[3 * i + 1], s.p[3 * i + 2], s.n[3 * i + 1], s.n[3 * i + 2], s.plus[i]); couleur.setXYZW(o + i, teinte.r, teinte.g, teinte.b, s.quoi[i] === OMBRE_P ? 1 - s.plus[i] : 1); } o += s.quoi.length; } couleur.needsUpdate = true; },
    poser(l, sol) {
      for (let k = 0; k < N; k++) {
        const p = l[k], b0 = k * OS * 16; if (!p.visible) { B.fill(0, b0, b0 + OS * 16); continue; } animer(p);
        // repère du chien : cap, puis penché autour du sol, puis roulade autour du milieu du corps
        const ch = cos(p.h) * TAILLE, sh = sin(p.h) * TAILLE, t = p.pench + p.roulis, ct = cos(t), st = sin(t), axe = 0.55, haut = axe * (cos(p.pench) - ct) - 0.37 * p.mou, cote = -axe * (sin(p.pench) - st);
        for (let o = 0; o < OMBRE; o++) {
          const m = o * 12, b = b0 + o * 16;
          for (let c = 0; c < 4; c++) { const X = M[m + c], Y0 = M[m + 4 + c], Z0 = M[m + 8 + c], Y = Y0 * ct - Z0 * st + (c === 3 ? haut : 0), Z = Y0 * st + Z0 * ct - (c === 3 ? cote : 0); B[b + c * 4] = ch * X + sh * Z; B[b + c * 4 + 1] = TAILLE * Y; B[b + c * 4 + 2] = -sh * X + ch * Z; B[b + c * 4 + 3] = 0; }
          B[b + 12] += p.x; B[b + 13] += p.y; B[b + 14] += p.z; B[b + 15] = 1;
        }
        const b = b0 + OMBRE * 16, e = 1 - Math.min(0.5, (p.y - sol) * 0.6), y = 1 - 0.25 * p.assis; B.fill(0, b, b + 16); B[b] = ch * e * y; B[b + 2] = -sh * e * y; B[b + 5] = 1; B[b + 8] = sh * e; B[b + 10] = ch * e; B[b + 12] = p.x; B[b + 13] = sol + 0.007; B[b + 14] = p.z; B[b + 15] = 1;
      }
    },
    leurre(x, y, z, h, t) {
      const c = cos(h), s = sin(h), a = 0.05 * sin(t * 22), w = 0.5 * sin(t * 17), saut = 0.02 * sin(t * 31);
      const mettre = (o: number, X: number, Y: number, l: number, tg: number): void => { const b = (N * OS + o) * 16, cl = cos(h + l), sl = sin(h + l), ca = cos(tg), sa = sin(tg); B[b] = cl * ca; B[b + 1] = sa; B[b + 2] = -sl * ca; B[b + 3] = 0; B[b + 4] = -cl * sa; B[b + 5] = ca; B[b + 6] = sl * sa; B[b + 7] = 0; B[b + 8] = sl; B[b + 9] = 0; B[b + 10] = cl; B[b + 11] = 0; B[b + 12] = x + c * X; B[b + 13] = y + Y; B[b + 14] = z - s * X; B[b + 15] = 1; };
      mettre(0, 0, saut, 0, a); mettre(1, -0.42, 0.36 + saut, w, a);
    },
    finir() { tex.needsUpdate = true; },
  };
}
