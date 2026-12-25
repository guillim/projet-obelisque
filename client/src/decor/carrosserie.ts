// T297 — carrosseries des véhicules fixes du décor : ce que l'autocar, le fourgon et la mini-pelle partagent, tiré de la coque du
// camion à crêpes (T294, `camion-caisse.ts` : même tas de triangles, mêmes classes de matière de `vcMetal`).
// Repère d'un véhicule : u vers l'avant, v vers sa gauche, z en hauteur ; `poser` le met à sa place dans la scène.
import * as THREE from 'three';
import { groundAt } from '@shared/world';
import { borne, lin, PEINT, CHROME, Tas, tour, type Teinte, type V3 } from './camion-caisse';

export const SOMBRE = 0x191b1f, PNEU = 0x18181a, INOX = 0xc4c7ca, VITRE = 0x383c3d, TERRE = [0.19, 0.17, 0.13];

/** Contour en plan à la hauteur z : rectangle de l'arrière `r` au nez `f`, demi-largeur `w`, coins arrondis `rf` (avant) et `rr` ;
 *  `k` : contour resserré vers l'axe (fermeture du pavillon). */
export interface Rang { z: number; w: number; f: number; r: number; rf: number; rr: number; k?: number }
/** Face d'une case : nez, coin avant, flanc, coin arrière, arrière. */
export type Face = 'N' | 'CF' | 'S' | 'CR' | 'A';
interface St { k: Face; s: number; p: number }
/** Coupes du contour : abscisses u le long du flanc gauche `g` et droit `d`, ordonnées v sur le nez `n` et l'arrière `a` ;
 *  `cf`, `cr` : pas des coins. */
export interface Coupes { g: number[]; d: number[]; n: number[]; a: number[]; cf: number; cr: number }
/** Couleur et matière d'une case (null : ouverte). `s` : côté (1 gauche, −1 droit, 0 nez et arrière) ; `lo`, `hi` : étendue le long
 *  de la face (u sur un flanc, v sur le nez et l'arrière, angle dans un coin ; ±∞ contre un coin) ; `j` : bande, de bas en haut. */
export type Case = (face: Face, s: number, lo: number, hi: number, j: number) => [number, number] | null;

