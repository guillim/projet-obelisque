// Ce qui traîne sur le sol de la place (T399) : où, et en quelle forme. Pur (ni Three.js ni toile), tirages à graine fixe : le même
// sol sur tous les téléphones. Rien ici n'est solide : décor pur, la simulation l'ignore. Rendu : `sol-vivant.ts`.
// Rien n'est semé également : les feuilles s'amassent au pied des bordures, des poteaux et des clôtures puis filent dans le vent, les
// gobelets et les tracts restent où l'on s'arrête (camion, concert, corbeilles), l'eau dort dans les creux et le long des caniveaux.
import { BINS, CHANTIERS, groundAt, HERAS_LINES, inWorld, KERB_H, METRO, MORRIS_COLS, SHELTERS, STATICS, staticGap, surfaceSansSorties as surfaceAt } from '@shared/world';
import { RAISED } from '../marks';
import { SH } from '../soleil';
import { bruit, FLAQUES } from './sol-humide';

/** Espèces, lues par le nuanceur dans `aK.w` : objet en volume, jonchée de feuilles, eau, grille d'avaloir, neige et pas (Noël). */
export const ESPECE = { objet: 0, jonchee: 1, eau: 2, grille: 3, neige: 4 } as const;
export const DEPOTS = {
  graine: 399,
  /** feuilles en volume : nombre tiré, et part des tirages qui vont au pied d'une bordure, au pied d'un solide, en traînée dans le vent */
  feuilles: 5200, part: [0.56, 0.3, 0.14],
  /** hauteurs au-dessus du sol (m) : jonchée, eau, ombre et pied des objets */
  z: { jonchee: 0.009, eau: 0.008, objet: 0.011 },
  /** jonchées : pas le long des bordures, largeur [min, max], seuil de bruit au-dessous duquel il n'y a rien */
  jonchee: { pas: 2.4, large: [0.5, 1.7], seuil: 0.4 },
  /** traînées de feuilles en pleine place : nombre, longueur, demi-largeur (m) */
  trainees: { n: 330, long: [4, 14], large: [0.6, 1.9] },
} as const;

/** Géométrie en cours : tableaux par sommet ; un objet est une suite de triangles et un centre (le choix par distance se fait par objet). */
export interface Lot { x: number; y: number; de: number; n: number; noel: boolean; proche: boolean }
export class Depots {
  readonly pos: number[] = []; readonly nor: number[] = []; readonly col: number[] = []; readonly k: number[] = []; readonly idx: number[] = []; readonly lots: Lot[] = [];
  private de = 0;
  /** Sommet au point (x, y) de la simulation, hauteur `z` ; rend son rang. */
  s(x: number, y: number, z: number, c: number, a: number, k0: number, k1: number, k2: number, esp: number, nx = 0, ny = 1, nz = 0): number {
    this.pos.push(x, z, -y); this.nor.push(nx, ny, nz); this.col.push((c >> 16 & 255), (c >> 8 & 255), c & 255, a * 255); this.k.push(k0, k1, k2, esp); return this.pos.length / 3 - 1; }
  t(a: number, b: number, c: number): void { this.idx.push(a, b, c); }
  /** Triangle à plat, tourné vers le ciel quel que soit l'ordre donné. */
  plan(a: number, b: number, c: number): void { const p = this.pos, X = (i: number) => p[i * 3], Y = (i: number) => -p[i * 3 + 2]; if ((X(b) - X(a)) * (Y(c) - Y(a)) - (Y(b) - Y(a)) * (X(c) - X(a)) > 0) this.idx.push(a, b, c); else this.idx.push(a, c, b); }
  /** Ferme l'objet commencé après le précédent. `proche` : petit volume, dessiné autour du joueur seulement. */
  lot(x: number, y: number, proche: boolean, noel = false): void { if (this.idx.length > this.de) this.lots.push({ x, y, de: this.de, n: this.idx.length - this.de, noel, proche }); this.de = this.idx.length; }
}

