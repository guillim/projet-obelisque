// Décor de l'Assaut (T1433) : un fil de cuisson. Passe « soleil » (visibilité du disque) ou « rebond » (ciel, murs voisins, lampes).
import { parentPort, workerData as D } from 'node:worker_threads';
import { lanceur } from './rayons.mjs';
import { ECLAT, SOLEIL, ciel } from './lumiere.mjs';

const R = lanceur(D.arbre), { triLm, triMat, triN, albedo, lampes, lg, hg, soleil, rebond } = D, EPS = 0.012;
const s0 = Math.hypot(SOLEIL[0], SOLEIL[1]), A = [-SOLEIL[1] / s0, SOLEIL[0] / s0, 0], B = [SOLEIL[1] * A[2] - SOLEIL[2] * A[1], SOLEIL[2] * A[0] - SOLEIL[0] * A[2], SOLEIL[0] * A[1] - SOLEIL[1] * A[0]];
const bruit = (i, j) => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };
function passeSoleil({ de, a, pos, nor, sortie, n, angle }) {
  for (let i = de; i < a; i++) {
    const nx = nor[3 * i], ny = nor[3 * i + 1], nz = nor[3 * i + 2]; if (!nx && !ny && !nz) continue; const c = nx * SOLEIL[0] + ny * SOLEIL[1] + nz * SOLEIL[2]; if (c < -0.12) { sortie[i] = 0; continue; }
    const ox = pos[3 * i] + nx * EPS, oy = pos[3 * i + 1] + ny * EPS, oz = pos[3 * i + 2] + nz * EPS, f = bruit(i, 1) * 6.28; let v = 0;
    for (let k = 0; k < n; k++) { const r = angle * Math.sqrt((k + 0.5) / n), w = f + k * 2.399963, p = r * Math.cos(w), q = r * Math.sin(w); if (R.coup(ox, oy, oz, SOLEIL[0] + A[0] * p + B[0] * q, SOLEIL[1] + A[1] * p + B[1] * q, SOLEIL[2] + B[2] * q, 200, true) < 0) v++; }
    sortie[i] = Math.round(v / n * 255);
  }
}
function passeRebond({ de, a, pos, nor, sortie, n, passe, finale }) {
  for (let i = de; i < a; i++) {
    const nx = nor[3 * i], ny = nor[3 * i + 1], nz = nor[3 * i + 2]; if (!nx && !ny && !nz) continue;
    const ox = pos[3 * i] + nx * EPS, oy = pos[3 * i + 1] + ny * EPS, oz = pos[3 * i + 2] + nz * EPS, sg = nz >= 0 ? 1 : -1, q = -1 / (sg + nz), e = nx * ny * q, tx = 1 + sg * nx * nx * q, ty = sg * e, tz = -sg * nx, bx = e, by = sg + ny * ny * q, bz = -ny, f1 = bruit(i, passe), f2 = bruit(passe, i); let r = 0, g = 0, b = 0, libre = 0;
    for (let k = 0; k < n; k++) {
      const u = (k + f1) / n, w = 2 * Math.PI * ((k * 0.618034 + f2) % 1), s = Math.sqrt(u), c = Math.sqrt(1 - u), p = s * Math.cos(w), m = s * Math.sin(w), dx = tx * p + bx * m + nx * c, dy = ty * p + by * m + ny * c, dz = tz * p + bz * m + nz * c, d = R.coup(ox, oy, oz, dx, dy, dz, 300, false);
      if (d < 0) { const C = ciel(dx, dy, dz); r += C[0]; g += C[1]; b += C[2]; libre++; continue; } libre += Math.min(d / 2.5, 1) * 0.6; if (R.dos) continue;
      const t = R.t, l = 1 - R.u - R.v, x = Math.min(lg - 1, triLm[6 * t] * l + triLm[6 * t + 2] * R.u + triLm[6 * t + 4] * R.v), y = Math.min(hg - 1, triLm[6 * t + 1] * l + triLm[6 * t + 3] * R.u + triLm[6 * t + 5] * R.v), o = (y | 0) * lg + (x | 0), so = ((2 * y) | 0) * 2 * lg + ((2 * x) | 0), M = 4 * triMat[t], em = albedo[M + 3], cs = Math.max(triN[3 * t] * SOLEIL[0] + triN[3 * t + 1] * SOLEIL[1] + triN[3 * t + 2] * SOLEIL[2], 0) * soleil[so] / 255;
      r += albedo[M] * (ECLAT[0] * cs + rebond[3 * o]) + em * 1.0; g += albedo[M + 1] * (ECLAT[1] * cs + rebond[3 * o + 1]) + em * 0.6; b += albedo[M + 2] * (ECLAT[2] * cs + rebond[3 * o + 2]) + em * 0.25;
    }
    r /= n; g /= n; b /= n;
    for (const L of lampes) { const dx = L.p[0] - ox, dy = L.p[1] - oy, dz = L.p[2] - oz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 64) continue; const d = Math.sqrt(d2), c = (dx * nx + dy * ny + dz * nz) / d; if (c <= 0) continue; if (d > 0.35 && R.coup(ox, oy, oz, dx / d, dy / d, dz / d, d - 0.3, true) >= 0) continue; const v = L.e * c / (d2 + 0.6) * Math.max(1 - d2 / 64, 0); r += L.c[0] * v; g += L.c[1] * v; b += L.c[2] * v; }
    sortie[4 * i] = r; sortie[4 * i + 1] = g; sortie[4 * i + 2] = b; if (finale) sortie[4 * i + 3] = libre / n;
  }
}
parentPort.on('message', t => { (t.genre === 'soleil' ? passeSoleil : passeRebond)(t); parentPort.postMessage(1); });