function point(st: St, R: Rang): V3 {
  let u: number, v: number;
  if (st.k === 'N') { u = R.f; v = borne(st.p, R.rf - R.w, R.w - R.rf); }
  else if (st.k === 'CF') { u = R.f - R.rf + R.rf * Math.cos(st.p); v = st.s * (R.w - R.rf + R.rf * Math.sin(st.p)); }
  else if (st.k === 'S') { u = borne(st.p, R.r + R.rr, R.f - R.rf); v = st.s * R.w; }
  else if (st.k === 'CR') { u = R.r + R.rr - R.rr * Math.sin(st.p); v = st.s * (R.w - R.rr + R.rr * Math.cos(st.p)); }
  else { u = R.r; v = borne(st.p, R.rr - R.w, R.w - R.rr); }
  if (R.k !== undefined) { const c = borne(u, R.r + 0.3, R.f - 0.3); v *= R.k; u = c + (u - c) * R.k; }
  return [u, v, R.z];
}
/** Stations du contour, dans le sens inverse des aiguilles vu de dessus, depuis le milieu du nez. */
function contour(c: Coupes): St[] {
  const o: St[] = [], q = Math.PI / 2, tri = (a: number[]) => [...a].sort((x, y) => x - y);
  for (const v of tri(c.n)) if (v >= 0) o.push({ k: 'N', s: 0, p: v });
  for (let i = 0; i <= c.cf; i++) o.push({ k: 'CF', s: 1, p: q * i / c.cf });
  for (const u of tri(c.g).reverse()) o.push({ k: 'S', s: 1, p: u });
  for (let i = 0; i <= c.cr; i++) o.push({ k: 'CR', s: 1, p: q * i / c.cr });
  for (const v of tri(c.a).reverse()) o.push({ k: 'A', s: 0, p: v });
  for (let i = c.cr; i >= 0; i--) o.push({ k: 'CR', s: -1, p: q * i / c.cr });
  for (const u of tri(c.d)) o.push({ k: 'S', s: -1, p: u });
  for (let i = c.cf; i >= 0; i--) o.push({ k: 'CF', s: -1, p: q * i / c.cf });
  for (const v of tri(c.n)) if (v < 0) o.push({ k: 'N', s: 0, p: v });
  return o;
}
/** Coque : la nappe lisse des contours `R` empilés, découpée en cases par les coupes. */
export function coque(t: Tas, R: Rang[], c: Coupes, cel: Case, teinte?: Teinte): void {
  const S = contour(c), I = Infinity;
  const val = (st: St, f: Face) => st.k === f ? st.p : f === 'S' ? (st.k === 'CF' ? I : -I) : st.s * I;
  t.nappe(R.map(r => S.map(st => point(st, r))), true, (i, j) => {
    const A = S[i], B = S[(i + 1) % S.length], deux = A.s !== B.s && A.k === B.k;
    const f: Face = A.k === 'S' || B.k === 'S' ? 'S' : A.k === 'N' || B.k === 'N' || (deux && A.k === 'CF') ? 'N' : A.k === 'A' || B.k === 'A' || (deux && A.k === 'CR') ? 'A' : A.k;
    const a = val(A, f), b = val(B, f);
    return cel(f, f === 'N' || f === 'A' ? 0 : (A.k === f ? A : B).s, Math.min(a, b), Math.max(a, b), j);
  }, teinte);
}
/** Arête de toit arrondie puis pavillon fermé : rangs ajoutés au-dessus du dernier de `R` (rayon `ray`, flèche `haut`). */
export function pavillon(R: Rang[], ray: number, haut: number, fin: boolean): Rang[] {
  const b = R[R.length - 1], o = R.slice();
  for (const a of fin ? [30, 60, 90] : [45, 90]) {
    const e = ray * (1 - Math.cos(a * Math.PI / 180));
    o.push({ z: b.z + haut * Math.sin(a * Math.PI / 180), w: b.w - e, f: b.f - 1.2 * e, r: b.r + e, rf: Math.max(b.rf - 0.6 * e, 0.08), rr: Math.max(b.rr - 0.4 * e, 0.05) });
  }
  const h = o[o.length - 1];
  if (fin) o.push({ ...h, z: h.z + 0.03, k: 0.5 });
  o.push({ ...h, z: h.z + 0.04, k: 0 });
  return o;
}
/** Poussière du bas de caisse : jusqu'à `haut` m, plus dense au ras du sol. */
export const sali = (haut: number, part = 0.42): Teinte => (p, c) => {
  if (p[2] < haut) { const k = Math.min(part * Math.pow((haut - p[2]) / (haut * 0.7), 1.4), part); for (let a = 0; a < 3; a++) c[a] += (TERRE[a] - c[a]) * k; }
};

/** Teinte d'une glace à la part t de sa hauteur : sombre au bas, plus claire en haut, où elle renvoie le ciel. `droite` : glace
 *  verticale, qui ne renvoie que l'horizon sombre de la carte d'environnement ; on l'éclaircit et on la bleute. */
export function glace(c: number[], t: number, droite: boolean): void {
  const k = (0.6 + 0.75 * t) * (droite ? 1.7 : 1);
  c[0] *= k; c[1] *= k * (droite ? 1.06 : 1); c[2] *= k * (droite ? 1.16 : 1);
}
/** Flanc bas, plan, du côté `s` à la demi-largeur `w`, de u0 à u1 et de z0 à z1, percé d'un passage par roue (`roues` : leurs u,
 *  croissants ; axe à `zr`, arche de rayon `ra`, `n` pans) : lèvre évasée, logement sombre profond de `prof`. */
