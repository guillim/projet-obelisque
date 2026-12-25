// Camion à crêpes (T294) : la carrosserie. Un fourgon des années 1950-60 inventé (aucune marque, aucun modèle existant) : coque
// monocorps aux arêtes de toit arrondies, nez bombé, pare-brise incliné en deux glaces, flancs bas nervurés, passages de roue,
// pneus à leur taille, pare-chocs chromé ; côté ouest le passe-plat en profondeur, son plan de travail, l'intérieur éclairé
// (étagères, bocaux, crêpières, suspensions), l'auvent de toile qui pend entre ses bras et son lambrequin festonné, l'enseigne
// en planche épaisse bordée d'ampoules.
// Tout est dans le matériau partagé `vcMetal` (aucun programme, aucune texture de plus) : la peinture y prend une classe brillante
// qui accroche le ciel et le soleil, les ampoules et l'intérieur la classe `ecran`, qui éclaire davantage la nuit.
// Une seule géométrie porte les deux niveaux de détail, l'un après l'autre : `crepes.ts` ne fait que changer la plage dessinée.
// Emprise, parois, porte et comptoir : ceux de shared/camion.ts, inchangés.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TRUCK as T } from '@shared/camion';
import { MAT, mparts, type MP } from '../ornements';

const XW = T.x0, XE = T.x1, XC = T.x, HW = (T.x1 - T.x0) / 2, YS = T.y0, YC = T.cab, YN = T.y1, H0 = T.floor, D0 = T.door0, D1 = T.door1;
/** Cotes que le maillage transparent de `crepes.ts` reprend (enseigne, plaques, ardoises, flanc peint). */
export const CAISSE = {
  /** passe-plat : de hy0 à hy1 le long du camion, de ct (plan de travail) à ht */
  ct: 1.05, ht: 2.2, hy0: YC + 0.5, hy1: YN - 0.5,
  /** enseigne : planche de x0 à x1, du bas z0 au départ du cintre z1 */
  ens: { x0: XW + 0.5, x1: XW + 0.6, y0: (YC + YN) / 2 - 1.1, y1: (YC + YN) / 2 + 1.1, z0: 2.87, z1: 3.37, fleche: 0.1 },
  /** rentrée du flanc à la hauteur z (les flancs se referment vers le toit) */
  rentre: (z: number) => z <= 1.05 ? 0 : z < 2.47 ? 0.072 * (z - 1.05) / 1.42 : 0.072,
  /** nez à la hauteur des plaques, paroi intérieure du fond */
  nez: YS + 0.022, fond: XE - 0.2,
  /** plaque arrière : sur le pare-chocs, sous le battant de la porte */
  plaque: [D1 + 0.25, D1 + 0.77],
};
const C = CAISSE, DH = 2.35, PLAF = 2.5, ZR = 0.42, RA = 0.5, ROUES = [YS + 1.08, YN - 1.05];
// Peinture : classe brillante de vcMetal (rugosité 0,5, reflet du ciel) ; chrome ; vitrage en miroir teinté comme celui des voitures.
export const PEINT = 0.58, CHROME = 0.93, VERRE = 0.96;
const BAS = 0x2a5a92, CREME = 0xf1e9d6, ROUGE = 0xc2362e, TOIT = 0xf3efe6, VITRE = 0x383c3d, INOX = 0xc4c7ca, PNEU = 0x18181a, SOMBRE = 0x191b1f, BOIS = 0x8a5f3a;
const TERRE = [0.19, 0.17, 0.13];
/** Ce que le soleil laisse sous l'auvent et dans la caisse (part de l'albédo). */
const ABRI = 0.46;

export type V3 = [number, number, number];
export type Teinte = (p: V3, c: number[], m: number) => void;
export const lin = (hex: number): number[] => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Tas de triangles en repère de la simulation (x, y au sol, z en hauteur), rendus en (x, z, −y). */
export class Tas {
  p: number[] = []; n: number[] = []; c: number[] = [];
  s(q: V3, nn: V3, col: number[], m: number) { this.p.push(q[0], q[2], -q[1]); this.n.push(nn[0], nn[2], -nn[1]); this.c.push(col[0], col[1], col[2], m); }
  /** Quadrilatère plan a b c d ; `vers` : côté d'où on le voit (l'ordre des sommets est retourné au besoin). */
  quad(a: V3, b: V3, c: V3, d: V3, hex: number | number[], m: number, vers: V3, k = 1) { this.tri(a, b, c, hex, m, vers, k); this.tri(a, c, d, hex, m, vers, k); }
  tri(a: V3, b: V3, c: V3, hex: number | number[], m: number, vers: V3, k = 1) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz);
    if (l < 1e-12) return;
    nx /= l; ny /= l; nz /= l;
    const col = (typeof hex === 'number' ? lin(hex) : hex).map(v => v * k), f = nx * vers[0] + ny * vers[1] + nz * vers[2] < 0;
    const nn: V3 = f ? [-nx, -ny, -nz] : [nx, ny, nz];
    this.s(a, nn, col, m); this.s(f ? c : b, nn, col, m); this.s(f ? b : c, nn, col, m);
  }
  /** Nappe lisse : P[j][i], rangées j, colonnes i ; normales lues sur la nappe, vers du × dv (× sens). cel : couleur et matière de la
   *  case (null : case ouverte) ; teinte : retouche par sommet (salissure, ombre, lumière). */
  nappe(P: V3[][], boucle: boolean, cel: (i: number, j: number) => [number, number] | null, teinte?: Teinte, sens = 1) {
    const nj = P.length, ni = P[0].length, N: V3[][] = [];
    const loin = (j: number, i: number, pas: number): V3 => {
      for (let k = 1; k < 5; k++) {
        let ii = i + pas * k; if (boucle) ii = (ii % ni + ni) % ni; else if (ii < 0 || ii >= ni) break;
        const q = P[j][ii]; if (Math.hypot(q[0] - P[j][i][0], q[1] - P[j][i][1], q[2] - P[j][i][2]) > 1e-4) return q;
      }
      return P[j][i];
    };
    for (let j = 0; j < nj; j++) {
      N.push([]);
      for (let i = 0; i < ni; i++) {
        const a = loin(j, i, -1), b = loin(j, i, 1), c = P[Math.max(j - 1, 0)][i], d = P[Math.min(j + 1, nj - 1)][i];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
        N[j].push(l < 1e-9 ? [0, 0, sens] : [sens * nx / l, sens * ny / l, sens * nz / l]);
      }
    }
    for (let j = 0; j < nj - 1; j++) for (let i = 0; i < (boucle ? ni : ni - 1); i++) {
      const cm = cel(i, j); if (!cm) continue;
      const i1 = (i + 1) % ni, base = lin(cm[0]);
      const coin = (jj: number, ii: number) => { const col = base.slice(); teinte?.(P[jj][ii], col, cm[1]); this.s(P[jj][ii], N[jj][ii], col, cm[1]); };
      if (sens > 0) { coin(j, i); coin(j, i1); coin(j + 1, i1); coin(j, i); coin(j + 1, i1); coin(j + 1, i); }
      else { coin(j, i); coin(j + 1, i1); coin(j, i1); coin(j, i); coin(j + 1, i); coin(j + 1, i1); }
    }
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4)); return g;
  }
}

