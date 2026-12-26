// Coulisses et relief de la scène du concert (T443) : ce qu'on voit en tournant autour, au lieu d'une affiche plate devant et d'un mur noir
// derrière. Au dos : la doublure claire de la bâche, où l'affiche transparaît, tendue sur un échafaudage d'aluminium avec ses chemins de câbles,
// des armoires électriques sur le plateau, les pieds et les croisillons des praticables, des caisses de tournée rangées dessous. Devant : deux
// rideaux noués, des barres lumineuses, une batterie sur son estrade, deux lignes d'enceintes suspendues. Tout est fusionné avec la scène
// (vcMetal, couleurs de sommets) : aucun appel de dessin, aucune texture, aucun nom ni logo. Rien ne sort de l'emprise du plateau, le seul
// obstacle (STAGE_BOXES) et la boîte qui s'ouvre d'un bloc (decor/devant.ts) ; la toile reste pleine (personnages/caches.ts cache le public derrière).
import * as THREE from 'three';
import { MAT, type MP } from './ornements';
import { TOILE } from './concert-fond';
import { ENCEINTE, PORTIQUE, SPEAKERS, STAGE } from '@shared/concert';
import { groundAt } from '@shared/world';

type T4 = [r: number, g: number, b: number, a: number];
type P3 = [x: number, y: number, z: number];
const _c = new THREE.Color();
const teinte = (hex: number, k = 1, mat: number = MAT.paint): T4 => { _c.setHex(hex); return [_c.r * k, _c.g * k, _c.b * k, mat]; };
const melange = (a: T4, b: T4, t: number): T4 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3]];

/** Faces planes à couleurs de sommets, en coordonnées de la simulation ; la face regarde le côté d'où (a, b, c, d) se lit dans le sens direct. */
class Faces {
  pos: number[] = []; nor: number[] = []; col: number[] = [];
  quad(a: P3, b: P3, c: P3, d: P3, ca: T4, cb = ca, cc = ca, cd = ca): void {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    for (const [p, t] of [[a, ca], [b, cb], [c, cc], [a, ca], [c, cc], [d, cd]] as [P3, T4][]) { this.pos.push(p[0], p[2], -p[1]); this.nor.push(n[0] / l, n[2] / l, -n[1] / l); this.col.push(...t); }
  }
  /** Rectangle vertical x0..x1 × z0..z1 qui regarde le dos de la scène (−y) ou, `devant`, le public (+y) ; `bas`, `haut` : ses teintes. */
  pan(x0: number, x1: number, z0: number, z1: number, y: number, bas: T4, haut = bas, devant = false): void {
    if (devant) this.quad([x1, y, z0], [x0, y, z0], [x0, y, z1], [x1, y, z1], bas, bas, haut, haut);
    else this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], bas, bas, haut, haut);
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 4));
    return g;
  }
}

const ALU = 0xc3c7cb, NOIR = 0x1a1a1c, ACIER = 0x8d9196;
/** Caisses de tournée : [milieu en x, largeur, hauteur, couleur]. */
const DESSOUS: [number, number, number, number][] = [[67.3, 1.15, 0.72, 0x34506c], [69.15, 0.95, 0.88, 0x7a3a30], [70.3, 0.8, 0.6, 0x4b5058], [72.3, 1.25, 0.8, 0x33574b]];
const ARMOIRES: [number, number, number, number][] = [[67.6, 1.0, 1.15, 0x33373d], [68.75, 0.9, 0.8, 0x6e3a30], [72.6, 1.1, 1.0, 0x33496a]];

