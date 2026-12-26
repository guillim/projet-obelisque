// Corps des enfants (T482, personnages.md) : aucun fichier de plus. Un enfant est fait à l'arrivée du paquet des personnes proches, à partir
// des sommets de deux de ses modèles (h5 : polo et short ; f1 : tee-shirt et pantalon), dont il garde les textures. Deux temps :
//  1. la forme, sur les sommets au repos (`enfantiner`) : front haut, bas du visage court, menton et nez effacés, joues pleines, buste plat,
//     taille droite. Rien ne bouge à hauteur des yeux, où le nuanceur pose l'image des yeux (yeux.ts) ;
//  2. les proportions, os par os, dans les matrices (`proportions`) : tête presque adulte, cou fin, épaules étroites, bras et jambes courts.
// Rapports relevés sur des mesures courantes d'enfants de 6 à 8 ans (tête : 1/6 de la taille, contre 1/7,5 ; entrejambe 0,45 de la taille).
// Puis ce qui se porte (coiffures, casquette, cartable, jupe), en petits morceaux de quelques dizaines de triangles sans texture.
import * as THREE from 'three';
import { META } from '../humans-data';
import { B, NB, sstep } from './squelette';

const V = THREE.Vector3;
/** Facteurs par os au repos : [longueur, épaisseur] pour un membre (axe : vers l'os suivant), [avant, haut, côté] pour le tronc et la tête. */
const MEMBRES: Record<string, readonly [number, number]> = { clavicle: [0.66, 0.68], upperarm: [0.685, 0.68], lowerarm: [0.685, 0.7], hand: [0.72, 0.74], thigh: [0.65, 0.71], calf: [0.65, 0.72], foot: [0.74, 0.76], ball: [0.74, 0.76] };
const TRONC: Record<string, readonly [number, number, number]> = { pelvis: [0.74, 0.7, 0.71], spine_01: [0.77, 0.7, 0.74], spine_02: [0.74, 0.7, 0.71], spine_03: [0.7, 0.7, 0.68], neck_01: [0.68, 0.6, 0.68], head: [0.93, 0.93, 0.92] };
/** La tête grandit moins vite que le corps : exposant de l'échelle des autres os. */
const TETE = 0.35;
export interface Gabarit { /** matrices d'échelle au repos, neuf nombres par os */ S: Float32Array; /** articulations de ce corps au repos */ R: THREE.Vector3[] }
/** Un adulte : le corps du modèle tel quel. */
export function adulte(J: readonly THREE.Vector3[]): Gabarit { const S = new Float32Array(NB * 9); for (let b = 0; b < NB; b++) S[b * 9] = S[b * 9 + 4] = S[b * 9 + 8] = 1; return { S, R: J.map(j => j.clone()) }; }
/** Le squelette d'un enfant haut de `taille` m, tiré de celui du modèle (articulations J, sommet du crâne à `sommet` m). */
export function proportions(J: readonly THREE.Vector3[], sommet: number, taille: number, fille: boolean): Gabarit {
  const S = new Float32Array(NB * 9), R = J.map(j => j.clone()), un = new V(), d = new V();
  const app = (b: number, v: THREE.Vector3) => { const o = b * 9, { x, y, z } = v; return v.set(S[o] * x + S[o + 1] * y + S[o + 2] * z, S[o + 3] * x + S[o + 4] * y + S[o + 5] * z, S[o + 6] * x + S[o + 7] * y + S[o + 8] * z); };
  const faire = (f: number): number => {
    META.bones.forEach((nom, b) => {
      const o = b * 9, m0 = MEMBRES[nom.replace(/_[lr]$/, '')], t = TRONC[nom], m = m0 && fille && nom.startsWith('thigh') ? [m0[0], m0[1] * 0.9] : m0;
      if (t) { const q = nom === 'head' ? f ** TETE : f; S[o] = t[0] * q; S[o + 4] = t[1] * q; S[o + 8] = t[2] * q * (fille && nom === 'pelvis' ? 0.9 : 1); return; }
      const kid = META.parent.indexOf(b); if (kid >= 0) un.copy(J[kid]).sub(J[b]).normalize(); else un.copy(J[b]).sub(J[META.parent[b]]).normalize();
      const a = [un.x, un.y, un.z]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) S[o + i * 3 + j] = f * ((i === j ? m[1] : 0) + (m[0] - m[1]) * a[i] * a[j]);
    });
    R[0].copy(J[0]); for (let b = 1; b < NB; b++) { const pa = META.parent[b]; R[b].copy(app(pa, d.copy(J[b]).sub(J[pa]))).add(R[pa]); }
    // les pieds à la hauteur de leur semelle : l'os du bassin descend d'autant
    const sol = R[B.foot_l].y - S[B.foot_l * 9 + 4] * J[B.foot_l].y; for (const r of R) r.y -= sol;
    return R[B.head].y + app(B.head, d.set(0, sommet - J[B.head].y, 0)).y;
  };
  let f = 1; for (let i = 0; i < 6; i++) f *= (taille / faire(f)) ** 1.1;
  faire(f); return { S, R };
}