export function flanc(t: Tas, s: number, w: number, u0: number, u1: number, z0: number, z1: number, roues: number[], zr: number, ra: number, n: number, col: (z: number) => number[], prof = 0.36): void {
  const V = s * w, d = Math.asin((zr - z0) / ra), pts: [number, number][] = [[u0, z0]];
  const arcs = roues.map(wu => Array.from({ length: n + 1 }, (_, k): [number, number] => { const a = Math.PI + d - (Math.PI + 2 * d) * k / n; return [wu + ra * Math.cos(a), zr + ra * Math.sin(a)]; }));
  for (const a of arcs) pts.push(...a);
  pts.push([u1, z0], [u1, z1], [u0, z1]);
  for (const f of THREE.ShapeUtils.triangulateShape(pts.map(q => new THREE.Vector2(q[0], q[1])), [])) {
    const [a, b, c] = f.map(k => pts[k]), aire = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (const q of aire * s < 0 ? [a, b, c] : [a, c, b]) t.s([q[0], V, q[1]], [0, s, 0], col(q[1]), PEINT);
  }
  roues.forEach((wu, r) => {
    for (let k = 0; k < n; k++) {
      const a = arcs[r][k], b = arcs[r][k + 1], mz = (a[1] + b[1]) / 2 - zr, mu = (a[0] + b[0]) / 2 - wu;
      const e = (q: [number, number]): V3 => [wu + (q[0] - wu) * 1.1, V, zr + (q[1] - zr) * 1.1], p = (q: [number, number], dv: number): V3 => [q[0], V + s * dv, q[1]];
      t.quad(e(a), e(b), p(b, 0.025), p(a, 0.025), col(0.9), PEINT, [mu * 0.3, s, mz * 0.3]);
      t.quad(p(a, 0.025), p(b, 0.025), p(b, -prof), p(a, -prof), SOMBRE, 0, [-mu, 0, -mz]);
      t.tri([wu, V - s * prof, zr], p(a, -prof), p(b, -prof), SOMBRE, 0, [0, s, 0]);
    }
  });
}
/** Roue du côté `s`, axe en (u, z = r), face extérieure du pneu à la demi-largeur `v` : pneu à flanc bombé, jante en retrait
 *  (couleur `jante`), moyeu chromé. `seg` pans. */
export function roue(u: number, v: number, s: number, r: number, l: number, seg: number, jante: number): THREE.BufferGeometry {
  const prof: [number, number, number, number][] = seg > 9
    ? [[r, -l, PNEU, 0], [r, -l * 0.25, PNEU, 0], [r * 0.96, -l * 0.08, PNEU, 0], [r * 0.84, 0, 0x242427, 0.05], [r * 0.63, -l * 0.07, PNEU, 0.05], [r * 0.63, -l * 0.07, jante, 0.7],
      [r * 0.57, -l * 0.2, jante, 0.7], [r * 0.3, -l * 0.14, jante, 0.7], [r * 0.3, -l * 0.14, INOX, CHROME], [r * 0.22, 0.02, INOX, CHROME], [0, 0.03, INOX, CHROME]]
    : [[r, -l, PNEU, 0], [r, -l * 0.1, PNEU, 0], [r * 0.63, -l * 0.07, jante, 0.7], [0, 0.03, jante, 0.7]];
  return tour(prof, seg).rotateX(-s * Math.PI / 2).translate(u, r, -s * v);
}
/** Trait de joint ou filet sur un flanc (côté `s`, demi-largeur `w`) : rectangle de u0 à u1 et de z0 à z1, à fleur. */
export function trait(t: Tas, s: number, w: number, u0: number, u1: number, z0: number, z1: number, c: number | number[], m = 0.1): void {
  const V = s * (w + 0.003); t.quad([u0, V, z0], [u1, V, z0], [u1, V, z1], [u0, V, z1], c, m, [0, s, 0]);
}
/** Met une pièce bâtie dans le repère du véhicule à sa place : (x, y) de la simulation, cap `h`. */
export function poser(g: THREE.BufferGeometry, x: number, y: number, h: number): THREE.BufferGeometry {
  return g.applyMatrix4(new THREE.Matrix4().makeRotationY(h).setPosition(x, groundAt(x, y), -y));
}
export const couleur = (hex: number, k = 1) => lin(hex).map(v => v * k);
