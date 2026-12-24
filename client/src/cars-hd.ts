// Voiture détaillée (T47) : ce que les deux voitures les plus proches de la caméra (dont celle qu'on conduit) ont en plus du
// niveau proche ordinaire. Tout est généré par code, dessins originaux, aucun logo ni nom.
//  - garnitures détaillées (`detailsHD`) : joints de capot, de hayon, de boucliers et trappe, poignées en relief, entourage de
//    vitres chromé, essuie-glaces, barres de toit ou antenne, inserts chromés et alu brossé des boucliers, catadioptres, intérieur
//    des phares, et l'habitacle : sièges galbés à appuie-tête, planche de bord à casquette, volant à branches, console, contre-portes ;
//  - roues détaillées (`wheelHD`) : pneu à flanc et bande de roulement rainurée, jante creuse à rayons, disque et étrier de frein ;
//  - ajouts communs aux voitures proches (`feuxProches`) : troisième feu stop, glaces des optiques, écrans de bord.
// Astuces de coût : pas de texture ni de carte de normales (la matière est un attribut de sommet lu par un seul matériau, voir
// `parSommet` dans cars.ts), faces cachées non construites, tout fusionné en deux maillages instanciés (garnitures, roues).
import * as THREE from 'three';
import { Buf, decal, hit, side, front, back, cylF, cylR, K_, beltAt, roofAt, curve, lerp, clamp01, BLACK, GLASS, TAIL, JANTE, DISQUE, RESTE } from './cars';
import type { Body, Out, Ray, Spec, V3 } from './cars';

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const at = (o: V3, U: V3, V: V3, u: number, v: number): V3 => [o[0] + U[0] * u + V[0] * v, o[1] + U[1] * u + V[1] * v, o[2] + U[2] * u + V[2] * v];
// anneaux : rectangle à coins coupés (8 points ; la bande 2 est la face +V, la bande 6 la face −V), rectangle, cercle
export const ring8 = (o: V3, U: V3, V: V3, a: number, b: number, c: number): V3[] =>
  [[a, -(b - c)], [a, b - c], [a - c, b], [-(a - c), b], [-a, b - c], [-a, -(b - c)], [-(a - c), -b], [a - c, -b]].map(([u, v]) => at(o, U, V, u, v));
export const ring4 = (o: V3, U: V3, V: V3, a: number, b: number): V3[] => [[a, -b], [a, b], [-a, b], [-a, -b]].map(([u, v]) => at(o, U, V, u, v));
const ringC = (o: V3, U: V3, V: V3, r: number, n: number): V3[] => Array.from({ length: n }, (_, k) => at(o, U, V, r * Math.cos(k / n * Math.PI * 2), r * Math.sin(k / n * Math.PI * 2)));
const X: V3 = [1, 0, 0], Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1];

interface SkinOpt { open?: boolean; cap0?: boolean; cap1?: boolean; mirror?: boolean; out?: V3 }
type Col = number | ((i: number, j: number) => number);   // par bande (i : entre anneaux, j : autour ; j = −1 : bouchon) ; négatif : face non construite
// Peau tendue sur une suite d'anneaux : normales lisses par différences finies, tournées vers l'extérieur de l'anneau (ou vers `out`).
export function skin(buf: Buf, R: V3[][], col: Col, o: SkinOpt = {}) {
  const n = R.length, m = R[0].length, closed = !o.open, cf = typeof col === 'number' ? () => col : col;
  const ctr = R.map(r => r.reduce((c, p) => add(c, p, 1 / m), [0, 0, 0] as V3));
  const N = R.map((r, i) => r.map((p, j) => {
    const a = R[Math.max(0, i - 1)][j], b = R[Math.min(n - 1, i + 1)][j], c = r[closed ? (j + m - 1) % m : Math.max(0, j - 1)], d = r[closed ? (j + 1) % m : Math.min(m - 1, j + 1)];
    const nn = unit(cross(sub(b, a), sub(d, c))); return dot(nn, o.out ?? sub(p, ctr[i])) < 0 ? [-nn[0], -nn[1], -nn[2]] as V3 : nn;
  }));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < (closed ? m : m - 1); j++) {
    const k = (j + 1) % m, cc = cf(i, j); if (cc < 0) continue;
    buf.quad(R[i][j], R[i + 1][j], R[i + 1][k], R[i][k], N[i][j], N[i + 1][j], N[i + 1][k], N[i][k], cc, !!o.mirror);
  }
  for (const [k, q, on] of [[0, 1, o.cap0], [n - 1, n - 2, o.cap1]] as const) if (on) {
    const nn = unit(sub(ctr[k], ctr[q])), cc = cf(Math.min(k, n - 2), -1); if (cc < 0) continue;
    for (let j = 0; j < m; j++) buf.tri(ctr[k], R[k][j], R[k][(j + 1) % m], nn, nn, nn, cc, !!o.mirror);
  }
}
// barre droite de section rectangulaire entre deux points (hw : demi-largeur, hh : demi-épaisseur vers `up`)
export function barre(buf: Buf, a: V3, b: V3, hw: number, hh: number, col: number, up: V3 = Y, mirror = false, caps = true) {
  const d = unit(sub(b, a)), U = unit(cross(d, up)), V = cross(U, d);
  skin(buf, [ring4(a, U, V, hw, hh), ring4(b, U, V, hw, hh)], col, { cap0: caps, cap1: caps, mirror });
}
// Bandes de révolution autour de l'axe z. prof : [rayon, z, couleur de la bande qui part de ce point (négatif : pas de bande)].
// Normales lisses du profil, tournées vers `vers(r, z)`. alt : couleur par bande et par secteur (pavés de la bande de roulement).
export function tour(buf: Buf, prof: [number, number, number][], seg: number, vers: (r: number, z: number) => [number, number], alt?: (k: number, i: number, col: number) => number) {
  const n = prof.length, N = prof.map((p, k) => {
    const a = prof[Math.max(0, k - 1)], b = prof[Math.min(n - 1, k + 1)], v = vers(p[0], p[1]); let nr = b[1] - a[1], nz = -(b[0] - a[0]);
    if (nr * v[0] + nz * v[1] < 0) { nr = -nr; nz = -nz; } const l = Math.hypot(nr, nz) || 1; return [nr / l, nz / l];
  });
  for (let k = 0; k < n - 1; k++) { if (prof[k][2] < 0) continue; for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    const P = (q: number, a: number): V3 => [prof[q][0] * Math.cos(a), prof[q][0] * Math.sin(a), prof[q][1]], NN = (q: number, a: number): V3 => [N[q][0] * Math.cos(a), N[q][0] * Math.sin(a), N[q][1]];
    buf.quad(P(k, a0), P(k, a1), P(k + 1, a1), P(k + 1, a0), NN(k, a0), NN(k, a1), NN(k + 1, a1), NN(k + 1, a0), alt ? alt(k, i, prof[k][2]) : prof[k][2], false);
  } }
}
// lentille bombée posée sur une surface (point q, normale n), avec sa bague
function lentille(buf: Buf, q: V3, n: V3, r: number, col: number, bague: number, mirror: boolean) {
  const U = unit(cross(n, Math.abs(n[1]) < 0.9 ? Y : X)), V = cross(n, U);
  buf.mat(0.2, 1); skin(buf, [ringC(add(q, n, 0.003), U, V, r * 1.32, 8), ringC(add(q, n, 0.009), U, V, r, 8)], bague, { mirror });
  buf.mat(0.05, 0.85); skin(buf, [0, 0.6, 1.15].map(t => ringC(add(q, n, 0.006 + r * 0.6 * Math.sin(t)), U, V, r * Math.cos(t), 8)), col, { cap1: true, mirror });
}

