// Moulage de la foire (T930) : formes rondes à normales lissées, indexées, avec leur matière par sommet. Un seul matériau (`laque`) pour
// tout ce qui est fixe ou bouge : la carte est la planche peinte (foire-atlas.ts), et `aMat` dit par sommet combien ça brille, combien
// c'est du métal, combien ça éclaire (caisson lumineux) et combien ça reçoit des guirlandes la nuit. Repère du rendu : (x, h, −y).
import * as THREE from 'three';
import { aoSol } from '../contact';
import { LUM } from '../personnages/lum';
import type { P2 } from './foire-lettres';
import { UNI, type Zone } from './foire-atlas';

export type V = readonly [number, number, number];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], fois = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const croix = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], scal = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Du repère du jeu à celui du rendu. */
export const R = (x: number, y: number, z: number): V => [x, z, -y];
/** Matière : brillant, métal, lumière propre, lumière reçue des guirlandes (0 à 1). */
export type Matiere = readonly [number, number, number, number];
export const LAQUE: Matiere = [0.85, 0, 0, 0.4], CHROME: Matiere = [1, 1, 0, 0.4], ACIER_M: Matiere = [0.5, 0.45, 0, 0.35], MAT: Matiere = [0, 0, 0, 0.35], CUIR: Matiere = [0.4, 0, 0, 0.35], ENSEIGNE: Matiere = [0.35, 0, 1, 0.2], TOILE: Matiere = [0, 0, 0.25, 0.5];
/** Laque qui prend la teinte de l'exemplaire (auto, nacelle) ; toute autre matière garde sa couleur. */
export const TEINTEE: Matiere = [0.95, 0, 3 / 255, 0.4];

