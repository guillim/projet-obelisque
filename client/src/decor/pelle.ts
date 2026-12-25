// T297 — mini-pelle de chantier inventée (aucune marque, aucun modèle existant) : train de chenilles à patins et barrettes, galets,
// barbotin et roue folle, lame ; tourelle orientable à contrepoids arrondi rayé, capot, cabine vitrée sur montants (pare-brise
// relevé sous le toit : on voit le siège et les manettes), flèche coudée, balancier, trois vérins à tige chromée, flexibles, godet
// à dents plein de déblais. Peinture ternie, terre sur le train et le godet. Matériau partagé `vcMetal`, deux niveaux de détail.
// Repère : u vers l'avant des chenilles, v vers la gauche, z en hauteur (carrosserie.ts).
import * as THREE from 'three';
import { mparts, type MP } from '../ornements';
import { biseau } from './volumes';
import { bx, CHROME, lin, Tas, tige, tour, VERRE, type V3 } from './camion-caisse';
import { coque, couleur, INOX, SOMBRE, TERRE, VITRE, type Rang } from './carrosserie';

type P2 = [number, number];
const JAUNE = 0xdb9a14, MAT_J = 0.35, FONTE = 0x303236, ACIER = 0x3a3b3e, CHASSIS = 0x242528, RAYE = 0x151618;
/** Chenille : axes à ±AXE, rayon RC au patin, à la demi-voie VC, demi-largeur LC. */
const AXE = 0.78, ZC = 0.24, RC = 0.215, VC = 0.6, LC = 0.15;
/** Pied de flèche, longueurs de la flèche et du balancier, décalage de la flèche vers la droite, demi-largeur du godet. */
const PIED: P2 = [0.6, 0.98], L1 = 1.95, L2 = 1.25, VB = -0.3, HB = 0.24;
const alea = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const terreux = (c: number, k: number) => lin(c).map((v, a) => v + (TERRE[a] * 1.5 - v) * k);
/** Boîte du côté s : v de s·v0 à s·v1. */
const bs = (u0: number, u1: number, s: number, v0: number, v1: number, z0: number, z1: number) => bx(u0, u1, Math.min(s * v0, s * v1), Math.max(s * v0, s * v1), z0, z1);
/** Cylindre plein d'axe v (axe de roue, d'articulation), centré en (u, v, z). */
const pion = (u: number, v: number, z: number, r: number, l: number, seg: number, c: number, m: number) =>
  tour([[0, -l / 2, c, m], [r, -l / 2, c, m], [r, l / 2, c, m], [0, l / 2, c, m]], seg).rotateX(Math.PI / 2).translate(u, z, -v);