// surface du pavillon (mêmes formules que `greenhouse`) : flanc (u : 0 ceinture → 0,9 arête de toit) et dessus (pare-brise, toit, lunette)
export function pavillon(B: Body) {
  const s = B.s, roof = curve(s.roof);
  const base = (x: number) => { const [yb, wb] = beltAt(B, x), H = roofAt(roof, x), r = clamp01(H / s.roofH), wt = lerp(wb, s.roofW, r); return { yb, wb, H, r, wt, wEdge: wt - Math.min(0.07, 0.25 * H) }; };
  const cote = (x: number, u: number, off = 0): V3 => { const g = base(x); return [x, g.yb + g.H * u, lerp(g.wb, g.wt, u) + 0.02 * Math.sin(Math.PI * u) * g.r - 0.004 + off]; };
  const dessus = (x: number, z: number, off = 0): V3 => { const g = base(x), q = 1 - Math.min(1, Math.abs(z) / Math.max(1e-3, g.wEdge)); return [x, g.yb + g.H * 0.97 + (g.H * 0.03 + 0.025 * g.r) * Math.sin(q * Math.PI / 2) + off, z]; };
  return { base, cote, dessus };
}

export const C_CHROME = 0xdde1e6, C_ALU = 0xaeb3ba;
const SEAM = 0x0a0a0b;

// ---------- Ajouts communs à toutes les voitures proches (feux, glaces d'optiques, écrans) ----------

export function feuxProches(B: Body, o: Out, model: number) {
  const s = B.s, L = o.lamps, G = pavillon(B), suv = model === 0, up: V3 = [0, 1, 0];
  // troisième feu stop, en haut de la lunette (s'allume au freinage comme les autres feux rouges)
  const x3 = s.rTop - (suv ? 0.05 : 0.118), q = (x: number, z: number) => G.dessus(x, z, 0.005);
  L.quad(q(x3, -0.13), q(x3, 0.13), q(x3 - 0.022, 0.13), q(x3 - 0.022, -0.13), up, up, up, up, TAIL, false);
  // glaces des optiques : un vitrage clair devant les feux (reflet du ciel par-dessus le boîtier)
  if (suv) {
    decal(B, o.glass, GLASS, cylF(1.95), 0.8, 1.47, u => 0.8 + (u - 0.8) * 0.07, u => 0.858 + (u - 0.8) * 0.06, 6, 1, true, 0.013, 0.2);
    decal(B, o.glass, GLASS, cylR(-1.6), 0.5, 1.22, u => 1.0 - (u - 0.5) * 0.03, u => 1.085 - (u - 0.5) * 0.06, 6, 1, true, 0.013, 0.16);
    decal(B, L, 0xb9c4d6, cylF(1.95), 0.95, 0.985, K_(0.455), K_(0.53), 1, 1, true, 0.009);   // lames de feux de jour dans les écopes
  } else {
    decal(B, o.glass, GLASS, cylF(1.7), 0.72, 1.66, u => 0.6 + (u - 0.72) * 0.13, u => 0.755 + (u - 0.72) * 0.09, 8, 2, true, 0.013, 0.2);
    decal(B, L, 0xc88a2a, cylR(-1.5), 0.86, 1.08, u => 0.76 - (u - 0.6) * 0.06, u => 0.79 - (u - 0.6) * 0.06, 2, 1, true, 0.009);   // clignotant arrière (teinte hors du masque des feux stop)
    decal(B, o.glass, GLASS, cylR(-1.5), 0.6, 1.12, u => 0.74 - (u - 0.6) * 0.04, u => 0.985 - (u - 0.6) * 0.1, 4, 2, true, 0.013, 0.16);
  }
  // écrans de bord (éclairés) : combiné d'instruments devant le conducteur, écran central
  const sz = suv ? 0.38 : 0.35, dx = s.gF - 0.32, dTop = B.sec(s.gF).top - 0.02;
  const ecran = (w: number, h: number) => new THREE.PlaneGeometry(w, h).rotateY(-Math.PI / 2);
  L.geo(ecran(0.22, 0.05).translate(dx - 0.2165, dTop + 0.022, -sz), suv ? 0x1d3f5e : 0x62788c);
  if (suv) L.geo(ecran(0.296, 0.176).translate(-0.0115, 0, 0).rotateZ(-0.3).translate(dx - 0.2, dTop + 0.06, 0), 0x1b3a57);
  else L.geo(ecran(0.12, 0.035).translate(dx - 0.2065, dTop - 0.125, 0), 0x2a5a4a);
}