/** Le visage et le buste d'un enfant, sur une copie des sommets au repos ; `oeil` : milieu des yeux (y, x). */
export function enfantiner(pos: Float32Array, nor: Float32Array, os: ArrayLike<number>, poids: ArrayLike<number>, J: readonly THREE.Vector3[], oeil: { x: number; y: number }, fille: boolean): void {
  const tete = B.head, cou = B.neck_01, axe = J[tete].x + 0.01;
  for (let i = 0; i < pos.length / 3; i++) {
    const w0 = poids[i] / 255, a = os[i * 2], b = os[i * 2 + 1], w = (a === tete ? w0 : 0) + (b === tete && b !== a ? 1 - w0 : 0);
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (w > 0) {
      const dy = y - oeil.y, x0 = x, y0 = y, z0 = z, bas = Math.max(0, -dy - 0.019), haut = Math.max(0, dy - 0.02), avant = sstep(0.015, 0.075, x - axe);
      // sous les yeux : visage court et rond ; le nez rentre, le menton recule ; au-dessus : front et crâne plus hauts
      y = y + bas * 0.34 + haut * 0.12;
      const nez = Math.max(0, 1 - Math.abs(z) / 0.03) * sstep(0, 0.02, bas) * (1 - sstep(0.03, 0.055, bas)) * avant;
      x -= nez * 0.015 + avant * sstep(0.05, 0.09, bas) * 0.014;
      z *= 1 + 0.09 * sstep(0.005, 0.03, bas) * (1 - sstep(0.045, 0.075, bas)) - 0.2 * sstep(0.045, 0.09, bas) * avant + 0.05 * sstep(0.01, 0.08, haut);
      x += (x - axe) * 0.04 * sstep(0.01, 0.08, haut);
      x = x0 + (x - x0) * w; y = y0 + (y - y0) * w; z = z0 + (z - z0) * w;
    } else if (a !== cou && Math.abs(z) < 0.2) {
      const h1 = J[B.spine_01].y, h2 = J[B.spine_03].y;
      if (y > h1 - 0.12 && y < h2 + 0.12) {
        // buste plat : ce qui dépasse le plan du ventre est ramené dessus ; taille droite
        const pl = fille ? 0.08 - 0.13 * (y - h1 + 0.08) : 0.11, k = sstep(h1 - 0.02, h1 + 0.08, y) * (1 - sstep(h2 + 0.06, h2 + 0.12, y)); if (x > pl) x -= (x - pl) * 0.95 * k;
        // et sa lumière avec : la normale d'un cylindre, à la même longueur (l'ombre cuite)
        if (fille && x > 0) { const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]), nz = Math.max(-0.95, Math.min(0.95, z / 0.17)), nx = Math.sqrt(1 - nz * nz), u = 0.85 * k; nor[i * 3] += (nx * l - nor[i * 3]) * u; nor[i * 3 + 1] *= 1 - u; nor[i * 3 + 2] += (nz * l - nor[i * 3 + 2]) * u; }
        z *= 1 + (fille ? 0.16 : 0.05) * Math.max(0, 1 - Math.abs(y - h1 - 0.03) / 0.13);
      }
      if (fille && y < h1 && y > J[B.thigh_l].y - 0.22) z *= 1 - 0.07 * sstep(0, 0.1, Math.min(h1 - y, y - J[B.thigh_l].y + 0.22));
    }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
  }
}