export function coulisses(P: MP[]): void {
  const S = STAGE, g0 = groundAt(S.x, S.y), top = g0 + S.z, x0 = S.x - S.hw, x1 = S.x + S.hw, y0 = S.y - S.hh, ty = y0 + PORTIQUE.recul;
  const fx = S.x - TOILE.l / 2, dos = new Faces(), face = new Faces();
  const tube = (a: P3, b: P3, r: number, seg: number, hex: number, mat = 0.8) => {
    const A = new THREE.Vector3(a[0], a[2], -a[1]), B = new THREE.Vector3(b[0], b[2], -b[1]), d = B.clone().sub(A), L = d.length();
    P.push([new THREE.CylinderGeometry(r, r, L, seg, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), hex, mat]);
  };
  const boite = (xa: number, xb: number, ya: number, yb: number, za: number, zb: number, hex: number, mat: number = MAT.paint) =>
    P.push([new THREE.BoxGeometry(xb - xa, zb - za, yb - ya).translate((xa + xb) / 2, (za + zb) / 2, -(ya + yb) / 2), hex, mat]);

  // --- Doublure de la bâche, 3 cm derrière son molleton : lés clairs, plus sombres au pied et sous les coutures, l'affiche en transparence ---
  const yd = ty - 0.1, clair = teinte(0xd9d2c4), gris = teinte(0x9d978d), or = teinte(0xe0b27c), prune = teinte(0xa893ae);
  const NC = 9, NR = 5, dl = TOILE.l / NC;
  const ton = (u: number, v: number, bord: boolean): T4 => {
    const d = Math.hypot(u - 5.75, v - 3), t = melange(clair, d < 3 ? or : prune, d < 3 ? 0.55 * (1 - d / 3) : Math.min(0.45, (d - 3) * 0.16));
    return melange(t, gris, Math.max(0, 0.75 - v * 0.75) + (bord ? 0.22 : 0));
  };
  for (let i = 0; i < NC; i++) for (let j = 0; j < NR; j++) {
    const u = i * dl, v = j * TOILE.h / NR, w = (j + 1) * TOILE.h / NR, m = u + dl / 2;
    for (const [a, b, ba, bb] of [[u, m, true, false], [m, u + dl, false, true]] as const)
      dos.quad([fx + a, yd, top + v], [fx + b, yd, top + v], [fx + b, yd, top + w], [fx + a, yd, top + w], ton(a, v, ba), ton(b, v, bb), ton(b, w, bb), ton(a, w, ba));
  }
  // l'obélisque et le disque du soleil vus à travers la toile
  { const y = yd - 0.016, o = teinte(0x8f8798), ux = fx + 2.35; dos.quad([ux - 0.27, y, top + 1.05], [ux + 0.27, y, top + 1.05], [ux + 0.19, y, top + 4.55], [ux - 0.19, y, top + 4.55], o); dos.quad([ux - 0.19, y, top + 4.55], [ux + 0.19, y, top + 4.55], [ux, y, top + 4.89], [ux, y, top + 4.89], o);
    dos.pan(ux - 0.44, ux + 0.44, top + 0.1, top + 1.05, y, melange(o, gris, 0.5), o);
    const s = teinte(0xf0cf9a), R = 32; for (let k = 0; k < R; k += 2) { const p = (i: number): P3 => { const a = i / R * 2 * Math.PI; return [fx + 5.75 + 1.3 * Math.cos(a), y, top + 3 + 1.3 * Math.sin(a)]; }; dos.quad([fx + 5.75, y, top + 3], p(k), p(k + 1), p(k + 2), s); } }
  // ombres des tubes sur la toile (le soleil vient de l'arrière, à gauche) puis l'échafaudage lui-même
  const ye = ty - 0.23, MONTANTS = [x0 + 1.7, x0 + 3.9, x0 + 6.1, x0 + 8.3], LISSES = [top + 1.7, top + 3.45, top + 5.2];
  { const y = yd - 0.032, o = teinte(0x77726c); for (const x of MONTANTS) dos.pan(x + 0.09, x + 0.145, top, top + TOILE.h - 0.1, y, o); for (const z of LISSES) dos.pan(fx, fx + TOILE.l, z - 0.12, z - 0.07, y - 0.014, o); }
  for (const x of MONTANTS) { tube([x, ye, top], [x, ye, top + TOILE.h + 0.1], 0.03, 5, ALU); boite(x - 0.11, x + 0.11, ye - 0.05, ye + 0.09, top, top + 0.02, ACIER, 0.7); }
  for (const z of LISSES) tube([x0 + 0.3, ye + 0.055, z], [x1 - 0.3, ye + 0.055, z], 0.026, 5, ALU);
  for (const [k, z] of [[0, 0], [2, 1], [0, 1]] as const) tube([MONTANTS[k], ye + 0.03, LISSES[z]], [MONTANTS[k + 1], ye + 0.03, LISSES[z] + 1.75], 0.02, 4, ALU);
  for (const x of MONTANTS) for (const z of LISSES) dos.pan(x - 0.05, x + 0.05, z - 0.06, z + 0.06, ye - 0.032, teinte(0x54585c));
  // chemins de câbles : quatre travées qui pendent sous la lisse du milieu, puis une descente jusqu'aux armoires
  const cable = (pts: P3[], r: number) => { for (let k = 0; k + 1 < pts.length; k++) tube(pts[k], pts[k + 1], r, 3, 0x17171a, 0.1); };
  const X = [x0 + 0.45, ...MONTANTS, x1 - 0.45], zc = LISSES[1] - 0.05;
  for (let k = 0; k < X.length - 1; k++) { const L = X[k + 1] - X[k]; for (const [r, f] of [[0.026, 0.2], [0.016, 0.36]]) cable([0, 0.25, 0.5, 0.75, 1].map(u => [X[k] + u * L, ye - 0.01, zc - 4 * f * u * (1 - u)] as P3), r); }
  cable([[x0 + 1.76, ye - 0.03, zc], [x0 + 1.8, ye - 0.03, top + 1.9], [67.7, ye - 0.02, top + 1.1]], 0.026); cable([[x0 + 6.16, ye - 0.03, zc], [x0 + 6.2, ye - 0.03, top + 1.7], [72.5, ye - 0.02, top + 0.95]], 0.026);
  // deux réglettes de travail le long des montants : la nuit, le dos de la scène est éclairé par elles
  for (const x of [MONTANTS[0], MONTANTS[3]]) { boite(x - 0.05, x + 0.05, ye - 0.05, ye - 0.03, top + 2.0, top + 3.2, NOIR); dos.pan(x - 0.032, x + 0.032, top + 2.04, top + 3.16, ye - 0.064, teinte(0xffe2b0, 1, MAT.ecran)); }

  // --- Caisse de tournée vue de dos : panneau, cornières d'aluminium, fermoirs, roulettes ; le dessus et les côtés viennent de la boîte ---
  const caisse = (xm: number, l: number, h: number, hex: number, ya: number, yb: number, z: number, voyants: boolean) => {
    const a = xm - l / 2, b = xm + l / 2, y = ya - 0.004, c = teinte(ALU, 0.95, 0.6), e = 0.035;
    boite(a, b, ya, yb, z, z + h, hex);
    for (const [p, q, r, s] of [[a, b, z, z + e], [a, b, z + h - e, z + h], [a, a + e, z + e, z + h - e], [b - e, b, z + e, z + h - e]]) dos.pan(p, q, r, s, y - 0.012, c);
    dos.pan(a + e, b - e, z + h * 0.62, z + h * 0.62 + 0.02, y - 0.012, c);
    for (const u of [0.25, 0.75]) dos.pan(a + l * u - 0.05, a + l * u + 0.05, z + h * 0.56, z + h * 0.7, y - 0.026, teinte(0x5c6066, 1, 0.6));
    if (voyants) for (let k = 0; k < 4; k++) dos.pan(a + 0.12 + k * 0.09, a + 0.16 + k * 0.09, z + h * 0.82, z + h * 0.82 + 0.035, y - 0.026, teinte([0x59ff8a, 0x59ff8a, 0xffb84a, 0x59ff8a][k], 1, MAT.ecran));
  };
  for (const [x, l, h, c] of ARMOIRES) caisse(x, l, h, c, y0 + 0.03, ty - 0.17, top + 0.03, true);
  for (const [x, l, h, c] of DESSOUS) caisse(x, l, h, c, y0 + 0.16, y0 + 0.72, g0 + 0.06, false);

  // --- Dessous du plateau : rive d'aluminium, pieds et croisillons devant un fond sombre ---
  dos.pan(x0, x1, top - 0.2, top - 0.02, y0 - 0.012, teinte(0x9aa0a5, 0.9, 0.6)); dos.pan(x0, x1, top - 0.125, top - 0.105, y0 - 0.026, teinte(0x3c4044));
  for (let k = 0; k <= 5; k++) { const x = x0 + 0.06 + k * (2 * S.hw - 0.12) / 5; tube([x, y0 + 0.06, g0], [x, y0 + 0.06, top - 0.06], 0.032, 5, ALU); boite(x - 0.09, x + 0.09, y0 + 0.0, y0 + 0.15, g0, g0 + 0.025, ACIER, 0.7);
    if (k < 4 && k % 2 === 0) { const w = x + (2 * S.hw - 0.12) / 5; tube([x, y0 + 0.06, g0 + 0.15], [w, y0 + 0.06, top - 0.25], 0.018, 4, ALU); tube([w, y0 + 0.08, g0 + 0.15], [x, y0 + 0.08, top - 0.25], 0.018, 4, ALU); } }
  // jupe des côtés : plis du molleton (bandes claires et sombres), au lieu d'un aplat noir
  for (const s of [-1, 1]) for (let k = 0; k < 12; k++) { const L = 2 * S.hh / 12, a = y0 + k * L, b = a + L, x = s < 0 ? x0 - 0.014 : x1 + 0.014, c = teinte(0x4a4654, 1, 0), d = teinte(0x24222c, 1, 0);
    if (s < 0) dos.quad([x, b, g0], [x, a, g0], [x, a, top - 0.07], [x, b, top - 0.07], d, c, c, d); else dos.quad([x, a, g0], [x, b, g0], [x, b, top - 0.07], [x, a, top - 0.07], c, d, d, c); }

  // --- Dos des enceintes : plaque, poignées, connecteurs ---
  for (const [sx, sy, hw, hh] of SPEAKERS) for (let k = 0; k < 2; k++) { const z = groundAt(sx, sy) + k * ENCEINTE.pas, y = sy - hh - 0.014;
    dos.pan(sx - hw + 0.06, sx + hw - 0.06, z + 0.08, z + ENCEINTE.caisson - 0.08, y, teinte(0x3a3d42), teinte(0x4a4e54)); dos.pan(sx - 0.17, sx + 0.17, z + 0.3, z + 0.52, y - 0.014, teinte(0x8c9096, 1, 0.6));
    for (const u of [-0.27, 0.27]) dos.pan(sx + u - 0.03, sx + u + 0.03, z + 0.62, z + 0.86, y - 0.014, teinte(0x101012)); }

  // --- Devant : rideaux noués de part et d'autre de l'affiche, 25 cm devant elle ---
  for (const s of [-1, 1]) {
    const N = 8, bord = s < 0 ? x0 + 0.42 : x1 - 0.42, H = PORTIQUE.h - 0.42, rangs = [[0, 0.5], [0.3, 0.34], [0.36, 0.3], [0.62, 0.62], [1, 0.95]];
    const pt = (r: number, i: number): P3 => { const [v, l] = rangs[r]; return [bord - s * (i / N) * l, ty + 0.27 + (i % 2 ? 0.07 : 0), top + v * H]; };
    const c = (r: number, i: number) => teinte(0x8f2f52, (i % 2 ? 1.35 : 0.55) * (r === 2 ? 0.7 : 0.75 + 0.25 * rangs[r][0]), 0);
    for (let r = 0; r < rangs.length - 1; r++) for (let i = 0; i < N; i++) { const [a, b] = s < 0 ? [i + 1, i] : [i, i + 1];
      face.quad(pt(r, a), pt(r, b), pt(r + 1, b), pt(r + 1, a), c(r, a), c(r, b), c(r + 1, b), c(r + 1, a)); }
    face.pan(Math.min(bord, bord - s * 0.33), Math.max(bord, bord - s * 0.33), top + 0.3 * H, top + 0.34 * H, ty + 0.36, teinte(0xd8a548, 1, 0.6), undefined, true);
    // ligne d'enceintes suspendue à une potence, en courbe vers le public
    const xl = s < 0 ? x0 + 0.3 : x1 - 0.3, yl = ty + 1.5, zl = top + PORTIQUE.h - 0.3;
    for (const d of [-0.12, 0.12]) tube([xl + d, ty, zl + 0.15], [xl + d, yl + 0.25, zl + 0.15], 0.024, 4, ALU);
    tube([xl, ty, zl - 1.1], [xl, yl, zl + 0.13], 0.02, 4, ALU);
    let a = 0, y = yl, z = zl - 0.12; for (let k = 0; k < 5; k++) { const hh = 0.16; z -= hh * Math.cos(a); y -= hh * Math.sin(a);
      const g = new THREE.BoxGeometry(0.56, 0.3, 0.36), f = new THREE.PlaneGeometry(0.5, 0.25).rotateY(Math.PI).translate(0, 0, -0.194);
      for (const [q, hex, m] of [[g, 0x232428, 0.25], [f, 0x5a5d63, 0.35]] as const) P.push([q.rotateX(-a).translate(xl, z, -y), hex, m]);
      z -= hh * Math.cos(a); y -= hh * Math.sin(a); a += 0.11; }
  }
  // barres lumineuses debout au fond du plateau, de hauteurs différentes : la profondeur entre la chanteuse et l'affiche
  for (const [x, h, hex] of [[x0 + 1.25, 2.3, 0xff9a4a], [x0 + 1.75, 1.6, 0xff5fb0], [x1 - 1.75, 1.6, 0x7ac4ff], [x1 - 1.25, 2.3, 0xff9a4a]] as const) {
    boite(x - 0.09, x + 0.09, y0 + 0.86, y0 + 0.95, top, top + h, NOIR, 0.3); boite(x - 0.2, x + 0.2, y0 + 0.75, y0 + 1.05, top, top + 0.03, NOIR, 0.3);
    face.pan(x - 0.05, x + 0.05, top + 0.08, top + h - 0.05, y0 + 0.966, teinte(hex, 0.9, MAT.ecran), teinte(hex, 1, MAT.ecran), true); }
  // batterie sur son estrade, côté est
  { const bx = 72.7, by = y0 + 1.15, z = top + 0.28, FUT = 0x1f8a8c, PEAU = 0xefe8d8, LAITON = 0xd9b24e;
    boite(bx - 0.95, bx + 0.95, by - 0.7, by + 0.62, top, z, 0x2a2b30, 0.2); face.pan(bx - 0.95, bx + 0.95, z - 0.05, z - 0.01, by + 0.636, teinte(0xffc27a, 1, MAT.ecran), undefined, true);
    const fut = (x: number, y: number, h: number, r: number, l: number, inc: number, seg: number) => { const m = new THREE.Matrix4().makeRotationX(inc).setPosition(x, h, -y);
      P.push([new THREE.CylinderGeometry(r, r, l, seg, 1, true).applyMatrix4(m), FUT, 0.45], [new THREE.CircleGeometry(r * 0.98, seg).rotateX(-Math.PI / 2).translate(0, l / 2, 0).applyMatrix4(m), PEAU, 0.05]); };
    fut(bx, by + 0.3, z + 0.34, 0.33, 0.42, -Math.PI / 2, 12); fut(bx - 0.26, by + 0.18, z + 0.82, 0.17, 0.22, -0.5, 9); fut(bx + 0.26, by + 0.18, z + 0.82, 0.17, 0.22, -0.5, 9); fut(bx + 0.62, by - 0.05, z + 0.3, 0.24, 0.5, 0, 9); fut(bx - 0.6, by - 0.05, z + 0.55, 0.19, 0.16, 0, 9);
    for (const [x, y, h] of [[bx - 0.72, by + 0.24, 1.18], [bx + 0.74, by + 0.2, 1.26]]) { tube([x, y, z], [x, y, z + h], 0.012, 4, ALU); P.push([new THREE.ConeGeometry(0.27, 0.05, 10, 1).rotateX(-0.22).translate(x, z + h, -y), LAITON, 0.8]); } }
  P.push([dos.geo(), -1, 0], [face.geo(), -1, 0]);
}