// ---------- Garnitures communes aux deux niveaux proches (T112, B133) ----------

/** T185 (B412) : barres de toit du SUV au niveau intermédiaire, où elles manquaient (un trait clair sur le toit qui apparaissait à
 *  32 m). Même tracé que les barres proches, deux tronçons, le dessus et le flanc extérieur seulement : 16 triangles par voiture. */
export const BARRE_LOIN = 0xb4b8be;
export function barresLoin(B: Body, T: Buf) {
  const G = pavillon(B), P = [[-0.06, 0.04], [-0.66, 0.046], [-1.24, 0.04]].map(([x, lift]) => add(G.dessus(x, G.base(x).wEdge - 0.012), Y, lift)), hw = 0.016, hh = 0.011;
  for (let k = 0; k < P.length - 1; k++) { const a = P[k], b = P[k + 1];
    T.quad([a[0], a[1] + hh, a[2] - hw], [b[0], b[1] + hh, b[2] - hw], [b[0], b[1] + hh, b[2] + hw], [a[0], a[1] + hh, a[2] + hw], Y, Y, Y, Y, BARRE_LOIN, true);
    T.quad([a[0], a[1] - hh, a[2] + hw], [a[0], a[1] + hh, a[2] + hw], [b[0], b[1] + hh, b[2] + hw], [b[0], b[1] - hh, b[2] + hw], Z, Z, Z, Z, BARRE_LOIN, true); }
}
// Entourage de vitres chromé, barres de toit, antenne, sabots, joncs et catadioptres des boucliers : ce qui brille ou dépasse de
// la silhouette apparaissait d'un coup à la bascule du modèle détaillé (16 m). Ces pièces sont construites une seule fois, dans
// le tampon commun aux deux niveaux proches (mêmes sommets, même matière par sommet) : rien d'elles ne change à la bascule.
export function garnituresCommunes(B: Body, T: Buf, model: number) {
  const s = B.s, G = pavillon(B), suv = model === 0;
  const chrome = () => T.mat(0.07, 1), alu = () => T.mat(0.3, 1), laque = () => T.mat(0.12, 0);
  // --- entourage de vitres chromé : jonc de ceinture, jonc haut, fermeture arrière ---
  chrome();
  const nd = 12, xd = (k: number) => lerp(s.sail, s.rearPaint, k / nd), hors: V3 = [0, 0.3, 1];
  skin(T, Array.from({ length: nd + 1 }, (_, k) => [G.cote(xd(k), 0.012, 0.007), G.cote(xd(k), 0.052, 0.007)]), C_CHROME, { open: true, mirror: true, out: hors });
  skin(T, Array.from({ length: nd + 1 }, (_, k) => [G.cote(xd(k), 0.848, 0.007), G.cote(xd(k), 0.892, 0.007)]), C_CHROME, { open: true, mirror: true, out: hors });
  skin(T, [s.rearPaint + 0.018, s.rearPaint].map(x => [0.052, 0.25, 0.45, 0.65, 0.848].map(u => G.cote(x, u, 0.007))), C_CHROME, { open: true, mirror: true, out: hors });

  // --- toit : barres en alu brossé et aileron d'antenne (SUV), antenne fouet (citadine) ---
  if (suv) {
    alu();
    const rail = ([x, lift, k]: number[]) => { const z = G.base(x).wEdge - 0.012; return ring4(add(G.dessus(x, z), Y, lift), Z, Y, 0.016 * k, 0.011 * k); };
    skin(T, [[0.02, 0.004, 0.5], [-0.06, 0.04, 1], [-0.66, 0.046, 1], [-1.24, 0.04, 1], [-1.32, 0.004, 0.5]].map(rail), C_ALU, { cap0: true, cap1: true, mirror: true });
    laque();
    const fin = ([x, h, w]: number[]) => ring4(add(G.dessus(x, 0), Y, h / 2), Z, Y, w, h / 2);
    skin(T, [[s.rTop + 0.03, 0.006, 0.012], [s.rTop - 0.06, 0.052, 0.008], [s.rTop - 0.12, 0.046, 0.004]].map(fin), 0x0c0c0d, { cap0: true, cap1: true });
  } else {
    laque(); const pa = G.dessus(s.rTop + 0.12, 0); barre(T, pa, add(pa, [-0.16, 0.22, 0]), 0.004, 0.004, BLACK, Z);
  }

  // --- boucliers : sabots en alu brossé, joncs chromés, catadioptres ---
  if (suv) {
    alu(); decal(B, T, C_ALU, front(2.0), -0.46, 0.46, K_(0.345), K_(0.395), 8, 1, false, 0.007);
    decal(B, T, C_ALU, back(-2.0), -0.44, 0.44, K_(0.4), K_(0.45), 8, 1, false, 0.007);
    chrome(); for (const y of [0.452, 0.487]) decal(B, T, C_CHROME, front(2.0), -0.56, 0.56, K_(y), K_(y + 0.011), 8, 1, false, 0.0085);
    decal(B, T, C_CHROME, back(-2.0), -0.3, 0.3, K_(0.872), K_(0.886), 4, 1, false, 0.008);
    T.mat(0.25, 0.2); decal(B, T, 0x8a1010, back(-2.0), 0.5, 0.66, K_(0.485), K_(0.525), 2, 1, true, 0.007);
    decal(B, T, C_CHROME, cylR(-1.6), 0.5, 1.22, u => 0.99 - (u - 0.5) * 0.03, u => 0.999 - (u - 0.5) * 0.03, 6, 1, true, 0.007);   // jonc sous les feux arrière
    // modules de phare sous le trait de feu de jour (le fond clair de l'optique se voyait apparaître à la bascule)
    chrome(); for (const u of [0.93, 1.06, 1.19]) decal(B, T, 0xcfd4da, cylF(1.95), u, u + 0.07, v => 0.806 + (v - 0.8) * 0.07, v => 0.83 + (v - 0.8) * 0.064, 1, 1, true, 0.0075);
  } else {
    chrome(); for (const y of [0.362, 0.402, 0.442]) decal(B, T, C_CHROME, front(1.75), -0.46, 0.46, K_(y), K_(y + 0.009), 8, 1, false, 0.0085);
    decal(B, T, C_CHROME, front(1.75), -0.28, 0.28, K_(0.598), K_(0.612), 6, 1, false, 0.0085);
    decal(B, T, C_CHROME, back(-1.85), -0.27, 0.27, K_(0.712), K_(0.724), 4, 1, false, 0.008);
    T.mat(0.25, 0.2); decal(B, T, 0x8a1010, back(-1.85), 0.42, 0.58, K_(0.385), K_(0.42), 2, 1, true, 0.007);
    chrome(); decal(B, T, C_CHROME, cylR(-1.5), 0.62, 1.1, u => 0.853 - (u - 0.6) * 0.07, u => 0.861 - (u - 0.6) * 0.07, 4, 1, true, 0.0095);   // barrette en travers des feux arrière
    // bol réflecteur des grands phares
    T.mat(0.18, 1); decal(B, T, 0x7f858c, cylF(1.7), 0.8, 1.58, u => 0.625 + (u - 0.72) * 0.125, u => 0.735 + (u - 0.72) * 0.092, 8, 2, true, 0.0075);
  }
  T.mat(0.62, 0.1);
}

