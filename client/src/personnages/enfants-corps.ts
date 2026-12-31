// Corps des enfants (T482, personnages.md) : aucun fichier de plus. Un enfant est fait à l'arrivée du paquet des personnes proches, à partir
// des sommets de deux de ses modèles (h5 : polo et short ; f1 : tee-shirt et pantalon), dont il garde les textures. Deux temps :
//  1. la forme, sur les sommets au repos : buste plat, taille droite (`enfantiner`), et une tête neuve (`poserTete`), celle du modèle étant adulte
//     jusque dans sa texture. Elle ne prend à l'atlas qu'un point de joue et la bouche ; les yeux viennent du nuanceur (yeux.ts) ;
//  2. les proportions, os par os, dans les matrices (`proportions`) : tête presque adulte, cou fin, épaules étroites, bras et jambes courts.
// Rapports relevés sur des mesures courantes d'enfants de 6 à 8 ans (tête : 1/6 de la taille, contre 1/7,5 ; entrejambe 0,45 de la taille).
// Puis ce qui se porte (coiffures, casquette, cartable, jupe), en petits morceaux de quelques dizaines de triangles sans texture.
import * as THREE from 'three';
import { META } from '../humans-data';
import { B, NB, sstep } from './squelette';

const V = THREE.Vector3;
/** Facteurs par os au repos : [longueur, épaisseur] pour un membre (axe : vers l'os suivant), [avant, haut, côté] pour le tronc et la tête. */
const MEMBRES: Record<string, readonly [number, number]> = { clavicle: [0.66, 0.68], upperarm: [0.685, 0.68], lowerarm: [0.685, 0.7], hand: [0.72, 0.74], thigh: [0.65, 0.71], calf: [0.65, 0.72], foot: [0.74, 0.76], ball: [0.74, 0.76] };
const TRONC: Record<string, readonly [number, number, number]> = { pelvis: [0.74, 0.7, 0.71], spine_01: [0.77, 0.7, 0.74], spine_02: [0.74, 0.7, 0.71], spine_03: [0.7, 0.7, 0.68], neck_01: [0.72, 0.1, 0.72] };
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
      const o = b * 9, m0 = MEMBRES[nom.replace(/_[lr]$/, '')], t = nom === 'head' ? GRANDE : TRONC[nom], m = m0 && fille && nom.startsWith('thigh') ? [m0[0], m0[1] * 0.9] : m0;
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

