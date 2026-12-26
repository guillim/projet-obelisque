// Figures sculptées (T7) : corps modelés par champ de distance signée (SDF) — capsules, ellipsoïdes et blocs arrondis fondus
// les uns dans les autres par union douce —, puis polygonés une seule fois au chargement par « surface nets ». Le résultat lit
// comme un modelé continu (épaules, genoux, drapé à plis) au lieu d'un assemblage de cylindres.
// Couleur et matière par sommet : celles de la primitive la plus proche ; une occlusion ambiante tirée du champ assombrit
// les creux (aisselles, plis, entre les jambes), ce qui donne au bronze et à la pierre leur lecture de sculpture sans texture.
// Tout est généré par code (aucun asset). Deux niveaux tirés du même champ : proche (maille 8 cm, ~0,9 à 1,4 k triangles, 20 à
// 45 ms de calcul, fait après le chargement, une figure par tâche) et lointain (maille de 15 à 20 cm, champ gonflé de 2 à 2,5 cm pour
// garder bras et rame, ~0,3 à 0,5 k triangles couronne comprise, quelques ms au chargement) : même silhouette aux deux niveaux.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type V = [number, number, number];

/** B307 (T172) — bronze patiné des figures des fontaines. Classe de matière lue par `vcMetal` (alpha de la couleur de sommet) :
 *  métal 0,24 et rugosité 0,68, donc une surface mate que le soleil et le ciel éclairent par sa couleur. En métal à 0,5 la
 *  couleur sombre du bronze n'était que sa réflectance (0,05 à 0,08) : des silhouettes noires, sans modelé. Aucun coût au
 *  pixel : même matériau, même programme, seules les couleurs de sommet changent. */
export const PATINE = 0.24;
/** Vert-de-gris des surfaces lavées par la pluie (dessus des épaules, des têtes, des genoux), en linéaire. */
export const VERT_DE_GRIS = new THREE.Color(0x7fa690);
/** Part du vert-de-gris sur une surface tournée vers le ciel et dégagée. */
export const PATINE_PART = 0.72;
/** Couleur d'un sommet de bronze patiné, écrite dans `out[o..o+3]`. `ny` : composante verticale de la normale ; `ouv` : ouverture
 *  de 0 (creux) à 1 (dégagé), tirée du champ. Les dessus dégagés tirent vers le vert-de-gris, les creux et les dessous gardent
 *  le brun sombre du bronze, assombri comme avant par l'occlusion : c'est ce contraste qui donne le modelé à distance. */
export function patine(col: THREE.Color, ny: number, ouv: number, out: Float32Array | number[], o = 0): void {
  const sh = 0.5 + 0.5 * ouv, haut = Math.min(1, Math.max(0, ny * 0.75 + 0.25)), k = PATINE_PART * haut * haut * (0.35 + 0.65 * ouv);
  out[o] = (col.r + (VERT_DE_GRIS.r - col.r) * k) * sh; out[o + 1] = (col.g + (VERT_DE_GRIS.g - col.g) * k) * sh;
  out[o + 2] = (col.b + (VERT_DE_GRIS.b - col.b) * k) * sh; out[o + 3] = PATINE;
}
interface Prim { d(x: number, y: number, z: number): number; k: number; col: THREE.Color; mat: number; lo: V; hi: V; sub?: boolean; fin?: boolean }

const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
/** T230 — recouvrement (m, en écart de distance aux primitives) des deux zones d'un maillage à deux mailles : plus que la
 *  somme des deux mailles sur deux, pour que le bord de l'une tombe toujours dans l'autre. */
export const RECOUVRE = 0.2;

/** Rotation (x, y, z en radians, ordre XYZ) → matrice inverse 3×3 pour ramener un point dans le repère local. */
function invRot(r?: V): number[] | null {
  if (!r || (!r[0] && !r[1] && !r[2])) return null;
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1], r[2])).invert().elements;
  return [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]];
}

/** Index identité : une géométrie non indexée peut alors être fusionnée avec des géométries indexées. */
export function indexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return g;
}

