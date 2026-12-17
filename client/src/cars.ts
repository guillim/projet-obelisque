// Voitures : deux modèles originaux générés par code (aucun fichier externe), partagés par les voitures des joueurs et la circulation.
//  - modèle 0 : SUV compact électrique (classe et proportions d'un crossover électrique de 4,7 m), sans calandre, toit vitré ;
//  - modèle 1 : citadine française des années 2000 (classe et proportions d'une 5 portes de 4 m), toit peint, grands phares étirés.
// Aucun logo, aucun nom, aucune reprise exacte d'une carrosserie réelle.
// Construction : la caisse est un « loft » de sections super-elliptiques le long de l'axe avant-arrière (passages de roue découpés
// dans le bas des sections), le pavillon un second loft posé sur la ceinture de caisse ; vitres, montants et toit sont choisis par
// bande de ce second loft. Phares, joints de portes, poignées… sont des décalques projetés analytiquement sur la caisse.
// Rendu : toutes les voitures sont instanciées. Par modèle : peinture (couleur par instance), vitres (transparentes), garnitures
// et habitacle, feux (le rouge s'allume au freinage), roues (braquage et rotation par instance) ; plus un modèle lointain d'un seul
// tenant, une ombre portée et les halos des feux. 14 draw calls pour les 18 voitures (41 avant).
import * as THREE from 'three';
import { blobTex } from './scene';
import { groundAt } from '@shared/world';

type V3 = [number, number, number];
type Keys = [number, number][];