/** Fût fermé de a vers b. */
function fut(a: V3, b: V3, r: number, seg: number, c: number, m: number): THREE.BufferGeometry {
  const A = new THREE.Vector3(a[0], a[2], -a[1]), d = new THREE.Vector3(b[0], b[2], -b[1]).sub(A), L = d.length();
  return tour([[0, 0, c, m], [r, 0, c, m], [r, L, c, m], [0, L, c, m]], seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(A.x, A.y, A.z);
}
/** Poutre en caisson du plan (u, z), de a à b, large de l autour de v, haute de ha puis hb. */
function barre(t: Tas, a: P2, b: P2, v: number, l: number, ha: number, hb: number, c: number | number[], m: number): void {
  const du = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(du, dz), nu = -dz / L, nz = du / L;
  const q = (p: P2, h: number, sg: number, sv: number): V3 => [p[0] + nu * h / 2 * sg, v + sv * l / 2, p[1] + nz * h / 2 * sg];
  for (const sg of [-1, 1]) t.quad(q(a, ha, sg, -1), q(b, hb, sg, -1), q(b, hb, sg, 1), q(a, ha, sg, 1), c, m, [nu * sg, 0, nz * sg], sg > 0 ? 1 : 0.72);
  for (const sv of [-1, 1]) t.quad(q(a, ha, -1, sv), q(b, hb, -1, sv), q(b, hb, 1, sv), q(a, ha, 1, sv), c, m, [0, sv, 0], 0.92);
  t.quad(q(a, ha, -1, -1), q(a, ha, -1, 1), q(a, ha, 1, 1), q(a, ha, 1, -1), c, m, [-du, 0, -dz]); t.quad(q(b, hb, -1, -1), q(b, hb, -1, 1), q(b, hb, 1, 1), q(b, hb, 1, -1), c, m, [du, 0, dz]);
}
const vers = (a: P2, b: P2, k: number, n = 0): P2 => { const du = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(du, dz); return [a[0] + du * k - dz / L * n, a[1] + dz * k + du / L * n]; };
const en = (p: P2, v: number): V3 => [p[0], v, p[1]];

/** Point de la chenille à la part q du tour (brin du haut vers l'avant), écarté de dr vers l'extérieur ; et sa normale. */
function tourChenille(q: number, dr: number): [number, number, number, number] {
  const droit = 2 * AXE, arc = Math.PI * RC, d = (q - Math.floor(q)) * 2 * (droit + arc);
  let u: number, nu = 0, nz = 1, a = 0;
  if (d < droit) u = -AXE + d;
  else if (d < droit + arc) { a = Math.PI / 2 - (d - droit) / RC; u = AXE; nu = Math.cos(a); nz = Math.sin(a); }
  else if (d < 2 * droit + arc) { u = AXE - (d - droit - arc); nz = -1; }
  else { a = -Math.PI / 2 - (d - 2 * droit - arc) / RC; u = -AXE; nu = Math.cos(a); nz = Math.sin(a); }
  return [u + nu * (RC + dr), ZC + nz * (RC + dr), nu, nz];
}
function train(t: Tas, P: MP[], fin: boolean): void {
  const n = fin ? 32 : 10, add = (g: THREE.BufferGeometry, c: number, m: number) => P.push([g, c, m]);
  for (const s of [-1, 1]) {
    const v0 = s * (VC - LC), v1 = s * (VC + LC), pt = (q: number, dr: number, v: number): V3 => { const [u, z] = tourChenille(q, dr); return [u, v, z]; };
    for (let k = 0; k < n; k++) {
      const a = k / n, b = (k + (fin ? 0.58 : 1)) / n, c = (k + 1) / n, [, zm, nu, nz] = tourChenille((a + c) / 2, 0), N: V3 = [nu, 0, nz];
      // terre : plus dense sur le brin du bas, inégale d'un patin à l'autre
      const sale = Math.min(0.75, (zm < 0.2 ? 0.5 : 0.2) + 0.3 * alea(k, s)), patin = terreux(ACIER, sale), H = 0.024;
      t.quad(pt(a, 0, v0), pt(b, 0, v0), pt(b, 0, v1), pt(a, 0, v1), patin, 0.3, N);
      t.quad(pt(a, -0.06, v1), pt(c, -0.06, v1), pt(c, 0, v1), pt(a, 0, v1), patin, 0.3, [0, s, 0], 0.8);
      if (!fin) continue;
      // barrette : polie par l'usure sur son arête
      const A = pt(a, 0, v0), B = pt(b, 0, v0), C = pt(c, 0, v0), ar: V3 = [A[0] - B[0], 0, A[2] - B[2]], av: V3 = [C[0] - B[0], 0, C[2] - B[2]];
      t.quad(pt(b, 0, v0), pt(b, H, v0), pt(b, H, v1), pt(b, 0, v1), patin, 0.3, ar, 0.8);
      t.quad(pt(b, H, v0), pt(c, H, v0), pt(c, H, v1), pt(b, H, v1), terreux(0x6a6c70, sale * 0.6), 0.6, N);
      t.quad(pt(c, H, v0), pt(c, 0, v0), pt(c, 0, v1), pt(c, H, v1), patin, 0.3, av, 0.8);
      t.quad(pt(b, 0, v1), pt(c, 0, v1), pt(c, H, v1), pt(b, H, v1), patin, 0.3, [0, s, 0], 0.8);
    }
    // longeron, barbotin à sept pans (ses dents), roue folle, galets
    const roule = (u: number, z: number, r: number, seg: number, c: number) => add(tour([[r, -0.05, ACIER, 0.4], [r, 0, ACIER, 0.4], [r * 0.5, 0.012, c, MAT_J], [r * 0.36, 0.03, c, MAT_J], [0, 0.035, CHASSIS, 0.3]], seg).rotateX(-s * Math.PI / 2).translate(u, z, -s * (VC + 0.1)), -1, 0);
    add(bs(-AXE, AXE, s, VC - 0.13, VC + 0.085, 0.1, 0.35), CHASSIS, 0.25);
    if (fin) { roule(-AXE, ZC, 0.165, 7, CHASSIS); roule(AXE, ZC, 0.16, 12, JAUNE); for (const u of [-0.42, 0, 0.42]) roule(u, 0.085, 0.07, 7, CHASSIS); }
  }
  add(bx(-0.5, 0.5, -VC + 0.1, VC - 0.1, 0.2, 0.44), CHASSIS, 0.2);
  if (fin) add(new THREE.CylinderGeometry(0.34, 0.36, 0.14, 12, 1, true).translate(0, 0.51, 0), ACIER, 0.4);
  // lame : tôle cintrée, usée au tranchant ; deux bras
  const nl = fin ? 4 : 2, L = Array.from({ length: nl + 1 }, (_, i): V3[] => { const k = i / nl, u = 1.19 + 0.1 * (2 * k - 1) ** 2; return [[u, -0.78, 0.03 + 0.4 * k], [u, 0.78, 0.03 + 0.4 * k]]; });
  const lame = (_i: number, j: number): [number, number] => j === 0 ? [0x77797c, 0.6] : [JAUNE, MAT_J];
  t.nappe(L, false, lame, (p, c) => { if (p[2] < 0.25) for (let a = 0; a < 3; a++) c[a] += (TERRE[a] * 1.5 - c[a]) * 0.3; });
  t.nappe(L, false, () => [JAUNE, MAT_J], (_p, c) => { for (let a = 0; a < 3; a++) c[a] *= 0.7; }, -1);
  for (const s of [-1, 1]) add(bs(0.45, 1.2, s, 0.26, 0.34, 0.14, 0.26), CHASSIS, 0.25);
}

function tourelle(t: Tas, P: MP[], fin: boolean, portee: number, zg: number): void {
  const add = (g: THREE.BufferGeometry, c: number, m = MAT_J) => P.push([g, c, m]);
  // capot et contrepoids : contour au dos presque demi-circulaire
  const W = 0.7, RR = 0.66, R: Rang[] = ([[0.6, 0.04, 0], [0.64, 0, 0], [0.9, 0, 0], [1.16, 0, 0], [1.21, 0.025, 0], [1.225, 0.03, 1]] as number[][])
    .map(([z, d, plat]): Rang => ({ z, w: W - d, f: -0.1 - d, r: -0.98 + d, rf: 0.04, rr: RR - d, ...(plat ? { k: 0 } : {}) }));
  coque(t, R, { g: [], d: fin ? [-0.62, -0.2] : [], n: [], a: [], cf: 1, cr: fin ? 5 : 2 }, (f, s, lo, hi, j) =>
    j === 0 ? [CHASSIS, 0.2] : j === 1 && f !== 'S' && f !== 'N' ? [FONTE, 0.35] : j === 2 && f === 'S' && s < 0 && lo >= -0.63 && hi <= -0.19 ? [RAYE, 0.2] : j >= 4 ? [0x2c2d30, 0.15] : [JAUNE, MAT_J],
  (p, c, m) => { if (m === MAT_J) { const k = 0.9 + 0.16 * alea(Math.round(p[0] * 9), Math.round(p[1] * 9 + p[2] * 5)); for (let a = 0; a < 3; a++) c[a] = (c[a] + (TERRE[a] - c[a]) * Math.max(0, 0.95 - p[2]) * 0.5) * k; } });
  // rayures d'avertissement sur le contrepoids, en biais
  const cw = (deg: number, z: number): V3 => { const a = deg * Math.PI / 180; return [-0.98 + RR - (RR + 0.007) * Math.cos(a), Math.sign(deg) * (W - RR) + (RR + 0.007) * Math.sin(a), z]; };
  for (let k = -3; k < 3; k++) { const a = k * 26 + 5; t.quad(cw(a, 0.67), cw(a + 13, 0.67), cw(a + 23, 0.87), cw(a + 10, 0.87), 0xe3b21a, MAT_J, cw(a, 0.7)); }
  add(bx(-0.3, 0.76, -W, W, 0.56, 0.66), CHASSIS, 0.2);
  add(fin ? biseau(0.78, 0.34, 0.26, 0.05, 0.3, 0.83, 0.56, 0) : bx(-0.09, 0.69, -0.69, -0.43, 0.66, 1), JAUNE);
  if (fin) add(fut([-0.75, -0.3, 1.2], [-0.75, -0.3, 1.5], 0.035, 6, 0x4a4b4e, 0.5), -1);
  // cabine : montants sombres, allèges jaunes, glaces teintées (plus claires vers le haut), toit débordant, pare-brise relevé dessous
  const u0 = -0.1, u1 = 0.74, v0 = 0.04, v1 = 0.7, zs = 1.22, zt = 2.28, zm = (zs + zt) / 2;
  const mur = (a: V3, b: V3, z0: number, z1: number, c: number, m: number, n: V3, k = 1) => t.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], c, m, n, k);
  const glace = (a: V3, b: V3, z0: number, n: V3) => { const z = (z0 + zt) / 2; mur(a, b, z0, z, 0x4a5560, VERRE, n, 1.05); mur(a, b, z, zt, 0x4a5560, VERRE, n, 1.9); };
  mur([u0, v1, 0], [u1, v1, 0], 0.66, zs, JAUNE, MAT_J, [0, 1, 0]); glace([u0, v1, 0], [u1, v1, 0], zs, [0, 1, 0]);
  mur([u0, v0, 0], [u0, v1, 0], 0.66, zs, JAUNE, MAT_J, [-1, 0, 0]); glace([u0, v0, 0], [u0, v1, 0], zs, [-1, 0, 0]);
  mur([u0, v0, 0], [u1, v0, 0], 0.66, 1.0, JAUNE, MAT_J, [0, -1, 0], 0.85); glace([u0, v0, 0], [u1, v0, 0], 1.0, [0, -1, 0]);
  mur([u1, v0, 0], [u1, v1, 0], 0.66, zs, VITRE, VERRE, [1, 0, 0], 0.75);
  t.quad([u0 + 0.06, v0 + 0.04, zt - 0.03], [u1 - 0.1, v0 + 0.04, zt - 0.03], [u1 - 0.1, v1 - 0.04, zt - 0.03], [u0 + 0.06, v1 - 0.04, zt - 0.03], VITRE, VERRE, [0, 0, -1], 0.9);
  add(fin ? biseau(0.98, 0.09, 0.8, 0.035, (u0 + u1) / 2 + 0.03, zt + 0.045, -(v0 + v1) / 2, 0) : bx(u0 - 0.04, u1 + 0.1, v0 - 0.03, v1 + 0.03, zt, zt + 0.09), 0xd8d6cf, 0.3);
  add(bx(0.03, 0.14, 0.16, 0.58, 1.05, 1.62), SOMBRE, 0.1);
  if (fin) {
    for (const u of [u0, u1]) for (const v of [v0, v1]) add(bx(u - 0.03, u + 0.03, v - 0.03, v + 0.03, 0.66, zt), RAYE, 0.3);
    add(bx(0.3, 0.34, v1 - 0.012, v1 + 0.012, 0.66, zt), RAYE, 0.3); add(bx(u0, u1, v1 - 0.014, v1 + 0.014, zs - 0.025, zs + 0.025), RAYE, 0.3);
    add(bx(u0 - 0.014, u0 + 0.014, v0, v1, zs - 0.025, zs + 0.025), RAYE, 0.3); add(bx(0.37, 0.4, v1 + 0.012, v1 + 0.03, zm - 0.3, zm - 0.1), INOX, CHROME);
    // siège, accoudoirs à manettes, leviers d'avancement
    add(bx(0.1, 0.54, 0.14, 0.6, 0.66, 1.07), SOMBRE, 0.1); add(bx(0.05, 0.13, 0.27, 0.47, 1.64, 1.8), SOMBRE, 0.1);
    for (const v of [0.1, 0.6]) { add(bx(0.2, 0.6, v - 0.04, v + 0.04, 1.07, 1.17), 0x2a2b2e, 0.2); add(tige([0.54, v, 1.17], [0.57, v, 1.35], 0.012, 4), SOMBRE, 0.3); add(new THREE.OctahedronGeometry(0.03).translate(0.57, 1.37, -v), 0xb3261e, 0.4); }
    for (const v of [0.3, 0.44]) add(tige([0.66, v, 0.66], [0.7, v, 1.28], 0.012, 4), SOMBRE, 0.3);
    for (const v of [0.14, 0.6]) add(bx(u1 + 0.03, u1 + 0.07, v - 0.06, v + 0.06, zt - 0.02, zt + 0.08), 0xf4f2ea, 0.9);
    add(new THREE.CylinderGeometry(0.045, 0.055, 0.11, 6).translate(u0 + 0.12, zt + 0.145, -(v1 - 0.14)), 0xf08a16, 0.5);
  }
  // flèche coudée et balancier : le godet est posé à `portee` de l'axe, son fond à la hauteur zg
  const D: P2 = [portee, zg + 0.62], dx = D[0] - PIED[0], dz = D[1] - PIED[1], dd = Math.min(Math.hypot(dx, dz), L1 + L2 - 0.05), a = (L1 * L1 - L2 * L2 + dd * dd) / (2 * dd), h = Math.sqrt(L1 * L1 - a * a);
  const B: P2 = [PIED[0] + (a * dx - h * dz) / dd, PIED[1] + (a * dz + h * dx) / dd], K = vers(PIED, B, 0.5, 0.3), C = vers(D, B, 1.24);
  barre(t, PIED, K, VB, 0.16, 0.2, 0.3, JAUNE, MAT_J); barre(t, K, B, VB, 0.16, 0.3, 0.16, JAUNE, MAT_J); barre(t, C, D, VB, 0.13, 0.19, 0.12, JAUNE, MAT_J);
  add(pion(K[0], VB, K[1], 0.16, 0.172, fin ? 10 : 5, JAUNE, MAT_J), -1);
  for (const [p, r] of fin ? [[PIED, 0.11], [B, 0.09], [D, 0.07]] as [P2, number][] : []) add(pion(p[0], VB, p[1], r, 0.2, 8, ACIER, 0.5), -1);
  add(bx(0.46, 0.74, VB - 0.13, VB + 0.13, 0.66, 1.06), JAUNE);
  // vérins : corps sombre, tige chromée
  const verin = (p: P2, q: P2, r: number) => { const m = vers(p, q, 0.56); if (!fin) { add(tige(en(p, VB), en(q, VB), r * 0.8, 3), 0x1d1e21, 0.45); return; } add(fut(en(p, VB), en(m, VB), r, 7, 0x1d1e21, 0.45), -1); add(fut(en(m, VB), en(q, VB), r * 0.5, 6, INOX, CHROME), -1); };
  const G: P2 = [D[0] + 0.2, D[1] + 0.2];
  verin([0.9, 0.74], vers(K, PIED, 0.22, 0.15), 0.055);
  verin(vers(K, PIED, 0.4, -0.19), C, 0.05);
  verin(vers(C, D, 0.16, 0.14), G, 0.045);
  if (fin) {
    add(tige(en(G, VB), [D[0] + 0.22, VB, D[1] - 0.08], 0.022, 4), ACIER, 0.5); add(tige(en(G, VB), en(vers(D, C, 0.2), VB), 0.022, 4), ACIER, 0.5);
    // flexibles hydrauliques le long de la flèche
    for (const dv of [-0.045, 0.045]) { const H = [[0.42, 1.08] as P2, vers(PIED, K, 0.3, 0.14), vers(PIED, K, 1, 0.2), vers(K, B, 0.55, 0.13), vers(K, PIED, 0.4, -0.19)]; for (let k = 0; k < 4; k++) add(tige(en(H[k], VB + dv), en(H[k + 1], VB + dv), 0.013, 3), 0x101113, 0.25); }
  }
  // godet : coque cintrée, joues, dents ; plein de déblais
  const G0: P2[] = fin ? [[0.04, 0.02], [0.17, -0.05], [0.25, -0.17], [0.28, -0.32], [0.24, -0.47], [0.13, -0.58], [-0.04, -0.62], [-0.2, -0.62]] : [[0.04, 0.02], [0.24, -0.14], [0.27, -0.4], [0.13, -0.58], [-0.2, -0.62]];
  const pr = G0.map(([du, dz2]): P2 => [D[0] + du, D[1] + dz2]), ng = pr.length, vg = [VB - HB, VB + HB];
  const sal = (p: V3, c: number[]) => { const k = Math.min(0.7, 0.25 + Math.max(0, D[1] - 0.3 - p[2]) * 1.2); for (let i = 0; i < 3; i++) c[i] += (TERRE[i] * 1.5 - c[i]) * k; };
  t.nappe(pr.map(p => vg.map(v => en(p, v))), false, () => [0x55575b, 0.55], sal);
  t.nappe(pr.map(p => vg.map(v => en(p, v))), false, () => [ACIER, 0.4], sal, -1);
  for (const sv of [-1, 1]) for (let k = 1; k < ng - 1; k++) for (const o of [-1, 1]) t.tri(en(pr[0], vg[(sv + 1) / 2]), en(pr[k], vg[(sv + 1) / 2]), en(pr[k + 1], vg[(sv + 1) / 2]), terreux(ACIER, 0.3), 0.4, [0, sv * o, 0], o > 0 ? 1 : 0.6);
  const lv = pr[ng - 1], md: P2 = [(lv[0] + pr[0][0]) / 2 + 0.03, (lv[1] + pr[0][1]) / 2 + 0.12], brun = couleur(0x5a4a36);
  t.nappe([lv, md, pr[0]].map((p, i) => [VB - HB, VB, VB + HB].map((v, j) => en([p[0], p[1] + (i === 1 && j === 1 ? 0.07 : 0)], v))), false, () => [0, 0], (p, c) => { const k = 0.8 + 0.4 * alea(p[0] * 31, p[1] * 17); for (let i = 0; i < 3; i++) c[i] = brun[i] * k; });
  for (let k = 0; fin && k < 4; k++) { const v = VB - HB + 0.06 + k * (2 * HB - 0.12) / 3, e: V3 = [lv[0] - 0.13, v, lv[1] + 0.005]; for (const o of [-1, 1]) t.tri([lv[0], v - 0.035, lv[1] + 0.012], [lv[0], v + 0.035, lv[1] + 0.012], e, 0x8d8f92, 0.7, [0, 0, o]); }
}

/** Mini-pelle à un niveau de détail : tourelle tournée de `tourne` sur ses chenilles, godet posé à `portee` de l'axe, fond à `zg`. */
export function pelle(fin: boolean, tourne: number, portee: number, zg: number): THREE.BufferGeometry {
  const t = new Tas(), P: MP[] = [], t2 = new Tas(), Q: MP[] = [];
  train(t, P, fin); tourelle(t2, Q, fin, portee, zg);
  P.push([t.geo(), -1, 0], [mparts([...Q, [t2.geo(), -1, 0]]).rotateY(tourne), -1, 0]);
  return mparts(P);
}