// Boîte en coordonnées de la simulation : x0..x1, y0..y1 au sol, z0..z1 en hauteur.
export const bx = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
  new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0).translate((x0 + x1) / 2, (z0 + z1) / 2, -(y0 + y1) / 2);
/** Pièce de révolution : profil [rayon, cote le long de l'axe, couleur, matière], parcouru le plein à gauche (normales dehors). */
export function tour(prof: [number, number, number, number][], seg: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(q[0], q[1])), seg), np = prof.length, col = new Float32Array((seg + 1) * np * 4);
  for (let i = 0; i <= seg; i++) for (let j = 0; j < np; j++) { const c = lin(prof[j][2]); col.set([c[0], c[1], c[2], prof[j][3]], (i * np + j) * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4)); return g;
}
/** Tige de a vers b (repère de la simulation). */
export function tige(a: V3, b: V3, r: number, seg = 5): THREE.BufferGeometry {
  const A = new THREE.Vector3(a[0], a[2], -a[1]), d = new THREE.Vector3(b[0], b[2], -b[1]).sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
}
const ampoule = (x: number, y: number, z: number, r = 0.036) => new THREE.OctahedronGeometry(r).translate(x, z, -y);

// ---- Coque : un contour en plan (rectangle aux coins arrondis) qui change avec la hauteur ----
interface Station { k: 'F' | 'FC' | 'S' | 'RC' | 'R'; s: number; p: number }
interface Rang { z: number; w: number; yf: number; yr: number; rf: number; rr: number; kx?: number }
// [hauteur, rentrée des flancs, recul du nez, recul de l'arrière] : nez bombé sous la ceinture, pare-brise incliné au-dessus
const PROFIL: [number, number, number, number][] = [[0.30, 0, 0.14, 0.02], [0.45, 0, 0.10, 0], [0.80, 0, 0.06, 0], [1.05, 0, 0.07, 0], [1.12, 0.004, 0.08, 0],
  [1.42, 0.019, 0.14, 0.005], [2.20, 0.058, 0.44, 0.02], [2.35, 0.066, 0.51, 0.025], [2.47, 0.072, 0.58, 0.03]];
const Y_VITRE = [YS + 0.70, YC - 0.30], Y_JOINT = [YS + 0.62, YC - 0.16], Y_TOLE = [YC + 1.4, YC + 2.8], JOINT = 0.012, COIN_VITRE = Math.PI / 3;