// Interpolation monotone (Fritsch–Carlson) : courbes de profil sans dépassement entre les points clés.
function curve(keys: Keys): (x: number) => number {
  const k = [...keys].sort((a, b) => a[0] - b[0]), n = k.length, d: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  return x => {
    if (x <= k[0][0]) return k[0][1]; if (x >= k[n - 1][0]) return k[n - 1][1];
    let i = 0; while (x > k[i + 1][0]) i++;
    const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * k[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * k[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

// ---------- Description des deux modèles ----------

interface Spec {
  xF: number; xR: number;                       // bouts de caisse (avant = +x)
  axF: number; axR: number; wr: number; tw: number; wz: number;   // essieux, rayon et largeur de roue, demi-voie
  top: Keys; bot: Keys; hw: Keys; mid: number; nUp: number; nLo: number; tumble: number;
  gF: number; gR: number; roof: Keys; roofW: number; roofH: number;   // pavillon : pied de pare-brise, base de lunette, ligne de toit, demi-largeur et hauteur de toit
  aTop: number; rTop: number;                   // x où le pare-brise rejoint le toit, x où la lunette commence
  sail: number;                                 // avant de la vitre de porte (triangle de rétroviseur devant)
  pillars: [number, number][];                  // montants noirs entre vitres latérales
  rearPaint: number;                            // au-delà (vers l'arrière), le côté du pavillon est peint (montant C/D)
  glassRoof: boolean; paintA: boolean;
  seats: number; interior: number;              // couleurs de sièges et d'habitacle
}

const SUV: Spec = {
  xF: 2.33, xR: -2.33, axF: 1.45, axR: -1.41, wr: 0.36, tw: 0.25, wz: 0.80,
  top: [[2.33, 0.76], [2.31, 0.82], [2.26, 0.87], [2.15, 0.9], [1.9, 0.94], [1.5, 0.99], [1.12, 1.03], [0.98, 1.04], [0.85, 1.17], [0.2, 1.19], [-1.2, 1.22], [-1.9, 1.26], [-2.15, 1.2], [-2.25, 1.16], [-2.3, 1.1], [-2.33, 1.02]],
  bot: [[2.33, 0.36], [2.28, 0.29], [2.1, 0.25], [1.8, 0.24], [-1.8, 0.25], [-2.1, 0.29], [-2.28, 0.34], [-2.33, 0.42]],
  hw: [[2.33, 0.66], [2.315, 0.78], [2.27, 0.86], [2.17, 0.91], [1.95, 0.937], [1.5, 0.95], [0.3, 0.955], [-1.2, 0.952], [-1.85, 0.935], [-2.12, 0.9], [-2.27, 0.84], [-2.33, 0.74]],
  mid: 0.42, nUp: 6, nLo: 4, tumble: 0.06,
  gF: 0.98, gR: -2.15, roof: [[0.98, 0.0], [0.7, 0.2], [0.35, 0.4], [0.0, 0.5], [-0.35, 0.53], [-0.8, 0.515], [-1.15, 0.45], [-1.55, 0.31], [-1.9, 0.15], [-2.15, 0.0]],
  roofW: 0.64, roofH: 0.53, aTop: 0.04, rTop: -1.12, sail: 0.74,
  pillars: [[-0.04, -0.12], [-1.0, -1.06]], rearPaint: -1.5,
  glassRoof: true, paintA: false, seats: 0x2c2d31, interior: 0x232427,
};

const CITADINE: Spec = {
  xF: 2.01, xR: -2.01, axF: 1.23, axR: -1.35, wr: 0.3, tw: 0.19, wz: 0.73,
  top: [[2.01, 0.66], [1.99, 0.72], [1.94, 0.78], [1.8, 0.84], [1.4, 0.91], [1.05, 0.96], [0.96, 0.97], [0.85, 1.1], [0.2, 1.12], [-1.2, 1.15], [-1.75, 1.17], [-1.9, 1.1], [-1.96, 1.07], [-2.01, 1.0]],
  bot: [[2.01, 0.36], [1.95, 0.27], [1.75, 0.21], [1.5, 0.2], [-1.6, 0.21], [-1.88, 0.26], [-2.01, 0.36]],
  hw: [[2.01, 0.56], [1.99, 0.7], [1.94, 0.78], [1.8, 0.83], [1.5, 0.85], [1.0, 0.86], [-1.3, 0.86], [-1.7, 0.85], [-1.9, 0.82], [-1.98, 0.76], [-2.01, 0.68]],
  mid: 0.45, nUp: 5, nLo: 3.6, tumble: 0.07,
  gF: 0.96, gR: -1.9, roof: [[0.96, 0.0], [0.7, 0.17], [0.35, 0.37], [0.05, 0.47], [-0.4, 0.51], [-1.2, 0.5], [-1.55, 0.47], [-1.7, 0.37], [-1.82, 0.2], [-1.9, 0.0]],
  roofW: 0.6, roofH: 0.51, aTop: 0.04, rTop: -1.6, sail: 0.72,
  pillars: [[-0.17, -0.27], [-0.98, -1.05]], rearPaint: -1.34,
  glassRoof: false, paintA: true, seats: 0x4b4e55, interior: 0x2e3034,
};
export const CAR_MODELS = [SUV, CITADINE];

// ---------- Surface analytique de la caisse ----------

interface Sec { bot: number; top: number; hw: number; yc: number; arch: number }   // arch : bas découpé par le passage de roue (0 hors des roues)
interface Body { s: Spec; sec(x: number): Sec; lat(x: number, y: number): number; inside(p: V3): boolean; F(p: V3): number; Fn(p: V3): number }   // Fn : sans les passages de roue, pour les normales
function makeBody(s: Spec): Body {
  const top = curve(s.top), bot0 = curve(s.bot), hw = curve(s.hw), ra = s.wr + 0.075;
  const sec = (x: number): Sec => {
    const b = bot0(x), t = top(x); let a = 0;
    for (const ax of [s.axF, s.axR]) { const d = x - ax; if (Math.abs(d) < ra) a = Math.max(a, s.wr + 0.02 + Math.sqrt(ra * ra - d * d)); }
    return { bot: b, top: t, hw: hw(x), yc: b + (t - b) * s.mid, arch: Math.min(a, t - 0.06) };
  };
  // demi-largeur de la caisse à la hauteur y (négatif hors de la section ou sous le passage de roue)
  const lat = (x: number, y: number, cut = true) => {
    const c = sec(x); if (y < c.bot) return -(c.bot - y); if (y > c.top) return -(y - c.top); if (cut && y < c.arch) return -(c.arch - y);
    const up = y >= c.yc, f = up ? (y - c.yc) / (c.top - c.yc) : (c.yc - y) / (c.yc - c.bot), n = up ? s.nUp : s.nLo;
    return c.hw * Math.pow(Math.max(0, 1 - Math.pow(f, n)), 1 / n) * (up ? 1 - s.tumble * Math.pow(f, 1.5) : 1);
  };
  const F = (p: V3) => Math.max(Math.abs(p[2]) - lat(p[0], p[1]), p[0] - s.xF, s.xR - p[0]);
  const Fn = (p: V3) => Math.max(Math.abs(p[2]) - lat(p[0], p[1], false), p[0] - s.xF, s.xR - p[0]);
  return { s, sec, lat, F, Fn, inside: p => F(p) <= 0 };
}
function gradN(F: (p: V3) => number, p: V3): V3 {
  const e = 0.004, g: V3 = [0, 0, 0];
  for (let k = 0; k < 3; k++) { const a: V3 = [...p], b: V3 = [...p]; a[k] += e; b[k] -= e; g[k] = F(a) - F(b); }
  const l = Math.hypot(...g) || 1; return [g[0] / l, g[1] / l, g[2] / l];
}

// ---------- Tampons de géométrie ----------

class Buf {
  p: number[] = []; n: number[] = []; c: number[] = [];
  constructor(public alpha = false) {}
  v(p: V3, n: V3, col: number, a = 1) {
    this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]);
    const r = ((col >> 16) & 255) / 255, g = ((col >> 8) & 255) / 255, b = (col & 255) / 255;
    // couleurs données en sRGB : converties en linéaire comme les couleurs de matériau
    this.c.push(Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(b, 2.2)); if (this.alpha) this.c.push(a);
  }
  // triangle orienté selon la normale moyenne ; miroir : copie en z négatif
  tri(a: V3, b: V3, c: V3, na: V3, nb: V3, nc: V3, col: number, mirror: boolean, al = 1) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (Math.hypot(cr[0], cr[1], cr[2]) < 1e-7) return;   // triangle dégénéré (points confondus aux bouts et aux passages de roue)
    const flip = cr[0] * (na[0] + nb[0] + nc[0]) + cr[1] * (na[1] + nb[1] + nc[1]) + cr[2] * (na[2] + nb[2] + nc[2]) < 0;
    if (flip) { this.v(a, na, col, al); this.v(c, nc, col, al); this.v(b, nb, col, al); } else { this.v(a, na, col, al); this.v(b, nb, col, al); this.v(c, nc, col, al); }
    if (mirror) { const m = (q: V3): V3 => [q[0], q[1], -q[2]]; this.tri(m(a), m(b), m(c), m(na), m(nb), m(nc), col, false, al); }
  }
  quad(a: V3, b: V3, c: V3, d: V3, na: V3, nb: V3, nc: V3, nd: V3, col: number, mirror: boolean, al = 1) { this.tri(a, b, c, na, nb, nc, col, mirror, al); this.tri(a, c, d, na, nc, nd, col, mirror, al); }
  // géométrie Three déjà faite (boîtes, tores…) : ajoutée telle quelle avec une couleur
  geo(g: THREE.BufferGeometry, col: number, mirror = false) {
    const ng = g.index ? g.toNonIndexed() : g; ng.computeVertexNormals();
    const P = ng.attributes.position, N = ng.attributes.normal;
    for (let i = 0; i < P.count; i += 3) {
      const q = (k: number): V3 => [P.getX(i + k), P.getY(i + k), P.getZ(i + k)], nn = (k: number): V3 => [N.getX(i + k), N.getY(i + k), N.getZ(i + k)];
      this.v(q(0), nn(0), col); this.v(q(1), nn(1), col); this.v(q(2), nn(2), col);
      if (mirror) { const m = (v: V3): V3 => [v[0], v[1], -v[2]]; this.v(m(q(0)), m(nn(0)), col); this.v(m(q(2)), m(nn(2)), col); this.v(m(q(1)), m(nn(1)), col); }
    }
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, this.alpha ? 4 : 3)); return g;
  }
}

// Couleurs (sRGB). PAINT est le marqueur « peinture » du modèle lointain : la seule couleur à 1,1,1.
const PAINT = 0xffffff, BLACK = 0x111214, TYRE = 0x161617, LENS = 0x3a4048, DRL = 0xf4f7ff, TAIL = 0x6a0808, AMBER = 0xff8a1c, PLATE = 0xe6e6e0, EU = 0x1f3fa0;

interface Out { paint: Buf; glass: Buf; trim: Buf; lamps: Buf }

// ---------- Caisse : loft des sections ----------