export class Moule {
  p: number[] = []; n: number[] = []; c: number[] = []; u: number[] = []; m: number[] = []; i: number[] = [];
  private menu: number[] = []; private loin: number[] = []; private spectre: number[] = [];
  /** `grain` < 1 : la même forme en moins de facettes, pour le lointain (`avecLoin`). */
  constructor(private grain = 1) {}
  private seg(n: number, min: number): number { return this.grain < 1 && n > min ? Math.max(min, Math.round(n * this.grain)) : n; }
  /** Range derrière cette forme sa version de loin : mêmes sommets en un seul tampon, donc aucun appel de dessin de plus. */
  avecLoin(l: Moule): this { const d = this.p.length / 3; for (const k of ['p', 'n', 'c', 'u', 'm'] as const) for (const x of l[k]) this[k].push(x); for (const x of l.i) this.loin.push(x + d); return this; }
  private r = 1; private g = 1; private b = 1; private mat: Matiere = LAQUE; private col = new THREE.Color(); private pose: THREE.Matrix4 | null = null;
  /** Couleur (hexadécimale) et matière des formes qui suivent ; `k` assombrit ou éclaircit. */
  en(hex: number, mat: Matiere = this.mat, k = 1): this { this.col.setHex(hex); this.r = this.col.r * k; this.g = this.col.g * k; this.b = this.col.b * k; this.mat = mat; return this; }
  /** Les formes tracées par `f` sont posées par la matrice. */
  sous(m: THREE.Matrix4, f: () => void): void { const a = this.pose; this.pose = a ? a.clone().multiply(m) : m; f(); this.pose = a; }
  private vers(l: number[], f: () => void): void { const a = this.i; this.i = l; f(); this.i = a; }
  /** Tracé dans l'ombre portée seulement : une silhouette à peu de facettes (`ombrer`). Rien d'autre de la foire n'a d'ombre. */
  spectral(f: () => void): void { this.vers(this.spectre, f); }
  /** Petits détails : dessinés de près seulement. */
  fin(f: () => void): void { this.vers(this.menu, f); }
  som(p: V, n: V, u = UNI[0], v = UNI[1]): number {
    if (this.pose) { const e = this.pose.elements; p = [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]]; n = unit([e[0] * n[0] + e[4] * n[1] + e[8] * n[2], e[1] * n[0] + e[5] * n[1] + e[9] * n[2], e[2] * n[0] + e[6] * n[1] + e[10] * n[2]]); }
    this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(this.r, this.g, this.b); this.u.push(u, v); this.m.push(this.mat[0] * 255, this.mat[1] * 255, this.mat[2] * 255, this.mat[3] * 255); return this.p.length / 3 - 1;
  }
  /** Panneau vu de face : bas gauche, bas droite, haut droite, haut gauche ; `z` : sa partie de la planche ; `dos` : aussi derrière. */
  pan(a: V, b: V, c: V, d: V, z: Zone | null = null, dos = false): void {
    const n = unit(croix(sub(b, a), sub(d, a))), [u0, v0, u1, v1] = z ?? [UNI[0], UNI[1], UNI[0], UNI[1]], s = this.som(a, n, u0, v0); this.som(b, n, u1, v0); this.som(c, n, u1, v1); this.som(d, n, u0, v1);
    this.i.push(s, s + 1, s + 2, s, s + 2, s + 3); if (dos) this.pan(b, a, d, c);
  }
  /** Surface à deux paramètres (0 à 1), normales lissées ; `ferme` : les bords a=0 et a=1 se rejoignent. Dehors : du côté de ∂a × ∂b (`inv` retourne). */
  nappe(f: (a: number, b: number) => V, na: number, nb: number, o: { ferme?: boolean; inv?: boolean; z?: Zone; teinte?: (a: number, b: number) => number } = {}): void {
    na = this.seg(na, o.ferme ? 5 : 2); nb = this.seg(nb, 2); const P: V[][] = []; for (let j = 0; j <= nb; j++) { const l: V[] = []; for (let k = 0; k <= na; k++) l.push(f(k / na, j / nb)); P.push(l); }
    const [u0, v0, u1, v1] = o.z ?? [UNI[0], UNI[1], UNI[0], UNI[1]], s0 = this.p.length / 3, [r, g, b] = [this.r, this.g, this.b];
    for (let j = 0; j <= nb; j++) for (let k = 0; k <= na; k++) {
      const da = (l: V[]): V => sub(o.ferme ? l[(k + 1) % na] : l[Math.min(na, k + 1)], o.ferme ? l[(k - 1 + na) % na] : l[Math.max(0, k - 1)]);
      let a = da(P[j]); if (Math.hypot(...a) < 1e-5) a = da(P[j ? j - 1 : 1]); const e = sub(P[Math.min(nb, j + 1)][k], P[Math.max(0, j - 1)][k]); let n = unit(croix(a, e)); if (o.inv) n = fois(n, -1);
      if (o.teinte) { const t = o.teinte(k / na, j / nb); this.r = r * t; this.g = g * t; this.b = b * t; }
      this.som(P[j][k], n, u0 + (u1 - u0) * k / na, v0 + (v1 - v0) * j / nb);
    }
    this.r = r; this.g = g; this.b = b;
    const plat = (x: V, y: V, z: V): boolean => { const q = croix(sub(y, x), sub(z, x)); return Math.hypot(...q) < 1e-7; };
    for (let j = 0; j < nb; j++) for (let k = 0; k < na; k++) {
      const q = s0 + j * (na + 1) + k, a = P[j][k], b1 = P[j][k + 1], c = P[j + 1][k + 1], d = P[j + 1][k];
      if (!plat(a, b1, c)) this.i.push(q, ...(o.inv ? [q + na + 2, q + 1] : [q + 1, q + na + 2])); if (!plat(a, c, d)) this.i.push(q, ...(o.inv ? [q + na + 1, q + na + 2] : [q + na + 2, q + na + 1]));
    }
  }
  boule(c: V, rx: number, ry = rx, rz = rx, na = 12, nb = 8, b0 = 0, b1 = 1): void {
    this.nappe((a, b) => { const t = a * 2 * Math.PI, q = (b0 + (b1 - b0) * b) * Math.PI, s = Math.sin(q); return [c[0] + rx * s * Math.cos(t), c[1] - ry * Math.cos(q), c[2] - rz * s * Math.sin(t)]; }, na, nb, { ferme: true });
  }
  /** Pièce tournée : profil [rayon, hauteur] de bas en haut, axe vertical ou `axe` ; les angles vifs du profil restent vifs. */
  tour(o: V, profil: readonly P2[], seg = 12, axe: V = [0, 1, 0]): void {
    seg = this.seg(seg, 5); const w = unit(axe), u = unit(croix(Math.abs(w[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], w)), v = croix(w, u), nm: P2[] = [];
    for (let k = 1; k < profil.length; k++) { const dr = profil[k][0] - profil[k - 1][0], dh = profil[k][1] - profil[k - 1][1], l = Math.hypot(dr, dh) || 1; nm.push([dh / l, -dr / l]); }
    for (let k = 0; k < nm.length; k++) {
      const joint = (x: P2 | undefined): P2 => x && x[0] * nm[k][0] + x[1] * nm[k][1] > 0.72 ? [x[0] + nm[k][0], x[1] + nm[k][1]] : nm[k], s = this.p.length / 3;
      for (const [q, nn] of [[profil[k], joint(nm[k - 1])], [profil[k + 1], joint(nm[k + 1])]] as const) for (let j = 0; j <= seg; j++) { const t = j / seg * 2 * Math.PI, d = add(fois(u, Math.cos(t)), v, Math.sin(t)); this.som(add(add(o, d, q[0]), w, q[1]), unit(add(fois(d, nn[0]), w, nn[1]))); }
      for (let j = 0; j < seg; j++) { const a = s + j, b = a + seg + 1; if (profil[k][0] > 1e-6) this.i.push(a, a + 1, b + 1); if (profil[k + 1][0] > 1e-6) this.i.push(a, b + 1, b); }
    }
  }
  /** Tube le long d'un chemin ; rayon fixe ou selon l'avancée ; `ferme` : le chemin boucle. */
  tube(ch: readonly V[], r: number | ((t: number) => number), seg = 8, ferme = false, bouts = false): void {
    seg = this.seg(seg, 3); if (this.grain < 1 && ch.length > 7) ch = ch.filter((_, k) => !(k % 2) || (!ferme && k === ch.length - 1)); const n = ch.length, N = ferme ? n + 1 : n, s0 = this.p.length / 3, at = (k: number): V => ch[ferme ? (k + n) % n : Math.max(0, Math.min(n - 1, k))]; let u: V = [0, 0, 0];
    for (let k = 0; k < N; k++) {
      const f = unit(sub(at(k + 1), at(k - 1))); if (!k) u = unit(croix(f, Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); else u = unit(add(u, f, -scal(u, f))); const v = croix(f, u), q = typeof r === 'number' ? r : r(k / (N - 1));
      for (let j = 0; j <= seg; j++) { const t = j / seg * 2 * Math.PI, d = add(fois(u, Math.cos(t)), v, Math.sin(t)); this.som(add(at(k), d, q), d); }
      if (bouts && (k === 0 || k === N - 1)) { const e = k ? 1 : -1, c = this.p.length / 3; this.som(at(k), fois(f, e)); for (let j = 0; j <= seg; j++) { const t = j / seg * 2 * Math.PI, d = add(fois(u, Math.cos(t)), v, Math.sin(t)); this.som(add(at(k), d, q), fois(f, e)); } for (let j = 0; j < seg; j++) this.i.push(c, ...(e > 0 ? [c + 1 + j, c + 2 + j] : [c + 2 + j, c + 1 + j])); }
    }
    // les bouts s'intercalent dans la liste : le premier anneau est à s0, les suivants après le premier bouchon
    const saut = bouts ? seg + 2 : 0; for (let k = 0; k < N - 1; k++) for (let j = 0; j < seg; j++) { const a = s0 + k * (seg + 1) + (k ? saut : 0) + j, b = s0 + (k + 1) * (seg + 1) + saut + j; this.i.push(a, a + 1, b + 1, a, b + 1, b); }
  }
  /** Boîte de centre c et de demi-axes u, v, w (directs) ; `bi` : arêtes adoucies, en mètres. */
  boite(c: V, u: V, v: V, w: V, bi = 0): void {
    if (this.grain < 1) bi = 0;
    const A = [u, v, w], l = A.map(a => Math.hypot(...a) || 1), N = A.map(unit), coin = (i: number, j: number, k: number, f: number): V => { const s = [i, j, k]; let q = c; for (let x = 0; x < 3; x++) q = add(q, N[x], s[x] * (l[x] - (x === f ? 0 : Math.min(bi, l[x] * 0.8)))); return q; };
    const id: number[][] = []; for (let f = 0; f < 3; f++) for (const s of [-1, 1]) { const a = (f + 1) % 3, b = (f + 2) % 3, e: number[] = []; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0]; q[f] = s; q[a] = x; q[b] = y; e[(x + 1) / 2 + (y + 1)] = this.som(coin(q[0], q[1], q[2], f), fois(N[f], s)); }
      id.push(e); this.i.push(...(s > 0 ? [e[0], e[1], e[3], e[0], e[3], e[2]] : [e[0], e[3], e[1], e[0], e[2], e[3]])); }
    if (!bi) return; const V3 = (k: number): V => [this.p[3 * k], this.p[3 * k + 1], this.p[3 * k + 2]], face = (a: number, b: number, d: number, vers: V): void => { const q = croix(sub(V3(b), V3(a)), sub(V3(d), V3(a))); this.i.push(...(scal(q, vers) > 0 ? [a, b, d] : [a, d, b])); };
    const som = (f: number, s: number[]): number => id[f * 2 + (s[f] + 1) / 2][(s[(f + 1) % 3] + 1) / 2 + (s[(f + 2) % 3] + 1)], dir = (d: V): V => { const e = this.pose?.elements; return e ? [e[0] * d[0] + e[4] * d[1] + e[8] * d[2], e[1] * d[0] + e[5] * d[1] + e[9] * d[2], e[2] * d[0] + e[6] * d[1] + e[10] * d[2]] : d; };
    for (let f = 0; f < 3; f++) { const g = (f + 1) % 3, h = (f + 2) % 3; for (const a of [-1, 1]) for (const b of [-1, 1]) { const s0 = [0, 0, 0], s1 = [0, 0, 0]; s0[f] = s1[f] = a; s0[g] = s1[g] = b; s0[h] = -1; s1[h] = 1; const d = dir(add(fois(N[f], a), N[g], b)); face(som(f, s0), som(f, s1), som(g, s1), d); face(som(f, s0), som(g, s1), som(g, s0), d); } }
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) face(som(0, [i, j, k]), som(1, [i, j, k]), som(2, [i, j, k]), dir(add(add(fois(N[0], i), N[1], j), N[2], k)));
  }
  /** Boîte droite : centre du jeu (x, y), de z0 à z1, côtés lx, ly. */
  bloc(x: number, y: number, z0: number, z1: number, lx: number, ly: number, bi = 0): void { this.boite(R(x, y, (z0 + z1) / 2), [lx / 2, 0, 0], [0, (z1 - z0) / 2, 0], [0, 0, ly / 2], bi); }
  /** Découpe à plat : contour (étoilé autour de son centre, sens direct) porté par o + x·u + y·v, d'épaisseur e vers l'arrière ; la planche couvre [0, lx] × [0, ly]. */
  decoupe(cont: readonly P2[], o: V, u: V, v: V, e: number, z: Zone | null = null, lx = 1, ly = 1, chant = 0): void {
    const n = unit(croix(u, v)), at = (q: P2, d = 0): V => add(add(add(o, u, q[0]), v, q[1]), n, -d), [u0, v0, u1, v1] = z ?? [UNI[0], UNI[1], UNI[0], UNI[1]], uv = (q: P2): P2 => [u0 + (u1 - u0) * Math.max(0, Math.min(1, q[0] / lx)), v0 + (v1 - v0) * Math.max(0, Math.min(1, q[1] / ly))];
    const m = cont.length, cx: P2 = [cont.reduce((s, q) => s + q[0], 0) / m, cont.reduce((s, q) => s + q[1], 0) / m], s = this.som(at(cx), n, ...uv(cx)); for (const q of cont) this.som(at(q), n, ...uv(q)); for (let k = 0; k < m; k++) this.i.push(s, s + 1 + k, s + 1 + (k + 1) % m);
    if (e <= 0) return; const anc = [this.r, this.g, this.b]; if (chant) this.en(chant, this.mat);
    for (let k = 0; k < m; k++) { const a = cont[k], b = cont[(k + 1) % m]; this.pan(at(a, e), at(b, e), at(b), at(a)); }
    const d = this.som(at(cx, e), fois(n, -1)); for (const q of cont) this.som(at(q, e), fois(n, -1)); for (let k = 0; k < m; k++) this.i.push(d, d + 1 + (k + 1) % m, d + 1 + k); [this.r, this.g, this.b] = anc;
  }
  /** Lambrequin à festons de a vers b (vu de l'extérieur, a à gauche), pendu de h ; deux teintes en alternance ; double face. */
  feston(a: V, b: V, h: number, n: number, c1: number, c2: number, mat: Matiere = TOILE): void {
    const d = fois(sub(b, a), 1 / n), l = Math.hypot(...d), nn = unit(croix(sub(b, a), [0, 1, 0]));
    for (let k = 0; k < n; k++) {
      this.en(k % 2 ? c2 : c1, mat); const o = add(a, d, k), c: P2[] = [[0, 0], [0, -h * 0.55], [l * 0.1, -h * 0.82], [l * 0.32, -h * 0.98], [l * 0.68, -h * 0.98], [l * 0.9, -h * 0.82], [l, -h * 0.55], [l, 0]], w = unit(d), s0 = this.p.length / 3;
      for (const e of [1, -1]) for (const q of c) this.som(add(add(o, w, q[0]), [0, 1, 0], q[1]), fois(nn, e)); for (let j = 1; j < 7; j++) this.i.push(s0, s0 + j, s0 + j + 1, s0 + 8, s0 + 9 + j, s0 + 8 + j);
    }
  }
  get triangles(): number { return (this.i.length + this.menu.length) / 3; }
  /** Ombre propre peinte dans les couleurs (monstres du tunnel, matériau sans lumière) : lumière `d`, fond `bas`, liseré froid. */
  peindre(d: V, bas: number, gain: number): this { const w = unit(d); for (let k = 0; k < this.p.length; k += 3) { if (this.m[k / 3 * 4 + 2] > 100) { for (let j = 0; j < 3; j++) this.c[k + j] *= gain * 1.15; continue; } const x = this.n[k] * w[0] + this.n[k + 1] * w[1] + this.n[k + 2] * w[2], l = gain * (bas + (1 - bas) * Math.max(0, x) ** 1.3), s = this.m[k / 3 * 4] / 255 * Math.max(0, x) ** 14 * gain * 0.6; this.c[k] = this.c[k] * l + s; this.c[k + 1] = this.c[k + 1] * l + s; this.c[k + 2] = this.c[k + 2] * l * 1.05 + s; } return this; }
  geo(laque = true): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), s = this.spectre.length, ix = [...this.spectre, ...this.i, ...this.menu, ...this.loin]; g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(ix, 1) : new THREE.Uint16BufferAttribute(ix, 1)); g.userData.parts = [this.i.length, this.i.length + this.menu.length, this.loin.length, s];
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (laque) { g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aMat', new THREE.Uint8BufferAttribute(this.m, 4, true)); }
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}