function rangs(fin: boolean): Rang[] {
  const o: Rang[] = PROFIL.map(([z, d, f, g]) => ({ z, w: HW - d, yf: YS + f, yr: YN - g, rf: borne(0.58 - f, 0.25, 0.52), rr: 0.16 }));
  // arête de toit arrondie (rayon 30 cm), puis le galbe du pavillon jusqu'au faîte
  for (const a of fin ? [30, 60, 90] : [45, 90]) {
    const e = 0.30 * (1 - Math.cos(a * Math.PI / 180));
    o.push({ z: 2.47 + 0.28 * Math.sin(a * Math.PI / 180), w: HW - 0.072 - e, yf: YS + 0.58 + 1.3 * e, yr: YN - 0.03 - e, rf: Math.max(0.25 - 0.6 * e, 0.08), rr: Math.max(0.16 - 0.4 * e, 0.05) });
  }
  const haut = o[o.length - 1];
  if (fin) o.push({ ...haut, z: 2.825, kx: 0.5 });
  o.push({ ...haut, z: 2.85, kx: 0 });
  return o;
}
function stations(fin: boolean): Station[] {
  const o: Station[] = [], cf = fin ? 6 : 3, cr = fin ? 3 : 2, q = Math.PI / 2;
  const cote = (s: number) => {
    const y = [...Y_VITRE, ...(s < 0 ? [C.hy0, C.hy1] : [])];
    if (fin) for (const v of [...Y_JOINT, ...(s > 0 ? Y_TOLE : [])]) y.push(v, v + JOINT);
    return y.sort((a, b) => a - b);
  };
  if (fin) o.push({ k: 'F', s: 0, p: 0.03 });
  for (let i = 0; i <= cf; i++) o.push({ k: 'FC', s: 1, p: q * i / cf });
  for (const y of cote(1)) o.push({ k: 'S', s: 1, p: y });
  for (let i = 0; i <= cr; i++) o.push({ k: 'RC', s: 1, p: q * i / cr });
  o.push({ k: 'R', s: 0, p: D1 - XC }, { k: 'R', s: 0, p: D0 - XC });
  for (let i = cr; i >= 0; i--) o.push({ k: 'RC', s: -1, p: q * i / cr });
  for (const y of cote(-1).reverse()) o.push({ k: 'S', s: -1, p: y });
  for (let i = cf; i >= 0; i--) o.push({ k: 'FC', s: -1, p: q * i / cf });
  if (fin) o.push({ k: 'F', s: 0, p: -0.03 });
  return o;
}
function point(st: Station, r: Rang): V3 {
  let x: number, y: number;
  if (st.k === 'F') { x = st.p; y = r.yf; }
  else if (st.k === 'FC') { x = st.s * (r.w - r.rf + r.rf * Math.sin(st.p)); y = r.yf + r.rf * (1 - Math.cos(st.p)); }
  else if (st.k === 'S') { x = st.s * r.w; y = borne(st.p, r.yf + r.rf, r.yr - r.rr); }
  else if (st.k === 'RC') { x = st.s * (r.w - r.rr + r.rr * Math.cos(st.p)); y = r.yr - r.rr + r.rr * Math.sin(st.p); }
  else { x = borne(st.p, -(r.w - r.rr), r.w - r.rr); y = r.yr; }
  if (r.kx !== undefined) { const yc = borne(y, r.yf + 0.3, r.yr - 0.3); x *= r.kx; y = yc + (y - yc) * r.kx; }
  return [XC + x, y, r.z];
}
/** Salissure du bas de caisse : poussière jusqu'à 1 m, plus dense au ras du sol. */
const sali: Teinte = (p, c) => { if (p[2] < 1) { const k = 0.42 * Math.pow((1 - p[2]) / 0.7, 1.4); for (let a = 0; a < 3; a++) c[a] += (TERRE[a] - c[a]) * Math.min(k, 0.42); } };
/** Ombre de l'auvent cuite sur le flanc ouest : le soleil vient de l'ouest-sud-ouest (SH), l'ombre déborde vers le nord. */
const sousAuvent = (p: V3) => p[0] < XC - 1 && p[2] > 1.3 && p[2] < 2.3 && p[1] > C.hy0 - 0.25;

function coque(t: Tas, fin: boolean): void {
  const R = rangs(fin), S = stations(fin), P = R.map(r => S.map(st => point(st, r))), e = 1e-6;
  const inf = (st: Station, lim: 'y' | 'x') => st.k === (lim === 'y' ? 'S' : 'R') ? st.p : lim === 'y' ? (st.k === 'FC' ? -Infinity : Infinity) : st.s * Infinity;
  t.nappe(P, true, (i, j) => {
    const A = S[i], B = S[(i + 1) % S.length];
    if (R[j].z >= 2.47 - e) return [TOIT, PEINT];
    const fond: [number, number] = j < 3 ? [BAS, PEINT] : j === 3 ? [ROUGE, PEINT] : [CREME, PEINT], vitre: [number, number] = [VITRE, VERRE];
    if (A.k === 'S' || B.k === 'S') {
      const s = A.k === 'S' ? A.s : B.s, lo = Math.min(inf(A, 'y'), inf(B, 'y')), hi = Math.max(inf(A, 'y'), inf(B, 'y'));
      // flancs bas : panneaux plans percés des passages de roue (flancs) ; passe-plat ouvert à l'ouest
      if (j < 3 || (s < 0 && lo >= C.hy0 - e && hi <= C.hy1 + e && j <= 5)) return null;
      if (j === 5 && lo >= Y_VITRE[0] - e && hi <= Y_VITRE[1] + e) return vitre;
      if (hi - lo < JOINT + e && j <= 7) return [j === 3 ? 0x5a1814 : 0x4f4b43, 0.1];
    } else if (A.k === 'R' || B.k === 'R') {
      const lo = Math.min(inf(A, 'x'), inf(B, 'x')), hi = Math.max(inf(A, 'x'), inf(B, 'x'));
      if (lo >= D0 - XC - e && hi <= D1 - XC + e && j >= 1 && j <= 6) return null;
    } else if (A.k === 'F' || B.k === 'F' || A.s !== B.s) {
      // pare-brise en deux glaces : le montant central est la case étroite entre les deux stations du nez
      if (j === 5 && !(A.k === 'F' && B.k === 'F')) return vitre;
    } else if (A.k === 'FC' && j === 5 && Math.max(A.p, B.p) <= COIN_VITRE + e) return vitre;
    return fond;
  }, (p, c, m) => {
    // vitrage : sombre au bas de la glace, plus clair en haut, où il renvoie le ciel
    if (m === VERRE) { const k = 0.6 + 0.75 * (p[2] - 1.42) / 0.78; for (let a = 0; a < 3; a++) c[a] *= k; return; }
    sali(p, c, m); if (sousAuvent(p)) for (let a = 0; a < 3; a++) c[a] *= ABRI;
  });
}