function stations(s: Spec, hi: boolean): number[] {
  const xs = new Set<number>(), add = (a: number, b: number, step: number) => { const n = Math.max(1, Math.round(Math.abs(b - a) / step)); for (let i = 0; i <= n; i++) xs.add(+(a + (b - a) * i / n).toFixed(4)); };
  const k = hi ? 1 : 3, ra = s.wr + 0.08;
  add(s.xF, s.xF - 0.3, 0.05 * k); add(s.xF - 0.3, s.axF + ra, 0.12 * k); add(s.axF + ra, s.axF - ra, 0.085 * k); add(s.axF - ra, s.axR + ra, 0.35 * k);
  add(s.axR + ra, s.axR - ra, 0.085 * k); add(s.axR - ra, s.xR + 0.3, 0.12 * k); add(s.xR + 0.3, s.xR, 0.05 * k);
  for (const x of ghStations(s, hi)) xs.add(+x.toFixed(4));   // mêmes stations que le pavillon : la ceinture des deux lofts coïncide
  return [...xs].sort((a, b) => b - a);
}
const J_CAP = 8;   // anneau : indices > J_CAP = dessus de caisse, retiré au-dessus de l'habitacle (le pavillon s'y pose)
// ceinture de caisse (bord de l'ouverture d'habitacle) : hauteur et demi-largeur au point J_CAP de l'anneau
function beltAt(B: Body, x: number): [number, number] {
  const s = B.s, c = B.sec(x), t = Math.PI / 2 * (J_CAP - 6) / 6, fb = Math.pow(Math.sin(t), 2 / s.nUp);
  return [c.yc + (c.top - c.yc) * fb, c.hw * Math.pow(Math.cos(t), 2 / s.nUp) * (1 - s.tumble * Math.pow(fb, 1.5))];
}

function lowerBody(B: Body, o: Out, hi: boolean, far: Buf | null) {
  const s = B.s, xs = stations(s, hi), K = hi ? 9 : 6, JC = J_CAP * K / 12;
  const O: V3[][] = [];   // points avant découpe des passages de roue : leurs normales servent aussi aux points découpés
  const ring = (x: number) => {
    const c = B.sec(x), P: V3[] = [], Q: V3[] = []; O.push(Q);
    for (let j = 0; j <= K; j++) {
      const t = -Math.PI / 2 + Math.PI * j / K, up = t >= 0, n = up ? s.nUp : s.nLo, f = Math.pow(Math.abs(Math.sin(t)), 2 / n);
      const y = up ? c.yc + (c.top - c.yc) * f : c.yc - (c.yc - c.bot) * f;
      let l = c.hw * Math.pow(Math.max(0, Math.cos(t)), 2 / n); if (up) l *= 1 - s.tumble * Math.pow(f, 1.5);
      // passage de roue : la section est coupée à plat à la hauteur de l'arche (plafond du passage)
      Q.push([x, y, l]);
      P.push(y < c.arch ? [x, c.arch, Math.min(l, Math.max(0, B.lat(x, c.arch + 1e-4)))] : [x, y, l]);
    }
    return P;
  };
  const R = xs.map(ring), N = O.map(r => r.map(p => { const n = gradN(B.Fn, [p[0], p[1], Math.max(p[2], 0.002)]); if (p[2] < 0.003) n[2] = 0; const l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l] as V3; }));
  const open = (x0: number, x1: number) => Math.min(x0, x1) >= s.gR - 1e-4 && Math.max(x0, x1) <= s.gF + 1e-4;
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < K; j++) {
    if (j >= JC && open(xs[i], xs[i + 1])) continue;
    const a = R[i][j], b = R[i + 1][j], c = R[i + 1][j + 1], d = R[i][j + 1];
    // plafond des passages de roue : noir
    const cut = [[i, a], [i + 1, b], [i + 1, c], [i, d]].every(([k, q]) => Math.abs((q as V3)[1] - B.sec(xs[k as number]).arch) < 1e-6);
    // (la partie intérieure est cachée par la doublure de passage de roue : inutile de la dessiner)
    if (cut && Math.max(a[2], b[2], c[2], d[2]) < s.wz - s.tw / 2 - 0.02) continue;
    if (cut) (far ?? o.trim).quad(a, b, c, d, N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1], BLACK, true);
    else (far ?? o.paint).quad(a, b, c, d, N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1], PAINT, true);
  }
  // faces d'extrémité (pare-chocs) : éventail plat
  for (const [i, sx] of [[0, 1], [xs.length - 1, -1]] as const) {
    const r = R[i], cy = (r[0][1] + r[K][1]) / 2, ctr: V3 = [r[0][0], cy, 0], nn: V3 = [sx, 0, 0];
    for (let j = 0; j < K; j++) (far ?? o.paint).tri(ctr, r[j], r[j + 1], nn, nn, nn, PAINT, true);
  }
  // parois verticales qui ferment le dessus de caisse au pied du pare-brise et à la base de la lunette (vues à travers les vitres)
  for (const x of [s.gF, s.gR]) {
    const i = xs.findIndex(v => Math.abs(v - x) < 1e-4), r = R[i], yb = r[JC][1], nn: V3 = [x === s.gF ? -1 : 1, 0, 0];
    const fr = x === s.gF, wb = far ?? (fr ? o.trim : o.paint);
    const nb: V3 = [-nn[0], 0, 0];   // deux faces : le bord extérieur se voit aussi de l'arrière
    for (let j = JC; j < K; j++) for (const n of [nn, nb]) wb.quad([x, yb, r[j][2]], [x, yb, r[j + 1][2]], r[j + 1], r[j], n, n, n, n, fr && !far ? 0x18191b : PAINT, true);
  }
  if (far) return;
  // rebord intérieur de l'ouverture d'habitacle et cuve (couleur d'habitacle), vue à travers les vitres
  const tub = far ?? o.trim, iI = xs.findIndex(x => x <= s.gF + 1e-4), iE = xs.findIndex(x => x <= s.gR + 1e-4);
  const inner: V3[] = [], innerN: V3[] = [];
  for (let i = iI; i <= iE; i++) { const p = R[i][JC]; inner.push([p[0], p[1], p[2]]); innerN.push([0, 0, -1]); }
  const floorY = 0.36;
  for (let i = 0; i < inner.length - 1; i++) {
    const a = inner[i], b = inner[i + 1];
    tub.quad(a, b, [b[0], floorY, b[2] - 0.04], [a[0], floorY, a[2] - 0.04], innerN[i], innerN[i + 1], innerN[i + 1], innerN[i], far ? BLACK : s.interior, true);
    tub.quad([a[0], floorY, a[2] - 0.04], [b[0], floorY, b[2] - 0.04], [b[0], floorY, 0], [a[0], floorY, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0], far ? BLACK : s.interior, true);
  }
  // cloisons avant (tablier) et arrière de la cuve
  for (const [p, nx] of [[inner[0], -1], [inner[inner.length - 1], 1]] as const) {
    const nn: V3 = [nx, 0, 0];
    tub.quad([p[0], floorY, 0], [p[0], floorY, p[2]], [p[0], p[1], p[2]], [p[0], p[1], 0], nn, nn, nn, nn, far ? BLACK : s.interior, true);
  }
  }

// ---------- Pavillon : loft posé sur la ceinture ----------

