// Décor de l'Assaut (T1433) : lancer de rayons sur tableaux plats (partagés entre les fils de cuisson). Arbre de boîtes, coupe à l'aire.
const SAB = (T, n) => new T(new SharedArrayBuffer(n * T.BYTES_PER_ELEMENT));
/** Construit l'arbre : `P` = 9 nombres par triangle (sommets), rend { noeuds (6 bornes), liens (2), tri (ordre), geo (sommet + deux arêtes) }. */
export function arbre(P) {
  const n = P.length / 9, ordre = new Int32Array(n).map((_, i) => i), lo = new Float32Array(3 * n), hi = new Float32Array(3 * n), ce = new Float32Array(3 * n);
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const a = P[9 * t + k], b = P[9 * t + 3 + k], c = P[9 * t + 6 + k]; lo[3 * t + k] = Math.min(a, b, c); hi[3 * t + k] = Math.max(a, b, c); ce[3 * t + k] = (lo[3 * t + k] + hi[3 * t + k]) / 2; }
  const noeuds = SAB(Float32Array, 12 * n), liens = SAB(Int32Array, 4 * n); let nb = 1; const B = 12;
  const pile = [[0, 0, n]];
  while (pile.length) {
    const [id, d, f] = pile.pop(), m = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = d; i < f; i++) { const t = ordre[i]; for (let k = 0; k < 3; k++) { m[k] = Math.min(m[k], lo[3 * t + k]); m[k + 3] = Math.max(m[k + 3], hi[3 * t + k]); c[k] = Math.min(c[k], ce[3 * t + k]); c[k + 3] = Math.max(c[k + 3], ce[3 * t + k]); } }
    for (let k = 0; k < 3; k++) { noeuds[6 * id + k] = m[k] - 1e-4; noeuds[6 * id + k + 3] = m[k + 3] + 1e-4; }
    let mieux = Infinity, axe = -1, coupe = 0;
    if (f - d > 3) for (let k = 0; k < 3; k++) {
      const e = c[k + 3] - c[k]; if (e < 1e-5) continue; const N = new Int32Array(B), b = Array.from({ length: B }, () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
      for (let i = d; i < f; i++) { const t = ordre[i], q = Math.min(B - 1, ((ce[3 * t + k] - c[k]) / e * B) | 0), z = b[q]; N[q]++; for (let j = 0; j < 3; j++) { z[j] = Math.min(z[j], lo[3 * t + j]); z[j + 3] = Math.max(z[j + 3], hi[3 * t + j]); } }
      const aire = z => { const x = z[3] - z[0], y = z[4] - z[1], w = z[5] - z[2]; return x < 0 ? 0 : x * y + y * w + w * x; }, droite = new Float64Array(B); let a = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], s = 0; const un = (p, q) => p.map((v, j) => j < 3 ? Math.min(v, q[j]) : Math.max(v, q[j]));
      for (let q = B - 1; q > 0; q--) { a = un(a, b[q]); s += N[q]; droite[q] = aire(a) * s; } a = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; s = 0;
      for (let q = 0; q < B - 1; q++) { a = un(a, b[q]); s += N[q]; const v = aire(a) * s + droite[q + 1]; if (s && s < f - d && v < mieux) { mieux = v; axe = k; coupe = c[k] + e * (q + 1) / B; } }
    }
    if (axe < 0) { if (f - d > 8) { const mi = (d + f) >> 1, g = nb; nb += 2; liens[2 * id] = g; liens[2 * id + 1] = 0; pile.push([g, d, mi], [g + 1, mi, f]); } else { liens[2 * id] = d; liens[2 * id + 1] = f - d; } continue; }
    let i = d, j = f - 1; while (i <= j) { if (ce[3 * ordre[i] + axe] < coupe) i++; else { const t = ordre[i]; ordre[i] = ordre[j]; ordre[j--] = t; } }
    if (i === d || i === f) i = (d + f) >> 1; const g = nb; nb += 2; liens[2 * id] = g; liens[2 * id + 1] = 0; pile.push([g, d, i], [g + 1, i, f]);
  }
  const tri = SAB(Int32Array, n), geo = SAB(Float32Array, 9 * n);
  for (let i = 0; i < n; i++) { const t = ordre[i]; tri[i] = t; for (let k = 0; k < 3; k++) { geo[9 * i + k] = P[9 * t + k]; geo[9 * i + 3 + k] = P[9 * t + 3 + k] - P[9 * t + k]; geo[9 * i + 6 + k] = P[9 * t + 6 + k] - P[9 * t + k]; } }
  return { noeuds, liens, tri, geo };
}
/** Lanceur : `coup(ox, oy, oz, dx, dy, dz, max, ombre)` rend la distance (ou −1) ; `L.t` triangle, `L.u`, `L.v` coordonnées, `L.dos` vrai si touché par l'arrière. */
export function lanceur({ noeuds, liens, tri, geo }) {
  const pile = new Int32Array(96), L = { t: -1, u: 0, v: 0, dos: false };
  L.coup = (ox, oy, oz, dx, dy, dz, max, ombre) => {
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let n = 0, mieux = max, touche = false; pile[n++] = 0;
    while (n) {
      const id = pile[--n], b = 6 * id; let a = (noeuds[b] - ox) * ix, c = (noeuds[b + 3] - ox) * ix, t0 = Math.min(a, c), t1 = Math.max(a, c);
      a = (noeuds[b + 1] - oy) * iy; c = (noeuds[b + 4] - oy) * iy; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); a = (noeuds[b + 2] - oz) * iz; c = (noeuds[b + 5] - oz) * iz; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
      if (t1 < Math.max(t0, 0) || t0 > mieux) continue;
      const g = liens[2 * id], k = liens[2 * id + 1];
      if (!k) { const ax = noeuds[6 * g] + noeuds[6 * g + 3] - noeuds[6 * g + 6] - noeuds[6 * g + 9], ay = noeuds[6 * g + 1] + noeuds[6 * g + 4] - noeuds[6 * g + 7] - noeuds[6 * g + 10], az = noeuds[6 * g + 2] + noeuds[6 * g + 5] - noeuds[6 * g + 8] - noeuds[6 * g + 11]; if (ax * dx + ay * dy + az * dz > 0) { pile[n++] = g; pile[n++] = g + 1; } else { pile[n++] = g + 1; pile[n++] = g; } continue; }
      for (let i = g; i < g + k; i++) {
        const q = 9 * i, e1x = geo[q + 3], e1y = geo[q + 4], e1z = geo[q + 5], e2x = geo[q + 6], e2y = geo[q + 7], e2z = geo[q + 8], px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-10 && det < 1e-10) continue; const inv = 1 / det, sx = ox - geo[q], sy = oy - geo[q + 1], sz = oz - geo[q + 2], u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t <= 1e-4 || t >= mieux) continue; if (ombre) return t; mieux = t; touche = true; L.t = tri[i]; L.u = u; L.v = v; L.dos = det < 0;
      }
    }
    return touche ? mieux : -1;
  };
  return L;
}