const tirage = (graine: number) => { let sd = graine; return () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296); };
const SOLIDES = STATICS.filter(s => !['garee', 'scooter', 'ouv-pont'].includes(s.tag));
// les solides par mailles de 6 m (chacun dans toutes celles qu'il touche à 2 m près) : sans elles, chaque tirage lirait les 330
const MAILLE = 6, GRILLE = new Map<number, typeof SOLIDES>(), cle = (x: number, y: number) => Math.floor(x / MAILLE) * 1000 + Math.floor(y / MAILLE), AUCUN: typeof SOLIDES = [];
for (const s of SOLIDES) { const e = (s.kind === 'circle' ? s.r : Math.hypot(s.hw, s.hh)) + 2; for (let x = Math.floor((s.x - e) / MAILLE); x <= Math.floor((s.x + e) / MAILLE); x++) for (let y = Math.floor((s.y - e) / MAILLE); y <= Math.floor((s.y + e) / MAILLE); y++) { const k = x * 1000 + y, l = GRILLE.get(k); if (l) l.push(s); else GRILLE.set(k, [s]); } }
const autour = (x: number, y: number) => GRILLE.get(cle(x, y)) ?? AUCUN;
/** Vrai si rien de solide n'est à moins de `m` mètres de (x, y) et si ce point est dans l'aire de jeu, hors des emprises de chantier. */
export const libre = (x: number, y: number, m: number): boolean => inWorld(x, y, m) && !CHANTIERS.some(([a, b, c, d]) => x > a - m && x < b + m && y > c - m && y < d + m) && autour(x, y).every(s => staticGap(s, x, y) > m);
/** Vrai si tout le disque de rayon `r` est à une seule hauteur de sol. */
export const plat = (x: number, y: number, r: number, n = 8): boolean => { const h = groundAt(x, y); for (let i = 0; i < n; i++) if (groundAt(x + r * Math.cos(i * 2 * Math.PI / n), y + r * Math.sin(i * 2 * Math.PI / n)) !== h) return false; return true; };

type P2 = [number, number];
/** Pieds des bordures, côté bas : points espacés de `pas`, leur normale vers la chaussée, et la suite à laquelle ils appartiennent. */
export function piedsDeBordure(pas: number): { x: number; y: number; nx: number; ny: number; i: number }[] {
  const out: { x: number; y: number; nx: number; ny: number; i: number }[] = []; let suite = 0;
  for (const poly of RAISED) { let a = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j][0] - poly[i][0]) * (poly[j][1] + poly[i][1]);
    const sens = a > 0 ? 1 : -1; suite++;
    for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.3) continue;
      const nx = sens * (q[1] - p[1]) / l, ny = -sens * (q[0] - p[0]) / l, n = Math.max(1, Math.round(l / pas));
      for (let k = 0; k <= n; k++) { const x = p[0] + (q[0] - p[0]) * k / n, y = p[1] + (q[1] - p[1]) * k / n;
        if (groundAt(x + nx * 0.4, y + ny * 0.4) > 0.02 || !inWorld(x + nx, y + ny, 0.3)) { suite++; continue; }
        out.push({ x, y, nx, ny, i: suite }); } } }
  return out;
}

/** Combien de feuilles le vent laisse en (x, y), de 0 à 1 : beaucoup vers les arbres (jardins de l'ouest, quais du sud, terrasse de
 *  l'est), des amas ailleurs ; par plaques de 14 m, jamais également. */
export function vent(x: number, y: number): number {
  const arbres = Math.max(Math.min(1, Math.max(0, (-52 - x) / 45)), Math.min(1, Math.max(0, (-88 - y) / 60)), Math.min(1, Math.max(0, (x - 70) / 34)) * 0.8), n = bruit(x, y, 14, 5) * 0.65 + bruit(x, y, 5, 6) * 0.35;
  return Math.min(1, Math.max(0, (n - 0.42 + arbres * 0.3) * 2.4));
}

