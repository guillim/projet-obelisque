// Les gros éléphants cracheurs de feu de la nuit de fête (Paul, 23 déc. ; piste, foulée et salves : shared/playa.ts). Animaux fantastiques,
// dessin original : grandes oreilles bordées de néon, tapis à galons, bracelets de lumière. Quatre bêtes, une seule géométrie de
// parties rigides posées par le processeur (corps, tête, oreilles, huit os de jambes) et une trompe souple refaite à chaque image ;
// écrites dans les maillages des bras de la pieuvre et des lumières qui bougent (decor/festival.ts) : aucun appel de dessin de plus.
import * as THREE from 'three';
import { groundAt } from '@shared/world';
import { ELEPHANTS, feuElephant, FOULEE, ELEPHANT_V, pied, posElephant, trompe, type Elephant } from '@shared/playa';
import { teinteFeu } from './feu';

const PEAU = 0x8f9cb4, IVOIRE = 0xf0e2bd, ONGLE = 0xcbbba4, OEIL = 0x120c08, ROSE = 0xa87a70, OR = 0xe0b040, TAPIS = -1, OMBRE = 0x131c33;
const enum P { Corps, Tete, OreilleG, OreilleD, Queue, Cuisse, Jambe = 9, Ombre = 13, N = 14 }
interface Forme { pos: number[]; nor: number[]; col: number[]; part: number[]; idx: number[] }
const coul = new THREE.Color();
const bruit = (x: number, y: number, z: number) => 0.5 * Math.sin(x * 5.1 + y * 3.3) * Math.sin(z * 6.3 - y * 4.1) + 0.3 * Math.sin(y * 17 + x * 4 + z * 3) + 0.2 * Math.sin(x * 23 - z * 19);