export class Sculpt {
  prims: Prim[] = [];
  extra: THREE.BufferGeometry[] = [];
  constructor(public col = 0x3a4a3c, public mat = 0.5) {}
  /** T230 — les primitives ajoutées tant que `fin` est vrai sont les pièces fines de la figure (tête, membres, crins) :
   *  `mesh(…, 'fin')` ne maille qu'elles, à une maille plus serrée que le reste (`'gros'`). Sans zone, rien ne change. */
  fin = false;
  private push(d: Prim['d'], lo: V, hi: V, k: number, col?: number, mat?: number) {
    this.prims.push({ d, k, col: new THREE.Color(col ?? this.col), mat: mat ?? this.mat, lo, hi, fin: this.fin });
  }
  /** Cône arrondi de a vers b (rayons ra → rb) : membres, plis, queue. */
  cap(a: V, b: V, ra: number, rb = ra, k = 0.04, col?: number, mat?: number) {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz || 1e-9, r = Math.max(ra, rb);
    this.push((x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2]; const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / bb));
      return len3(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h); },
    [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.min(a[2], b[2]) - r], [Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, Math.max(a[2], b[2]) + r], k, col, mat);
    return this;
  }
  /** Chaîne de cônes arrondis par une liste de points et de rayons (queue de triton, plis tombants). */
  chain(pts: V[], rs: number[], k = 0.03, col?: number, mat?: number) { for (let i = 0; i + 1 < pts.length; i++) this.cap(pts[i], pts[i + 1], rs[i], rs[i + 1], k, col, mat); return this; }
  /** Ellipsoïde (approximation de distance classique), rotation facultative. */
  ell(c: V, r: V, rot?: V, k = 0.05, col?: number, mat?: number, noise = 0) {
    const R = invRot(rot), m = Math.max(r[0], r[1], r[2]) + noise;
    this.push((x, y, z) => { let px = x - c[0], py = y - c[1], pz = z - c[2];
      if (R) { const qx = R[0] * px + R[1] * py + R[2] * pz, qy = R[3] * px + R[4] * py + R[5] * pz, qz = R[6] * px + R[7] * py + R[8] * pz; px = qx; py = qy; pz = qz; }
      const k0 = len3(px / r[0], py / r[1], pz / r[2]), k1 = len3(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
      const d = k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(r[0], r[1], r[2]);
      return noise ? d + noise * (Math.sin(x * 11.1 + y * 4.3) * Math.sin(y * 9.7 - z * 3.1) * Math.sin(z * 10.3 + x * 2.7) * 2 + 0.4 * Math.sin(x * 23 + z * 19 + y * 7)) : d; },
    [c[0] - m, c[1] - m, c[2] - m], [c[0] + m, c[1] + m, c[2] + m], k, col, mat);
    return this;
  }
  /** Bloc arrondi (demi-tailles h, arrondi rr), rotation facultative : drapé, couronne murale, socle. */
  box(c: V, h: V, rr = 0.01, rot?: V, k = 0.03, col?: number, mat?: number) {
    const R = invRot(rot), m = len3(h[0], h[1], h[2]) + rr;
    this.push((x, y, z) => { let px = x - c[0], py = y - c[1], pz = z - c[2];
      if (R) { const qx = R[0] * px + R[1] * py + R[2] * pz, qy = R[3] * px + R[4] * py + R[5] * pz, qz = R[6] * px + R[7] * py + R[8] * pz; px = qx; py = qy; pz = qz; }
      const qx = Math.abs(px) - h[0] + rr, qy = Math.abs(py) - h[1] + rr, qz = Math.abs(pz) - h[2] + rr;
      return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - rr; },
    [c[0] - m, c[1] - m, c[2] - m], [c[0] + m, c[1] + m, c[2] + m], k, col, mat);
    return this;
  }

  /** La dernière primitive ajoutée creuse au lieu d'ajouter (orbites, creux du drapé). */
  carve() { this.prims[this.prims.length - 1].sub = true; return this; }
  /** Pièce fine en géométrie ordinaire (hampe, rame) : trop mince pour la maille, ajoutée telle quelle au maillage. */
  solid(g: THREE.BufferGeometry, col?: number, mat?: number) {
    const n = g.index ? g.toNonIndexed() : g, c = new THREE.Color(col ?? this.col), a = new Float32Array(n.attributes.position.count * 4);
    for (let i = 0; i < a.length; i += 4) { a[i] = c.r * 0.85; a[i + 1] = c.g * 0.85; a[i + 2] = c.b * 0.85; a[i + 3] = mat ?? this.mat; }
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    n.setAttribute('color', new THREE.BufferAttribute(a, 4)); this.extra.push(indexed(n)); return this;
  }
  /** Champ complet : union douce (polynôme) de toutes les primitives dans l'ordre. */
  /** `list` : primitives retenues pour ce bloc de la grille (les autres sont à plus de 12 cm et ne changent pas le signe). */
  field(x: number, y: number, z: number, list: Prim[] = this.prims): number {
    let d = 0.12 + this.grow;
    for (const p of list) {
      if (x < p.lo[0] - 0.12 || y < p.lo[1] - 0.12 || z < p.lo[2] - 0.12 || x > p.hi[0] + 0.12 || y > p.hi[1] + 0.12 || z > p.hi[2] + 0.12) continue;
      const e = p.d(x, y, z);
      if (p.sub) { const h = Math.max(p.k - Math.abs(d + e), 0) / p.k; d = Math.max(d, -e) + h * h * p.k * 0.25; continue; }
      const h = Math.max(p.k - Math.abs(d - e), 0) / p.k;
      d = Math.min(d, e) - h * h * p.k * 0.25;
    }
    return d - this.grow;
  }
  /** Gonflement du champ (m) : au niveau lointain, épaissit les pièces fines plus minces que la maille. */
  grow = 0;

  /** Polygonisation « surface nets » à la maille `cell`, rien sous `clipY` (partie immergée, invisible) ; renvoie une géométrie (position, normale, couleur RGBA, A = matière), indexée.
   *  `zone` (T230) : deux maillages du même champ à deux mailles, l'un des pièces fines, l'autre du reste. Un sommet revient
   *  à la zone dont une primitive est la plus proche, les deux zones se recouvrant sur `RECOUVRE` de part et d'autre de la
   *  jonction : comme les deux surfaces sortent du même champ, elles s'y confondent et aucun jour ne s'ouvre entre elles. */
  mesh(cell: number, clipY = -1e9, grow = 0, zone?: 'gros' | 'fin'): THREE.BufferGeometry {
    this.grow = grow;
    const lo: V = [1e9, 1e9, 1e9], hi: V = [-1e9, -1e9, -1e9], fin = zone === 'fin';
    for (const p of this.prims) if (!zone || !!p.fin === fin) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p.lo[a]); hi[a] = Math.max(hi[a], p.hi[a]); }
    for (let a = 0; a < 3; a++) { lo[a] -= cell * 2; hi[a] += cell * 2; }
    lo[1] = Math.max(lo[1], clipY);
    const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
    const F = new Float32Array(nx * ny * nz), I = (i: number, j: number, k: number) => i + nx * (j + ny * k);
    // primitives par bloc de 8 mailles de côté
    const B = 8, bx = Math.ceil(nx / B), by = Math.ceil(ny / B), lists: Prim[][] = [];
    for (let k = 0; k < Math.ceil(nz / B); k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) {
      const a = [lo[0] + i * B * cell, lo[1] + j * B * cell, lo[2] + k * B * cell], m = B * cell, g = 0.12;
      lists.push(this.prims.filter(p => p.hi[0] + g >= a[0] && p.lo[0] - g <= a[0] + m && p.hi[1] + g >= a[1] && p.lo[1] - g <= a[1] + m && p.hi[2] + g >= a[2] && p.lo[2] - g <= a[2] + m));
    }
    // T230 : un bloc sans primitive de la zone à moins de 50 cm ne donnera aucun sommet retenu : son champ n'est pas calculé
    const vide = zone ? lists.map((_, b) => { const a = [lo[0] + (b % bx) * B * cell, lo[1] + (((b / bx) | 0) % by) * B * cell, lo[2] + ((b / (bx * by)) | 0) * B * cell], m = B * cell, g = 0.5;
      return !this.prims.some(p => !!p.fin === fin && p.hi[0] + g >= a[0] && p.lo[0] - g <= a[0] + m && p.hi[1] + g >= a[1] && p.lo[1] - g <= a[1] + m && p.hi[2] + g >= a[2] && p.lo[2] - g <= a[2] + m); }) : null;
    const at = (i: number, j: number, k: number) => { const b = ((k / B) | 0) * bx * by + ((j / B) | 0) * bx + ((i / B) | 0); return vide && vide[b] ? 0.12 : this.field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell, lists[b]); };
    // grossier d'abord (pas de 2 mailles) ; le fin n'est calculé que près de la surface, ailleurs le signe du grossier suffit
    for (let k = 0; k < nz; k += 2) for (let j = 0; j < ny; j += 2) for (let i = 0; i < nx; i += 2) F[I(i, j, k)] = at(i, j, k);
    const far = cell * 2.6;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (!(i & 1) && !(j & 1) && !(k & 1)) continue;
      const c = F[I(Math.min(i & ~1, nx - 1 - ((nx - 1) & 1)), Math.min(j & ~1, ny - 1 - ((ny - 1) & 1)), Math.min(k & ~1, nz - 1 - ((nz - 1) & 1)))];
      F[I(i, j, k)] = Math.abs(c) > far ? c : at(i, j, k);
    }
    // un sommet par cellule traversée : moyenne des points de passage sur ses 12 arêtes
    const vid = new Int32Array(nx * ny * nz).fill(-1), P: number[] = [];
    const E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
    const cv = new Float32Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let neg = 0;
      for (let c = 0; c < 8; c++) { cv[c] = F[I(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]; if (cv[c] < 0) neg++; }
      if (neg === 0 || neg === 8) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (let q = 0; q < 24; q += 2) { const a = E[q], b = E[q + 1]; if ((cv[a] < 0) === (cv[b] < 0)) continue; const t = cv[a] / (cv[a] - cv[b]);
        sx += (a & 1) + (((b & 1) - (a & 1)) * t); sy += ((a >> 1) & 1) + ((((b >> 1) & 1) - ((a >> 1) & 1)) * t); sz += ((a >> 2) & 1) + ((((b >> 2) & 1) - ((a >> 2) & 1)) * t); n++; }
      const x = lo[0] + (i + sx / n) * cell, y = lo[1] + (j + sy / n) * cell, z = lo[2] + (k + sz / n) * cell;
      if (zone) { let ici = 1e9, autre = 1e9;
        for (const p of this.prims) { if (p.sub || x < p.lo[0] - 0.4 || y < p.lo[1] - 0.4 || z < p.lo[2] - 0.4 || x > p.hi[0] + 0.4 || y > p.hi[1] + 0.4 || z > p.hi[2] + 0.4) continue;
          const e = p.d(x, y, z); if (!!p.fin === fin) { if (e < ici) ici = e; } else if (e < autre) autre = e; }
        if (ici - autre > RECOUVRE) continue; }
      vid[I(i, j, k)] = P.length / 3; P.push(x, y, z);
    }
    // une face par arête de la grille qui change de signe, entre les quatre cellules qui la partagent
    const tris: number[] = [];
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) tris.push(a, c, b, a, d, c); else tris.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const f0 = F[I(i, j, k)] < 0;
      if (f0 !== (F[I(i + 1, j, k)] < 0)) quad(vid[I(i, j - 1, k - 1)], vid[I(i, j, k - 1)], vid[I(i, j, k)], vid[I(i, j - 1, k)], !f0);
      if (f0 !== (F[I(i, j + 1, k)] < 0)) quad(vid[I(i - 1, j, k - 1)], vid[I(i - 1, j, k)], vid[I(i, j, k)], vid[I(i, j, k - 1)], !f0);
      if (f0 !== (F[I(i, j, k + 1)] < 0)) quad(vid[I(i - 1, j - 1, k)], vid[I(i, j - 1, k)], vid[I(i, j, k)], vid[I(i - 1, j, k)], !f0);
    }
    // normales du gradient, couleur de la primitive la plus proche, occlusion ambiante tirée du champ
    const nv = P.length / 3, N = new Float32Array(nv * 3), C = new Float32Array(nv * 4), e = cell * 0.5, mp = 0.1201 + Math.max(e, 0.09);
    for (let v = 0; v < nv; v++) {
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
      // T230 : les huit lectures du champ autour du sommet ne parcourent que les primitives qui peuvent y compter (le champ
      // ignore celles dont la boîte est à plus de 12 cm du point lu, et aucune lecture n'est à plus de `e` ou 9 cm du sommet) :
      // même résultat au bit près, plusieurs fois moins de calcul sur une figure de 80 primitives.
      const pres = this.prims.filter(p => x >= p.lo[0] - mp && y >= p.lo[1] - mp && z >= p.lo[2] - mp && x <= p.hi[0] + mp && y <= p.hi[1] + mp && z <= p.hi[2] + mp);
      let gx = this.field(x + e, y, z, pres) - this.field(x - e, y, z, pres), gy = this.field(x, y + e, z, pres) - this.field(x, y - e, z, pres), gz = this.field(x, y, z + e, pres) - this.field(x, y, z - e, pres);
      const l = len3(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; N[v * 3] = gx; N[v * 3 + 1] = gy; N[v * 3 + 2] = gz;
      let best = 1e9, bp = this.prims[0];
      for (const p of this.prims) { if (p.sub) continue; const d = p.d(x, y, z); if (d < best) { best = d; bp = p; } }
      const ao = Math.min(1, Math.max(0, this.field(x + gx * 0.04, y + gy * 0.04, z + gz * 0.04, pres) / 0.04)) + Math.min(1, Math.max(0, this.field(x + gx * 0.09, y + gy * 0.09, z + gz * 0.09, pres) / 0.09));
      const sh = 0.5 + 0.5 * ao / 2;
      if (bp.mat === PATINE) { patine(bp.col, gy, ao / 2, C, v * 4); continue; }
      C[v * 4] = bp.col.r * sh; C[v * 4 + 1] = bp.col.g * sh; C[v * 4 + 2] = bp.col.b * sh; C[v * 4 + 3] = bp.mat;
    }
    // sortie indexée (un sommet partagé par ~6 triangles : 6 fois moins de travail de sommets), triangles retournés si leur normale contredit le gradient
    const idx = new Uint32Array(tris.length), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let t = 0; t < tris.length; t += 3) {
      let i0 = tris[t], i1 = tris[t + 1]; const i2 = tris[t + 2];
      a.fromArray(P, i0 * 3); b.fromArray(P, i1 * 3); c.fromArray(P, i2 * 3); b.sub(a); c.sub(a); b.cross(c);
      if (b.x * (N[i0 * 3] + N[i1 * 3] + N[i2 * 3]) + b.y * (N[i0 * 3 + 1] + N[i1 * 3 + 1] + N[i2 * 3 + 1]) + b.z * (N[i0 * 3 + 2] + N[i1 * 3 + 2] + N[i2 * 3 + 2]) < 0) { const sw = i0; i0 = i1; i1 = sw; }
      idx[t] = i0; idx[t + 1] = i1; idx[t + 2] = i2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    return this.extra.length ? mergeGeometries([g, ...this.extra])! : g;
  }
}