const FEUILLES = [0x8a7353, 0x75604a, 0x9c8560, 0x66543f, 0x8f7a55, 0xa8946a, 0x7c6c52];   // feuilles sèches : bruns et tans, proches du granit
/** Feuille morte en volume : six sommets, pliée sur sa nervure et relevée au bout. */
function feuille(D: Depots, x: number, y: number, h: number, l: number, an: number, c: number, r: () => number): void {
  const ca = Math.cos(an), sa = Math.sin(an), z0 = h + DEPOTS.z.objet, pli = l * (0.1 + 0.25 * r()), bout = l * 0.35 * r(), w = l * (0.26 + 0.14 * r());
  const v = (u: number, t: number, z: number, cote: number) => { const nx = -Math.sign(t) * 0.45 * -sa * cote, ny = -Math.sign(t) * 0.45 * ca * cote, n = 1 / Math.hypot(nx, ny, 1); return D.s(x + ca * u - sa * t, y + sa * u + ca * t, z0 + z, c, 1, x, -y, 1, ESPECE.objet, nx * n, n, -ny * n); };
  const a = v(-l / 2, 0, 0, 0), g1 = v(-l * 0.12, w, pli, 1), g2 = v(l * 0.25, w * 0.75, pli + bout * 0.5, 1), b = v(l / 2, 0, bout, 0), d2 = v(l * 0.25, -w * 0.75, pli + bout * 0.5, 1), d1 = v(-l * 0.12, -w, pli, 1);
  D.t(a, b, g1); D.t(g1, b, g2); D.t(a, d1, b); D.t(d1, d2, b); D.lot(x, y, true);
}
/** Ombre portée au sol d'un petit objet : un rectangle couché dans le sens du soleil, doux au bout (alpha des sommets). */
function ombre(D: Depots, x: number, y: number, h: number, r: number, haut: number): void {
  const m = Math.hypot(SH.dx, SH.dy), ux = SH.dx / m, uy = SH.dy / m, L = haut * SH.k, z = h + DEPOTS.z.objet - 0.002, p = (u: number, t: number, a: number) => D.s(x + ux * u - uy * t, y + uy * u + ux * t, z, 0x0a0c12, a, x, -y, 1, ESPECE.objet);
  const a = p(-r * 0.7, -r, 0.62), b = p(-r * 0.7, r, 0.62), c = p(L, r * 0.8, 0.25), d = p(L, -r * 0.8, 0.25); D.t(a, d, c); D.t(a, c, b);
}
/** Gobelet en carton, debout ou couché (`couche` : 0 debout, 1 par terre), blanc à bandeau. */
function gobelet(D: Depots, x: number, y: number, h: number, an: number, couche: boolean, bande: number): void {
  const N = 6, H = 0.12, r0 = 0.03, r1 = 0.042, ca = Math.cos(an), sa = Math.sin(an), z0 = h + DEPOTS.z.objet; ombre(D, x, y, h, 0.045, couche ? 0.06 : 0.12);
  const v = (px: number, py: number, pz: number, nx: number, ny: number, nz: number, c: number) => { if (couche) { [px, pz] = [pz - H / 2, 0.042 - px]; [nx, nz] = [nz, -nx]; } return D.s(x + ca * px - sa * py, y + sa * px + ca * py, z0 + pz, c, 1, x, -y, 1, ESPECE.objet, ca * nx - sa * ny, nz, -(sa * nx + ca * ny)); };
  const an2 = [[r0, 0, 0xeae4d8], [0.034, 0.035, bande], [0.038, 0.085, bande], [r1, H, 0xf2eee4]] as const, rg = an2.map(([r, z, c]) => Array.from({ length: N }, (_, i) => { const t = i / N * 2 * Math.PI; return v(r * Math.cos(t), r * Math.sin(t), z, Math.cos(t), Math.sin(t), 0.1, c); }));
  for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) { const k = (i + 1) % N; D.t(rg[j][i], rg[j][k], rg[j + 1][k]); D.t(rg[j][i], rg[j + 1][k], rg[j + 1][i]); }
  const o = v(0, 0, H * 0.98, 0, 0, 1, couche ? 0x6d5a44 : 0x3a2618), rb = rg[3]; for (let i = 0; i < N; i++) D.t(o, rb[i], rb[(i + 1) % N]);
  D.lot(x, y, true);
}
/** Feuille de papier (tract, serviette, page) : trois bandes de deux triangles, gondolée. */
function papier(D: Depots, x: number, y: number, h: number, an: number, l: number, w: number, teintes: readonly number[], r: () => number): void {
  const ca = Math.cos(an), sa = Math.sin(an), z0 = h + DEPOTS.z.objet, a = 0.012 + 0.05 * r() * r(), ph = r() * 6; ombre(D, x, y, h, w * 0.45, a * 1.2);
  for (let i = 0; i < 3; i++) { const u0 = (i / 3 - 0.5) * l, u1 = ((i + 1) / 3 - 0.5) * l, z = (u: number, t: number) => a * (0.55 + 0.45 * Math.sin(u / l * 5 + ph + t * 0.8)), p = (u: number, t: number) => { const s = -a * 0.45 * 5 / l * Math.cos(u / l * 5 + ph + t * 0.8), n = 1 / Math.hypot(s, 1); return D.s(x + ca * u - sa * t * w / 2, y + sa * u + ca * t * w / 2, z0 + z(u, t), teintes[i % teintes.length], 1, x, -y, 1, ESPECE.objet, ca * s * n, n, -sa * s * n); };
    const q = [p(u0, -1), p(u1, -1), p(u1, 1), p(u0, 1)]; D.t(q[0], q[1], q[2]); D.t(q[0], q[2], q[3]); }
  D.lot(x, y, true);
}
/** Papier froissé, pavé ou éclat de pierre : une boîte irrégulière de cinq faces, côtés à normales franches. */
function bloc(D: Depots, x: number, y: number, h: number, an: number, l: number, w: number, H: number, c: number, r: () => number): void {
  const ca = Math.cos(an), sa = Math.sin(an), z0 = h + DEPOTS.z.objet - 0.004, j = () => 0.8 + 0.4 * r(); ombre(D, x, y, h, Math.max(l, w) * 0.42, H);
  const b = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, t]) => [u * l / 2 * j(), t * w / 2 * j()]), t = b.map(([u, v]) => [u * 0.8, v * 0.8, H * j()]);
  const face = (p: number[][], nx: number, ny: number, nz: number) => { const s = p.map(([u, v, z = 0]) => D.s(x + ca * u - sa * v, y + sa * u + ca * v, z0 + z, c, 1, x, -y, 1, ESPECE.objet, ca * nx - sa * ny, nz, -(sa * nx + ca * ny))); D.t(s[0], s[1], s[2]); D.t(s[0], s[2], s[3]); };
  face(t, 0, 0, 1); [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([nx, ny], i) => { const k = (i + 1) % 4; face([b[i], b[k], t[k], t[i]], nx, ny, 0.25); });
  D.lot(x, y, true);
}
/** Canette ou bouteille couchée : un prisme à six pans. */
function cylindre(D: Depots, x: number, y: number, h: number, an: number, l: number, r: number, c: number, col: number): void {
  const ca = Math.cos(an), sa = Math.sin(an), z0 = h + DEPOTS.z.objet; ombre(D, x, y, h, l * 0.4, r * 1.6);
  const rg = [[-l / 2, r, c], [l * 0.2, r, c], [l / 2, r * col, c]].map(([u, q, k]) => Array.from({ length: 6 }, (_, i) => { const t = i / 6 * 2 * Math.PI, py = q * Math.cos(t), pz = q * Math.sin(t); return D.s(x + ca * u - sa * py, y + sa * u + ca * py, z0 + r + pz, k, 1, x, -y, 1, ESPECE.objet, -sa * Math.cos(t), Math.sin(t), -ca * Math.cos(t)); }));
  for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const k = (i + 1) % 6; D.t(rg[j][i], rg[j + 1][i], rg[j + 1][k]); D.t(rg[j][i], rg[j + 1][k], rg[j][k]); }
  D.lot(x, y, true);
}