/** Flanc bas, plan, percé des deux passages de roue ; lèvre du passage, logement sombre, nervures, joints de portière. */
function flanc(t: Tas, s: number, fin: boolean): void {
  const ya = YS + 0.58, yb = YN - 0.16, z0 = 0.30, z1 = 1.05, n = fin ? 12 : 6, d = Math.asin((ZR - z0) / RA), X = XC + s * HW, pts: [number, number][] = [[ya, z0]];
  const arcs = ROUES.map(wy => Array.from({ length: n + 1 }, (_, k): [number, number] => { const a = Math.PI + d - (Math.PI + 2 * d) * k / n; return [wy + RA * Math.cos(a), ZR + RA * Math.sin(a)]; }));
  for (const a of arcs) pts.push(...a);
  pts.push([yb, z0], [yb, z1], [ya, z1]);
  const col = (z: number) => { const c = lin(BAS); sali([0, 0, z], c, PEINT); return c; };
  for (const f of THREE.ShapeUtils.triangulateShape(pts.map(q => new THREE.Vector2(q[0], q[1])), [])) {
    const [a, b, c] = f.map(k => pts[k]), aire = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), o = aire * s > 0 ? [a, b, c] : [a, c, b];
    for (const q of o) t.s([X, q[0], q[1]], [s, 0, 0], col(q[1]), PEINT);
  }
  ROUES.forEach((wy, r) => {
    const arc = arcs[r], re = (q: [number, number], k: number): [number, number] => [wy + (q[0] - wy) * k, ZR + (q[1] - ZR) * k];
    for (let k = 0; k < n; k++) {
      const a = arc[k], b = arc[k + 1], ea = re(a, 1.11), eb = re(b, 1.11), mz = (a[1] + b[1]) / 2 - ZR, my = (a[0] + b[0]) / 2 - wy;
      // lèvre évasée, logement, fond du logement
      t.quad([X, ea[0], ea[1]], [X, eb[0], eb[1]], [X + s * 0.028, b[0], b[1]], [X + s * 0.028, a[0], a[1]], col(0.9), PEINT, [s, my * 0.3, mz * 0.3]);
      t.quad([X + s * 0.028, a[0], a[1]], [X + s * 0.028, b[0], b[1]], [X - s * 0.36, b[0], b[1]], [X - s * 0.36, a[0], a[1]], SOMBRE, 0, [0, -my, -mz]);
      t.tri([X - s * 0.36, wy, ZR], [X - s * 0.36, a[0], a[1]], [X - s * 0.36, b[0], b[1]], SOMBRE, 0, [s, 0, 0]);
    }
  });
  if (!fin) return;
  // nervures embouties du bas de caisse, derrière la cabine, interrompues par le passage de roue arrière
  for (const z of [0.47, 0.59, 0.71, 0.83, 0.95]) {
    const h = RA * 1.11 + 0.05, dz = z - ZR, l = dz < h ? Math.sqrt(h * h - dz * dz) : 0, wy = ROUES[1];
    for (const [a, b] of l ? [[YC + 0.08, wy - l], [wy + l, yb - 0.06]] : [[YC + 0.08, yb - 0.06]]) {
      if (b - a < 0.1) continue;
      const c = col(z), A = X + s * 0.017;
      t.quad([X, a, z + 0.024], [X, b, z + 0.024], [A, b - 0.02, z], [A, a + 0.02, z], c, PEINT, [s, 0, 1]);
      t.quad([X, a, z - 0.024], [X, b, z - 0.024], [A, b - 0.02, z], [A, a + 0.02, z], c, PEINT, [s, 0, -1], 0.8);
      t.tri([X, a, z + 0.024], [X, a, z - 0.024], [A, a + 0.02, z], c, PEINT, [0, -1, 0]); t.tri([X, b, z + 0.024], [X, b, z - 0.024], [A, b - 0.02, z], c, PEINT, [0, 1, 0]);
    }
  }
  for (const [y, zb] of [[Y_JOINT[0], 0.7], [Y_JOINT[1], 0.48]]) t.quad([X + s * 0.002, y, zb], [X + s * 0.002, y + JOINT, zb], [X + s * 0.002, y + JOINT, z1], [X + s * 0.002, y, z1], 0x14233a, 0.1, [s, 0, 0]);
}

/** Roue : pneu à flanc bombé, jante peinte en retrait, jonc et enjoliveur chromés. Axe vers l'extérieur du camion. */
function roue(s: number, y: number, fin: boolean): THREE.BufferGeometry {
  const J = 0xb9ae96, prof: [number, number, number, number][] = fin
    ? [[0.42, -0.13, PNEU, 0], [0.42, 0.07, PNEU, 0], [0.405, 0.112, PNEU, 0], [0.35, 0.13, 0x242427, 0.05], [0.262, 0.112, PNEU, 0.05], [0.262, 0.112, INOX, CHROME], [0.248, 0.098, INOX, CHROME],
      [0.248, 0.098, J, PEINT], [0.225, 0.07, J, PEINT], [0.135, 0.08, J, PEINT], [0.135, 0.08, INOX, CHROME], [0.105, 0.118, INOX, CHROME], [0.045, 0.138, INOX, CHROME], [0, 0.141, INOX, CHROME]]
    : [[0.42, -0.13, PNEU, 0], [0.42, 0.09, PNEU, 0], [0.262, 0.115, PNEU, 0], [0.262, 0.115, J, PEINT], [0.135, 0.08, J, PEINT], [0.135, 0.08, INOX, CHROME], [0, 0.141, INOX, CHROME]];
  return tour(prof, fin ? 16 : 8).rotateZ(-s * Math.PI / 2).translate(XC + s * (HW - 0.165), ZR, -y);
}