/** Une petite géométrie de foule sans texture : mêmes attributs que les corps (geometriesFoule). `clair` : luminance de la couleur par sommet. */
export class Morceau {
  p: number[] = []; n: number[] = []; ix: number[] = []; o: number[] = []; w: number[] = []; c: number[] = []; k: number[] = [];
  constructor(private lum: number) {}
  /** Sommet ; (nx, ny, nz) normale ; clair : 1 = la teinte même ; os et second os. */
  s(x: number, y: number, z: number, nx: number, ny: number, nz: number, clair: number, os: number, classe: number, os2 = os, w = 1): number {
    const l = Math.hypot(nx, ny, nz) || 1; this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.o.push(os, os2); this.w.push(Math.round(w * 255)); this.k.push(classe);
    this.c.push(Math.max(0, Math.min(1, this.lum * clair))); return this.p.length / 3 - 1;
  }
  /** Quadrilatère a b c d, tourné vers ses normales. */
  q(a: number, b: number, c: number, d: number): void { this.t(a, b, c); this.t(a, c, d); }
  t(a: number, b: number, c: number): void {
    const P = (i: number, j: number) => this.p[i * 3 + j], u = [0, 1, 2].map(j => P(b, j) - P(a, j)), v = [0, 1, 2].map(j => P(c, j) - P(a, j));
    const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(f[0], f[1], f[2]) < 1e-9) return;
    let s = 0; for (const i of [a, b, c]) for (let j = 0; j < 3; j++) s += this.n[i * 3 + j] * f[j];
    if (s >= 0) this.ix.push(a, b, c); else this.ix.push(a, c, b);
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), nv = this.p.length / 3, srgb = (l: number) => Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055));
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(this.n), 3));
    g.setAttribute('aOs', new THREE.BufferAttribute(Uint8Array.from(this.o), 2)); g.setAttribute('aPoids', new THREE.BufferAttribute(Uint8Array.from(this.w), 1, true));
    g.setAttribute('aCouleur', new THREE.BufferAttribute(Uint8Array.from({ length: nv * 3 }, (_, i) => srgb(this.c[i / 3 | 0])), 3, true)); g.setAttribute('aClasse', new THREE.BufferAttribute(Uint8Array.from(this.k), 1));
    g.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array(nv * 2).fill(-1), 2)); g.setIndex(new THREE.BufferAttribute(Uint16Array.from(this.ix), 1)); return g;
  }
}
const HAUT = 1, CHEV = 3;