/** Jonchée ronde (éventail) au pied d'un objet : dense contre lui, rien au bord ; `d` de 0 à 1. */
function amas(D: Depots, x: number, y: number, r0: number, r1: number, d: number, an: number, esp: number, c: number, noel = false): void {
  const h = groundAt(x, y) + DEPOTS.z.jonchee, N = 8, rg = [0, 1].map(j => Array.from({ length: N }, (_, i) => { const t = i / N * 2 * Math.PI, lee = 0.55 + 0.45 * Math.cos(t - an), R = r0 + (r1 - r0) * lee * j, px = x + R * Math.cos(t), py = y + R * Math.sin(t); return D.s(px, py, h, c, 1, px, py, j ? 0 : d * (0.4 + 0.6 * lee), esp); }));
  for (let i = 0; i < N; i++) { const k = (i + 1) % N; D.t(rg[0][i], rg[1][i], rg[1][k]); D.t(rg[0][i], rg[1][k], rg[0][k]); }
  D.lot(x, y, false, noel);
}
/** Flaque : deux couronnes autour du milieu ; `aK.z` est la profondeur (1 au milieu, 0 au bord de l'eau, −1 où la pierre est sèche). */
export function flaque(D: Depots, [x, y, a, b, an]: readonly [number, number, number, number, number]): void {
  const h = groundAt(x, y) + DEPOTS.z.eau, N = 18, dalles = surfaceAt(x, y) === 'road' ? 0 : 0xffffff, ca = Math.cos(an), sa = Math.sin(an);
  const bord = (t: number) => 0.74 + 0.4 * (bruit(x * 7 + 3 * Math.cos(t), y * 7 + 3 * Math.sin(t), 1.3, 8) - 0.2), p = (t: number, k: number, z: number, m: number) => { const q = bord(t), u = Math.cos(t) * (a * k * q + m), v = Math.sin(t) * (b * k * q + m); return D.s(x + ca * u - sa * v, y + sa * u + ca * v, h, dalles, 1, 0, 0, z, ESPECE.eau); };
  const o = D.s(x, y, h, dalles, 1, 0, 0, 1, ESPECE.eau), rg = [[0.62, 0.55, 0], [1.05, -0.1, 0], [1.05, -1.1, 0.75]].map(([k, z, m]) => Array.from({ length: N }, (_, i) => p(i / N * 2 * Math.PI, k, z, m)));
  for (let i = 0; i < N; i++) { const k = (i + 1) % N; D.t(o, rg[0][i], rg[0][k]); for (let j = 0; j < 2; j++) { D.t(rg[j][i], rg[j + 1][i], rg[j + 1][k]); D.t(rg[j][i], rg[j + 1][k], rg[j][k]); } }
  D.lot(x, y, false);
}