/** Ajoute une pièce indexée, normales lissées et tournées vers l'extérieur de `c`. */
function piece(f: Forme, g: THREE.BufferGeometry, part: number, hex: number, centre?: [number, number, number]): void {
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, o = f.pos.length / 3, id = Array.from(g.index!.array);
  let s = 1; if (centre) { let d = 0; for (let i = 0; i < p.count; i++) d += (p.getX(i) - centre[0]) * n.getX(i) + (p.getY(i) - centre[1]) * n.getY(i) + (p.getZ(i) - centre[2]) * n.getZ(i); s = d < 0 ? -1 : 1; }
  coul.setHex(hex === TAPIS ? 0xffffff : hex);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = hex === PEAU || hex === ROSE ? (0.9 + 0.16 * bruit(x, y, z)) * (0.72 + 0.28 * Math.max(0, Math.min(1, n.getY(i) * s * 0.6 + 0.6))) : 1;
    f.pos.push(x, y, z); f.nor.push(n.getX(i) * s, n.getY(i) * s, n.getZ(i) * s);
    if (hex === TAPIS) f.col.push(-1, k, k); else f.col.push(coul.r * k, coul.g * k, coul.b * k); f.part.push(part);
  }
  for (let i = 0; i < id.length; i += 3) s > 0 ? f.idx.push(o + id[i], o + id[i + 1], o + id[i + 2]) : f.idx.push(o + id[i], o + id[i + 2], o + id[i + 1]);
}
/** Surface à travers des anneaux [x, y, demi-hauteur, demi-largeur], sommets partagés. `a0`…`a1` : portion de tour (0 = dessus). */
function anneaux(R: [number, number, number, number][], seg: number, a0 = 0, a1 = Math.PI * 2): THREE.BufferGeometry {
  const ferme = a1 - a0 > 6.28, m = ferme ? seg : seg + 1, pos: number[] = [], idx: number[] = [];
  for (const [x, y, h, w] of R) for (let k = 0; k < m; k++) { const a = a0 + (a1 - a0) * k / seg; pos.push(x, y + Math.cos(a) * h, Math.sin(a) * w); }
  for (let j = 0; j < R.length - 1; j++) for (let k = 0; k < seg; k++) { const a = j * m + k, b = j * m + (k + 1) % m; idx.push(a, b, a + m, a + m, b, b + m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
/** Tube à rayon variable le long d'une courbe du plan (x, y), à z donné. */
function corne(pts: [number, number, number, number][], seg: number): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  pts.forEach(([x, y, z, r], j) => { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
    for (let k = 0; k < seg; k++) { const q = k / seg * Math.PI * 2, c = Math.cos(q) * r; pos.push(x - ty * c, y + tx * c, z + Math.sin(q) * r); } });
  for (let j = 0; j < pts.length - 1; j++) for (let k = 0; k < seg; k++) { const a = j * seg + k, b = j * seg + (k + 1) % seg; idx.push(a, b, a + seg, a + seg, b, b + seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const boule = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, w = 14, h = 10) => { const g = new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z); g.deleteAttribute('uv'); return g; };

// Repère de l'éléphant, à la taille 1 : x vers l'avant, y vers le haut, z = droite. Garrot à 3,2 m.
const CORPS: [number, number, number, number][] = [[-2.3, 2.12, 0.02, 0.02], [-2.27, 2.12, 0.34, 0.3], [-2.12, 2.1, 0.68, 0.58], [-1.8, 2.06, 0.94, 0.84], [-1.35, 2.03, 1.06, 1.0], [-0.8, 2.0, 1.12, 1.09], [-0.2, 1.98, 1.16, 1.14], [0.4, 2.02, 1.15, 1.1], [0.95, 2.1, 1.1, 0.98], [1.4, 2.22, 0.98, 0.8], [1.8, 2.36, 0.82, 0.64], [2.15, 2.5, 0.66, 0.54]];
const HANCHES: [number, number, number][] = [[1.05, 1.72, -0.6], [1.05, 1.72, 0.6], [-1.35, 1.72, -0.62], [-1.35, 1.72, 0.62]], OS = 0.93;
const COU: [number, number] = [2.1, 2.72], OREILLE: [number, number, number] = [0.12, 0.42, 0.5];   // articulations : la tête sur le corps, l'oreille sur la tête
/** Contour d'une oreille, depuis l'attache : [vers l'arrière, vers le haut]. */
const LOBE: [number, number][] = [[0, 0.36], [-0.34, 0.66], [-0.82, 0.68], [-1.26, 0.4], [-1.42, -0.06], [-1.3, -0.56], [-1.02, -1.02], [-0.66, -1.3], [-0.38, -1.12], [-0.2, -0.72], [0, -0.34]];
const creux = (u: number, v: number) => 0.16 * Math.sin(u * 2.2) + 0.05 * Math.sin(v * 5 + u * 3);

function modele(): Forme {
  const f: Forme = { pos: [], nor: [], col: [], part: [], idx: [] };
  piece(f, anneaux(CORPS, 14), P.Corps, PEAU, [0, 2, 0]);
  // tapis de fête posé sur le dos, bordé d'or
  const T = CORPS.slice(3, 9).map(([x, y, h, w]) => [x, y, h + 0.05, w + 0.05] as [number, number, number, number]);
  piece(f, anneaux(T, 14, -1.85, 1.85), P.Corps, TAPIS, [0, 2, 0]);
  for (const j of [0, 5]) { const [x, y, h, w] = T[j]; piece(f, anneaux([[x - 0.08, y, h + 0.03, w + 0.03], [x + 0.08, y, h + 0.03, w + 0.03]], 14, -1.85, 1.85), P.Corps, OR, [x, y, 0]); }
  // tête (repère de l'articulation du cou) : crâne à deux bosses, joues, mâchoire, yeux, défenses
  piece(f, boule(1, 0.42, 0.22, 0, 0.72, 0.8, 0.6, 10, 8), P.Tete, PEAU, [0.42, 0.22, 0]);
  for (const s of [-1, 1]) {
    piece(f, boule(0.36, 0.5, 0.78, s * 0.22, 1, 0.8, 1, 7, 5), P.Tete, PEAU, [0.5, 0.78, s * 0.22]);
    piece(f, boule(0.34, 0.78, -0.22, s * 0.3, 1, 1.1, 0.9, 7, 5), P.Tete, PEAU, [0.78, -0.22, s * 0.3]);
    piece(f, boule(0.075, 0.86, 0.3, s * 0.47, 1, 1, 1, 5, 3), P.Tete, OEIL, [0.86, 0.3, s * 0.47]);
    piece(f, corne([[0.84, -0.34, s * 0.3, 0.12], [1.08, -0.52, s * 0.34, 0.115], [1.42, -0.62, s * 0.38, 0.1], [1.78, -0.58, s * 0.38, 0.078], [2.06, -0.4, s * 0.34, 0.05], [2.22, -0.18, s * 0.3, 0.012]], 6), P.Tete, IVOIRE);
    // oreille : deux peaux, celle de derrière plus sombre et rosée
    for (const face of [1, -1]) {
      const pos = [-0.55, -0.2, 0.05 * face + creux(-0.55, -0.2)], idx: number[] = [], m = LOBE.length;
      for (const e of [0.55, 1]) for (const [u, v] of LOBE) { const x = -0.55 + (u + 0.55) * e, y = -0.2 + (v + 0.2) * e; pos.push(x, y, (e < 1 ? 0.045 * face : 0) + creux(x, y)); }
      for (let k = 0; k < m; k++) { const n = (k + 1) % m; idx.push(0, 1 + k, 1 + n, 1 + k, 1 + m + k, 1 + n, 1 + n, 1 + m + k, 1 + m + n); }
      for (let k = 2; k < pos.length; k += 3) pos[k] *= s;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      piece(f, g, s < 0 ? P.OreilleG : P.OreilleD, face > 0 ? PEAU : ROSE, [-0.55, -0.2, -s * face * 4]);
    }
  }
  piece(f, boule(0.3, 0.86, -0.56, 0, 1.3, 0.7, 0.85, 8, 5), P.Tete, ROSE, [0.86, -0.56, 0]);
  // queue et son toupet
  piece(f, corne([[0, 0, 0, 0.09], [-0.12, -0.35, 0, 0.06], [-0.16, -0.75, 0, 0.045], [-0.16, -1.0, 0, 0.1], [-0.15, -1.25, 0, 0.02]], 5), P.Queue, PEAU);
  // jambes : cuisse puis jambe, colonnes épaisses ; pied rond et ongles
  for (let k = 0; k < 4; k++) {
    const ar = k > 1 ? 1.12 : 1, L = (r: [number, number][]) => { const g = new THREE.LatheGeometry(r.map(([a, b]) => new THREE.Vector2(a, b)), 8); g.deleteAttribute('uv'); return g; };
    const cu = L([[0.02, -OS - 0.1], [0.3, -OS], [0.33, -0.6], [0.42 * ar, -0.25], [0.5 * ar, 0.1], [0.42 * ar, 0.42], [0.02, 0.62]]), ja = L([[0.02, -OS], [0.37, -OS], [0.39, -OS + 0.1], [0.32, -OS + 0.32], [0.29, -0.35], [0.31, 0], [0.02, 0.16]]);
    piece(f, cu, P.Cuisse + k, PEAU, [0, -0.2, 0]); piece(f, ja, P.Jambe + k, PEAU, [0, -0.45, 0]);
    for (const a of [-0.75, -0.25, 0.25, 0.75]) piece(f, boule(0.09, Math.cos(a) * 0.35, -OS + 0.09, Math.sin(a) * 0.35, 0.6, 1, 1, 4, 2), P.Jambe + k, ONGLE, [Math.cos(a) * 0.35, -OS + 0.09, Math.sin(a) * 0.35]);
  }
  // ombre au sol : un ovale sombre et mat, comme les ombres nettes de la lune sur la place
  { const pos = [0, 0, 0], idx: number[] = []; for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; pos.push(Math.cos(a) * 2.35, 0, Math.sin(a) * 1.15); idx.push(0, 1 + (k + 1) % 14, 1 + k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); piece(f, g, P.Ombre, OMBRE, [0, -1, 0]); }
  return f;
}
/** Lumières portées : galons du tapis, bord des oreilles, bracelets, front, yeux. Même repère et mêmes parties que le corps. */
function lumieres(): Forme {
  const f: Forme = { pos: [], nor: [], col: [], part: [], idx: [] };
  /** Ruban plat de largeur w le long de points, visible des deux côtés. */
  const fil = (pts: number[][], w: number[], part: number, clos: boolean, blanc = 0) => {
    const o = f.pos.length / 3; for (const p of pts) for (const s of [-1, 1]) { f.pos.push(p[0] + w[0] * s, p[1] + w[1] * s, p[2] + w[2] * s); f.col.push(blanc, 0, 0); f.part.push(part); }
    for (let k = 0; k < pts.length - (clos ? 0 : 1); k++) { const a = o + k * 2, b = o + ((k + 1) % pts.length) * 2; f.idx.push(a, a + 1, b, b, a + 1, b + 1, a, b, a + 1, b, b + 1, a + 1); }
  };
  for (const j of [3, 5, 8]) { const [x, y, h, w] = CORPS[j]; fil(Array.from({ length: 15 }, (_, k) => { const a = -1.85 + 3.7 * k / 14; return [x, y + Math.cos(a) * (h + 0.1), Math.sin(a) * (w + 0.1)]; }), [0.05, 0, 0], P.Corps, false); }
  for (const s of [-1, 1]) {
    fil(CORPS.slice(3, 9).map(([x, y, h, w]) => [x, y + Math.cos(1.85) * (h + 0.1), s * Math.sin(1.85) * (w + 0.1)]), [0, 0.05, 0], P.Corps, false);
    fil(LOBE.map(([u, v]) => [u, v, s * creux(u, v)]), [0.035, 0.035, 0.02], s < 0 ? P.OreilleG : P.OreilleD, false);
    fil([[0.93, 0.34, s * 0.5], [0.9, 0.24, s * 0.52]], [0.045, 0, 0], P.Tete, false, 1);
  }
  fil([[1.1, 0.42, 0], [1.02, 0.7, 0.16], [0.86, 0.98, 0], [1.02, 0.7, -0.16]].map(([x, y, z]) => [x + 0.06, y, z]), [0, 0.035, 0], P.Tete, true);   // losange du front
  for (let k = 0; k < 4; k++) fil(Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.7854) * 0.37, -0.52, Math.sin(i * 0.7854) * 0.37]), [0, 0.05, 0], P.Jambe + k, true);
  return f;
}