type Zone = 'seal' | 'side' | 'frame' | 'shoulder' | 'top';
function ghStations(s: Spec, hi: boolean): number[] {
  const xs: number[] = [], add = (a: number, b: number, n: number) => { for (let i = 0; i < n; i++) xs.push(a + (b - a) * i / n); };
  const cuts = [s.gF, s.sail, s.aTop, ...s.pillars.flat(), s.rTop, s.rearPaint, s.gR].sort((a, b) => b - a);
  for (let i = 0; i < cuts.length - 1; i++) add(cuts[i], cuts[i + 1], Math.max(1, Math.round((cuts[i] - cuts[i + 1]) / (hi ? 0.2 : 0.45))));
  xs.push(s.gR); return xs;
}
function greenhouse(B: Body, o: Out, hi: boolean, far: Buf | null) {
  const s = B.s, roof = curve(s.roof), xs = stations(s, hi).filter(x => x <= s.gF + 1e-4 && x >= s.gR - 1e-4);
  // côté du pavillon : [hauteur relative, zone de la bande qui commence ici], puis 4 points du dessus (arête de toit → milieu)
  const sideZ: [number, Zone][] = hi ? [[0, 'seal'], [0.06, 'side'], [0.4, 'side'], [0.72, 'side'], [0.84, 'frame'], [0.9, 'shoulder']] : [[0, 'side'], [0.88, 'shoulder']];
  const zoneOf = (j: number): Zone => j < sideZ.length ? sideZ[j][1] : 'top';
  const ring = (x: number) => {
    const [yb, wb] = beltAt(B, x), H = Math.max(0, roof(x)), r = clamp01(H / s.roofH), wt = lerp(wb, s.roofW, r), P: V3[] = [];
    for (const [u] of sideZ) P.push([x, yb + H * u, lerp(wb, wt, u) + 0.02 * Math.sin(Math.PI * u) * r - (u > 0 ? 0.004 : 0)]);
    const wEdge = wt - Math.min(0.07, 0.25 * H), yEdge = yb + H * 0.97;
    const nt = hi ? 3 : 1;
    for (let q = 0; q <= nt; q++) P.push([x, yEdge + (H * 0.03 + 0.025 * r) * Math.sin(q / nt * Math.PI / 2), wEdge * (1 - q / nt)]);
    return P;
  };
  const R = xs.map(ring), K = R[0].length - 1;
  // normales par différences finies sur la grille
  const N = R.map((r, i) => r.map((p, j) => {
    const a = R[Math.max(0, i - 1)][j], b = R[Math.min(R.length - 1, i + 1)][j], c = r[Math.max(0, j - 1)], d = r[Math.min(K, j + 1)];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    let n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const out = [0, p[1] - (R[i][0][1] - 0.3), p[2]]; if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
    if (j === K) n[2] = 0; const l = Math.hypot(...n); return (l < 1e-9 ? [0, 0, 0] : [n[0] / l, n[1] / l, n[2] / l]) as V3;
  }));
  // aux bouts (pavillon de hauteur nulle) la normale n'est pas définie : celle de la station voisine
  for (const [i, k] of [[0, 1], [N.length - 1, N.length - 2]]) N[i] = N[i].map((n, j) => (n[0] || n[1] || n[2]) ? n : N[k][j]);
  // choix de la matière de chaque bande
  const glassA = (x: number, z: Zone) => z === 'top' ? (x > s.aTop ? 0.42 : x < s.rTop ? 0.7 : 0.88) : 0.58;
  const pick = (x: number, z: Zone, j: number): { b: 'paint' | 'glass' | 'trim'; col: number } => {
    if (z === 'top' && x < s.rTop && (j === sideZ.length || roof(x) < 0.07)) return { b: 'paint', col: PAINT };   // lunette plus étroite que le hayon, bordée en bas
    const inPillar = s.pillars.some(([a, b]) => x <= a && x >= b);
    if (z === 'top') {
      if (x > s.aTop || x < s.rTop) return { b: 'glass', col: 0x1a2028 };
      if (s.glassRoof) return Math.abs(x - s.aTop) < 0.07 || Math.abs(x - s.rTop) < 0.07 ? { b: 'trim', col: BLACK } : { b: 'glass', col: 0x10141a };
      return { b: 'paint', col: PAINT };
    }
    if (z === 'shoulder') return s.paintA || x < s.aTop ? { b: 'paint', col: PAINT } : { b: 'trim', col: BLACK };
    if (x < s.rearPaint) return { b: 'paint', col: PAINT };
    if (z === 'seal' || z === 'frame') return { b: 'trim', col: BLACK };
    if (x > s.sail || inPillar) return { b: 'trim', col: BLACK };
    return { b: 'glass', col: 0x1a2028 };
  };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < K; j++) {
    const xm = (xs[i] + xs[i + 1]) / 2, z = zoneOf(j), m = pick(xm, z, j);
    const a = R[i][j], b = R[i + 1][j], c = R[i + 1][j + 1], d = R[i][j + 1];
    if (Math.abs(a[1] - d[1]) < 1e-5 && Math.abs(b[1] - c[1]) < 1e-5 && Math.abs(a[2] - d[2]) < 1e-5) continue;
    const buf = far ?? o[m.b], col = far ? (m.b === 'paint' ? PAINT : m.b === 'glass' ? 0x1c242c : BLACK) : m.col;
    buf.quad(a, b, c, d, N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1], col, true, m.b === 'glass' ? glassA(xm, z) : 1);
  }
  return { roof };
}

// ---------- Décalques projetés sur la caisse ----------

type Ray = (u: number, v: number) => [V3, V3];   // point intérieur, direction vers l'extérieur
const side: Ray = (u, v) => [[u, v, 0], [0, 0, 1]];
const front = (x0: number): Ray => (u, v) => [[x0, v, u], [1, 0, 0]];
const back = (x0: number): Ray => (u, v) => [[x0, v, u], [-1, 0, 0]];
const cylF = (xa: number): Ray => (u, v) => [[xa, v, 0], [Math.cos(u), 0, Math.sin(u)]];
const cylR = (xa: number): Ray => (u, v) => [[xa, v, 0], [-Math.cos(u), 0, Math.sin(u)]];
function hit(B: Body, ray: Ray, u: number, v: number): [V3, V3] | null {
  const [p, d] = ray(u, v); if (!B.inside(p)) return null;
  let lo = 0, hi = 3;
  for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (B.inside([p[0] + d[0] * m, p[1] + d[1] * m, p[2] + d[2] * m])) lo = m; else hi = m; }
  const q: V3 = [p[0] + d[0] * lo, p[1] + d[1] * lo, p[2] + d[2] * lo];
  return [q, gradN(B.Fn, q)];
}
// zone [u0,u1] × [lo(u),hi(u)] projetée sur la caisse, décollée de `off`
function decal(B: Body, buf: Buf, col: number, ray: Ray, u0: number, u1: number, lo: (u: number) => number, hi: (u: number) => number, nu: number, nv: number, mirror = true, off = 0.006) {
  const G: ([V3, V3] | null)[][] = [];
  for (let i = 0; i <= nu; i++) { const u = lerp(u0, u1, i / nu), row: ([V3, V3] | null)[] = []; for (let j = 0; j <= nv; j++) { const h = hit(B, ray, u, lerp(lo(u), hi(u), j / nv)); row.push(h && [[h[0][0] + h[1][0] * off, h[0][1] + h[1][1] * off, h[0][2] + h[1][2] * off], h[1]]); } G.push(row); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = G[i][j], b = G[i + 1][j], c = G[i + 1][j + 1], d = G[i][j + 1]; if (!a || !b || !c || !d) continue;
    buf.quad(a[0], b[0], c[0], d[0], a[1], b[1], c[1], d[1], col, mirror);
  }
}
const K_ = (v: number) => () => v;