// ---------- Garnitures détaillées ----------

export function detailsHD(B: Body, T: Buf, model: number) {
  const s = B.s, G = pavillon(B), suv = model === 0, ra = s.wr + 0.075;
  const plast = () => T.mat(0.62, 0.1), chrome = () => T.mat(0.07, 1), alu = () => T.mat(0.3, 1), laque = () => T.mat(0.12, 0);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const belt = (x: number) => B.sec(x).yc + (B.sec(x).top - B.sec(x).yc) * 0.62;
  const doors = suv ? [s.sail + 0.02, -0.045, -1.03] : [s.sail + 0.02, -0.215, -0.955];
  const topX: Ray = (u, v) => [[u, B.sec(u).yc, v], [0, 1, 0]], topZ: Ray = (u, v) => [[v, B.sec(v).yc, u], [0, 1, 0]];

  // --- joints de carrosserie : capot, boucliers, hayon, trappe ---
  plast();
  const xb = s.xF - (suv ? 0.34 : 0.42), zb = (x: number) => B.sec(x).hw * 0.8;
  decal(B, T, SEAM, topX, xb, s.gF + 0.04, u => zb(u) - 0.004, u => zb(u) + 0.004, 8, 1, true, 0.0015);
  decal(B, T, SEAM, topZ, -zb(xb), zb(xb), K_(xb - 0.004), K_(xb + 0.004), 10, 1, false, 0.0015);
  const xf = s.axF + ra + 0.09, xr = s.axR - ra - 0.09;
  decal(B, T, SEAM, side, xf - 0.004, xf + 0.004, u => B.sec(u).bot + 0.05, K_(suv ? 0.78 : 0.6), 1, 5, true, 0.0015);
  decal(B, T, SEAM, side, xr - 0.004, xr + 0.004, u => B.sec(u).bot + 0.05, K_(suv ? 0.98 : 0.72), 1, 5, true, 0.0015);
  const bx = suv ? -2.0 : -1.85, zh = suv ? 0.6 : 0.52, hy0 = suv ? 0.62 : 0.5, hy1 = suv ? 1.2 : 1.0;
  decal(B, T, SEAM, back(bx), zh - 0.004, zh + 0.004, K_(hy0), K_(hy1), 1, 6, true, 0.0015);
  decal(B, T, SEAM, back(bx), -zh, zh, K_(hy0 - 0.004), K_(hy0 + 0.004), 8, 1, false, 0.0015);
  const [tx0, tx1, ty0, ty1] = suv ? [-1.72, -1.55, 0.93, 1.08] : [-1.62, -1.47, 0.72, 0.85];   // trappe (recharge ou carburant), côté droit
  for (const x of [tx0, tx1]) decal(B, T, SEAM, side, x - 0.003, x + 0.003, K_(ty0), K_(ty1), 1, 3, false, 0.0015);
  for (const y of [ty0, ty1]) decal(B, T, SEAM, side, tx0, tx1, K_(y - 0.003), K_(y + 0.003), 3, 1, false, 0.0015);

  // --- poignées en relief dans leur creux ---
  for (const hx of [doors[1] - 0.22, doors[2] - 0.2]) {
    plast(); decal(B, T, 0x0b0b0c, side, hx - 0.08, hx + 0.08, u => belt(u) - 0.095, u => belt(u) - 0.045, 2, 1, true, 0.002);
    const R: V3[][] = [];
    for (const [dx, d] of [[-0.072, 0.003], [-0.05, 0.02], [0.05, 0.02], [0.072, 0.003]]) { const h = hit(B, side, hx + dx, belt(hx + dx) - 0.068); if (h) R.push(ring4(add(h[0], h[1], d), Y, h[1], 0.011, 0.006)); }
    if (R.length === 4) { if (suv) alu(); else chrome(); skin(T, R, suv ? C_ALU : C_CHROME, { cap0: true, cap1: true, mirror: true }); }
  }

  // --- rétroviseurs : pied laqué, glace miroir ---
  const mx = s.sail - 0.06, my = beltAt(B, mx)[0] + 0.03, mz = beltAt(B, mx)[1] + 0.12;
  T.piece = 1; T.mat(0.03, 1); T.geo(new THREE.CircleGeometry(0.085, 12).scale(1, 0.56, 1).rotateY(-Math.PI / 2).translate(mx - 0.08, my + 0.04, mz + 0.005), 0x77818c, true); T.piece = 0;

  // --- essuie-glaces : bras et balai posés sur le pare-brise et la lunette ---
  for (const zp of [-0.5, 0.02]) {
    const a = G.dessus(s.gF - 0.06, zp + 0.04, 0.014), b = G.dessus(s.gF - 0.17, zp + 0.6, 0.014), piv = G.dessus(s.gF - 0.035, zp, 0.012), mid = add(lerp3(a, b, 0.5), Y, 0.01);
    T.mat(0.9, 0); barre(T, a, b, 0.009, 0.007, 0x0c0c0d); laque(); barre(T, piv, mid, 0.007, 0.005, 0x17181a);
  }
  const xw = suv ? -1.9 : -1.68, wa = G.dessus(xw, -0.02, 0.014), wb = G.dessus(xw + 0.05, 0.34, 0.014);
  T.mat(0.9, 0); barre(T, wa, wb, 0.008, 0.006, 0x0c0c0d); laque(); barre(T, G.dessus(xw - 0.03, 0, 0.012), add(lerp3(wa, wb, 0.5), Y, 0.01), 0.007, 0.005, 0x17181a);

  // --- citadine : antibrouillards, sortie d'échappement, projecteurs des grands phares (sabots, joncs, catadioptres et fonds
  // d'optiques des deux modèles : `garnituresCommunes`) ---
  if (!suv) {
    chrome();
    const fog = hit(B, front(1.75), 0.6, 0.41); if (fog) lentille(T, fog[0], fog[1], 0.036, 0x20262d, C_CHROME, true);
    chrome(); const ex = (x: number, r: number) => ringC([x, 0.245, 0.42], Y, Z, r, 8);
    skin(T, [ex(-1.8, 0.03), ex(s.xR + 0.01, 0.03)], C_CHROME); T.mat(0.9, 0); skin(T, [ex(s.xR + 0.02, 0.026), ex(s.xR + 0.03, 0.026)], 0x0a0a0a, { cap0: true });
    // intérieur des grands phares : deux projecteurs à lentille (le bol réflecteur est dans `garnituresCommunes`)
    for (const [u, y, r] of [[1.28, 0.74, 0.034], [1.5, 0.752, 0.026]]) { const h = hit(B, cylF(1.7), u, y); if (h) lentille(T, h[0], h[1], r, 0x1a2026, C_CHROME, true); }
  }

  // --- habitacle ---
  const fy = suv ? 0.4 : 0.36, xs0 = suv ? 0.05 : -0.05, sw = suv ? 0.5 : 0.46, sz = suv ? 0.38 : 0.35, rx = suv ? -0.82 : -0.85, rw = suv ? 0.72 : 0.64;
  const sc = s.seats, ins = suv ? 0xb3a996 : 0x66707d, garn = () => suv ? T.mat(0.5, 0) : T.mat(0.92, 0);
  // siège : assise et dossier galbés (flancs en biseau, empiècement plus clair), appuie-tête sur deux tiges chromées
  const siege = (zc: number, w: number, x0: number, y0: number, tilt: number, kh: number, heads: number[]) => {
    garn();
    const two = (i: number, j: number) => j === 2 ? ins : j === 6 ? -1 : sc;
    skin(T, [[0.27, w / 2 - 0.03, 0.045, 0.225], [0.22, w / 2, 0.075, 0.245], [-0.2, w / 2, 0.07, 0.235], [-0.26, w / 2 - 0.02, 0.06, 0.23]].map(([dx, a, b, yc]) => ring8([x0 + dx, y0 + yc, zc], Z, Y, a, b, 0.03)), two, { cap0: true });
    const o0: V3 = [x0 - 0.27, y0 + 0.3, zc], d: V3 = [-Math.sin(tilt), Math.cos(tilt), 0], V: V3 = [Math.cos(tilt), Math.sin(tilt), 0];
    skin(T, [[0, w / 2 - 0.03, 0.06], [0.22, w / 2 - 0.005, 0.065], [0.46, w / 2 - 0.02, 0.055], [0.63, w / 2 - 0.07, 0.04]].map(([l, a, b]) => ring8(add(o0, d, l * kh), Z, V, a, b, 0.025)), (i, j) => j === 2 ? ins : sc, { cap1: true });
    for (const hz of heads) {
      const oh = add(add(o0, Z, hz), V, 0.015);
      garn(); skin(T, [[0.645, 0.1, 0.035], [0.7, 0.125, 0.05], [0.79, 0.105, 0.04]].map(([l, a, b]) => ring8(add(oh, d, l * kh), Z, V, a, b, 0.02)), (i, j) => j === 2 ? ins : sc, { cap0: true, cap1: true });
      chrome(); for (const e of [-0.05, 0.05]) barre(T, add(add(oh, Z, e), d, 0.58 * kh), add(add(oh, Z, e), d, 0.66 * kh), 0.005, 0.005, C_CHROME, V, false, false);
    }
  };
  for (const z of [-sz, sz]) siege(z, sw, xs0, fy, 0.2, 1, [0]);
  siege(0, rw * 2, rx + 0.02, fy - 0.02, 0.22, 0.9, [-rw + 0.24, rw - 0.24]);
  // planche de bord : dessus, casquette, bandeau décor en alu, façade ; casquette du combiné devant le conducteur
  const dx = s.gF - 0.32, dTop = B.sec(s.gF).top - 0.02, W = beltAt(B, dx)[1] - 0.05;
  const prof: [number, number][] = [[dx + 0.3, dTop], [dx - 0.06, dTop + 0.012], [dx - 0.2, dTop - 0.035], [dx - 0.197, dTop - 0.062], [dx - 0.192, dTop - 0.08], [dx - 0.13, dTop - 0.2], [dx - 0.1, dTop - 0.34]];
  const dcol = [0x18191c, 0x1d1e21, 0x24262a, -1, s.interior, 0x1a1b1e];
  plast(); skin(T, [-W, W].map(z => prof.map(([x, y]) => [x, y, z] as V3)), (i, j) => dcol[j], { open: true, out: [-1, 0.6, 0] });
  alu(); { const a = prof[3], b = prof[4], nn: V3 = [-1, 0.1, 0]; T.quad([a[0], a[1], -W], [a[0], a[1], W], [b[0], b[1], W], [b[0], b[1], -W], nn, nn, nn, nn, suv ? 0x8f8a80 : C_ALU, false); }
  plast(); skin(T, [[dx - 0.06, 0.17, 0.035], [dx - 0.215, 0.15, 0.046]].map(([x, a, b]) => ring8([x, dTop + 0.02, -sz], Z, Y, a, b, 0.02)), (i, j) => j === 6 ? -1 : j < 0 ? 0x0c0d0f : 0x17181b, { cap1: true });
  laque();
  if (suv) T.geo(box(0.02, 0.2, 0.32, 0, 0, 0).rotateZ(-0.3).translate(dx - 0.2, dTop + 0.06, 0), 0x0d1218);
  else T.geo(box(0.03, 0.1, 0.22, dx - 0.19, dTop - 0.135, 0), 0x101114);
  // volant : jante, moyeu, trois branches, colonne
  const vol = (g: THREE.BufferGeometry, col: number) => T.geo(g.rotateZ(-0.4).translate(dx - 0.28, dTop - 0.05, -sz), col);
  T.mat(0.55, 0); vol(new THREE.TorusGeometry(0.175, 0.017, 5, 14).rotateY(Math.PI / 2), 0x141416);
  plast(); vol(box(0.03, 0.075, 0.1, 0, 0, 0), 0x1c1d20); vol(box(0.014, 0.03, 0.13, 0, 0, 0.105), 0x1c1d20); vol(box(0.014, 0.03, 0.13, 0, 0, -0.105), 0x1c1d20); vol(box(0.014, 0.13, 0.035, 0, -0.1, 0), 0x1c1d20);
  vol(box(0.16, 0.05, 0.05, 0.09, 0, 0), 0x121315);
  // console centrale, accoudoir, sélecteur ou levier
  const cL = (dx - 0.2) - (xs0 - 0.3), cy = fy + (suv ? 0.34 : 0.27);
  plast(); T.geo(box(cL, cy - 0.36, 0.2, xs0 - 0.3 + cL / 2, (cy + 0.36) / 2, 0), s.interior);
  garn(); skin(T, [xs0 - 0.32, xs0 + 0.04].map(x => ring8([x, cy + 0.025, 0], Z, Y, 0.085, 0.03, 0.015)), (i, j) => j === 6 ? -1 : sc, { cap0: true, cap1: true });
  if (suv) { alu(); T.geo(new THREE.CylinderGeometry(0.03, 0.032, 0.022, 8).translate(xs0 + 0.22, cy + 0.011, 0), C_ALU); }
  else { chrome(); barre(T, [xs0 + 0.24, cy, 0], [xs0 + 0.21, cy + 0.14, 0], 0.006, 0.006, C_CHROME, Z, false, false); plast(); T.geo(box(0.04, 0.04, 0.04, xs0 + 0.205, cy + 0.155, 0), 0x101012); }
  // contre-portes : médaillon clair sous la vitre, accoudoir
  const carte = (x: number, dy: number, dz = 0): V3 => { const [yb, wb] = beltAt(B, x), y = yb - dy; return [x, y, wb - 0.04 * (yb - y) / (yb - 0.36) - 0.014 - dz]; };
  const xc = Array.from({ length: 7 }, (_, k) => lerp(dx - 0.26, rx - 0.3, k / 6));
  garn(); skin(T, xc.map(x => [carte(x, 0.05), carte(x, 0.25)]), suv ? ins : 0x3f434a, { open: true, mirror: true, out: [0, 0, -1] });
  skin(T, xc.map(x => [carte(x, 0.25), carte(x, 0.25, 0.05)]), sc, { open: true, mirror: true, out: [0, 1, 0] });
  // tablette arrière, rétroviseur intérieur
  plast();
  const xt0 = rx - 0.42, xt1 = s.gR + 0.12, yt = beltAt(B, xt0)[0] - 0.04, wt = beltAt(B, xt1)[1] - 0.07, up: V3 = [0, 1, 0];
  if (xt0 > xt1) T.quad([xt0, yt, -wt], [xt0, yt, wt], [xt1, yt, wt], [xt1, yt, -wt], up, up, up, up, 0x17181a, false);
  const xm = s.aTop + 0.14; T.geo(box(0.03, 0.055, 0.2, xm, G.dessus(xm, 0)[1] - 0.075, 0), 0x0e0e10);
}
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------- Roue détaillée ----------