// Trompe : tube souple, refait à chaque image ; ses normales sont celles du tube
const TR = 13, TC = 7, TL = 2.35;
// Feu : trois rubans croisés comme ceux de la pieuvre, et une lueur au sol
const RUB = 3, RANGS = 8, FLAMME = RUB * RANGS * 3, SOL = 12;
let corps: Forme, lum: Forme, CN = 0, LN = 0, parts: Float32Array;   // CN, LN : sommets par éléphant
function preparer(): void { if (parts) return; corps = modele(); lum = lumieres(); CN = corps.part.length + TR * TC; LN = lum.part.length + FLAMME + SOL + 1; parts = new Float32Array(P.N * 12); }
export const elephantsN = () => { preparer(); return { corps: CN * ELEPHANTS.length, lum: LN * ELEPHANTS.length }; };
/** Un éléphant dans les deux maillages (T432) : indices et sommets de son corps, de ses lumières et de son feu ; `feuSommet` : un sommet du cœur de la
 *  flamme, dont l'opacité n'est nulle que s'il ne crache pas. */
export const elephantsMorceaux = () => { preparer(); return { corps: corps.idx.length + (TR - 1) * TC * 6, sommets: CN, lum: lum.idx.length, feu: RUB * (RANGS - 1) * 24 + SOL * 3, lumSommets: LN, feuSommet: lum.part.length + 1 }; };
export function elephantsIdx(): { corps: number[]; lum: number[] } {
  preparer(); const c: number[] = [], l: number[] = [];
  ELEPHANTS.forEach((_, b) => {
    const o = b * CN, t = o + corps.part.length; for (const i of corps.idx) c.push(o + i);
    for (let j = 0; j < TR - 1; j++) for (let k = 0; k < TC; k++) { const a = t + j * TC + k, d = t + j * TC + (k + 1) % TC; c.push(a, d, a + TC, a + TC, d, d + TC); }
    const p = b * LN, q = p + lum.part.length; for (const i of lum.idx) l.push(p + i);
    for (let r = 0; r < RUB; r++) for (let j = 0; j < RANGS - 1; j++) for (let e = 0; e < 2; e++) { const a = q + (r * RANGS + j) * 3 + e, d = a + 3; l.push(a, a + 1, d, d, a + 1, d + 1, a, d, a + 1, d, d + 1, a + 1); }
    const s = q + FLAMME; for (let k = 0; k < SOL; k++) l.push(s, s + 1 + k, s + 1 + (k + 1) % SOL);
  });
  return { corps: c, lum: l };
}