// ---------- Corps assis (repère commun : face vers +x, siège à y = 0,45, échelle 1 ≈ une personne) ----------

interface Pose { armL: [V, V, V]; armR: [V, V, V]; legs?: boolean; legR?: [V, V]; female?: boolean; beard?: boolean; lean?: number; turn?: number }

/** Tronc, tête et bras d'une figure assise ; jambes nues ou non selon la pose. `col` : matière du corps. */
function body(s: Sculpt, p: Pose): V {
  const f = p.female ?? false, t = p.turn ?? 0, ln = p.lean ?? 0;
  const tw = (x: number, y: number, z: number): V => { const yy = y - 0.56; return [x * Math.cos(t) - z * Math.sin(t) + ln * yy, y, x * Math.sin(t) + z * Math.cos(t)]; };   // torsion du buste et inclinaison
  s.ell([-0.03, 0.57, 0], [0.15, 0.11, 0.17], undefined, 0.06);                                                   // bassin
  s.ell(tw(-0.04, 0.71, 0), [0.12, 0.13, f ? 0.14 : 0.15], undefined, 0.08);                                    // ventre
  s.ell(tw(-0.05, 0.9, 0), [f ? 0.115 : 0.13, 0.15, f ? 0.165 : 0.19], undefined, 0.08);                        // thorax
  if (f) for (const z of [-0.075, 0.075]) s.ell(tw(0.045, 0.9, z), [0.062, 0.066, 0.062], undefined, 0.04);
  else { s.ell(tw(0.02, 0.95, 0), [0.07, 0.08, 0.16], undefined, 0.05); s.cap(tw(0.05, 0.82, -0.08), tw(0.05, 0.82, 0.08), 0.03, 0.03, 0.04); }   // pectoraux, abdominaux
  const nb = tw(-0.05, 1.0, 0), nt = tw(-0.035, 1.11, 0);
  for (const z of [-1, 1]) { s.ell(tw(-0.06, 1.02, z * (f ? 0.15 : 0.165)), [0.06, 0.065, 0.062], undefined, 0.05); s.cap(nb, tw(-0.06, 1.03, z * (f ? 0.12 : 0.135)), 0.05, 0.045, 0.05); }   // épaules, trapèzes
  s.cap(nb, nt, 0.058, 0.048, 0.04);
  const hc: V = [nt[0] + 0.012, 1.205, nt[2]], hx = hc[0], hz = hc[2];
  s.ell(hc, [0.098, 0.105, 0.085], undefined, 0.03);                                                         // crâne
  s.ell([hx + 0.035, 1.15, hz], [0.06, 0.05, 0.055], undefined, 0.035);                                       // mâchoire et menton
  s.ell([hx + 0.06, 1.23, hz], [0.035, 0.022, 0.07], undefined, 0.02);                                        // arcade sourcilière
  for (const z of [-0.032, 0.032]) s.ell([hx + 0.093, 1.212, hz + z], [0.022, 0.016, 0.02], undefined, 0.012).carve();   // orbites
  s.cap([hx + 0.09, 1.225, hz], [hx + 0.108, 1.19, hz], 0.012, 0.017, 0.015);                                 // nez
  if (f) { s.ell([hx - 0.025, 1.23, hz], [0.1, 0.095, 0.097], undefined, 0.025, undefined, undefined, 0.006); s.ell([hx - 0.11, 1.215, hz], [0.05, 0.05, 0.05], undefined, 0.03); }   // cheveux, chignon
  else { s.ell([hx - 0.015, 1.245, hz], [0.1, 0.08, 0.095], undefined, 0.025, undefined, undefined, 0.012); }                                                     // boucles
  if (p.beard) s.ell([hx + 0.06, 1.13, hz], [0.05, 0.07, 0.06], [0, 0, -0.35], 0.03, undefined, undefined, 0.008);
  for (const [sh, el, wr] of [p.armL, p.armR]) {
    const shv = tw(...sh), elv = tw(...el), wrv = tw(...wr);
    s.cap(shv, elv, 0.058, 0.047, 0.05); s.cap(elv, wrv, 0.047, 0.037, 0.03);
    const d = [wrv[0] - elv[0], wrv[1] - elv[1], wrv[2] - elv[2]], l = len3(d[0], d[1], d[2]);
    s.cap(wrv, [wrv[0] + d[0] / l * 0.1, wrv[1] + d[1] / l * 0.1, wrv[2] + d[2] / l * 0.1], 0.039, 0.03, 0.02);   // main
  }
  if (p.legs !== false) for (const z of [-1, 1]) {
    const [kn, an] = z > 0 && p.legR ? p.legR : [[0.42, 0.57, z * 0.13] as V, [0.47, 0.09, z * 0.15] as V];
    s.cap([0, 0.55, z * 0.1], kn, 0.088, 0.058, 0.06); s.cap(kn, an, 0.056, 0.037, 0.04);
    s.ell([kn[0] - 0.035, kn[1] - 0.15, kn[2]], [0.05, 0.1, 0.05], undefined, 0.04);                             // mollet
    s.cap(an, [an[0] + 0.15, 0.035, an[2]], 0.04, 0.03, 0.03);                                                 // pied
  }
  return hc;
}