// ---------- Détails propres à chaque modèle ----------

function details(B: Body, o: Out, model: number) {
  const s = B.s, L = o.lamps, T = o.trim;
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  // passages de roue : doublures sombres derrière les roues
  for (const ax of [s.axF, s.axR]) T.geo(box((s.wr + 0.07) * 2, s.wr * 0.9, (s.wz - s.tw / 2 - 0.015) * 2, ax, s.wr + s.wr * 0.45 + 0.02, 0), BLACK);
  // soubassement noir entre les roues (bas de caisse vu de près)
  T.geo(box(s.axF - s.axR - 2 * s.wr - 0.1, 0.05, (s.wz - s.tw / 2) * 2, (s.axF + s.axR) / 2, 0.2, 0), BLACK);
  // joints de portes et poignées
  const doors = model === 0 ? [s.sail + 0.02, -0.08, -1.05] : [s.sail + 0.02, -0.22, -1.0];
  const sill = (x: number) => B.sec(x).bot + 0.04, belt = (x: number) => B.sec(x).yc + (B.sec(x).top - B.sec(x).yc) * 0.62;
  for (const x of doors) decal(B, T, 0x0b0b0c, side, x - 0.004, x + 0.004, sill, belt, 1, 6, true, 0.0015);
  decal(B, T, 0x0b0b0c, side, doors[0], doors[2], u => belt(u) - 0.004, belt, 8, 1, true, 0.0015);
  // poignées (affleurantes sur le SUV, saillantes sur la citadine)
  for (const x of [doors[1] - 0.22, doors[2] - 0.2]) decal(B, T, model === 0 ? 0x2a2b2e : 0x2f3034, side, x - 0.07, x + 0.07, u => belt(u) - 0.085, u => belt(u) - 0.055, 3, 1, true, model === 0 ? 0.002 : 0.012);
  // bas de caisse noir entre les roues
  decal(B, T, model === 0 ? 0x18191b : 0x26272a, side, s.axF - s.wr - 0.12, s.axR + s.wr + 0.12, u => B.sec(u).bot, u => B.sec(u).bot + (model === 0 ? 0.1 : 0.07), 10, 2, true, 0.003);
  const plate = (ray: Ray, y: number) => { decal(B, T, PLATE, ray, -0.26, 0.26, K_(y - 0.055), K_(y + 0.055), 4, 1, false, 0.012); decal(B, T, EU, ray, -0.26, -0.215, K_(y - 0.05), K_(y + 0.05), 1, 1, false, 0.014); };
  if (model === 0) {
    // phares fins étirés sur les coins, feu de jour en trait, prise d'air basse sans calandre
    decal(B, T, LENS, cylF(1.95), 0.8, 1.47, u => 0.735 + (u - 0.8) * 0.07, u => 0.79 + (u - 0.8) * 0.06, 14, 2);
    decal(B, L, DRL, cylF(1.95), 0.84, 1.42, u => 0.772 + (u - 0.8) * 0.06, u => 0.784 + (u - 0.8) * 0.06, 12, 1, true, 0.009);
    decal(B, L, AMBER, cylF(1.95), 1.33, 1.44, u => 0.745 + (u - 0.8) * 0.07, u => 0.758 + (u - 0.8) * 0.07, 2, 1, true, 0.009);
    decal(B, T, BLACK, front(2.0), -0.6, 0.6, K_(0.37), K_(0.46), 10, 2, false, 0.006);
    decal(B, T, 0x2a2c30, cylF(1.95), 0.75, 1.2, K_(0.37), K_(0.5), 4, 2);
    // feux arrière enveloppants, bande sombre de hayon, plaque
    decal(B, L, TAIL, cylR(-1.6), 0.5, 1.22, u => 0.93 - (u - 0.5) * 0.03, u => 1.02 - (u - 0.5) * 0.06, 12, 2);
    decal(B, L, 0xa01010, cylR(-1.6), 0.55, 1.15, u => 0.985 - (u - 0.5) * 0.045, u => 0.995 - (u - 0.5) * 0.05, 10, 1, true, 0.009);
    decal(B, T, 0x15161a, back(-2.0), -0.62, 0.62, K_(0.4), K_(0.5), 8, 1, false, 0.005);
    plate(back(-2.0), 0.72); plate(front(2.0), 0.55);
  } else {
    // grands phares en goutte qui remontent sur les ailes, calandre basse, antibrouillards
    decal(B, T, LENS, cylF(1.7), 0.75, 1.62, u => 0.6 + (u - 0.75) * 0.12, u => 0.75 + (u - 0.75) * 0.08, 14, 3);
    decal(B, L, DRL, cylF(1.7), 0.85, 1.15, u => 0.665 + (u - 0.75) * 0.1, u => 0.69 + (u - 0.75) * 0.1, 4, 1, true, 0.009);
    decal(B, L, AMBER, cylF(1.7), 1.42, 1.6, u => 0.69 + (u - 0.75) * 0.1, u => 0.715 + (u - 0.75) * 0.1, 3, 1, true, 0.009);
    decal(B, T, 0x0e0f11, front(1.75), -0.48, 0.48, K_(0.33), K_(0.48), 8, 2, false, 0.006);
    decal(B, T, 0x0e0f11, front(1.75), -0.3, 0.3, K_(0.6), K_(0.655), 6, 1, false, 0.006);
    for (const z of [-0.6, 0.6]) decal(B, T, 0xb8bcc2, front(1.75), z - 0.06, z + 0.06, K_(0.38), K_(0.44), 2, 1, false, 0.008);
    // feux arrière hauts et verticaux dans les coins
    decal(B, L, TAIL, cylR(-1.5), 0.62, 1.12, u => 0.84 - (u - 0.62) * 0.06, u => 1.04 - (u - 0.62) * 0.06, 10, 4);
    decal(B, L, 0xf0f0ec, cylR(-1.5), 0.66, 0.8, K_(0.9), K_(0.94), 2, 1, true, 0.009);
    decal(B, T, 0x18191c, back(-1.85), -0.62, 0.62, K_(0.36), K_(0.45), 8, 1, false, 0.005);
    plate(back(-1.85), 0.7); plate(front(1.75), 0.55);
  }
  // rétroviseurs (coque peinte, glace sombre)
  const mx = s.sail - 0.06, my = beltAt(B, mx)[0] + 0.03, mz = beltAt(B, mx)[1] + 0.12;
  o.paint.geo(new THREE.SphereGeometry(0.1, 10, 6).scale(0.75, 0.55, 1.05).translate(mx - 0.02, my + 0.04, mz), PAINT, true);
  T.geo(box(0.08, 0.035, 0.1, mx + 0.0, my, mz - 0.1), BLACK, true);
  T.geo(new THREE.CircleGeometry(0.085, 10).scale(1, 0.56, 1).rotateY(-Math.PI / 2).translate(mx - 0.08, my + 0.04, mz + 0.005), 0x3a4652, true);
  // essuie-glaces
  const cw = s.gF - 0.05, cy = B.sec(cw).top + 0.03;
  for (const z of [-0.35, 0.2]) T.geo(box(0.025, 0.015, 0.62, 0, 0, 0).rotateY(0.25).translate(cw, cy, z), BLACK);
  // habitacle : sièges, planche de bord, volant (conduite à gauche, côté z négatif)
  const fy = 0.36, sc = s.seats, xs0 = model === 0 ? 0.05 : -0.05, sw = model === 0 ? 0.5 : 0.46, sz = model === 0 ? 0.38 : 0.35;
  for (const z of [-sz, sz]) {
    T.geo(box(0.5, 0.16, sw, xs0, fy + 0.24, z), sc);
    T.geo(box(0.12, 0.62, sw - 0.04, 0, 0.31, 0).rotateZ(0.2).translate(xs0 - 0.27, fy + 0.3, z), sc);
    T.geo(box(0.1, 0.16, 0.26, xs0 - 0.4, fy + 0.95, z), sc);
  }
  const rx = model === 0 ? -0.82 : -0.85, rw = model === 0 ? 0.72 : 0.64;
  T.geo(box(0.48, 0.16, rw * 2, rx, fy + 0.22, 0), sc);
  T.geo(box(0.12, 0.58, rw * 2, 0, 0.29, 0).rotateZ(0.22).translate(rx - 0.25, fy + 0.3, 0), sc);
  const dx = s.gF - 0.32, dTop = B.sec(s.gF).top - 0.02;
  T.geo(box(0.5, 0.26, Math.max(0.8, beltAt(B, dx)[1] * 2 - 0.06), dx + 0.05, dTop - 0.13, 0), s.interior);
  T.geo(new THREE.TorusGeometry(0.17, 0.022, 4, 14).rotateY(Math.PI / 2).rotateZ(-0.4).translate(dx - 0.28, dTop - 0.05, -sz), 0x151517);
  if (model === 0) T.geo(box(0.02, 0.2, 0.32, 0, 0, 0).rotateZ(-0.3).translate(dx - 0.2, dTop + 0.06, 0), 0x0d1218);
  else T.geo(box(0.14, 0.06, 0.34, dx - 0.15, dTop - 0.01, -sz), 0x1a1b1d);
  // becquet de toit de la citadine
  if (model === 1) o.paint.geo(box(0.16, 0.03, s.roofW * 2 - 0.08, s.rTop + 0.05, beltAt(B, s.rTop + 0.05)[0] + curve(s.roof)(s.rTop + 0.05) + 0.015, 0), PAINT);
}