const M = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), TETE = new THREE.Matrix4(), E = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3(), HAUT = new THREE.Vector3(0, 1, 0), tapis = new THREE.Color(), neon = new THREE.Color();
const dir = new THREE.Vector3(), s1 = new THREE.Vector3(), s2 = new THREE.Vector3(), sv = new THREE.Vector3(), bout = new THREE.Vector3();
// rien n'est créé d'une image à l'autre (B234) : place, pied et angles sont réutilisés
const lieu = { x: 0, y: 0, h: 0 }, pas = { u: 0, z: 0 }, angles: [number, number] = [0, 0];
const garde = (part: number, m: THREE.Matrix4) => { const e = m.elements, o = part * 12; for (let l = 0; l < 3; l++) for (let c = 0; c < 4; c++) parts[o + l * 4 + c] = e[c * 4 + l]; };
/** Os de la hanche au pied par le genou, qui plie vers l'avant : angles de la cuisse et de la jambe (rad, 0 : à la verticale). */
function jambe(du: number, dz: number): [number, number] {
  const d = Math.min(2 * OS - 0.001, Math.sqrt(du * du + dz * dz)), a = Math.atan2(du, -dz), b = Math.acos(d / (2 * OS)); angles[0] = a + b; angles[1] = a - b; return angles;
}
/** Un sommet de la lueur au sol. */
function sommet(lp: Float32Array, lc: Float32Array, i: number, x: number, y: number, z: number, a: number): void { lp[i * 3] = x; lp[i * 3 + 1] = y; lp[i * 3 + 2] = z; lc[i * 4] = 1; lc[i * 4 + 1] = 0.45; lc[i * 4 + 2] = 0.1; lc[i * 4 + 3] = a; }
function poserUn(b: Elephant, n: number, t: number, inv: THREE.Matrix4, gp: Float32Array, gn: Float32Array, gc: Float32Array, o: number, lp: Float32Array, lc: Float32Array, ol: number): void {
  const p = posElephant(b, t, lieu), T = b.taille, cad = t * ELEPHANT_V / (FOULEE * T) + b.dec, bat = cad * Math.PI * 4, feu = feuElephant(b, t), tr = trompe(b, t), saut = 0.07 * Math.sin(bat), y0 = groundAt(p.x, p.y);
  E.makeRotationY(p.h).setPosition(p.x, y0, -p.y).multiply(A.makeScale(T, T, T));
  B.copy(inv).multiply(E);
  garde(P.Ombre, M.copy(B).multiply(A.makeTranslation(0.1, 0.05 / T, 0)));
  // corps : il se balance à chaque foulée
  M.copy(B).multiply(A.makeTranslation(0, saut - 0.06, 0)).multiply(A.makeRotationZ(0.03 * Math.sin(bat + 1))).multiply(A.makeRotationX(0.035 * Math.sin(bat / 2))); garde(P.Corps, M);
  TETE.makeTranslation(COU[0], COU[1] + saut * 1.5, 0).multiply(A.makeRotationZ(0.16 * tr + 0.06 * Math.sin(bat + 0.7))).multiply(A.makeRotationY(0.05 * Math.sin(bat / 2)));
  garde(P.Tete, M.copy(B).multiply(TETE));
  for (let s = -1; s < 2; s += 2) { const ouv = 0.62 + 0.3 * tr + 0.24 * Math.sin(bat - 0.6); garde(s < 0 ? P.OreilleG : P.OreilleD, M.copy(B).multiply(TETE).multiply(A.makeTranslation(OREILLE[0], OREILLE[1], s * OREILLE[2])).multiply(A.makeRotationY(s * ouv))); }
  garde(P.Queue, M.copy(B).multiply(A.makeTranslation(-2.24, 2.45 + saut, 0)).multiply(A.makeRotationZ(-0.5 - 0.15 * Math.sin(bat))).multiply(A.makeRotationX(0.4 * Math.sin(bat / 2))));
  for (let k = 0; k < 4; k++) {
    const f = pied(b, k, t, pas), H = HANCHES[k], an = jambe(f.u, f.z - H[1]), a1 = an[0], a2 = an[1];
    garde(P.Cuisse + k, M.copy(B).multiply(A.makeTranslation(H[0], H[1], H[2])).multiply(A.makeRotationZ(a1)));
    garde(P.Jambe + k, M.copy(B).multiply(A.makeTranslation(H[0] + Math.sin(a1) * OS, H[1] - Math.cos(a1) * OS, H[2])).multiply(A.makeRotationZ(a2)));
  }
  // sommets : chaque partie par sa matrice ; le feu éclaire la tête et le poitrail
  tapis.setHex(b.tapis); neon.setHex(b.lum); const C = corps, nc = C.part.length, chaud = feu * (0.85 + 0.15 * Math.sin(t * 31 + n)), it = 1 / T;
  for (let i = 0; i < nc; i++) {
    const q = C.part[i] * 12, j = i * 3, g = (o + i) * 3, x = C.pos[j], y = C.pos[j + 1], z = C.pos[j + 2], nx = C.nor[j], ny = C.nor[j + 1], nz = C.nor[j + 2], m = parts;
    gp[g] = m[q] * x + m[q + 1] * y + m[q + 2] * z + m[q + 3]; gp[g + 1] = m[q + 4] * x + m[q + 5] * y + m[q + 6] * z + m[q + 7]; gp[g + 2] = m[q + 8] * x + m[q + 9] * y + m[q + 10] * z + m[q + 11];
    gn[g] = (m[q] * nx + m[q + 1] * ny + m[q + 2] * nz) * it; gn[g + 1] = (m[q + 4] * nx + m[q + 5] * ny + m[q + 6] * nz) * it; gn[g + 2] = (m[q + 8] * nx + m[q + 9] * ny + m[q + 10] * nz) * it;
    const tete = C.part[i] >= P.Tete && C.part[i] <= P.OreilleD, l = chaud * (tete ? 0.5 + 0.5 * nx : Math.max(0, nx) * 0.5) * 0.9, r0 = C.col[j];
    if (r0 < 0) { gc[g] = tapis.r; gc[g + 1] = tapis.g; gc[g + 2] = tapis.b; } else { gc[g] = r0 + l; gc[g + 1] = C.col[j + 1] + l * 0.45; gc[g + 2] = C.col[j + 2] + l * 0.12; }
  }
  // trompe : pend et se balance ; levée, elle part devant et se redresse
  M.copy(B).multiply(TETE); coul.setHex(PEAU); let x = 1.0, y = -0.08, a = 0;
  for (let j = 0; j < TR; j++) {
    const s = j / (TR - 1), pend = -1.35 + 0.5 * s * s + 0.16 * s * Math.sin(bat / 2 + 1 - s * 2), leve = -0.55 + 1.0 * s; a = pend + (leve - pend) * tr;
    if (j) { x += Math.cos(a) * TL / (TR - 1); y += Math.sin(a) * TL / (TR - 1); }
    const lat = (1 - tr) * 0.3 * s * s * Math.sin(bat / 2), r = (0.29 - 0.17 * s ** 0.8) * (j % 2 ? 1 : 0.955) * (j === TR - 1 ? 1.12 : 1), l = chaud * (0.35 + 0.65 * s) * 0.8;
    for (let k = 0; k < TC; k++) {
      const th = k / TC * Math.PI * 2, c = Math.cos(th), g = (o + nc + j * TC + k) * 3; v.set(x - Math.sin(a) * c * r, y + Math.cos(a) * c * r, lat + Math.sin(th) * r).applyMatrix4(M); w.set(-Math.sin(a) * c, Math.cos(a) * c, Math.sin(th)).transformDirection(M);
      gp[g] = v.x; gp[g + 1] = v.y; gp[g + 2] = v.z; gn[g] = w.x; gn[g + 1] = w.y; gn[g + 2] = w.z; const kk = (j % 2 ? 0.92 : 0.7) * (0.82 + 0.18 * c); gc[g] = coul.r * kk + l; gc[g + 1] = coul.g * kk + l * 0.45; gc[g + 2] = coul.b * kk + l * 0.12;
    }
  }
  // lumières portées, dans le repère du monde
  const L = lum, nl = L.part.length;
  A.copy(inv).invert(); const I = A.elements;
  for (let i = 0; i < nl; i++) {
    const q = L.part[i] * 12, j = i * 3, X = L.pos[j], Y = L.pos[j + 1], Z = L.pos[j + 2], m = parts, g = ol + i;
    const ax = m[q] * X + m[q + 1] * Y + m[q + 2] * Z + m[q + 3], ay = m[q + 4] * X + m[q + 5] * Y + m[q + 6] * Z + m[q + 7], az = m[q + 8] * X + m[q + 9] * Y + m[q + 10] * Z + m[q + 11];
    lp[g * 3] = I[0] * ax + I[4] * ay + I[8] * az + I[12]; lp[g * 3 + 1] = I[1] * ax + I[5] * ay + I[9] * az + I[13]; lp[g * 3 + 2] = I[2] * ax + I[6] * ay + I[10] * az + I[14];
    const y1 = L.col[j] > 0; lc[g * 4] = y1 ? 1 : neon.r; lc[g * 4 + 1] = y1 ? 0.7 : neon.g; lc[g * 4 + 2] = y1 ? 0.2 : neon.b; lc[g * 4 + 3] = 0.85 + 0.15 * Math.sin(bat);
  }
  // feu : du bout de la trompe, droit devant ; la flamme plie en arrière et vers le haut
  const q0 = ol + nl;
  if (feu <= 0) { lc.fill(0, q0 * 4, (q0 + FLAMME + SOL + 1) * 4); return; }
  E.multiply(TETE); bout.set(x, y, 0).applyMatrix4(E); dir.set(Math.cos(a), Math.sin(a), 0).transformDirection(E); s1.crossVectors(dir, HAUT).normalize(); s2.crossVectors(dir, s1);
  const vac = 1 + 0.1 * Math.sin(t * 17 + n * 2.3) + 0.07 * Math.sin(t * 29 + n * 5), LF = (1.2 + 6.8 * feu) * vac * T, WF = (0.5 + 2.5 * feu) * T;
  for (let r = 0; r < RUB; r++) {
    const th = r / RUB * Math.PI, Lq = LF * (1 - 0.12 * r + 0.08 * Math.sin(t * 8 + r * 2.1 + n)); sv.copy(s1).multiplyScalar(Math.cos(th)).addScaledVector(s2, Math.sin(th));
    for (let j = 0; j < RANGS; j++) {
      const h = j / (RANGS - 1), larg = WF * (0.1 + 0.9 * Math.sin(Math.PI * Math.min(1, h ** 0.75) * 0.93)) * (1 + 0.28 * Math.sin(h * 7 - t * 15 + n + r * 1.9) * h), tur = 0.5 * h * feu * (Math.sin(t * 11 + n * 1.7 + h * 5 + r * 1.3) + 0.5 * Math.sin(t * 17 - n + h * 9 - r));
      const al = (h > 0.97 ? 0 : 1 - h * h * 0.7) * (r ? 0.85 : 1) * Math.min(1, feu * 2);
      for (let e = 0; e < 3; e++) {
        const i = q0 + (r * RANGS + j) * 3 + e, tc = teinteFeu(h, feu, e === 1 ? 1 : 0, n / 2 - 1);
        v.copy(bout).addScaledVector(dir, 0.05 + Lq * h).addScaledVector(sv, (e - 1) * larg / 2 + tur); lp[i * 3] = v.x; lp[i * 3 + 1] = v.y + 0.9 * h * h * T; lp[i * 3 + 2] = v.z;
        lc[i * 4] = tc[0]; lc[i * 4 + 1] = tc[1]; lc[i * 4 + 2] = tc[2]; lc[i * 4 + 3] = e === 1 ? al : 0;
      }
    }
  }
  const s = q0 + FLAMME, gx = bout.x + dir.x * LF * 0.45, gz = bout.z + dir.z * LF * 0.45, R = 5.5 * T; sommet(lp, lc, s, gx, y0 + 0.08, gz, 0.5 * feu * vac);
  for (let k = 0; k < SOL; k++) { const an = k / SOL * Math.PI * 2; sommet(lp, lc, s + 1 + k, gx + Math.cos(an) * R, y0 + 0.08, gz - Math.sin(an) * R, 0); }
}
/** Pose les éléphants à l'instant t : corps à partir du sommet `o` de `g` (dans le repère dont `inv` est l'inverse), lumières et feu à partir du sommet `ol` de `l` (repère du monde). */
export function poserElephants(g: THREE.BufferGeometry, o: number, inv: THREE.Matrix4, l: THREE.BufferGeometry, ol: number, t: number): void {
  const gp = g.attributes.position.array as Float32Array, gn = g.attributes.normal.array as Float32Array, gc = g.attributes.color.array as Float32Array, lp = l.attributes.position.array as Float32Array, lc = l.attributes.color.array as Float32Array;
  for (let n = 0; n < ELEPHANTS.length; n++) poserUn(ELEPHANTS[n], n, t, inv, gp, gn, gc, o + n * CN, lp, lc, ol + n * LN);
  g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.color.needsUpdate = true;
  l.attributes.position.needsUpdate = l.attributes.color.needsUpdate = true;
}