/** Rubans le long du pied des bordures : `f` rend [largeur, force] en un point, force nulle = rien ; `prof` : forces sur trois points en travers. */
function longer(D: Depots, pas: number, z: number, f: (x: number, y: number) => readonly [number, number], prof: (d: number) => readonly [number, number, number], esp: number, c: number, noel = false, z0 = 0): void {
  const P = piedsDeBordure(pas); let av: number[] | null = null, avi = -1;
  for (const { x, y, nx, ny, i } of P) { const [w, d] = f(x + nx * 0.3, y + ny * 0.3);
    if (i !== avi) av = null; avi = i;
    const q = prof(d), s = [0, 0.4, 1].map((t, j) => D.s(x + nx * w * t, y + ny * w * t, z + (j ? 0 : z0), c, 1, x + nx * w * t, y + ny * w * t, q[j], esp));
    if (av && (d > 0 || av[3] > 0)) { D.plan(av[0], av[1], s[1]); D.plan(av[0], s[1], s[0]); D.plan(av[1], av[2], s[2]); D.plan(av[1], s[2], s[1]); D.lot(x, y, false, noel); }
    av = [...s, d]; }
}

/** Traînée de feuilles : tête (x, y), cap, courbure (radians sur la longueur), longueur, demi-largeur, densité à la tête. */
export interface Trainee { x: number; y: number; an: number; c: number; l: number; w: number; d: number }
/** Point et cap à la fraction `u` d'une traînée. */
export function surTrainee(t: Trainee, u: number): [number, number, number] { const a = t.an + t.c * u, m = t.an + t.c * u / 2; return [t.x + Math.cos(m) * t.l * u, t.y + Math.sin(m) * t.l * u, a]; }
/** Les traînées, plus nombreuses là où le vent amène des feuilles ; chacune sur une seule hauteur de sol, loin des solides. */
export function tirerTrainees(r: () => number): Trainee[] {
  const T = DEPOTS.trainees, out: Trainee[] = [];
  for (let k = 0; out.length < T.n && k < 20000; k++) { const x = (r() * 2 - 1) * 102, y = (r() * 2 - 1) * 166, v = vent(x, y); if (r() > v * v + 0.55) continue;
    const t = { x, y, an: (r() - 0.5) * 1.1, c: (r() - 0.5) * 1.4, l: T.long[0] + r() * (T.long[1] - T.long[0]), w: T.large[0] + r() * (T.large[1] - T.large[0]), d: 0.6 + 0.4 * r() }, h = groundAt(x, y);
    if ([0, 0.2, 0.4, 0.6, 0.8, 1].every(u => { const [px, py] = surTrainee(t, u); return groundAt(px, py) === h && plat(px, py, t.w, 4) && libre(px, py, 0.6); }) && (surfaceAt(x, y) !== 'road' || r() < 0.3)) out.push(t); }
  return out;
}