/** Drapé sur les cuisses et tombant entre les genoux, plis en côtes, écharpe en travers du buste. */
function drapery(s: Sculpt, shoulder: V): void {
  s.box([0.2, 0.64, 0], [0.25, 0.05, 0.2], 0.04, [0, 0, -0.06], 0.05);
  s.box([0.44, 0.36, 0], [0.05, 0.22, 0.16], 0.04, [0, 0, 0.1], 0.05);
  for (const z of [-0.12, -0.02, 0.09]) s.cap([0.47, 0.6, z], [0.53 + 0.02 * Math.sin(z * 40), 0.08, z * 1.3], 0.04, 0.06, 0.04);
  for (const x of [0.04, 0.22]) s.cap([x, 0.68, -0.2], [x + 0.05, 0.25, -0.24], 0.045, 0.065, 0.04);         // pan qui tombe sur le côté du siège
  s.cap(shoulder, [0.02, 0.66, -shoulder[2] * 0.7], 0.035, 0.045, 0.04);                                     // écharpe
  s.cap([-0.06, 0.6, -0.2], [-0.08, 0.6, 0.2], 0.05, 0.05, 0.06);                                            // tissu roulé à la taille
}

/** Couronne murale : bandeau de muraille appareillée, tours rondes et créneaux, posée sur la chevelure (tête centrée en `hc`).
 *  En géométrie ordinaire et non dans le champ : à la maille de 8 cm, les créneaux fondaient en un tronc de cône (« fez »). */
