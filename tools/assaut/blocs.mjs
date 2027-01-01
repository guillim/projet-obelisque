// Décor de l'Assaut (T1433) : blocs d'affichage. Chaque pièce unique est découpée par bloc ; puis, pour chaque case de 4 m, la liste des blocs qu'on peut voir.
import { MATIERES, NOMS } from './matieres.mjs';
import { Modele, hasard } from './fabrique.mjs';
import { lanceur } from './rayons.mjs';

export const BLOCS = ['parvis', 'couloir-o', 'couloir-e', 'so', 's', 'se', 'o', 'c', 'e', 'no', 'n', 'ne', 'cour-o', 'cour-e', 'eglise', 'pied', 'dome', 'pochoirs'], POCHOIRS = BLOCS.length - 1;
const decal = mat => MATIERES[NOMS[mat]].couche === 8;
export function blocDe(x, y, z, calque) {
  if (calque) return z < 16 && y < 84 ? 15 : 16; if (y < -41.05) return x < -12.02 ? 1 : x > 12.02 ? 2 : 0;
  if (y > 41.05) return y > 69.55 ? 15 : x < -12.95 ? 12 : x > 12.95 ? 13 : 14;
  return 3 + (y < -14 ? 0 : y < 14 ? 3 : 6) + (x < -13.5 ? 0 : x < 13.5 ? 1 : 2);
}
/** Rend la liste des poses à écrire : { m, x, y, z, cap, e, clair, rects, bloc }. */
/** Écrits à la fin de leur bloc, retirés au-delà de 30 m (client/src/assaut/decor/blocs.ts) : 1, voûtes et dos d'arcs, gardés pour qui est sous la galerie ; 2, petits objets et chants. */
const VOUTES = ['voute', 'voute-coin', 'travee-fin'], PETITS = ['lanterne', 'seau', 'touret', 'rouleau', 'eclats', 'madrier', 'pigeon', 'ampoule'];
export function decouper(S, rects) {
  const fois = new Map(); for (const p of S.poses) fois.set(p.m, (fois.get(p.m) ?? 0) + 1); const sortie = [];
  S.poses.forEach((p, ip) => {
    const m = p.m, c = Math.cos(p.cap), s = Math.sin(p.cap), monde = (x, y, z) => [p.x + (x * p.e[0]) * c - (y * p.e[1]) * s, p.y + (x * p.e[0]) * s + (y * p.e[1]) * c, p.z + z * p.e[2]];
    const bo = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let v = 0; v < m.nv; v++) for (let k = 0; k < 3; k++) { bo[k] = Math.min(bo[k], m.p[3 * v + k]); bo[k + 3] = Math.max(bo[k + 3], m.p[3 * v + k]); }
    if (fois.get(m) > 1) { const q = monde((bo[0] + bo[3]) / 2, (bo[1] + bo[4]) / 2, (bo[2] + bo[5]) / 2); sortie.push({ ...p, rects: rects[ip], bloc: blocDe(...q, p.calque) }); return; }
    const so = m.feuilles.map(() => [0, 0, 0, 0]), de = []; for (let v = 0; v < m.nv; v++) { const a = so[m.ch[v]]; a[0] += m.p[3 * v]; a[1] += m.p[3 * v + 1]; a[2] += m.p[3 * v + 2]; a[3]++; }
    const B = so.map((a, j) => { const q = monde(a[0] / a[3], a[1] / a[3], a[2] / a[3]); return decal(m.matDe[j]) ? POCHOIRS : blocDe(...q, p.calque); });
    for (const b of [...new Set(B)].sort((x, y) => x - y)) {
      const n = new Modele(m.nom + ':' + b), num = new Map(), ch = new Map(), r = [];
      for (const v of m.i) { if (B[m.ch[v]] !== b) continue; if (!num.has(v)) { num.set(v, num.size); if (!ch.has(m.ch[v])) { ch.set(m.ch[v], ch.size); r.push(rects[ip][m.ch[v]]); n.feuilles.push(m.feuilles[m.ch[v]]); } for (let k = 0; k < 3; k++) { n.p.push(m.p[3 * v + k]); n.n.push(m.n[3 * v + k]); } n.uv.push(m.uv[2 * v], m.uv[2 * v + 1]); n.cu.push(m.cu[2 * v], m.cu[2 * v + 1]); n.ch.push(ch.get(m.ch[v])); n.m.push(m.m[v]); n.w.push(m.w[v]); } n.i.push(num.get(v)); }
      de.push({ ...p, m: n, rects: r, bloc: b });
    }
    sortie.push(...de);
  });
  for (const p of sortie) { const nom = p.m.nom.replace(/:\d+$/, ''); p.rang = VOUTES.includes(nom) ? 1 : PETITS.includes(nom) || nom.endsWith('-fin') ? 2 : 0; }
  return sortie;
}
/** Bloc de chaque triangle du monde, dans l'ordre de `monde()` de la cuisson. */
function blocsDesTriangles(G) {
  const B = new Uint8Array(G.n); for (let t = 0; t < G.n; t++) { const c = k => (G.P[9 * t + k] + G.P[9 * t + 3 + k] + G.P[9 * t + 6 + k]) / 3; B[t] = blocDe(c(0), c(1), c(2), c(1) > 82.5 && (Math.abs(c(0)) < 17.6 || c(2) > 8) ? 1 : 0); } return B;
}
export const CASE = 4, NX = 16, NY = 36, X0 = -32, Y0 = -60;
/** Blocs visibles de chaque case, voisines comprises. Rayons tirés d'œils placés hors des boîtes pleines. */
export function visibles(G, arbre, BOITES) {
  const L = lanceur(arbre), B = blocsDesTriangles(G), h = hasard(77), T = new Uint32Array(NX * NY), nb = POCHOIRS, aires = Array.from({ length: nb }, () => []);
  for (let t = 0; t < G.nPlein; t++) aires[B[t]].push(t); const dedans = (x, y, z) => BOITES.some(b => x > b.x0 - 0.05 && x < b.x1 + 0.05 && y > b.y0 - 0.05 && y < b.y1 + 0.05 && z > b.z0 && z < b.z1);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    let v = 0;
    for (let k = 0, e = 0; k < 40 && e < 10; k++) {
      const x = X0 + (i + h()) * CASE, y = Y0 + (j + h()) * CASE, z = [1.0, 1.65, 1.65, 2.4, 4.7][k % 5]; if (dedans(x, y, z) || Math.abs(x) > 31) continue; e++;
      for (let q = 0; q < 260; q++) { const w = h() * 2 * Math.PI, s = (h() - 0.28) * 1.1, c = Math.sqrt(Math.max(0, 1 - s * s)); if (L.coup(x, y, z, Math.cos(w) * c, Math.sin(w) * c, s, 400, false) > 0) v |= 1 << B[L.t]; }
      for (let b = 0; b < nb; b++) for (let q = 0; q < 70 && !(v >> b & 1); q++) { const t = aires[b][(h() * aires[b].length) | 0], a = h(), c = h() * (1 - a), p = [0, 1, 2].map(o => G.P[9 * t + o] * (1 - a - c) + G.P[9 * t + 3 + o] * a + G.P[9 * t + 6 + o] * c), d = [p[0] - x, p[1] - y, p[2] - z], l = Math.hypot(...d), r = L.coup(x, y, z, d[0] / l, d[1] / l, d[2] / l, l - 0.05, false); if (r < 0 && G.fn[3 * t] * d[0] + G.fn[3 * t + 1] * d[1] + G.fn[3 * t + 2] * d[2] < 0) v |= 1 << b; }
    }
    T[j * NX + i] = v;
  }
  return Uint32Array.from(T, (_, o) => { const i = o % NX, j = (o / NX) | 0; let v = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (i + a >= 0 && i + a < NX && j + b >= 0 && j + b < NY) v |= T[(j + b) * NX + i + a]; return v | 1 << POCHOIRS; });
}
/** Soleil à hauteur d'homme, tous les mètres, sur quatre hauteurs : pour la poussière et les personnages. */
export function grilleSoleil(arbre, S, E) {
  const L = lanceur(arbre), nx = E.x1 - E.x0, ny = E.y1 - E.y0, T = new Uint8Array(nx * ny * 4); let o = 0;
  for (const z of [0.5, 1.5, 2.6, 4]) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let v = 0; for (let k = 0; k < 9; k++) if (L.coup(E.x0 + x + 0.2 + 0.3 * (k % 3), E.y0 + y + 0.2 + 0.3 * ((k / 3) | 0), z, S[0], S[1], S[2], 200, true) < 0) v++; T[o++] = Math.round(v / 9 * 255); }
  return { nx, ny, T };
}