// ---------- Roues ----------

function wheelGeo(s: Spec, model: number, hi: boolean): THREE.BufferGeometry {
  const b = new Buf(), R = s.wr, w = s.tw, seg = hi ? 14 : 8, rim = R * (model === 0 ? 0.74 : 0.66);
  const z0 = w / 2 - 0.02;
  if (!hi) {   // lointain : bande de roulement et flanc extérieur seulement
    b.geo(new THREE.CylinderGeometry(R, R, w, 7, 1, true).rotateX(Math.PI / 2), TYRE);
    b.geo(new THREE.CircleGeometry(R, 7).translate(0, 0, w / 2), TYRE); b.geo(new THREE.CircleGeometry(rim, 7).translate(0, 0, w / 2 + 0.003), model === 0 ? 0x5a5e66 : 0x9ea3aa); return b.build();
  }
  const prof = [[rim, -w / 2], [R - 0.035, -w / 2], [R - 0.008, -w / 2 + 0.03], [R, 0], [R - 0.008, w / 2 - 0.03], [R - 0.035, w / 2], [rim, w / 2]];
  b.geo(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg).rotateX(Math.PI / 2), TYRE);
  // fond de jante sombre, lèvre, rayons, moyeu
  b.geo(new THREE.CircleGeometry(rim, seg).translate(0, 0, z0 - 0.06), 0x1d1e21);
  b.geo(new THREE.CircleGeometry(rim, seg).rotateY(Math.PI).translate(0, 0, -w / 2 + 0.02), 0x1d1e21);
  b.geo(new THREE.LatheGeometry([new THREE.Vector2(rim - 0.025, 0), new THREE.Vector2(rim, 0.012), new THREE.Vector2(rim + 0.004, -0.01)], seg).rotateX(Math.PI / 2).translate(0, 0, z0), model === 0 ? 0x6b7079 : 0xa9aeb5);
  b.geo(new THREE.CylinderGeometry(rim * 0.86, rim * 0.86, 0.01, seg, 1, true).rotateX(Math.PI / 2).translate(0, 0, z0 - 0.03), 0x2a2c30);
  const spokes = model === 0 ? 5 : 8, scol = model === 0 ? 0x7d828b : 0xb5bac1;
  for (let k = 0; k < spokes; k++) {
    const a = k / spokes * Math.PI * 2;
    if (model === 0) b.geo(new THREE.BoxGeometry(rim * 0.86, 0.06, 0.025).translate(rim * 0.48, 0, 0).rotateZ(0.12).rotateZ(a).translate(0, 0, z0 - 0.012), scol);
    else b.geo(new THREE.BoxGeometry(rim * 0.55, 0.035, 0.012).translate(rim * 0.62, 0, 0).rotateZ(a + 0.2).translate(0, 0, z0 - 0.004), 0x3a3d42);
  }
  if (model === 1) b.geo(new THREE.CircleGeometry(rim * 0.97, seg).translate(0, 0, z0 - 0.008), scol);
  b.geo(new THREE.CylinderGeometry(rim * 0.2, rim * 0.24, 0.03, 10).rotateX(Math.PI / 2).translate(0, 0, z0 + 0.002), model === 0 ? 0x2a2c31 : 0x8d9299);
  return b.build();
}