function muralCrown(s: Sculpt, hc: V, col: number, mat: number, n = 8): void {
  const cx = hc[0] - 0.02, cz = hc[2], y0 = hc[1] + 0.055, r = 0.098, parts: THREE.BufferGeometry[] = [];
  parts.push(new THREE.CylinderGeometry(r, r * 0.94, 0.06, n * 2, 1, true).translate(0, y0 + 0.03, 0));               // muraille
  parts.push(new THREE.CylinderGeometry(r + 0.008, r + 0.008, 0.012, n * 2, 1, true).translate(0, y0 + 0.064, 0));     // cordon sous les créneaux
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) * Math.PI * 2 / n, b = i * Math.PI * 2 / n;
    if (i % 2 === 0) parts.push(new THREE.CylinderGeometry(0.024, 0.026, 0.1, 6).translate(Math.cos(b) * r, y0 + 0.05, Math.sin(b) * r));   // tour
    parts.push(new THREE.BoxGeometry(0.014, 0.034, 0.05).translate(r, y0 + 0.085, 0).rotateY(-a));                    // merlon
  }
  s.solid(mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g).map(g => { g.deleteAttribute('uv'); return g; }))!.translate(cx, 0, cz), col, mat);
}

/** Allégorie assise drapée et couronnée : bras gauche sur un bouclier, bras droit tenant une rame dressée (statues des guérites,
 *  figures au pied des fontaines). `attr` = couleur et matière de la couronne, du bouclier et de la rame. */
