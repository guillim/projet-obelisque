// Décor de l'Assaut (T1433) : cuisson de la lumière. Chaque feuille de chaque pose reçoit un rectangle ; deux cartes : soleil (fine) et rebond (deux fois plus lâche).
import { Worker } from 'node:worker_threads';
import { MATIERES, NOMS } from './matieres.mjs';
import { arbre } from './rayons.mjs';

export const LG = 1024, HG = 768;
const SAB = (T, n) => new T(new SharedArrayBuffer(n * T.BYTES_PER_ELEMENT)), lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
/** Nombre de pas d'une feuille : 0 (un seul point) pour les miettes, sinon assez pour la densité `d` (points fins par mètre). */
export const pasDe = (l, f, d) => { const x = l * f * d / 2; return x < 0.4 ? 0 : Math.max(1, Math.min(Math.round(x), 500)); };
/** Range toutes les feuilles ; la densité baisse jusqu'à ce que tout tienne. Rend { d, rects: [pose][feuille] = [x, y, nx, ny] }. */
export function ranger(S) {
  const essai = d => {
    const L = []; S.poses.forEach((p, i) => p.m.feuilles.forEach((f, j) => { const e = Math.max(Math.abs(p.e[0]), Math.abs(p.e[1])); L.push([pasDe(f.l * e, f.f, d) + 1, pasDe(f.h, f.f, d) + 1, i, j]); }));
    L.sort((a, b) => b[1] - a[1] || b[0] - a[0]); const R = S.poses.map(p => new Array(p.m.feuilles.length).fill(null));
    // étagères ; sous une feuille plus basse que l'étagère, on empile tant qu'il reste de la hauteur
    let y = 0, x = 0, h = 0, col = null;
    for (const [w, k, i, j] of L) {
      if (col && col.w >= w && col.y + k <= y + h) { R[i][j] = [col.x, col.y, w - 1, k - 1]; col.y += k; continue; }
      if (x + w > LG) { y += h; x = 0; h = 0; } if (!h) h = k; if (y + h > HG || w > LG) return null;
      R[i][j] = [x, y, w - 1, k - 1]; col = { x, y: y + k, w }; x += w;
    }
    return R;
  };
  let a = 2, b = 24, R = null, d = 0; for (let i = 0; i < 14; i++) { const m = (a + b) / 2, r = essai(m); if (r) { a = m; d = m; R = r; } else b = m; }
  return { d, rects: R };
}
/** Géométrie dans le monde : triangles, normales, place dans la carte (en points du rebond), matière. */
function monde(S, rects) {
  let n = 0; for (const p of S.poses) n += p.m.i.length / 3; const P = new Float32Array(9 * n), N = new Float32Array(9 * n), lm = SAB(Float32Array, 6 * n), mat = SAB(Uint8Array, n), fn = SAB(Float32Array, 3 * n); let t = 0, nPlein = 0;
  // les pochoirs viennent après : ils reçoivent la lumière sans l'arrêter
  for (const pochoir of [false, true]) { if (pochoir) nPlein = t; S.poses.forEach((p, ip) => {
    const c = Math.cos(p.cap), s = Math.sin(p.cap), m = p.m, [ex, ey, ez] = p.e;
    for (let k = 0; k < m.i.length; k += 3) {
      if ((MATIERES[NOMS[m.m[m.i[k]]]].couche === 8) !== pochoir) continue;
      for (let q = 0; q < 3; q++) {
        const v = m.i[k + q], x = m.p[3 * v] * ex, y = m.p[3 * v + 1] * ey, r = rects[ip][m.ch[v]], f = m.feuilles[m.ch[v]]; P.set([p.x + x * c - y * s, p.y + x * s + y * c, p.z + m.p[3 * v + 2] * ez], 9 * t + 3 * q);
        const a = m.n[3 * v] / ex, b = m.n[3 * v + 1] / ey, d = m.n[3 * v + 2] / ez, l = Math.hypot(a, b, d) || 1; N.set([(a * c - b * s) / l, (a * s + b * c) / l, d / l], 9 * t + 3 * q);
        lm[6 * t + 2 * q] = r[0] + 0.5 + m.cu[2 * v] / f.l * r[2]; lm[6 * t + 2 * q + 1] = r[1] + 0.5 + m.cu[2 * v + 1] / f.h * r[3];
      }
      const o = 9 * t, ax = P[o + 3] - P[o], ay = P[o + 4] - P[o + 1], az = P[o + 5] - P[o + 2], bx = P[o + 6] - P[o], by = P[o + 7] - P[o + 1], bz = P[o + 8] - P[o + 2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1;
      fn.set([nx / l, ny / l, nz / l], 3 * t); mat[t] = m.m[m.i[k]]; t++;
    }
  }); }
  return { n: t, nPlein, P: P.subarray(0, 9 * t), N, lm, mat, fn };
}
/** Feuille plus étroite qu'un point : on vise son axe, jamais son bord, qui touche le mur du fond et verrait le soleil derrière lui. */
function milieu(px, py, ax, ay, bx, by) {
  const la = ax * ax + ay * ay, lb = bx * bx + by * by, pince = (x, a, b) => Math.min(b, Math.max(a, x));
  if (la > 1e-6) { const c = (bx * ax + by * ay) / la; return [pince((px * ax + py * ay) / la, Math.min(0, c), Math.max(1, c)) - 0.5 * c, 0.5]; }
  return lb > 1e-6 ? [0.5, pince((px * bx + py * by) / lb, 0, 1)] : [0.33, 0.33];
}
/** Point du monde derrière chaque point de la carte d'échelle `e` (1 : rebond, 2 : soleil). */
function points(G, rects, e) {
  const W = LG * e, H = HG * e, pos = SAB(Float32Array, 3 * W * H), nor = SAB(Float32Array, 3 * W * H), dist = new Float32Array(W * H).fill(1e9), mat = new Uint8Array(W * H).fill(255);
  const pince = (u, v) => { let a = Math.max(u, 0), b = Math.max(v, 0); const s = a + b; if (s > 1) { const d = (s - 1) / 2; a = Math.max(a - d, 0); b = Math.max(b - d, 0); const r = a + b; if (r > 1) { a /= r; b /= r; } } return [a, b]; };
  for (let t = 0; t < G.n; t++) {
    const q = [0, 1, 2, 3, 4, 5].map(k => G.lm[6 * t + k] * e), x0 = Math.max(0, Math.floor(Math.min(q[0], q[2], q[4]) - 1)), x1 = Math.min(W - 1, Math.ceil(Math.max(q[0], q[2], q[4]))), y0 = Math.max(0, Math.floor(Math.min(q[1], q[3], q[5]) - 1)), y1 = Math.min(H - 1, Math.ceil(Math.max(q[1], q[3], q[5])));
    const ax = q[2] - q[0], ay = q[3] - q[1], bx = q[4] - q[0], by = q[5] - q[1], det = ax * by - ay * bx;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5 - q[0], py = y + 0.5 - q[1]; let u, v; const plat = Math.abs(det) < 1e-6; if (plat) [u, v] = milieu(px, py, ax, ay, bx, by); else { u = (px * by - py * bx) / det; v = (ax * py - ay * px) / det; } const dedans = plat || u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6; if (!dedans) [u, v] = pince(u, v);
      const dx = px - ax * u - bx * v, dy = py - ay * u - by * v, d = dx * dx + dy * dy, o = y * W + x; if (d >= dist[o] || d > 2.2) continue; dist[o] = d; const l = 1 - u - v, i = 9 * t; mat[o] = G.mat[t]; let nx = 0, ny = 0, nz = 0;
      for (let k = 0; k < 3; k++) { pos[3 * o + k] = G.P[i + k] * l + G.P[i + 3 + k] * u + G.P[i + 6 + k] * v; } nx = G.N[i] * l + G.N[i + 3] * u + G.N[i + 6] * v; ny = G.N[i + 1] * l + G.N[i + 4] * u + G.N[i + 7] * v; nz = G.N[i + 2] * l + G.N[i + 5] * u + G.N[i + 8] * v; const r = Math.hypot(nx, ny, nz) || 1; nor[3 * o] = nx / r; nor[3 * o + 1] = ny / r; nor[3 * o + 2] = nz / r;
    }
  }
  return { pos, nor, mat, W, H };
}
/** Cuit tout. `q` : { soleil, rebond } rayons par point. Rend les cartes, les points du rebond et l'arbre (repris par `controle.mjs`). */
export async function cuire(S, q, dire = () => {}) {
  for (const m of S.modeles) { m.matDe = new Array(m.feuilles.length).fill(0); for (let v = 0; v < m.nv; v++) m.matDe[m.ch[v]] = m.m[v]; }
  const { d, rects } = ranger(S), G = monde(S, rects), A = arbre(G.P.subarray(0, 9 * G.nPlein)); dire(`densité ${d.toFixed(1)} points/m, ${G.n} triangles`);
  const albedo = SAB(Float32Array, 4 * NOMS.length); NOMS.forEach((k, i) => { const M = MATIERES[k]; for (let j = 0; j < 3; j++) albedo[4 * i + j] = lin(M.c[j]) * 0.82; albedo[4 * i + 3] = M.genre === 2 ? 3 : 0; });
  const f1 = points(G, rects, 1), f2 = points(G, rects, 2), soleil = SAB(Uint8Array, f2.W * f2.H), rebond = SAB(Float32Array, 3 * LG * HG), sortie = SAB(Float32Array, 4 * LG * HG);
  const F = Array.from({ length: q.fils ?? 4 }, () => new Worker(new URL('./fil.mjs', import.meta.url), { workerData: { arbre: A, triLm: G.lm, triMat: G.mat, triN: G.fn, albedo, lampes: S.lampes, lg: LG, hg: HG, soleil, rebond } }));
  const passe = (n, t) => new Promise((ok, ko) => { let de = 0, en = 0; const pas = 8192, suite = w => { if (de >= n) { if (!en) ok(); return; } const a = Math.min(n, de + pas); en++; w.postMessage({ ...t, de, a }); de = a; }; for (const w of F) { w.removeAllListeners(); w.on('error', ko); w.on('message', () => { en--; suite(w); }); suite(w); } });
  await passe(f2.W * f2.H, { genre: 'soleil', pos: f2.pos, nor: f2.nor, sortie: soleil, n: q.soleil, angle: 0.016 }); dire('soleil');
  for (let k = 0; k < 3; k++) { await passe(LG * HG, { genre: 'rebond', pos: f1.pos, nor: f1.nor, sortie, n: k === 2 ? q.rebond : q.rebond >> 1, passe: k + 3, finale: k === 2 }); adoucir(sortie, rects, k === 2 ? 2 : 1); for (let i = 0; i < LG * HG; i++) for (let j = 0; j < 3; j++) rebond[3 * i + j] = sortie[4 * i + j]; dire('rebond ' + (k + 1)); }
  for (const w of F) w.terminate();
  return { d, rects, G, arbre: A, soleil, rebond, libre: Float32Array.from({ length: LG * HG }, (_, i) => sortie[4 * i + 3]), points: f1, fins: f2 };
}
/** Débruitage dans chaque feuille, sans jamais déborder sur la voisine. */
function adoucir(C, rects, tours) {
  for (const R of rects) for (const r of R) {
    if (!r || (r[2] < 1 && r[3] < 1)) continue; const w = r[2] + 1, h = r[3] + 1, t = new Float32Array(4 * w * h);
    for (let k = 0; k < tours; k++) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; const a = [0, 0, 0, 0]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = Math.min(w - 1, Math.max(0, x + i)), Y = Math.min(h - 1, Math.max(0, y + j)), p = (i ? 1 : 2) * (j ? 1 : 2), o = 4 * ((r[1] + Y) * LG + r[0] + X); s += p; for (let q = 0; q < 4; q++) a[q] += C[o + q] * p; } for (let q = 0; q < 4; q++) t[4 * (y * w + x) + q] = a[q] / s; } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let q = 0; q < 4; q++) C[4 * ((r[1] + y) * LG + r[0] + x) + q] = t[4 * (y * w + x) + q]; }
  }
}