/** Auvent de toile rayée : pend entre le mur et la barre de rive, creusé entre ses deux bras, plissé à chaque laize ; lambrequin festonné. */
function auvent(t: Tas, P: MP[], fin: boolean): void {
  const ya = C.hy0 - 0.15, yb = C.hy1 + 0.15, n = 9, xa = XW + C.rentre(2.32) - 0.005, xb = XW - 1.25, za = 2.32, zb = 2.1, ci = fin ? 2 : 1, nr = fin ? 4 : 2;
  const haut = (u: number, y: number, k: number) => za + (zb - za) * u - Math.sin(Math.PI * u) * (0.05 + 0.07 * Math.sin(Math.PI * (y - ya) / (yb - ya))) + (fin ? 0.026 * Math.sin(Math.PI * Math.min(u * 1.3, 1) * 0.5) * (k % 2 ? -1 : 1) : 0);
  const toile: V3[][] = [];
  for (let j = 0; j <= nr; j++) { toile.push([]); for (let i = 0; i <= n * ci; i++) { const y = ya + (yb - ya) * i / (n * ci); toile[j].push([xa + (xb - xa) * j / nr, y, haut(j / nr, y, i)]); } }
  const raie = (i: number, pas: number) => Math.floor(i / pas) % 2 ? 0xf3efe6 : ROUGE;
  t.nappe(toile, false, i => [raie(i, ci), 0.04]);
  // dessous : la toile laisse passer le jour, plus chaude et plus sombre
  t.nappe(toile, false, i => [raie(i, ci), 0.04], (_p, c) => { c[0] *= 0.62; c[1] *= 0.5; c[2] *= 0.45; }, -1);
  const cl = fin ? 4 : 2, lam: V3[][] = [[], []];
  for (let i = 0; i <= n * cl; i++) {
    const y = ya + (yb - ya) * i / (n * cl), u = (i % cl) / cl;
    lam[0].push([xb - 0.006, y, zb + 0.004]); lam[1].push([xb - 0.012, y, zb - 0.09 - 0.075 * Math.sin(Math.PI * u)]);
  }
  t.nappe(lam, false, i => [raie(i, cl), 0.04]);
  t.nappe(lam, false, i => [raie(i, cl), 0.04], (_p, c) => { c[0] *= 0.55; c[1] *= 0.45; c[2] *= 0.42; }, -1);
  // armature : barre de rive, deux bras qui montent du flanc de part et d'autre du passe-plat, et la guirlande d'ampoules entre les festons
  P.push([tige([xb, ya, zb], [xb, yb, zb], 0.016), INOX, CHROME]);
  for (const y of [ya + 0.03, yb - 0.03]) P.push([tige([XW + C.rentre(1.72), y, 1.72], [xb, y, zb - 0.01], 0.014, 4), INOX, CHROME]);
  for (let k = 0; k <= n; k++) P.push([ampoule(xb - 0.02, ya + (yb - ya) * k / n, zb - 0.125, fin ? 0.034 : 0.04), 0xffc878, MAT.ecran]);
}