export function allegory(col: number, mat: number, attr: number, attrMat: number, cell: number, grow = 0): THREE.BufferGeometry {
  const s = new Sculpt(col, mat);
  const hc = body(s, { female: true, turn: 0.12, lean: -0.05,
    armL: [[-0.06, 1.02, -0.15], [-0.03, 0.8, -0.24], [0.13, 0.66, -0.3]],
    armR: [[-0.06, 1.02, 0.15], [0.1, 0.88, 0.25], [0.3, 0.96, 0.2]],
    legR: [[0.38, 0.6, 0.15], [0.3, 0.1, 0.19]] });
  drapery(s, [-0.06, 1.02, 0.15]);
  if (cell < 0.25) muralCrown(s, hc, attr, attrMat, grow ? 6 : 8);   // T432 : à plus de 65 m la couronne fait moins de deux pixels
  s.ell([0.08, 0.42, -0.38], [0.25, 0.25, 0.048], [0, 0.25, 0], 0.02, attr, attrMat);                          // bouclier
  s.ell([0.1, 0.42, -0.4], [0.07, 0.07, 0.03], [0, 0.25, 0], 0.03, attr, attrMat);                             // ombilic
  const oar = new THREE.CylinderGeometry(0.024, 0.026, 1.45, 6, 1, true).rotateZ(-0.05).rotateX(0.03).translate(0.335, 0.84, 0.2);
  s.solid(oar, attr, attrMat).solid(new THREE.SphereGeometry(1, 6, 4).scale(0.03, 0.17, 0.08).translate(0.3, 0.22, 0.21), attr, attrMat);   // rame et pale
  return s.mesh(cell, -1e9, grow);
}