/** Rayon du crâne (m) depuis `c` dans la direction (az autour de la verticale, 0 = devant ; el au-dessus de l'horizontale) ; `plein` : le plus grand autour. */
function crane(pos: ArrayLike<number>, c: THREE.Vector3): (az: number, el: number, plein?: boolean) => number {
  const l: [THREE.Vector3, number][] = []; const v = new V(), d = new V();
  for (let i = 0; i < pos.length; i += 3) { v.set(pos[i], pos[i + 1], pos[i + 2]).sub(c); const r = v.length(); if (r < 0.2 && v.y > -0.12) l.push([v.clone().divideScalar(r), r]); }
  return (az, el, plein = false) => { d.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); let r = 0, s = 0; for (const [u, q] of l) { const e = u.dot(d); if (plein) { if (e > 0.96) r = Math.max(r, q); continue; } const k = Math.max(0, e - 0.93) ** 2; r += k * q; s += k; } return s ? r / s : r || 0.1; };
}
export const MOP = 0, QUEUE = 1, COUETTES = 2;
/** Une coiffure posée sur le crâne : au carré court (garçons), queue de cheval, couettes. Le bord suit le front, les tempes et la nuque. */
export function coiffure(pos: ArrayLike<number>, oeil: { x: number; y: number }, genre: number, lum: number, fin: boolean): THREE.BufferGeometry {
  const m = new Morceau(lum), c = new V(oeil.x - 0.085, oeil.y + 0.02, 0), ray = crane(pos, c), NA = fin ? 16 : 10, NE = fin ? 5 : 3, h = B.head, rad = Math.PI / 180;
  // limite basse (degrés) selon l'azimut : front, tempe, oreille, nuque
  const bord = (az: number) => { const a = Math.abs(az) / Math.PI * 180, L = genre === MOP ? [[0, 33], [38, 30], [62, 6], [82, -2], [105, -2], [135, -30], [180, -36]] : [[0, 47], [35, 42], [62, 16], [82, 6], [108, 0], [135, -26], [180, -34]];
    let i = 1; while (L[i][0] < a) i++; const [a0, e0] = L[i - 1], [a1, e1] = L[i]; return (e0 + (e1 - e0) * (a - a0) / (a1 - a0)) * rad; };
  const ep = genre === MOP ? 0.017 : 0.011, P = (az: number, el: number, e: number): [number, number, number] => { const r = ray(az, el) + e; return [c.x + r * Math.cos(az) * Math.cos(el), c.y + r * Math.sin(el), c.z + r * Math.sin(az) * Math.cos(el)]; };
  const top = m.s(...P(0, Math.PI / 2, ep), 0, 1, 0, 1.15, h, CHEV), R: number[][] = [];
  for (let i = 0; i <= NA; i++) { const az = (i / NA * 2 - 1) * Math.PI, b = bord(az), l: number[] = [];
    // mèches : une colonne sur deux plus claire et un peu plus épaisse ; le bord rentre contre la peau
    for (let j = 1; j <= NE; j++) { const u = j / NE, el = Math.PI / 2 + (b - Math.PI / 2) * u, e = j === NE ? 0.002 : ep + (i % 2 ? 0.003 : 0), q = P(az, el, e); l.push(m.s(q[0], q[1], q[2], Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el), (i % 2 ? 1.18 : 0.88) * (1.1 - 0.4 * u * u), h, CHEV)); }
    R.push(l); }
  for (let i = 0; i < NA; i++) { m.t(top, R[i][0], R[i + 1][0]); for (let j = 1; j < NE; j++) m.q(R[i][j - 1], R[i + 1][j - 1], R[i + 1][j], R[i][j]); }
  const meche = (x: number, y: number, z: number, pts: readonly (readonly [number, number, number, number])[]) => {
    const N = fin ? 7 : 4; let av: number[] = [];
    pts.forEach(([dx, dy, dz, r], j) => { const l: number[] = []; for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI, nx = Math.cos(a), nz = Math.sin(a); l.push(m.s(x + dx + r * nx, y + dy, z + dz + r * nz, nx, 0.15, nz, (i % 2 ? 1.15 : 0.85) * (1.08 - 0.09 * j), h, CHEV)); }
      if (av.length) for (let i = 0; i < N; i++) m.q(av[i], av[(i + 1) % N], l[(i + 1) % N], l[i]); av = l; });
  };
  if (genre === QUEUE) { const q = P(Math.PI, 0.32, 0); meche(q[0], q[1], q[2], fin ? [[0.01, 0.012, 0, 0.013], [-0.032, 0.012, 0, 0.026], [-0.052, -0.05, 0, 0.031], [-0.048, -0.13, 0, 0.025], [-0.036, -0.2, 0, 0.004]] : [[0.01, 0.012, 0, 0.015], [-0.048, -0.03, 0, 0.032], [-0.038, -0.2, 0, 0.006]]); }
  if (genre === COUETTES) for (const g of [-1, 1]) { const q = P(g * 1.9, 0.08, 0); meche(q[0], q[1], q[2], fin ? [[0, 0.01, -0.008 * g, 0.012], [-0.006, 0.004, 0.022 * g, 0.022], [-0.008, -0.055, 0.03 * g, 0.026], [0, -0.115, 0.026 * g, 0.019], [0.006, -0.155, 0.022 * g, 0.004]] : [[0, 0.01, -0.008 * g, 0.014], [-0.008, -0.05, 0.028 * g, 0.026], [0.006, -0.155, 0.022 * g, 0.005]]); }
  return m.geo();
}
/** Casquette : calotte et visière ; classe du haut, teintée par personne. */
export function casquette(pos: ArrayLike<number>, oeil: { x: number; y: number }, lum: number): THREE.BufferGeometry {
  const m = new Morceau(lum), c = new V(oeil.x - 0.085, oeil.y + 0.03, 0), ray = crane(pos, c), NA = 12, h = B.head, R: number[][] = [];
  const P = (az: number, el: number, e: number): [number, number, number] => { const r = Math.max(0.1, ray(az, el, true)) + e; return [c.x + r * Math.cos(az) * Math.cos(el), c.y + r * Math.sin(el), r * Math.sin(az) * Math.cos(el)]; };
  const top = m.s(...P(0, Math.PI / 2, 0.006), 0, 1, 0, 1, h, HAUT);
  for (let i = 0; i <= NA; i++) { const az = (i / NA * 2 - 1) * Math.PI, l: number[] = [];
    for (const [el, e, k] of [[1.0, 0.007, 1.02], [0.5, 0.008, 1], [0.0, 0.005, 0.86]]) l.push(m.s(...P(az, el, e), Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el), k * (i % 4 === 0 ? 0.92 : 1), h, HAUT)); R.push(l); }
  for (let i = 0; i < NA; i++) { m.t(top, R[i][0], R[i + 1][0]); for (let j = 1; j < 3; j++) m.q(R[i][j - 1], R[i + 1][j - 1], R[i + 1][j], R[i][j]); }
  for (const g of [1, -1]) { const a: number[] = [], b: number[] = [];
    for (let i = 0; i <= 4; i++) { const az = (i / 4 * 2 - 1) * 0.95, p = P(az, 0.08, 0.005), k = 0.07 * Math.cos(az * 1.1); a.push(m.s(p[0], p[1] + 0.002 * g, p[2], 0.1, g, 0, g > 0 ? 0.95 : 0.4, h, HAUT)); b.push(m.s(p[0] + k, p[1] - 0.014 + 0.002 * g, p[2] * 0.96, 0.2, g, 0, g > 0 ? 0.95 : 0.4, h, HAUT)); }
    for (let i = 0; i < 4; i++) m.q(a[i], a[i + 1], b[i + 1], b[i]); }
  return m.geo();
}
/** Coupe du corps à la hauteur y : devant, derrière, côté (m), tronc et cuisses seulement ; la tranche s'épaissit jusqu'à douze sommets. */
function coupe(pos: ArrayLike<number>, os: ArrayLike<number>, y: number): [number, number, number] {
  for (let e = 0.03; ; e += 0.01) {
    let a = -1, b = 1, z = 0, n = 0; for (let i = 0; i < pos.length / 3; i++) if (Math.abs(pos[i * 3 + 1] - y) < e && /pelvis|spine|thigh/.test(META.bones[os[i * 2]])) { n++; a = Math.max(a, pos[i * 3]); b = Math.min(b, pos[i * 3]); z = Math.max(z, Math.abs(pos[i * 3 + 2])); }
    if (n >= 12 || e > 0.3) return [a, b, z];
  }
}
/** Jupe à plis, de la taille au-dessus du genou. */
export function jupe(pos: ArrayLike<number>, os: ArrayLike<number>, J: readonly THREE.Vector3[], lum: number, fin: boolean): THREE.BufferGeometry {
  const m = new Morceau(lum), hanche = J[B.thigh_l].y, genou = J[B.calf_l].y, y0 = J[B.spine_01].y + 0.03, NA = fin ? 20 : 10, R: number[][] = [];
  const ligne: [number, number, number][] = [[y0, 0.008, 0], [hanche - 0.02, 0.04, 0.35], [genou + 0.13, 0.1, 1]];
  const c = ligne.map(([y]) => coupe(pos, os, y));
  for (let i = 0; i <= NA; i++) { const a = i / NA * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a), l: number[] = [];
    ligne.forEach(([y, e, pli], j) => { const [av, ar, co] = c[Math.min(j, 1)], mx = (av + ar) / 2, rx = (av - ar) / 2 + e, rz = co + e * 0.8, d = 1 + (i % 2 ? 0.055 : -0.03) * pli; const cuisse = sa < 0 ? B.thigh_l : B.thigh_r;
      l.push(m.s(mx + rx * d * ca, y, rz * d * sa, ca / rx, 0.9, sa / rz, (i % 2 ? 1.08 : 0.8) * (1 - 0.1 * j), B.pelvis, HAUT, cuisse, 1 - 0.65 * pli)); }); R.push(l); }
  for (let i = 0; i < NA; i++) for (let j = 1; j < 3; j++) m.q(R[i][j - 1], R[i + 1][j - 1], R[i + 1][j], R[i][j]);
  return m.geo();
}
/** Cartable sur le dos : boîte arrondie, rabat plus clair, bretelles. */
export function cartable(pos: ArrayLike<number>, os: ArrayLike<number>, J: readonly THREE.Vector3[], lum: number): THREE.BufferGeometry {
  const m = new Morceau(lum), y1 = J[B.spine_03].y + 0.12, y0 = J[B.spine_01].y + 0.0, dos = coupe(pos, os, (y0 + y1) / 2 + 0.04)[1] + 0.012, o = B.spine_02;
  const N = 10, R: number[][] = [], lignes: [number, number, number, number][] = [[y0, 0.05, 0.13, 0.75], [y0 + 0.035, 0.13, 0.155, 0.85], [(y0 + y1) / 2 - 0.02, 0.15, 0.158, 0.95], [(y0 + y1) / 2 - 0.012, 0.158, 0.162, 1.35], [y1 - 0.04, 0.13, 0.15, 1.3], [y1, 0.045, 0.115, 1.15]];
  for (const [y, ep, l, k] of lignes) { const r: number[] = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI, sx = Math.sin(a) ** 0.45, sz = -Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.45; r.push(m.s(dos - ep * sx, y, l * sz, -Math.sin(a), y === y1 ? 1 : y === y0 ? -0.6 : 0.08, sz * Math.abs(Math.cos(a)), k, o, HAUT)); } R.push(r); }
  for (let j = 1; j < R.length; j++) for (let i = 0; i < N; i++) m.q(R[j - 1][i], R[j - 1][i + 1], R[j][i + 1], R[j][i]);
  const h = R[R.length - 1], cc = m.s(dos, y1 + 0.004, 0, 0, 1, 0, 1.2, o, HAUT); for (let i = 0; i < N; i++) m.t(cc, h[i], h[i + 1]);
  // bretelles : du haut du sac par-dessus l'épaule jusque sous le bras
  const ep = J[B.upperarm_l].y + 0.045, av = coupe(pos, os, J[B.spine_03].y + 0.03)[0];
  for (const g of [-1, 1]) { let p: number[] = [];
    for (const [x, y, z, nx, ny] of [[dos, y1 - 0.02, 0.085, -1, 0.4], [J[B.spine_03].x - 0.03, ep + 0.018, 0.095, -0.2, 1], [av * 0.62, ep - 0.012, 0.1, 0.6, 0.8], [av + 0.012, ep - 0.11, 0.112, 1, 0.1], [av * 0.7, ep - 0.23, 0.15, 0.8, 0]]) { const q = [m.s(x, y, (z - 0.017) * g, nx, ny, 0, 0.7, B.spine_03, HAUT), m.s(x, y, (z + 0.017) * g, nx, ny, 0, 0.7, B.spine_03, HAUT)]; if (p.length) m.q(p[0], p[1], q[1], q[0]); p = q; } }
  return m.geo();
}