/** Tout ce qui traîne, jour et nuit puis Noël. Pur : le même à chaque chargement. */
export function deposer(): Depots {
  const D = new Depots(), r = tirage(DEPOTS.graine), J = DEPOTS.jonchee, choix = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  const trainees: Trainee[] = [];
  // --- caniveaux mouillés : un filet d'eau au pied des bordures, par longueurs de quelques dizaines de mètres
  longer(D, 2.6, DEPOTS.z.eau, (x, y) => { const n = bruit(x, y, 26, 21); return n > 0.6 && surfaceAt(x, y) !== 'walk' ? [1.3, Math.min(1, (n - 0.6) * 9)] : [1.3, 0]; }, d => d > 0 ? [-0.2 + 0.75 * d, -0.35 + 0.3 * d, -1.1] : [-1.1, -1.1, -1.1], ESPECE.eau, 0);
  for (const f of FLAQUES) flaque(D, f);
  // --- jonchées au pied des bordures, des solides et le long des clôtures de chantier
  longer(D, J.pas, DEPOTS.z.jonchee, (x, y) => { const v = vent(x, y), n = bruit(x, y, 6, 9) * 0.7 + v * 0.5; return [J.large[0] + (J.large[1] - J.large[0]) * n, Math.max(0, Math.min(1, (n - J.seuil) * 3))]; }, d => [d, d * 0.55, 0], ESPECE.jonchee, 0xffffff);
  for (const s of SOLIDES) if (s.kind === 'circle' && s.r < 3 && !['bequille', 'mosaique', 'cabine'].includes(s.tag)) { const v = vent(s.x, s.y) * 0.8 + r() * 0.4; if (v > 0.45 && plat(s.x, s.y, s.r + 1)) amas(D, s.x, s.y, s.r, s.r + 0.35 + 0.9 * v, v, -0.4 + r() * 0.8, ESPECE.jonchee, 0xffffff); }
  const clotures: [P2, P2][] = [...CHANTIERS.flatMap(([a, b, c, d]): [P2, P2][] => [[[a, c], [b, c]], [[b, c], [b, d]], [[b, d], [a, d]], [[a, d], [a, c]]]), ...HERAS_LINES.map(([a, b, c, d]): [P2, P2] => [[a, b], [c, d]])];
  for (const [p, q] of clotures) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(l / 1.7);
    for (let i = 0; i < n; i++) { const t = (i + r()) / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t; if (r() < 0.6 && inWorld(x, y, 1) && plat(x, y, 0.9)) amas(D, x, y, 0.05, 0.5 + 0.7 * r(), 0.35 + 0.6 * r(), r() * 6.28, ESPECE.jonchee, 0xffffff); } }
  // --- traînées : le vent d'ouest étire les feuilles en langues courbes, plus denses à la tête
  for (const t of tirerTrainees(r)) { const N = 5, rg: number[][] = [];
    for (let i = 0; i <= N; i++) { const u = i / N, [x, y, a] = surTrainee(t, u), w = t.w * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)) ** 0.6, d = t.d * Math.min(1, u * 5) * (1 - u) ** 0.5;
      rg.push([-1, 0, 1].map(k => { const px = x - Math.sin(a) * w * k, py = y + Math.cos(a) * w * k; return D.s(px, py, groundAt(t.x, t.y) + DEPOTS.z.jonchee, 0xffffff, 1, px, py, k ? 0 : d, ESPECE.jonchee); })); }
    for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { D.plan(rg[i][k], rg[i + 1][k], rg[i + 1][k + 1]); D.plan(rg[i][k], rg[i + 1][k + 1], rg[i][k + 1]); }
    { const [mx, my] = surTrainee(t, 0.5); D.lot(mx, my, false); } trainees.push(t); }
  // --- avaloirs : une grille de fonte au pied d'une bordure sur vingt mètres environ
  { let reste = 9; const P = piedsDeBordure(1); for (let i = 1; i < P.length; i++) { if (P[i].i !== P[i - 1].i) continue; if ((reste -= 1) > 0) continue; const { x, y, nx, ny } = P[i], cx = x + nx * 0.32, cy = y + ny * 0.32; if (!libre(cx, cy, 0.4)) continue; reste = 18 + r() * 12;
    const s = [[-0.42, -0.24], [0.42, -0.24], [0.42, 0.24], [-0.42, 0.24]].map(([u, v]) => D.s(cx - ny * u + nx * v, cy + nx * u + ny * v, DEPOTS.z.jonchee + 0.001, 0x4a4c4e, 1, u, v, 0, ESPECE.grille)); D.plan(s[0], s[1], s[2]); D.plan(s[0], s[2], s[3]); D.lot(cx, cy, false); } }
  // --- feuilles en volume
  { const P = piedsDeBordure(2.2), ronds = SOLIDES.filter(s => s.kind === 'circle' && s.r < 3);
    const une = (x: number, y: number) => { if (inWorld(x, y, 0.4) && plat(x, y, 0.12, 4) && !(surfaceAt(x, y) === 'road' && r() < 0.35) && autour(x, y).every(s => staticGap(s, x, y) > 0.02)) feuille(D, x, y, groundAt(x, y), 0.1 + 0.1 * r(), r() * 6.28, choix(FEUILLES), r); };
    for (let n = 0; n < DEPOTS.feuilles;) { const q = r();
      if (q < DEPOTS.part[0]) { const p = P[Math.floor(r() * P.length)]; if (r() > vent(p.x, p.y) + 0.08) continue; for (let i = 0; i < 7; i++, n++) { const w = 0.03 + 1.1 * r() ** 3, l = (r() - 0.5) * 3; une(p.x + p.nx * w - p.ny * l, p.y + p.ny * w + p.nx * l); } }
      else if (q < DEPOTS.part[0] + DEPOTS.part[1]) { const s = ronds[Math.floor(r() * ronds.length)] as { x: number; y: number; r: number }; if (r() > vent(s.x, s.y) + 0.1) continue; for (let i = 0; i < 6; i++, n++) { const t = r() * 6.28, w = s.r + 0.04 + 0.9 * r() ** 3; une(s.x + Math.cos(t) * w, s.y + Math.sin(t) * w); } }
      else { const t = trainees[Math.floor(r() * trainees.length)]; for (let i = 0; i < 12; i++, n++) { const [x, y, a] = surTrainee(t, r() ** 1.4 * 1.15), v = (r() + r() - 1) * t.w * 1.3; une(x - Math.sin(a) * v, y + Math.cos(a) * v); } } } }
  // --- gobelets, papiers, canettes : là où l'on s'arrête. [x, y, rayon, nombre, tracts du concert]
  const lieux: [number, number, number, number, boolean][] = [[49.2, -39, 3.4, 26, false], [47, -44, 4, 12, false], [71, -62, 7, 52, true], [62.5, -69, 3.5, 20, true], [80, -69, 3.5, 18, true], [66, -52, 6, 14, true], ...BINS.map((b): [number, number, number, number, boolean] => [b.x, b.y, 1.6, 9, false]),
    ...[...METRO, ...SHELTERS, ...MORRIS_COLS].map((b): [number, number, number, number, boolean] => [b.x, b.y, 4, 8, false]), [0, -11, 6, 10, false], [1, 12, 6, 9, false], [22, -30, 5, 7, false], [27, -64, 5, 6, false], [30, 16, 6, 7, false], [70, 8, 5, 6, false], [-66, -30, 6, 6, false], [0.3, -52, 5, 8, false], [0.3, 51, 5, 8, false]];
  const TRACTS = [[0x4a1f5c, 0xe8752c, 0xf3e6c8], [0x18324a, 0xf0c23c, 0xefe9dc], [0xb8272f, 0xf4eee0, 0xf4eee0]];
  for (const [cx, cy, R, n, concert] of lieux) for (let i = 0; i < n; i++) { const t = r() * 6.28, d = R * Math.sqrt(r()), x = cx + Math.cos(t) * d, y = cy + Math.sin(t) * d, an = r() * 6.28; if (!libre(x, y, 0.25) || !plat(x, y, 0.25)) continue; const h = groundAt(x, y), q = r();
    if (q < 0.36) gobelet(D, x, y, h, an, r() < 0.72, choix([0xb5432e, 0x2d5f7a, 0x8a6a45, 0xe0d9c8]));
    else if (q < (concert ? 0.72 : 0.56)) papier(D, x, y, h, an, 0.21, 0.148, concert ? choix(TRACTS) : [0xf1ede2, 0xe7e1d3, 0xf4f0e8], r);
    else if (q < 0.8) bloc(D, x, y, h, an, 0.09 + 0.05 * r(), 0.08 + 0.04 * r(), 0.045 + 0.03 * r(), choix([0xf3efe6, 0xe9dcc0, 0xd8c39a]), r);
    else if (q < 0.92) cylindre(D, x, y, h, an, 0.115, 0.032, choix([0xb9bec2, 0xa8332c, 0x3d6b4a]), 0.85); else cylindre(D, x, y, h, an, 0.23, 0.034, choix([0x35512f, 0x9fb9b4]), 0.4); }
  // --- pavés descellés et gravats au bord des chantiers
  for (const [p, q] of clotures.slice(0, CHANTIERS.length * 4)) { const nb = 5 + Math.floor(r() * 6), t0 = 0.15 + 0.7 * r(), l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l;
    for (let i = 0; i < nb; i++) { const u = (t0 - 0.5) * l + (r() - 0.5) * 2.6, w = 0.55 + 1.3 * r() * r(), x = (p[0] + q[0]) / 2 - ny * u + nx * w, y = (p[1] + q[1]) / 2 + nx * u + ny * w; if (inWorld(x, y, 0.5) && plat(x, y, 0.2) && autour(x, y).every(s => s.tag === 'chantier' || staticGap(s, x, y) > 0.15)) { const g = r() < 0.55; bloc(D, x, y, groundAt(x, y), r() * 6.28, g ? 0.16 : 0.05 + 0.05 * r(), g ? 0.11 : 0.05, g ? 0.09 : 0.03, choix([0x8b8880, 0x76736c, 0x9a958a]), r); } } }
  // --- Noël : congères au pied des bordures et des solides, traces de pas entre les lieux où l'on va
  longer(D, 1.8, 0.012, (x, y) => { const n = bruit(x, y, 9, 31) * 0.7 + bruit(x, y, 3, 32) * 0.4; return [0.5 + 1.5 * n, Math.max(0, Math.min(1, (n - 0.28) * 2.6))]; }, d => [d, d * 0.8, 0], ESPECE.neige, 0xf4f8ff, true, KERB_H * 0.8);
  for (const s of SOLIDES) if (s.kind === 'circle' && s.r < 3 && s.tag !== 'mosaique' && plat(s.x, s.y, s.r + 0.8)) amas(D, s.x, s.y, s.r, s.r + 0.7 + 0.6 * r(), 0.95, 0.2, ESPECE.neige, 0xf4f8ff, true);
  pas(D, r);
  return D;
}
/** Trajets des traces de pas dans la neige (Noël). */
export const PAS: readonly (readonly P2[])[] = [[[23, -76], [24, -30], [30, 4], [27, 48]], [[20, -60], [33, -46], [49, -39]], [[0, -31], [3, -14], [10, 4], [22, 9]], [[-6, 30], [2, 18], [18, 26], [40, 40]], [[45, -44], [58, -30], [72, -4], [96, 0]], [[36, -70], [52, -60], [68, -58]], [[62, 6], [40, 12], [24, 22]], [[-60, -36], [-72, -18], [-70, 20]]];
function pas(D: Depots, r: () => number): void {
  for (const l of PAS) for (let g = 0; g < 2; g++) { let cote = 1; const dec = (r() - 0.5) * 2.4, sens = g ? -1 : 1;
    for (let i = 0; i + 1 < l.length; i++) { const [ax, ay] = l[i], [bx, by] = l[i + 1], L = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / L, dy = (by - ay) / L, n = Math.floor(L / 0.68);
      for (let k = 0; k < n; k++) { cote = -cote; const u = k * 0.68 + (r() - 0.5) * 0.06, w = Math.sin(u * 0.21 + g * 2) * 0.9 + dec + cote * 0.1, x = ax + dx * u - dy * w, y = ay + dy * u + dx * w; if (!libre(x, y, 0.2) || !plat(x, y, 0.3)) continue;
        // dans l'axe de la marche (qui ondule), la pointe un peu en dehors ; z du sommet : 2 pied droit, 3 pied gauche
        const an = Math.atan2(dy, dx) + Math.atan(0.19 * Math.cos(u * 0.21 + g * 2)) + (sens < 0 ? Math.PI : 0) + cote * sens * (0.1 + 0.08 * r()), ca = Math.cos(an), sa = Math.sin(an), pied = cote * sens > 0 ? 3 : 2;
        const h = groundAt(x, y) + 0.012, s = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => D.s(x + ca * p * 0.19 - sa * q * 0.085, y + sa * p * 0.19 + ca * q * 0.085, h, 0xffffff, 1, p, q, pied, ESPECE.neige)); D.t(s[0], s[1], s[2]); D.t(s[0], s[2], s[3]); D.lot(x, y, true, true); } } }
}