/** Corps et poisson communs aux figures du bassin : le poisson doré, tenu à deux mains, crache par la bouche en FISH_MOUTH. */
function fishInArms(s: Sculpt, gold: number, goldMat: number): void {
  const dx = Math.cos(0.6), dy = Math.sin(0.6), m: V = [0.72, 0.98, 0.1], c: V = [m[0] - dx * 0.22, m[1] - dy * 0.22, 0.1];
  s.ell(c, [0.22, 0.09, 0.075], [0, 0, 0.6], 0.015, gold, goldMat);
  s.ell([m[0] - dx * 0.03, m[1] - dy * 0.03, 0.1], [0.045, 0.05, 0.05], [0, 0, 0.6], 0.03, gold, goldMat);     // lèvres
  for (const z of [0.04, 0.16]) s.ell([c[0] + dx * 0.12, c[1] + dy * 0.12 + 0.02, z], [0.02, 0.02, 0.015], undefined, 0.01, gold, goldMat);   // yeux
  s.chain([[c[0] - dx * 0.18, c[1] - dy * 0.18, 0.1], [c[0] - dx * 0.3, c[1] - dy * 0.3 - 0.07, 0.12], [0.26, 0.58, 0.14]], [0.06, 0.04, 0.025], 0.03, gold, goldMat);
  s.ell([0.22, 0.56, 0.14], [0.11, 0.03, 0.08], [0.4, 0, 0.9], 0.03, gold, goldMat);                             // nageoire caudale
  s.ell([c[0] + 0.02, c[1] + 0.09, 0.1], [0.1, 0.03, 0.012], [0, 0, 0.6], 0.02, gold, goldMat);                  // dorsale
}
const FISH_ARMS = { armL: [[-0.06, 1.02, -0.16], [0.1, 0.9, -0.22], [0.42, 0.95, 0.0]] as [V, V, V], armR: [[-0.06, 1.02, 0.16], [0.12, 0.84, 0.25], [0.36, 0.78, 0.16]] as [V, V, V] };