// ---------- Assemblage d'un modèle ----------

interface ModelGeo { paint: THREE.BufferGeometry; glass: THREE.BufferGeometry; trim: THREE.BufferGeometry; lamps: THREE.BufferGeometry; wheel: THREE.BufferGeometry; far: THREE.BufferGeometry; spec: Spec }
function buildModel(model: number): ModelGeo {
  const s = CAR_MODELS[model], B = makeBody(s);
  const o: Out = { paint: new Buf(), glass: new Buf(true), trim: new Buf(), lamps: new Buf() };
  lowerBody(B, o, true, null); greenhouse(B, o, true, null); details(B, o, model);
  // modèle lointain : un seul tampon, roues fixes, feux en aplats
  const f = new Buf(), fo: Out = { paint: f, glass: f, trim: f, lamps: f };
  lowerBody(B, fo, false, f); greenhouse(B, fo, false, f);
  const wl = wheelGeo(s, model, false), P = wl.attributes.position, N = wl.attributes.normal, C = wl.attributes.color;
  for (const [ax, z] of [[s.axF, s.wz], [s.axR, s.wz]]) for (let i = 0; i < P.count; i++) {
    const c = new THREE.Color(C.getX(i), C.getY(i), C.getZ(i)).convertLinearToSRGB().getHex();
    f.v([P.getX(i) + ax, P.getY(i) + s.wr, P.getZ(i) + z], [N.getX(i), N.getY(i), N.getZ(i)], c);
    if (i % 3 === 2) { /* copie miroir par triangle complet */ const k = i - 2; for (const q of [0, 2, 1]) { const c2 = new THREE.Color(C.getX(k + q), C.getY(k + q), C.getZ(k + q)).convertLinearToSRGB().getHex(); f.v([P.getX(k + q) + ax, P.getY(k + q) + s.wr, -(P.getZ(k + q) + z)], [N.getX(k + q), N.getY(k + q), -N.getZ(k + q)], c2); } }
  }
  if (model === 0) { decal(B, f, 0xd01818, cylR(-1.6), 0.5, 1.22, K_(0.93), K_(1.02), 3, 1); decal(B, f, 0xe8ecf2, cylF(1.95), 0.8, 1.47, K_(0.75), K_(0.8), 3, 1); }
  else { decal(B, f, 0xd01818, cylR(-1.5), 0.62, 1.18, K_(0.86), K_(1.06), 3, 1); decal(B, f, 0xe8ecf2, cylF(1.7), 0.75, 1.62, K_(0.63), K_(0.76), 3, 1); }
  return { paint: o.paint.build(), glass: o.glass.build(), trim: o.trim.build(), lamps: o.lamps.build(), wheel: wheelGeo(s, model, true), far: f.build(), spec: s };
}

// Teinte par instance appliquée seulement à une partie des sommets (masque calculé sur la couleur de sommet) :
// feux arrière rouges (s'allument au freinage) ou peinture blanche du modèle lointain.
function maskedTint<M extends THREE.Material>(m: M, mask: string): M {
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
#ifdef USE_INSTANCING_COLOR
  vColor.rgb = color.rgb * mix(vec3(1.0), instanceColor.rgb, ${mask});
#endif`);
  };
  m.customProgramCacheKey = () => mask; return m;
}

// ---------- Flotte : toutes les voitures, instanciées ----------

export interface Fleet {
  // steer : braquage (estimé du lacet si absent) ; roll, pitch : caisse. La vitesse (rotation des roues, feux stop) est déduite des positions.
  set(i: number, x: number, y: number, h: number, steer?: number, roll?: number, pitch?: number): void;
  commit(dt: number): void;
}
export const TRAFFIC_COLORS = [0xe8e6e1, 0x23262b, 0x8d9299, 0x2c4a7a, 0x7a1f24, 0xd8d2c2, 0x3d4a42, 0x9a6b3a, 0x5b6068, 0xc8ccd2];
const NEAR_MAX = 3, NEAR_DIST = 35;