// Repère : axe de la roue = z, face extérieure en +z. Tout tourne (rm.z = 1) sauf les étriers.
// leger : roue du niveau proche (revue du 20 déc.) — mêmes formes, teintes et matières, moins de segments, ni écrous ni pavés du
// pneu : à la bascule détaillé ↔ proche (16 m), la roue ne change ni de teinte ni d'éclat.
export function wheelHD(s: Spec, model: number, leger = false): THREE.BufferGeometry {
  const b = new Buf(), suv = model === 0, R = s.wr, h = s.tw / 2, rim = R * JANTE[model], z0 = h - 0.02, zd = z0 - 0.1, te = h - 0.045, seg = leger ? 14 : 24, s12 = leger ? 8 : 12, s16 = leger ? 10 : 16;
  // Ordre de construction = ordre de dessin : du plus en avant au plus en retrait, pour que le test de profondeur écarte
  // tôt les fragments cachés (disque derrière les rayons, fût, fond) — la roue en gros plan coûte moins de remplissage.
  // moyeu, cache central uni, écrous
  b.mat(0.3, 0.9, RESTE); tour(b, [[rim * 0.26, z0 - 0.06, suv ? 0x2c2e32 : 0x8d9299], [rim * 0.26, z0 - 0.026, suv ? 0x3a3c41 : 0xa4a9b0], [rim * 0.13, z0 - 0.024, suv ? 0x1c1d20 : 0x7c8188], [rim * 0.11, z0 - 0.012, suv ? 0x1c1d20 : 0x7c8188], [0, z0 - 0.011, -1]], s12, () => [0.5, 1]);
  b.mat(0.25, 1, RESTE);
  const ne = suv ? 5 : 4;
  for (let k = 0; k < (leger ? 0 : ne); k++) { const a = (k + 0.5) / ne * Math.PI * 2 + Math.PI / 2, c: V3 = [rim * 0.195 * Math.cos(a), rim * 0.195 * Math.sin(a), z0 - 0.026];
    skin(b, [ring4(c, X, Y, 0.008, 0.008), ring4(add(c, Z, 0.008), X, Y, 0.0055, 0.0055)], 0x8e939a, { cap1: true }); }
  // rayons : face claire (polie sur le SUV), flancs sombres, creusés vers le moyeu
  const rh = rim * 0.2, re = rim - 0.028, cTop = suv ? 0xa4a9b1 : 0xb9bec5, cSide = suv ? 0x26282c : 0x6f737a;
  const rayon = (a0: number, a1: number, w0: number, w1: number) => {
    const st = (leger ? [0, 1] : [0, 0.5, 1]).map(t => { const r = lerp(rh, re, t), a = lerp(a0, a1, t), w = lerp(w0, w1, t) / 2, zf = z0 - 0.03 + 0.026 * Math.pow(t, 0.8), c: V3 = [r * Math.cos(a), r * Math.sin(a), zf], td: V3 = [-Math.sin(a), Math.cos(a), 0];
      return { l: add(c, td, w), r: add(c, td, -w), lb: add(add(c, td, w + 0.007), Z, -0.028), rb: add(add(c, td, -w - 0.007), Z, -0.028), td }; });
    for (let k = 0; k < st.length - 1; k++) {
      const p = st[k], q = st[k + 1], nl: V3 = [p.td[0], p.td[1], 0.25], nr: V3 = [-p.td[0], -p.td[1], 0.25];
      if (suv) b.mat(0.28, 1); else b.mat(0.35, 0.7); b.quad(p.r, q.r, q.l, p.l, Z, Z, Z, Z, cTop, false);
      if (suv) b.mat(0.5, 0.4); b.quad(p.l, q.l, q.lb, p.lb, nl, nl, nl, nl, cSide, false); b.quad(p.r, q.r, q.rb, p.rb, nr, nr, nr, nr, cSide, false);
    }
  };
  if (suv) for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + Math.PI / 2; rayon(a - 0.1, a - 0.3, 0.03, 0.022); rayon(a + 0.1, a + 0.3, 0.03, 0.022); }
  else for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + Math.PI / 2; rayon(a, a, 0.05, 0.032); }
  // jante : lèvre polie, fût sombre
  const lip = suv ? 0xc4c9d1 : 0xb9bec5;
  b.mat(0.22, 1); tour(b, [[rim - 0.004, z0 + 0.006, lip], [rim - 0.013, z0 + 0.013, lip], [rim - 0.03, z0 + 0.003, -1]], seg, () => [-0.3, 1]);
  b.mat(0.45, 0.8); tour(b, [[rim - 0.03, z0 + 0.003, 0x4a4d52], [rim - 0.034, z0 - 0.05, 0x26282b], [rim - 0.036, zd, -1]], seg, () => [-1, 0]);
  // étriers (ne tournent pas) : une copie devant l'axe, une derrière ; le shader n'en garde qu'une
  const r2 = rim - 0.045, r1 = r2 - 0.075 * rim / 0.27, zc = z0 - 0.055, ecol = suv ? 0xb3261c : 0x55595f;
  b.mat(0.42, 0.25, 0);
  for (const c of [0, Math.PI]) {
    const P = (r: number, a: number, z: number): V3 => [r * Math.cos(c + a), r * Math.sin(c + a), z], zn: V3 = [0, 0, 1];
    for (let k = 0; k < 3; k++) {
      const a0 = -0.42 + k * 0.28, a1 = a0 + 0.28, n0: V3 = [Math.cos(c + a0), Math.sin(c + a0), 0], n1: V3 = [Math.cos(c + a1), Math.sin(c + a1), 0];
      b.quad(P(r1, a0, zc), P(r2, a0, zc), P(r2, a1, zc), P(r1, a1, zc), zn, zn, zn, zn, ecol, false);
      b.quad(P(r2, a0, zc), P(r2, a0, zd), P(r2, a1, zd), P(r2, a1, zc), n0, n0, n1, n1, ecol, false);
    }
    for (const a of [-0.42, 0.42]) { const nn: V3 = [-Math.sin(c + a) * Math.sign(a), Math.cos(c + a) * Math.sign(a), 0]; b.quad(P(r1, a, zc), P(r2, a, zc), P(r2, a, zd), P(r1, a, zd), nn, nn, nn, nn, ecol, false); }
  }
  // frein : bol du disque, piste de friction, fond sombre ; dos de la roue
  b.mat(0.5, 0.6, RESTE); tour(b, [[0, zd + 0.016, 0x33353a], [rim * 0.37, zd + 0.016, 0x33353a], [rim * 0.39, zd + 0.003, -1]], s12, () => [0.3, 1]);
  b.mat(0.3, 1, RESTE); tour(b, [[rim * 0.39, zd + 0.003, 0x9aa0a8], [rim * DISQUE, zd + 0.003, -1]], s16, () => [0, 1]);
  b.mat(0.9, 0); tour(b, [[rim * DISQUE, zd, 0x0c0c0d], [rim - 0.03, zd, -1]], s16, () => [0, 1]);
  tour(b, [[0, -h + 0.03, 0x0d0d0e], [rim, -h + 0.02, -1]], s12, () => [0, -1]);
  // pneu : flanc intérieur, bande de roulement à trois nervures et deux rainures, épaule à pavés, flanc extérieur avec son bandeau
  const FL = 0x161617, RIB = 0x19191b, RAIN = 0x070708, BANDE = 0x232325, rc = (rim + R) / 2;
  b.mat(0.88, 0);
  if (leger) { tour(b, [[rim, -h + 0.02, FL], [R - 0.045, -h - 0.004, FL], [R - 0.008, -te - 0.014, RIB], [R, -te, 0x141416], [R, te, RIB], [R - 0.008, te + 0.014, FL], [R - 0.045, h + 0.004, BANDE],
    [rim + 0.03, h + 0.001, FL], [rim - 0.004, h - 0.016, -1]], seg, (r, z) => [r - rc, z * 1.5]); return b.build(true); }
  tour(b, [[rim, -h + 0.02, FL], [R - 0.045, -h - 0.004, FL], [R - 0.008, -te - 0.014, RIB], [R, -te, RIB], [R, -te * 0.44, RAIN], [R, -te * 0.28, RIB], [R, te * 0.28, RAIN], [R, te * 0.44, RIB], [R, te, RIB],
    [R - 0.008, te + 0.014, FL], [R - 0.045, h + 0.004, BANDE], [rim + 0.03, h + 0.001, FL], [rim + 0.008, h - 0.008, FL], [rim - 0.004, h - 0.016, -1]], seg, (r, z) => [r - rc, z * 1.5],
  (k, i, col) => (k === 2 || k === 8) && i % 2 ? 0x0c0c0d : (k === 3 || k === 7) && i % 2 ? 0x1e1e20 : col);
  return b.build(true);
}