/** Le buste d'un enfant, sur une copie des sommets au repos ; ce qui touche à la tête du modèle est retiré par `poserTete`. */
export function enfantiner(pos: Float32Array, nor: Float32Array, os: ArrayLike<number>, J: readonly THREE.Vector3[], fille: boolean): void {
  for (let i = 0; i < pos.length / 3; i++) {
    let x = pos[i * 3], z = pos[i * 3 + 2]; const a = os[i * 2], y = pos[i * 3 + 1];
    if (a !== B.head && a !== B.neck_01 && Math.abs(z) < 0.2) {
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
    pos[i * 3] = x; pos[i * 3 + 2] = z;
  }
}

/** Sépare les jambes d'un corps allégé : sous l'entrejambe, un triangle qui va d'une jambe à l'autre (la simplification en a laissé quelques-uns, sans
 *  effet debout) devient une voile dès que les genoux s'écartent. Son sommet égaré est remplacé par le plus proche de la bonne jambe. */
export function decoudre(g: THREE.BufferGeometry, J: readonly THREE.Vector3[]): THREE.BufferGeometry {
  const p = g.getAttribute('position').array, u = g.getAttribute('aUv').array, o = g.getAttribute('aOs').array, w = g.getAttribute('aPoids').array, ix = Array.from(g.index!.array), l: number[] = [], bas = J[B.thigh_l].y - 0.16;
  const jambe = (v: number): number => { const n = META.bones[w[v] >= 128 ? o[v * 2] : o[v * 2 + 1]]; return /^(thigh|calf|foot|ball)_/.test(n) ? (n.endsWith('l') ? 1 : -1) : 0; };
  const vus = [...new Set(ix)], d = (a: number, b: number) => (p[a * 3] - p[b * 3]) ** 2 + (p[a * 3 + 1] - p[b * 3 + 1]) ** 2 + (p[a * 3 + 2] - p[b * 3 + 2]) ** 2;
  // sur le même îlot de l'atlas que les deux autres sommets, sinon le tissu change de couleur en travers du triangle
  const ilot = (a: number, b: number) => (u[a * 2] - u[b * 2]) ** 2 + (u[a * 2 + 1] - u[b * 2 + 1]) ** 2;
  for (let t = 0; t < ix.length; t += 3) {
    const s = ix.slice(t, t + 3), c = s.map(jambe), y = s.map(v => p[v * 3 + 1]), bas1 = y.indexOf(Math.min(...y));
    // la bonne jambe : la plus présente ; à égalité celle du sommet le plus bas, et un sommet de l'entrejambe même est aux deux
    if (c.includes(1) && c.includes(-1) && y[bas1] < bas) { const plus = Math.sign(c[0] + c[1] + c[2]), cote = plus || c[bas1], ami = s[c.indexOf(cote)], cout = (q: number, v: number) => d(q, v) + ilot(q, ami); s.forEach((v, k) => { if (c[k] === -cote && (plus || y[k] < bas)) s[k] = vus.filter(q => jambe(q) === cote).reduce((a, q) => cout(q, v) < cout(a, v) ? q : a); }); }
    if (s[0] !== s[1] && s[1] !== s[2] && s[0] !== s[2]) l.push(...s);
  }
  const r = g.clone(); r.setIndex(l); return r;
}

/** La tête d'un enfant, à la place de celle du modèle, dont le visage est celui d'un adulte jusque dans sa texture : front haut et rond, yeux à mi-hauteur,
 *  joues pleines, petit nez, petit menton. Un rang par hauteur au-dessus des yeux : [hauteur, devant, derrière, demi-largeur] (m, depuis l'axe du crâne). */
const RANGS: readonly (readonly [number, number, number, number])[] = [[0.115, 0, 0, 0], [0.1, 0.034, -0.05, 0.043], [0.075, 0.064, -0.084, 0.063], [0.045, 0.078, -0.098, 0.071], [0.028, 0.0805, -0.1, 0.0725], [0.01, 0.077, -0.1, 0.0725], [-0.006, 0.0745, -0.098, 0.0722],
  [-0.02, 0.0765, -0.092, 0.0718], [-0.031, 0.0775, -0.084, 0.0705], [-0.039, 0.0775, -0.076, 0.0685], [-0.046, 0.0775, -0.068, 0.0655], [-0.053, 0.0755, -0.06, 0.0615], [-0.06, 0.0745, -0.052, 0.0565], [-0.07, 0.071, -0.042, 0.049], [-0.08, 0.062, -0.035, 0.039], [-0.088, 0.042, -0.03, 0.03]];
/** Colonnes (rad, 0 = devant, une moitié) et rangs dessinés par niveau de détail ; le reste est sous les cheveux. */
const TETES: readonly { a: readonly number[]; r: readonly number[] }[] = [{ a: [0, 0.13, 0.26, 0.42, 0.62, 0.9, 1.25, 1.7, 2.2], r: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] }, { a: [0, 0.26, 0.42, 0.75, 1.25, 2.1], r: [3, 5, 7, 8, 10, 11, 12, 14, 15] }, { a: [0, 0.26, 0.62, 1.25, 2.1], r: [3, 6, 8, 10, 12, 15] }, { a: [0, 0.9, 2.1], r: [3, 7, 15] }];
/** Échelle de l'os de la tête d'un enfant : le nuanceur pose l'image des yeux à taille fixe au repos, ils sont donc grands d'autant. */
const GRANDE: readonly [number, number, number] = [0.95, 1.2, 1.2];
/** Atlas du modèle : une joue lisse, d'où vient toute la peau (garçons, filles : le point le plus proche du tour de l'image des yeux), et la bouche (milieu,
 *  coin, haut, bas). Une moitié sert aux deux côtés. */