/** Triton barbu à queue de poisson enroulée sur un rocher, poisson doré dans les bras. */
export function triton(col: number, gold: number, rock: number, cell: number, clipY = -1e9, grow = 0): THREE.BufferGeometry {
  const s = new Sculpt(col, PATINE);
  s.ell([0.03, 0.26, 0], [0.36, 0.22, 0.36], undefined, 0.08, rock, 0, 0.03);                                  // rocher
  body(s, { legs: false, beard: true, turn: -0.15, lean: 0.05, ...FISH_ARMS });
  s.chain([[0.05, 0.52, 0], [0.32, 0.47, 0.04], [0.5, 0.33, 0.1], [0.46, 0.2, 0.26], [0.26, 0.17, 0.34], [0.1, 0.3, 0.36]], [0.13, 0.1, 0.08, 0.065, 0.05, 0.035], 0.05);
  for (let i = 0; i < 4; i++) s.cap([0.15 + i * 0.09, 0.55 - i * 0.04, -0.06], [0.15 + i * 0.09, 0.55 - i * 0.04, 0.14], 0.012, 0.012, 0.02);   // anneaux d'écailles
  s.ell([0.08, 0.4, 0.4], [0.13, 0.035, 0.06], [0.3, 0.4, 1.1], 0.03);                                         // nageoire
  s.ell([0.1, 0.41, 0.33], [0.13, 0.035, 0.06], [-0.3, -0.5, 1.4], 0.03);
  fishInArms(s, gold, 1);
  return s.mesh(cell, clipY, grow);
}

/** Néréide assise sur un rocher, jambes drapées, poisson doré dans les bras. */
export function nereid(col: number, gold: number, rock: number, cell: number, clipY = -1e9, grow = 0): THREE.BufferGeometry {
  const s = new Sculpt(col, PATINE);
  s.ell([0.03, 0.26, 0], [0.36, 0.22, 0.36], undefined, 0.08, rock, 0, 0.03);
  body(s, { female: true, turn: 0.1, legR: [[0.36, 0.62, 0.16], [0.28, 0.12, 0.2]], ...FISH_ARMS });
  s.box([0.2, 0.62, 0], [0.24, 0.048, 0.19], 0.04, [0, 0, -0.06], 0.05);
  for (const z of [-0.1, 0.06]) s.cap([0.44, 0.58, z], [0.5, 0.12, z * 1.2], 0.04, 0.055, 0.04);
  s.cap([-0.06, 0.6, -0.2], [-0.08, 0.6, 0.2], 0.05, 0.05, 0.06);
  fishInArms(s, gold, 1);
  return s.mesh(cell, clipY, grow);
}