/** Intérieur vu par le passe-plat et la porte : parois, meuble, crêpières, étagères et bocaux, suspensions, lumière chaude. */
function interieur(t: Tas, P: MP[], fin: boolean): void {
  const add = (g: THREE.BufferGeometry, c: number, m = 0) => P.push([g, c, m]);
  const lampes: [number, number][] = [[YC + 1.15, 2.36], [YN - 1.25, 2.36]];
  // paroi du fond : éclairée par les suspensions (classe écran : garde sa lumière le jour, l'augmente la nuit)
  const ny = fin ? 10 : 4, nz = fin ? 5 : 2, mur: V3[][] = [];
  for (let j = 0; j <= nz; j++) { mur.push([]); for (let i = 0; i <= ny; i++) mur[j].push([C.fond, YN - 0.15 - (YN - 0.15 - YC) * i / ny, H0 + (PLAF - H0) * j / nz]); }
  t.nappe(mur, false, () => [0xe2c9a0, MAT.ecran], (p, c) => {
    let k = 0.2; for (const [ly, lz] of lampes) k += 0.75 * Math.exp(-((p[1] - ly) ** 2 + (p[2] - lz + 0.5) ** 2) / 0.55);
    c[0] *= k; c[1] *= k * 0.93; c[2] *= k * 0.8;
  });
  add(bx(XW + 0.1, XE - 0.1, YC, YN - 0.035, PLAF, PLAF + 0.03), 0x8f8676);                            // plafond
  add(bx(XC - 0.25, XC + 0.45, YC + 0.5, YN - 0.6, PLAF - 0.025, PLAF), 0xffd9a2, MAT.ecran);          // plafonnier
  add(bx(XW + 0.16, C.fond, YC, YC + 0.03, H0, PLAF), 0x8f8676); add(bx(D1, C.fond, YN - 0.18, YN - 0.15, H0, PLAF), 0x8f8676);   // cloison de cabine, fond nord
  add(bx(XW + 0.15, XE - 0.15, YC, YN - 0.15, H0 - 0.02, H0 + 0.012), 0x6c665d, 0.1);                 // plancher
  add(bx(XW + 0.15, XW + 0.36, ROUES[1] - 0.5, ROUES[1] + 0.5, H0, 0.94), 0x5d584f);                  // passage de roue, sous le comptoir
  add(bx(XE - 0.66, C.fond, YC + 0.1, YN - 0.25, H0, 0.94), 0x9a9da0, 0.6); add(bx(XE - 0.68, C.fond, YC + 0.08, YN - 0.23, 0.94, 0.98), INOX, CHROME);   // meuble et son plan inox
  // deux crêpières en fonte sur leur socle, une crêpe en train de cuire
  if (fin) for (const [y, crepe] of [[YC + 1.1, 1], [YN - 1.2, 0]] as const) {
    add(new THREE.CylinderGeometry(0.2, 0.22, 0.07, 14).translate(XE - 0.43, 1.015, -y), 0x4a4d50, 0.6);
    add(new THREE.CylinderGeometry(0.215, 0.215, 0.018, 14).translate(XE - 0.43, 1.058, -y), 0x1c1c1e, 0.35);
    if (crepe) add(new THREE.CylinderGeometry(0.19, 0.19, 0.006, 12).translate(XE - 0.43, 1.07, -y), 0xe0aa58, 0.05);
  }
  // suspensions : abat-jour émaillé et ampoule
  for (const [y, z] of lampes) {
    // profil parcouru du sommet vers le bord : c'est le dedans de l'abat-jour, éclairé, qu'on voit d'en bas
    if (fin) add(tour([[0, 0.115, 0xfff0d0, MAT.ecran], [0.03, 0.11, 0xfff0d0, MAT.ecran], [0.1, 0.07, 0xfff0d0, MAT.ecran], [0.15, 0, 0xfff0d0, MAT.ecran]], 8).translate(XC + 0.1, z - 0.07, -y), -1);
    add(ampoule(XC + 0.1, y, z - 0.09, 0.05), 0xffd08a, MAT.ecran);
  }
  if (!fin) return;
  // étagères du fond et leurs bocaux (confitures, chocolat, miel, sucre), bouteilles de cidre
  const BOCAUX = [0x9b2226, 0x4a2716, 0xd9952b, 0xeee7da, 0x7a1f3d, 0xc9682a, 0x4a2716, 0xe6d9b8, 0x9b2226, 0xd9952b];
  for (const [z, y0, y1] of [[1.5, YC + 0.35, YN - 1.6], [1.92, YC + 0.35, YN - 1.6]] as const) {
    add(bx(C.fond - 0.2, C.fond, y0, y1, z - 0.03, z), BOIS, 0.05);
    for (const y of [y0 + 0.25, y1 - 0.25]) add(bx(C.fond - 0.18, C.fond, y - 0.015, y + 0.015, z - 0.16, z - 0.03), 0x2c2e31, 0.4);
    const pas = (y1 - y0 - 0.3) / 9;
    for (let k = 0; k < 10; k++) {
      const y = y0 + 0.15 + k * pas, haut = z > 1.7, h = haut ? (k % 3 ? 0.13 : 0.28) : 0.11 + 0.03 * (k % 3), r = haut && k % 3 === 0 ? 0.036 : 0.05, c = haut && k % 3 === 0 ? 0x3d5a2a : BOCAUX[(k + (haut ? 3 : 0)) % 10];
      add(new THREE.CylinderGeometry(r, r, h, 6).translate(C.fond - 0.1, z + h / 2, -y), c, haut && k % 3 === 0 ? 0.7 : 0.35);
      add(new THREE.CylinderGeometry(r * (r < 0.04 ? 0.45 : 0.92), r * (r < 0.04 ? 0.45 : 0.92), r < 0.04 ? 0.09 : 0.022, 6).translate(C.fond - 0.1, z + h + (r < 0.04 ? 0.045 : 0.011), -y), r < 0.04 ? 0x3d5a2a : 0xb9a36a, 0.7);
    }
  }
  // sur le meuble : saladier de pâte et louche, pile d'assiettes, spatule
  add(tour([[0.07, 0, 0xe8e2d2, 0.4], [0.15, 0.1, 0xe8e2d2, 0.4], [0.15, 0.1, 0xe9d9a8, 0.1], [0, 0.085, 0xe9d9a8, 0.1]], 10).translate(XE - 0.42, 0.98, -(YC + 1.95)), -1);
  add(tige([XE - 0.42, YC + 1.95, 1.06], [XE - 0.5, YC + 2.12, 1.24], 0.008, 4), INOX, CHROME);
  add(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 10).translate(XE - 0.45, 1.015, -(YC + 0.5)), 0xf0ece2, 0.4);
  add(bx(XE - 0.62, XE - 0.36, YN - 0.72, YN - 0.68, 0.985, 0.995), BOIS, 0.05);
}