const JOUE = [[0.179, 0.798], [0.202, 0.805]], BOUCHE = { u0: 0.248, u1: 0.224, haut: 0.794, bas: 0.813 };
/** Sommet du crâne au repos, au-dessus des yeux. */
export const CRANE = RANGS[0][0] / GRANDE[1];
/** Un point de la tête au repos : rang de RANGS, angle. */
function pointTete(oeil: { x: number; y: number }, r: number, a: number): [number, number, number] {
  const [h0, av, ar, la] = RANGS[r], ca = Math.cos(a), z0 = la * Math.sin(a), az = Math.abs(z0); let x = (ca > 0 ? av : -ar) * ca, h = h0;
  // nez court, orbites à peine creusées, lèvres, coins de la bouche qui remontent
  const bosse = (z: number, lz: number, y: number, ly: number) => Math.exp(-(((az - z) / lz) ** 2) - ((h0 - y) / ly) ** 2) * (ca > 0 ? 1 : 0);
  x += 0.0125 * bosse(0, 0.0095, -0.03, 0.0085) + 0.004 * bosse(0, 0.008, -0.014, 0.012) - 0.0045 * bosse(0.03, 0.013, 0, 0.012) + 0.003 * bosse(0, 0.014, -0.053, 0.006) + 0.003 * bosse(0.042, 0.016, -0.036, 0.014);
  h += 0.0035 * bosse(0.019, 0.006, -0.053, 0.01);
  return [oeil.x + (x - 0.076) / GRANDE[0], oeil.y + h / GRANDE[1], z0 / GRANDE[2]];
}
/** Tous les points de la tête (coiffures et casquette s'y posent). */
export function craneDe(oeil: { x: number; y: number }): number[] { const l: number[] = []; for (let r = 0; r < RANGS.length; r++) for (let i = 0; i < 24; i++) l.push(...pointTete(oeil, r, i / 24 * 2 * Math.PI)); return l; }
/** Le corps `g` d'un enfant sans la tête du modèle, avec celle-ci. */
export function poserTete(g: THREE.BufferGeometry, oeil: { x: number; y: number }, J: readonly THREE.Vector3[], fille: boolean, niveau: number): THREE.BufferGeometry {
  const o = g.getAttribute('aOs').array, w = g.getAttribute('aPoids').array, ix = g.index!.array, cl = g.getAttribute('aClasse').array, co = g.getAttribute('aCouleur').array, nv = w.length, l: number[] = [];
  const surTete = (v: number) => (o[v * 2] === B.head ? w[v] / 255 : 0) + (o[v * 2 + 1] === B.head && o[v * 2] !== B.head ? 1 - w[v] / 255 : 0) > 0.45;
  for (let t = 0; t < ix.length; t += 3) if (!surTete(ix[t]) && !surTete(ix[t + 1]) && !surTete(ix[t + 2])) l.push(ix[t], ix[t + 1], ix[t + 2]);
  const peau = [0, 0, 0]; let np = 0; for (let v = 0; v < nv; v++) if (cl[v] === PEAU && surTete(v)) { np++; for (let k = 0; k < 3; k++) peau[k] += co[v * 3 + k]; }
  const T = TETES[niveau], A = [...T.a.slice(1).reverse().map(a => -a), ...T.a], pos: number[] = [], uv: number[] = [], tri: number[] = [], joue = JOUE[fille ? 1 : 0];
  for (const r of T.r) for (const a of A) { const p = pointTete(oeil, r, a), h = RANGS[r][0], b = h < -0.045 && h > -0.061 && Math.abs(a) < 0.3; pos.push(...p);
    if (b) uv.push(BOUCHE.u0 + (BOUCHE.u1 - BOUCHE.u0) * Math.abs(a) / 0.26, BOUCHE.haut + (BOUCHE.bas - BOUCHE.haut) * (-0.046 - h) / 0.014); else uv.push(joue[0], joue[1]); }
  for (let r = 1; r < T.r.length; r++) for (let i = 1; i < A.length; i++) { const d = r * A.length + i, c = d - 1, b = d - A.length, a = b - 1; if (A[i] > 0) tri.push(a, d, c, a, b, d); else tri.push(a, b, c, b, d, c); }
  // le cou : trois anneaux, du dessous du menton au col
  const os2: number[] = new Array(pos.length / 3 * 2).fill(B.head), poids: number[] = new Array(pos.length / 3).fill(255), NC = niveau > 1 ? 6 : 10, haut = J[B.head], bas = J[B.neck_01], c0 = pos.length / 3;
  for (const [y, x, r, p] of [[haut.y + 0.045, haut.x + 0.014, 0.034, 1], [(haut.y + bas.y) / 2, (haut.x + bas.x) / 2 + 0.008, 0.058, 0], [bas.y - 0.05, bas.x + 0.002, 0.058, 0]]) for (let i = 0; i <= NC; i++) { const a = i / NC * 2 * Math.PI; pos.push(x + r * Math.cos(a), y, r * Math.sin(a)); uv.push(joue[0], joue[1]); os2.push(p ? B.head : B.neck_01, B.neck_01); poids.push(255); }
  for (let j = 0; j < 2; j++) for (let i = 0; i < NC; i++) { const a = c0 + j * (NC + 1) + i, b = a + 1, c = a + NC + 1, d = c + 1; tri.push(a, b, c, b, d, c); }
  const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); t.setIndex(tri); t.computeVertexNormals();
  const n = pos.length / 3, N = t.getAttribute('normal').array as Float32Array; T.r.forEach((r, j) => A.forEach((_, i) => { const k = (j * A.length + i) * 3, f = 1.04 - 0.45 * sstep(-0.066, -0.088, RANGS[r][0]); for (let q = 0; q < 3; q++) N[k + q] *= f; })); for (let k = c0 * 3; k < N.length; k++) N[k] *= k < (c0 + NC + 1) * 3 ? 0.6 : 0.8;
  const plus: Record<string, ArrayLike<number>> = { position: pos, normal: N, aUv: uv, aOs: os2, aPoids: poids, aClasse: new Array(n).fill(PEAU), aCouleur: Array.from({ length: n * 3 }, (_, i) => np ? peau[i % 3] / np : 190) };
  const r = new THREE.BufferGeometry(); for (const nom in plus) { const a = g.getAttribute(nom) as THREE.BufferAttribute, k = a.itemSize, q = new (a.array.constructor as new (n: number) => Float32Array)((nv + n) * k); q.set(a.array); q.set(plus[nom], nv * k); r.setAttribute(nom, new THREE.BufferAttribute(q, k, a.normalized)); }
  for (const v of tri) l.push(v + nv); r.setIndex(l); return r;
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
const HAUT = 1, CHEV = 3, PEAU = 4;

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
  const bord = (az: number) => { const a = Math.abs(az) / Math.PI * 180, L = genre === MOP ? [[0, 6], [38, 5], [58, -4], [76, -27], [105, -32], [135, -34], [180, -36]] : [[0, 9], [35, 8], [56, 0], [80, -26], [108, -28], [135, -30], [180, -34]];
    let i = 1; while (L[i][0] < a) i++; const [a0, e0] = L[i - 1], [a1, e1] = L[i]; return (e0 + (e1 - e0) * (a - a0) / (a1 - a0)) * rad; };
  const ep = genre === MOP ? 0.017 : 0.011, P = (az: number, el: number, e: number): [number, number, number] => { const r = ray(az, el) + e; return [c.x + r * Math.cos(az) * Math.cos(el), c.y + r * Math.sin(el), c.z + r * Math.sin(az) * Math.cos(el)]; };
  const top = m.s(...P(0, Math.PI / 2, ep), 0, 1, 0, 1.15, h, CHEV), R: number[][] = [];
  for (let i = 0; i <= NA; i++) { const az = (i / NA * 2 - 1) * Math.PI, b = bord(az), l: number[] = [];
    // mèches : une colonne sur deux plus claire et un peu plus épaisse ; le bord rentre contre la peau
    for (let j = 1; j <= NE; j++) { const u = j / NE, el = Math.PI / 2 + (b - Math.PI / 2) * u + (genre === MOP && j === NE && Math.abs(az) < 1 && i % 2 ? 0.09 : 0), e = j === NE ? 0.006 : ep + (i % 2 ? 0.003 : 0), q = P(az, el, e); l.push(m.s(q[0], q[1], q[2], Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el), (i % 2 ? 1.18 : 0.88) * (1.1 - 0.4 * u * u), h, CHEV)); }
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
/** Casquette : calotte et visière, classe du haut, teintée par personne ; dessous, les cheveux des tempes à la nuque. */
export function casquette(pos: ArrayLike<number>, oeil: { x: number; y: number }, lum: number, lumChev: number): THREE.BufferGeometry {
  const m = new Morceau(lum), c = new V(oeil.x - 0.085, oeil.y + 0.03, 0), ray = crane(pos, c), NA = 12, h = B.head, R: number[][] = [];
  const P = (az: number, el: number, e: number): [number, number, number] => { const r = ray(az, el, true) + e; return [c.x + r * Math.cos(az) * Math.cos(el), c.y + r * Math.sin(el), r * Math.sin(az) * Math.cos(el)]; };
  const top = m.s(...P(0, Math.PI / 2, 0.006), 0, 1, 0, 1, h, HAUT);
  for (let i = 0; i <= NA; i++) { const az = (i / NA * 2 - 1) * Math.PI, l: number[] = [];
    for (const [el, e, k] of [[1.0, 0.007, 1.02], [0.5, 0.008, 1], [0.0, 0.005, 0.86]]) l.push(m.s(...P(az, el, e), Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el), k * (i % 4 === 0 ? 0.92 : 1), h, HAUT)); R.push(l); }
  for (let i = 0; i < NA; i++) { m.t(top, R[i][0], R[i + 1][0]); for (let j = 1; j < 3; j++) m.q(R[i][j - 1], R[i + 1][j - 1], R[i + 1][j], R[i][j]); }
  { const N = 10, H: number[][] = []; for (let i = 0; i <= N; i++) { const az = 1.2 + (i / N) * 2 * (Math.PI - 1.2), fin = i === 0 || i === N, l: number[] = [];
    for (const [el, e] of [[0.06, 0.003], [fin ? -0.1 : -0.55, 0.009], [fin ? -0.16 : -0.95, 0.003]]) { const r = ray(az, el) + e; l.push(m.s(c.x + r * Math.cos(az) * Math.cos(el), c.y + r * Math.sin(el), r * Math.sin(az) * Math.cos(el), Math.cos(az), 0.1, Math.sin(az), lumChev / lum * (i % 2 ? 1.15 : 0.85), h, CHEV)); } H.push(l); }
    for (let i = 0; i < N; i++) for (let j = 1; j < 3; j++) m.q(H[i][j - 1], H[i + 1][j - 1], H[i + 1][j], H[i][j]); }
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
/** Jupe à plis, de la taille au-dessus du genou. T551 : l'ourlet tient au bassin derrière, aux cuisses devant ; porté partout par les cuisses, il partait en pointe sous elles quand elle se penche. */
export function jupe(pos: ArrayLike<number>, os: ArrayLike<number>, J: readonly THREE.Vector3[], lum: number, fin: boolean): THREE.BufferGeometry {
  const m = new Morceau(lum), hanche = J[B.thigh_l].y, genou = J[B.calf_l].y, y0 = J[B.spine_01].y + 0.03, NA = fin ? 20 : 10, R: number[][] = [];
  const ligne: [number, number, number][] = [[y0, 0.008, 0], [hanche - 0.02, 0.04, 0.35], [genou + 0.13, 0.1, 1]];
  const c = ligne.map(([y]) => coupe(pos, os, y));
  for (let i = 0; i <= NA; i++) { const a = i / NA * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a), l: number[] = [];
    ligne.forEach(([y, e, pli], j) => { const [av, ar, co] = c[Math.min(j, 1)], mx = (av + ar) / 2, rx = (av - ar) / 2 + e, rz = co + e * 0.8, d = 1 + (i % 2 ? 0.055 : -0.03) * pli; const cuisse = sa < 0 ? B.thigh_l : B.thigh_r;
      l.push(m.s(mx + rx * d * ca, y, rz * d * sa, ca / rx, 0.9, sa / rz, (i % 2 ? 1.08 : 0.8) * (1 - 0.1 * j), B.pelvis, HAUT, cuisse, 1 - (0.55 + 0.4 * ca) * pli)); }); R.push(l); }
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