const oeil = new THREE.Vector3();
/** Parts de l'index (T930) : à plus de `loin` m de `boite` (2,5 m de marge entre les deux sens) les menus détails se taisent, ou la version de loin (`avecLoin`) prend la place de tout. */
export function paliers(o: THREE.Mesh, loin: number, boite: THREE.Box3): void {
  const g = o.geometry, [reste, tout, l, s] = g.userData.parts as [number, number, number, number]; let pres = true; g.setDrawRange(s, tout);
  o.onBeforeRender = (_r, _s, cam) => { const d = boite.distanceToPoint(oeil.setFromMatrixPosition(cam.matrixWorld)); if (pres ? d > loin + 1.25 : d < loin - 1.25) pres = !pres; if (pres || !l) g.setDrawRange(s, pres ? tout : reste); else g.setDrawRange(s + tout, l); };
}
/** L'ombre n'a que faire de la planche, que Three.js recopie de la laque : sans elle, c'est le programme d'ombre de la place, sans lecture d'image. */
const mOmbre = Object.defineProperty(new THREE.MeshDepthMaterial(), 'map', { get: () => null, set: () => undefined });
/** `o` porte l'ombre de toute la foire : le temps de la passe d'ombre, sa seule silhouette, et pas de teinte d'instance (elle lierait un programme de plus). */
export function ombrer(o: THREE.InstancedMesh): void {
  const g = o.geometry, s = g.userData.parts[3] as number, teinte = o.instanceColor; o.castShadow = true; o.customDepthMaterial = mOmbre;
  o.onBeforeShadow = () => { g.setDrawRange(0, s); o.instanceColor = null; }; o.onAfterShadow = () => { g.setDrawRange(s, Infinity); o.instanceColor = teinte; };
}
/** Lumières de la foire : x, sa part de nuit (0 le jour, 1 la nuit) ; y, la force des caissons lumineux. */
export const FETE = { uFete: { value: new THREE.Vector2(0, 0.12) }, uHeure: { value: 0 } };
/** Suit la lumière de la scène : la foire s'allume quand le soleil baisse (nuit du festival, monde de Noël). */
export function suivreFete(t: number): void {
  const s = LUM.uSun.value, l = Math.max(s.r, s.g, s.b), n = Math.max(0, Math.min(1, (2.4 - l) / 1.6)); FETE.uFete.value.set(n, 0.1 + 1.5 * n); FETE.uHeure.value = t % 3600;
}
let mLaque: THREE.MeshLambertMaterial | null = null;
/** Le matériau de la foire, gardé d'une ouverture du jardin à l'autre. Reflet : ciel, haie et sable calculés d'après le rayon réfléchi, sans lecture de texture. */
export function laque(planche: THREE.Texture): THREE.MeshLambertMaterial {
  if (mLaque) return mLaque;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: planche }); m.name = 'foire-laque';
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uFete: FETE.uFete, uLSky: LUM.uSky, uLGround: LUM.uGround });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat;\nvarying vec4 vMat;\nvarying float vPeint;').replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n\tif ( abs( aMat.z - 0.012 ) > 0.004 ) vColor.rgb = color.rgb;\n#endif').replace('#include <begin_vertex>', `#include <begin_vertex>\n\tvMat = aMat;\n\tvPeint = step( 0.0005, abs( uv.x - ${UNI[0].toFixed(6)} ) + abs( uv.y - ${UNI[1].toFixed(6)} ) );`)
      // le vernis s'éteint en fondu de 18 à 30 m : au-delà, il ne se voit plus et coûte autant
      .replace('#include <project_vertex>', '#include <project_vertex>\n\tvMat.x *= 1.0 - smoothstep( 18.0, 30.0, - mvPosition.z );');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMat;\nvarying float vPeint;\nuniform vec2 uFete;\nuniform vec3 uLSky;\nuniform vec3 uLGround;')
      // l'aplat ne lit pas la planche : le niveau de réduction (moyenne des deux axes) est calculé, une lecture à la fois : le tiers du prix d'une lecture anisotrope
      .replace('#include <map_fragment>', `vec2 fDx = dFdx( vMapUv ), fDy = dFdy( vMapUv );
	if ( vPeint > 0.0 ) { vec2 fT = vec2( textureSize( map, 0 ) ); fDx *= fT; fDy *= fT; diffuseColor *= textureLod( map, vMapUv, max( 0.0, 0.25 * log2( max( 1e-6, dot( fDx, fDx ) * dot( fDy, fDy ) ) ) ) ); }`)
      .replace('#include <opaque_fragment>', `if ( vMat.x > 0.02 ) {
		vec3 fV = normalize( vViewPosition ), fR = reflect( - fV, normal ), fW = inverseTransformDirection( fR, viewMatrix );
		float fN = 1.0 - clamp( dot( fV, normal ), 0.0, 1.0 ), fF = mix( 0.05, 0.72, vMat.y ); fF += ( 1.0 - fF ) * fN * fN * fN * fN * 0.8;
		float fHaie = 0.17 + 0.05 * sin( fW.x * 9.0 + fW.z * 5.0 );
		vec3 fCiel = mix( uLSky * vec3( 0.62, 0.66, 0.68 ), uLSky * 0.3, smoothstep( 0.15, 0.95, fW.y ) );
		vec3 fSol = uLSky * vec3( 0.3, 0.255, 0.19 ) * ( 1.0 + 0.6 * smoothstep( -0.1, -0.7, fW.y ) );
		vec3 fE = mix( mix( fSol, uLSky * vec3( 0.05, 0.075, 0.035 ), smoothstep( -0.1, -0.02, fW.y ) ), fCiel, smoothstep( fHaie, fHaie + 0.07, fW.y ) );
		fE += uFete.x * vec3( 1.5, 0.9, 0.4 ) * smoothstep( 0.72, 1.0, sin( fW.x * 21.0 ) * sin( fW.z * 21.0 + fW.y * 13.0 ) );
		vec3 fT = mix( vec3( 1.0 ), diffuseColor.rgb, vMat.y );
		outgoingLight = outgoingLight * ( 1.0 - 0.7 * vMat.y ) + fE * fT * fF * vMat.x;
		#if NUM_DIR_LIGHTS > 0
		float fS = max( dot( fR, directLight.direction ), 0.0 ); fS *= fS; fS *= fS; fS *= fS; fS *= fS; float fL = fS * fS; fL *= fL;
		outgoingLight += directLight.color * fT * vMat.x * vMat.x * ( 0.012 * fS + 0.5 * fL * fL );
		#endif
	}
	outgoingLight += diffuseColor.rgb * ( vMat.z * uFete.y + vMat.w * ( 0.1 * uLSky + uFete.x * vec3( 0.62, 0.4, 0.2 ) ) );
	#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'foire-laque'; return mLaque = aoSol(m);
}

/** Ampoules : une liste de points ronds. */
export class Lampions {
  p: number[] = []; c: number[] = []; a: number[] = []; private col = new THREE.Color();
  /** Ampoule en o, de rayon r ; `ph` : son rang dans la chenille (0 à 1), `ch` : 1 défile, 0 reste allumée. */
  pose(o: V, r: number, hex: number, ph = 0, ch = 1): void { this.col.setHex(hex); this.p.push(o[0], o[1], o[2]); this.c.push(this.col.r, this.col.g, this.col.b); this.a.push(r, ph, ch); }
  /** Rangée régulière de a vers b, au pas `e`. */
  rang(a: V, b: V, e: number, r: number, teintes: readonly number[], per = 4, bouts = true): void { const l = Math.hypot(...sub(b, a)), n = Math.max(1, Math.round(l / e)); for (let k = bouts ? 0 : 1; k <= (bouts ? n : n - 1); k++) this.pose(add(a, sub(b, a), k / n), r, teintes[k % teintes.length], (k % per) / per); }
  points(): THREE.Points {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aLampe', new THREE.Float32BufferAttribute(this.a, 3)); g.computeBoundingSphere(); g.boundingSphere!.radius += 0.5; g.computeBoundingBox();
    return new THREE.Points(g, ampoules());
  }
}
let mAmp: THREE.ShaderMaterial | null = null;
/** Ampoule ronde : verre opaque au cœur, halo ajouté autour (petit le jour, large la nuit) ; elles s'allument en chenille. */
function ampoules(): THREE.ShaderMaterial {
  if (mAmp) return mAmp;
  mAmp = new THREE.ShaderMaterial({ name: 'foire-ampoules', uniforms: { ...FETE, uEcran: { value: 390 } }, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 aLampe; uniform vec2 uFete; uniform float uHeure; uniform float uEcran; varying vec4 vC; varying float vR;
void main() { vec4 q = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * q;
	float f = fract( aLampe.y - uHeure * 0.7 ), on = mix( 1.0, 0.16 + 0.84 * smoothstep( 0.0, 0.12, f ) * ( 1.0 - smoothstep( 0.55, 0.75, f ) ), aLampe.z );
	float px = 2.0 * aLampe.x * projectionMatrix[1][1] * uEcran * 0.5 / max( 0.1, - q.z ), h = mix( 1.5, 4.6, uFete.x * on );
	float t = min( max( px, 1.5 ) * h, 72.0 ); vR = t / max( px, 1.5 ); gl_PointSize = t; vC = vec4( color, on * min( 1.0, px / 1.5 ) ); }`,
    fragmentShader: `uniform vec2 uFete; varying vec4 vC; varying float vR;
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length( p ) * vR; if ( d > vR ) discard;
	float c = 1.0 - smoothstep( 0.82, 1.08, d ), g = length( p * vR - vec2( -0.35, -0.38 ) );
	vec3 verre = vC.rgb * ( 0.34 + 0.4 * ( 1.0 - d * 0.6 ) ) * ( 1.0 - 0.85 * uFete.x ) + 0.7 * smoothstep( 0.32, 0.1, g ) * ( 1.0 - uFete.x );
	vec3 feu = mix( vC.rgb * 1.5, vec3( 2.0, 1.9, 1.6 ), 0.75 * smoothstep( 0.95, 0.1, d ) ) * mix( 1.0, 2.0, uFete.x );
	float u = clamp( 1.0 - d / vR, 0.0, 1.0 ), a = u * u * u * mix( 0.12, 0.6, uFete.x );
	gl_FragColor = vec4( mix( verre, feu, vC.a ) * c + vC.rgb * vC.a * a * ( 1.0 - c ), c );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}` }); mAmp.userData.devant = false; return mAmp;
}
/** Hauteur du tampon de dessin (px), pour la taille des ampoules. */
export const ecranAmpoules = (h: number): void => { ampoules().uniforms.uEcran.value = h; };