/** Pièces du camion à un niveau de détail. */
function pieces(fin: boolean): THREE.BufferGeometry {
  const P: MP[] = [], t = new Tas(), add = (g: THREE.BufferGeometry, c: number, m = PEINT) => P.push([g, c, m]);
  coque(t, fin); flanc(t, 1, fin); flanc(t, -1, fin);
  for (const y of ROUES) for (const s of [-1, 1]) add(roue(s, y, fin), -1);
  add(bx(XW + 0.12, XE - 0.12, YS + 0.3, YN - 0.1, 0.2, 0.34), 0x17181a, 0);                              // châssis : on ne voit pas sous le camion
  // passe-plat : embrasure dans l'épaisseur de la paroi, plan de travail en bois verni sur consoles, cadre
  const xi = XW + 0.15, e = (z: number) => XW + C.rentre(z);
  t.quad([e(C.ct), C.hy0, C.ct], [xi, C.hy0, C.ct], [xi, C.hy0, C.ht], [e(C.ht), C.hy0, C.ht], CREME, PEINT, [0, 1, 0], ABRI);
  t.quad([e(C.ct), C.hy1, C.ct], [xi, C.hy1, C.ct], [xi, C.hy1, C.ht], [e(C.ht), C.hy1, C.ht], CREME, PEINT, [0, -1, 0], ABRI);
  t.quad([e(C.ht), C.hy0, C.ht], [xi, C.hy0, C.ht], [xi, C.hy1, C.ht], [e(C.ht), C.hy1, C.ht], CREME, PEINT, [0, 0, -1], ABRI * 0.8);
  add(bx(XW - 0.3, xi + 0.02, C.hy0 - 0.03, C.hy1 + 0.03, C.ct - 0.045, C.ct), 0xa9713f, 0.45);
  add(bx(XW - 0.31, XW - 0.295, C.hy0 - 0.03, C.hy1 + 0.03, C.ct - 0.05, C.ct + 0.004), INOX, CHROME);
  // parois de la caisse, côté intérieur (la coque est la peau extérieure)
  add(bx(XW + 0.08, xi, YC, YN, H0, C.ct - 0.045), 0x8f8676, 0); add(bx(XW + 0.1, xi, YC, YN, C.ht, PLAF), 0x8f8676, 0);
  add(bx(XW + 0.09, xi, YC, C.hy0, C.ct - 0.045, C.ht), 0x8f8676, 0); add(bx(XW + 0.09, xi, C.hy1, YN - 0.03, C.ct - 0.045, C.ht), 0x8f8676, 0);
  add(bx(XW + 0.03, D0, YN - 0.15, YN - 0.035, H0, PLAF), 0x8f8676, 0); add(bx(D0, D1, YN - 0.15, YN - 0.035, DH, PLAF), 0x8f8676, 0);
  // porte arrière : embrasure, battant rabattu contre le fond, marchepied
  add(bx(D0 - 0.03, D0, YN - 0.16, YN + 0.012, H0, DH), 0x14233a, 0.2); add(bx(D1, D1 + 0.03, YN - 0.16, YN + 0.012, H0, DH), 0x14233a, 0.2);
  add(bx(D0 - 0.03, D1 + 0.03, YN - 0.16, YN + 0.012, DH, DH + 0.035), 0x14233a, 0.2);
  add(bx(D1 + 0.04, D1 + 1.0, YN + 0.012, YN + 0.05, H0 + 0.03, C.ct), BAS); add(bx(D1 + 0.04, D1 + 1.0, YN + 0.012, YN + 0.05, C.ct, DH - 0.02), CREME);
  add(bx(D0, D1, YN - 0.02, YN + 0.35, 0.2, 0.24), INOX, 0.7);
  interieur(t, P, fin); auvent(t, P, fin);
  // enseigne : planche épaisse au sommet cintré, sur deux pieds, bordée d'ampoules
  const E = C.ens, sh = new THREE.Shape();
  sh.moveTo(E.y0, E.z0); sh.lineTo(E.y1, E.z0); sh.lineTo(E.y1, E.z1); sh.quadraticCurveTo((E.y0 + E.y1) / 2, E.z1 + 2 * E.fleche, E.y0, E.z1); sh.closePath();
  add(new THREE.ExtrudeGeometry(sh, { depth: E.x1 - E.x0, bevelEnabled: false, curveSegments: fin ? 8 : 3 }).rotateY(Math.PI / 2).translate(E.x0, 0, 0), BAS);
  for (const y of [E.y0 + 0.3, E.y1 - 0.3]) add(bx(E.x0 + 0.02, E.x1 - 0.02, y - 0.03, y + 0.03, 2.74, E.z0), 0x2c2e31, 0.4);
  const na = fin ? 8 : 4;
  for (let k = 0; k <= na; k++) { const u = k / na, y = E.y0 + 0.06 + (E.y1 - E.y0 - 0.12) * u; add(ampoule(E.x0 - 0.012, y, E.z1 + 4 * E.fleche * u * (1 - u) - 0.045, fin ? 0.032 : 0.045), 0xffc878, MAT.ecran); }
  // nez : pare-chocs chromé qui suit le galbe, calandre à barres, phares ronds, clignotants ; à l'arrière, feux et pare-chocs
  const rb = (dz: number, de: number): Rang => ({ z: 0.52 + dz, w: HW + de, yf: YS + 0.09 - de, yr: YN, rf: 0.49 + de, rr: 0.16 }), q = Math.PI / 2, nb = fin ? 6 : 3;
  const SB: Station[] = [{ k: 'S', s: -1, p: YS + 0.86 }, ...Array.from({ length: nb + 1 }, (_, i): Station => ({ k: 'FC', s: -1, p: q * (nb - i) / nb })), ...Array.from({ length: nb + 1 }, (_, i): Station => ({ k: 'FC', s: 1, p: q * i / nb })), { k: 'S', s: 1, p: YS + 0.86 }];
  t.nappe([rb(-0.06, 0), rb(-0.035, 0.034), rb(0.035, 0.034), rb(0.06, 0)].map(r => SB.map(st => point(st, r))), false, () => [INOX, CHROME]);
  for (const s of [-1, 1]) {
    add(tour(fin ? [[0.125, 0, INOX, CHROME], [0.13, 0.03, INOX, CHROME], [0.108, 0.045, INOX, CHROME], [0.108, 0.045, 0xf4f2ea, 0.9], [0.06, 0.068, 0xf4f2ea, 0.9], [0, 0.075, 0xf4f2ea, 0.9]]
      : [[0.13, 0, INOX, CHROME], [0.108, 0.045, 0xf4f2ea, 0.9], [0, 0.075, 0xf4f2ea, 0.9]], fin ? 12 : 7).rotateX(Math.PI / 2).translate(XC + s * 0.7, 0.88, -(YS + 0.065)), -1);
    if (fin) add(bx(XC + s * 0.7 - 0.05, XC + s * 0.7 + 0.05, YS + 0.06, YS + 0.1, 0.665, 0.715), 0xe08a1c, 0.6);                                             // clignotant
    add(bx(XC + s * 0.96 - 0.04, XC + s * 0.96 + 0.04, YN - 0.02, YN + 0.02, 0.86, 1.02), 0xb3201a, 0.6);                                           // feu arrière
    add(bx(s > 0 ? D1 + 0.06 : XW + 0.1, s > 0 ? XE - 0.1 : D0 - 0.06, YN - 0.02, YN + 0.045, 0.46, 0.56), INOX, CHROME);                           // pare-chocs arrière, de part et d'autre du marchepied
  }
  add(bx(XC - 0.4, XC + 0.4, YS + 0.045, YS + 0.08, 0.66, 1.0), 0x1b1d20, 0.3);
  for (let k = 0; fin && k < 5; k++) { const z = 0.7 + k * 0.065; add(bx(XC - 0.42, XC + 0.42, YS + 0.03, YS + 0.06, z, z + 0.028), INOX, CHROME); }
  if (fin) add(bx(XC - 0.27, XC + 0.27, YS + 0.022, YS + 0.06, 0.405, 0.525), 0xf1eee4, 0.2);
  if (fin) add(bx(C.plaque[0], C.plaque[1], YN + 0.045, YN + 0.057, 0.45, 0.57), 0xf1eee4, 0.2);   // supports des plaques
  // gouttières au-dessus des flancs, hotte sur le toit
  if (fin) for (const s of [-1, 1]) add(bx(XC + s * (HW - 0.066) - 0.012, XC + s * (HW - 0.066) + 0.012, YS + 0.95, YN - 0.12, 2.345, 2.372), CREME);
  add(tour([[0.11, 0, INOX, 0.7], [0.11, 0.2, INOX, 0.7], [0.19, 0.2, INOX, 0.7], [0.17, 0.25, INOX, 0.7], [0, 0.3, INOX, 0.7]], fin ? 10 : 6).translate(XE - 0.6, 2.76, -(YN - 1.1)), -1);
  if (fin) {
    // rétroviseurs, essuie-glaces, poignées, charnières de l'auvent, sucrier et serviettes sur le plan de travail
    for (const s of [-1, 1]) {
      const x = XC + s * (HW - 0.03), y = YS + 0.6;
      add(tige([x - s * 0.03, y + 0.05, 1.5], [x + s * 0.2, y - 0.02, 1.62], 0.01, 4), SOMBRE, 0.3); add(tige([x - s * 0.03, y + 0.05, 1.78], [x + s * 0.2, y - 0.02, 1.66], 0.01, 4), SOMBRE, 0.3);
      add(new THREE.SphereGeometry(0.085, 8, 6).scale(0.3, 1.25, 1).rotateY(s * 0.3).translate(x + s * 0.2, 1.64, -(y - 0.02)), INOX, CHROME);
      add(bx(XC + s * (HW - 0.002) - 0.014, XC + s * (HW - 0.002) + 0.014, YC - 0.42, YC - 0.27, 1.2, 1.24), INOX, CHROME);
      const w = new THREE.BoxGeometry(0.016, 0.42, 0.014).translate(0, 0.21, 0).rotateZ(s * 0.9).rotateX(-0.39).translate(XC + s * 0.22, 1.44, -(YS + 0.125));
      add(w, SOMBRE, 0.2);
    }
    add(bx(D1 + 0.9, D1 + 0.94, YN + 0.05, YN + 0.08, 1.15, 1.35), INOX, CHROME);
    add(new THREE.CylinderGeometry(0.035, 0.04, 0.12, 7).translate(XW - 0.15, C.ct + 0.06, -(C.hy0 + 0.35)), 0xdfe6e8, 0.8); add(new THREE.CylinderGeometry(0.03, 0.036, 0.025, 7).translate(XW - 0.15, C.ct + 0.132, -(C.hy0 + 0.35)), INOX, CHROME);
    add(bx(XW - 0.22, XW - 0.08, C.hy1 - 0.5, C.hy1 - 0.34, C.ct, C.ct + 0.07), 0xf4f1ea, 0.05); add(bx(XW - 0.23, XW - 0.07, C.hy1 - 0.51, C.hy1 - 0.33, C.ct, C.ct + 0.03), INOX, CHROME);
    for (const y of [C.hy0 + 0.5, C.hy1 - 0.5]) add(bx(XW - 0.28, XW + 0.02, y - 0.015, y + 0.015, C.ct - 0.2, C.ct - 0.045), SOMBRE, 0.3);
  }
  P.push([t.geo(), -1, 0]);
  return mparts(P);
}

/** Géométrie du camion : le niveau proche d'abord (`proche` sommets), puis le niveau lointain (`loin` sommets). */
export function caisseCamion(): { geo: THREE.BufferGeometry; proche: number; loin: number } {
  const a = pieces(true), b = pieces(false);
  return { geo: mergeGeometries([a, b])!, proche: a.getAttribute('position').count, loin: b.getAttribute('position').count };
}