export function buildFleet(scene: THREE.Scene, models: number[], colors: number[]): Fleet {
  const n = models.length, G = [buildModel(0), buildModel(1)];
  const paintMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.4, roughness: 0.32, envMapIntensity: 0.75 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, transparent: true, roughness: 0.05, metalness: 0.1, envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide });
  const trimMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.1 });
  const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 });
  const lampMat = maskedTint(new THREE.MeshBasicMaterial({ vertexColors: true }), 'step(color.g * 3.0 + 0.02, color.r)');
  const farMat = maskedTint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3 }), 'step(0.99, min(color.r, min(color.g, color.b)))');
  const cnt = [0, 1].map(k => models.filter(m => m === k).length);
  const mk = (g: THREE.BufferGeometry, m: THREE.Material, c: number, shadow = false) => { const im = new THREE.InstancedMesh(g, m, Math.max(1, c)); im.frustumCulled = false; im.castShadow = shadow; im.count = 0; scene.add(im); return im; };
  const M = G.map((g, k) => ({
    paint: mk(g.paint, paintMat, Math.min(cnt[k], NEAR_MAX), true), glass: mk(g.glass, glassMat, Math.min(cnt[k], NEAR_MAX)), trim: mk(g.trim, trimMat, Math.min(cnt[k], NEAR_MAX)),
    lamps: mk(g.lamps, lampMat, Math.min(cnt[k], NEAR_MAX)), wheel: mk(g.wheel, wheelMat, Math.min(cnt[k], NEAR_MAX) * 4), far: mk(g.far, farMat, cnt[k]), spec: g.spec,
  }));
  const white = new THREE.Color(1, 1, 1);
  for (const mm of M) for (const im of [mm.paint, mm.lamps, mm.far]) for (let k = 0; k < im.instanceMatrix.count; k++) im.setColorAt(k, white);
  const shadow = mk(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, opacity: 0.55 }), n);
  // halos des feux (additifs), 4 par voiture ; les rouges s'intensifient au freinage
  const tex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d')!, gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const hg = new THREE.BufferGeometry(), hp = new Float32Array(n * 12), hc = new Float32Array(n * 12);
  hg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.BufferAttribute(hc, 3));
  const halos = new THREE.Points(hg, new THREE.PointsMaterial({ map: tex, size: 0.9, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  halos.frustumCulled = false; scene.add(halos);
  const LAMP = [{ hx: 2.3, hy: 0.735, hz: 0.72, tx: -2.31, ty: 0.98, tz: 0.72 }, { hx: 1.97, hy: 0.7, hz: 0.6, tx: -1.99, ty: 0.98, tz: 0.7 }];

  const st = Array.from({ length: n }, () => ({ x: 0, y: 0, h: 0, vf: 0, px: NaN, py: 0, steer: 0, est: true, roll: 0, pitch: 0, spin: 0, prevVf: 0, prevH: NaN, brake: 0, hold: 0, steerEst: 0 }));
  const col = new THREE.Color(), brakeCol = new THREE.Color(4, 4, 4), off = new THREE.Color(1, 1, 1);
  const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const frustum = new THREE.Frustum(), sphere = new THREE.Sphere(new THREE.Vector3(), 3.2), pv = new THREE.Matrix4(), order: { i: number; d: number }[] = [];
  const rot = new THREE.Matrix4(), sz = new THREE.Vector3();

  function assign(camera: THREE.Camera) {
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pv);
    order.length = 0;
    const cp = camera.position;
    for (let i = 0; i < n; i++) { const c = st[i]; sphere.center.set(c.x, 0.8, -c.y); if (!frustum.intersectsSphere(sphere)) continue; order.push({ i, d: sphere.center.distanceTo(cp) }); }
    order.sort((a, b) => a.d - b.d);
    for (const mm of M) { mm.paint.count = mm.glass.count = mm.trim.count = mm.lamps.count = mm.wheel.count = mm.far.count = 0; }
    shadow.count = 0;
    let nearN = 0;
    for (const { i, d } of order) {
      const c = st[i], mm = M[models[i]], sp = mm.spec, isNear = nearN < NEAR_MAX && d < NEAR_DIST;
      p.set(c.x, groundAt(c.x, c.y), -c.y); q.setFromAxisAngle(up, c.h); base.compose(p, q, one);   // sur un dallage : sur la bordure (T16 D-2)
      p.set(0, 0, 0); q.setFromEuler(e.set(c.roll, 0, c.pitch)); tmp.compose(p, q, one); m4.multiplyMatrices(base, tmp);
      col.setHex(colors[i]);
      if (isNear) {
        nearN++; const k = mm.paint.count++;
        mm.glass.count++; mm.trim.count++; mm.lamps.count++;
        for (const im of [mm.paint, mm.glass, mm.trim, mm.lamps]) im.setMatrixAt(k, m4);
        mm.paint.setColorAt(k, col); mm.lamps.setColorAt(k, c.brake > 0.5 ? brakeCol : off);
        for (let w = 0; w < 4; w++) {
          const fr = w < 2, right = w % 2 === 0, sgn = right ? 1 : -1;
          p.set(fr ? sp.axF : sp.axR, sp.wr, sgn * sp.wz);
          q.setFromEuler(e.set(0, (fr ? c.steer : 0) + (right ? 0 : Math.PI), 0, 'YXZ')); tmp.compose(p, q, one);
          tmp.multiply(rot.makeRotationZ(right ? c.spin : -c.spin)); mm.wheel.setMatrixAt(mm.wheel.count++, tmp.premultiply(base));
        }
      } else { const k = mm.far.count++; mm.far.setMatrixAt(k, base); mm.far.setColorAt(k, col); }
      const L = sp.xF - sp.xR + 0.7, W = sp.hw.reduce((a, b) => Math.max(a, b[1]), 0) * 2 + 0.55;
      p.set(0, 0, 0); q.identity(); tmp.compose(p, q, sz.set(L, 1, W)); shadow.setMatrixAt(shadow.count++, tmp.premultiply(base));
    }
    for (const mm of M) for (const im of [mm.paint, mm.glass, mm.trim, mm.lamps, mm.wheel, mm.far]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    shadow.instanceMatrix.needsUpdate = true;
  }
  const prev = scene.onBeforeRender;
  scene.onBeforeRender = (r, sc, camera, ...rest) => { prev.call(scene, r, sc, camera, ...rest); assign(camera); };

  return {
    set(i, x, y, h, steer, roll = 0, pitch = 0) { const c = st[i]; c.x = x; c.y = y; c.h = h; c.roll = roll; c.pitch = pitch; c.est = steer === undefined; if (steer !== undefined) c.steer = steer; },
    commit(dt) {
      for (let i = 0; i < n; i++) {
        const c = st[i], sp = M[models[i]].spec;
        if (dt > 0) {
          // vitesse longitudinale lissée, d'après le déplacement depuis l'image précédente (vaut aussi pour les voitures distantes)
          const v = Number.isNaN(c.px) ? 0 : ((c.x - c.px) * Math.cos(c.h) + (c.y - c.py) * Math.sin(c.h)) / dt;
          c.px = c.x; c.py = c.y; c.vf += (Math.max(-60, Math.min(60, v)) - c.vf) * Math.min(1, dt * 12);
          c.spin = (c.spin - c.vf * dt / sp.wr) % (Math.PI * 2);
          // feux stop : décélération franche, ou arrêt juste après un freinage
          const acc = (c.vf - c.prevVf) / dt, braking = (c.vf > 0.3 && acc < -2.2) || (c.vf < -0.3 && acc > 2.2);
          if (braking) c.hold = 0.35; else if (Math.abs(c.vf) < 0.3 && c.hold > 0) c.hold = 0.35; else c.hold -= dt;
          c.brake = c.hold > 0 ? 1 : 0;
          if (c.est) { // braquage estimé du lacet pour la circulation
            const yaw = Number.isNaN(c.prevH) ? 0 : Math.atan2(Math.sin(c.h - c.prevH), Math.cos(c.h - c.prevH)) / dt;
            const target = Math.abs(c.vf) > 0.5 ? Math.max(-0.5, Math.min(0.5, Math.atan((sp.axF - sp.axR) * yaw / c.vf))) : c.steerEst;
            c.steerEst += (target - c.steerEst) * Math.min(1, dt * 6); c.steer = c.steerEst;
          }
          c.prevVf = c.vf; c.prevH = c.h;
        }
        const L = LAMP[models[i]], cx = Math.cos(c.h), cy = Math.sin(c.h), bk = c.brake ? 1 : 0.32;
        for (let k = 0; k < 4; k++) {
          const head = k < 2, f = head ? L.hx : L.tx, sd = (k % 2 ? 1 : -1) * (head ? L.hz : L.tz), o = (i * 4 + k) * 3;
          hp[o] = c.x + cx * f + cy * sd; hp[o + 1] = head ? L.hy : L.ty; hp[o + 2] = -(c.y + cy * f - cx * sd);
          if (head) { hc[o] = 1; hc[o + 1] = 0.9; hc[o + 2] = 0.72; } else { hc[o] = bk; hc[o + 1] = 0.1 * bk; hc[o + 2] = 0.07 * bk; }
        }
      }
      hg.attributes.position.needsUpdate = true; hg.attributes.color.needsUpdate = true;
    },
  };
}
