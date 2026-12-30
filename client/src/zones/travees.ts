// T1170 : barrières de trottoir, bornes à lisse et lanternes sur pied des lieux (docs/lieux/moteur.md, « Mobilier commun »). Rien ne les déclare dans un
// paquet : on les lit dans les triangles cuits, à leurs hauteurs. Leurs lisses courent d'un bout à l'autre de la rangée ; elles sont coupées ici à chaque
// poteau, avant que le lieu ne se monte, pour que chaque travée soit une pièce que `servir` prend ou laisse seule.
import type { PaquetZone } from './paquet';

/** Coupe un polygone par `f` = 0 : ce qui est du côté positif, puis le reste ; un sommet est la liste de ses nombres. */
export function couper(poly: number[][], f: (p: number[]) => number): [number[][], number[][]] {
  const dedans: number[][] = [], dehors: number[][] = [];
  poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length], u = f(a), v = f(b); (u >= 0 ? dedans : dehors).push(a); if (u * v < 0) { const m = a.map((q, j) => q + (b[j] - q) * u / (u - v)); dedans.push(m); dehors.push(m); } });
  return [dedans, dehors];
}
/** Une travée va d'un poteau au suivant (`x`, `y` : son milieu ; `long`) et garde le premier ; la dernière de la rangée (`fin`) garde les deux. */
export interface Trouvee { genre: 'travee' | 'chaine' | 'lanterne'; x: number; y: number; cap: number; long: number; fin: boolean }
/** Hauteur du dessus d'un poteau, puis bas et haut de ses lisses, la dernière disant où est la rangée (gare.py, garnier_tour.py). */
const RANGS = [['travee', 1.05, [[0.22, 0.29], [0.92, 0.99]]], ['chaine', 0.9, [[0.64, 0.71]]]] as const;
const E = 0.004;
/** Relève ces pièces dans les maillages `vcFlat` de `p` et y coupe les lisses, un maillage par étape. */
export function* relever(p: PaquetZone): Generator<void, Trouvee[], void> {
  if (p.rangs) return p.rangs;
  const M = p.mailles.filter(m => m.mat === 'vcFlat' && !m.modele && !m.annexe), R: Trouvee[] = [], poteaux: number[][][] = [[], []], lampes: number[][] = [], lisses: [typeof M[0], number, number, boolean][] = [];
  // le centre d'un amas de sommets : [x, y, nombre]
  const amasser = (l: number[][], x: number, y: number, r: number) => { const q = l.find(q => Math.abs(q[0] - x) < r && Math.abs(q[1] - y) < r); if (q) { q[2]++; q[0] += (x - q[0]) / q[2]; q[1] += (y - q[1]) / q[2]; } else l.push([x, y, 1]); };
  for (const m of M) {
    const P = m.att.position.a, I = m.idx, fin = I.length - (m.coupes ?? []).reduce((n, c) => n + c[1] * 3, 0);
    for (let i = 0; i < fin; i += 3) {
      const h = P[I[i] * 3 + 1]; if (h < 0.2 || h > 3.76) continue;
      const g = P[I[i + 1] * 3 + 1], j = P[I[i + 2] * 3 + 1], bas = Math.min(h, g, j), haut = Math.max(h, g, j);
      if (Math.abs(bas - 3.3) < E && Math.abs(haut - 3.75) < E) lampes.push([0, 1, 2].flatMap(c => { const v = I[i + c] * 3; return [P[v], -P[v + 2], P[v + 1]]; }));
      RANGS.forEach(([, z, L], k) => {
        if (bas > z - E && haut < z + E) for (let c = 0; c < 3; c++) amasser(poteaux[k], P[I[i + c] * 3], -P[I[i + c] * 3 + 2], 0.12);
        L.forEach(([a, b], n) => { if (bas > a - E && haut < b + E) lisses.push([m, i, k, n === L.length - 1]); });
      });
    }
    yield;
  }
  const vues = new Set<string>(), neufs = new Map<typeof M[0], [number[][], Set<number>]>();
  for (const [m, i, k, dit] of lisses) {
    const S = [0, 1, 2].map(c => { const v = m.idx[i + c]; return [m.att.position.a[v * 3], -m.att.position.a[v * 3 + 2], v]; });
    // le plus long côté du triangle, vu de dessus, est la rangée ; `s` : le long d'elle
    const [a, b] = [[0, 1], [1, 2], [0, 2]].map(([i, j]) => [S[i], S[j]]).sort((p, q) => Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) - Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]))[0];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = (b[0] - a[0]) / l, s = (b[1] - a[1]) / l, long = (q: number[]) => (q[0] - a[0]) * c + (q[1] - a[1]) * s;
    const T = poteaux[k].filter(q => { const u = long(q); return u > -0.08 && u < l + 0.08 && Math.abs((q[1] - a[1]) * c - (q[0] - a[0]) * s) < 0.05; }).sort((p, q) => long(p) - long(q)); if (l < 0.3 || T.length < 2) continue;
    // une barrière a son solide, d'un mètre de haut ; d'autres clôtures (mathurins) ont les mêmes hauteurs
    if (!k && !p.sim.solides.some(o => o.tag === 'zone-borne' && o.z === 1 && o.kind === 'box' && Math.min(o.hw, o.hh) < 0.11 && Math.hypot(o.x - (a[0] + b[0]) / 2, o.y - (a[1] + b[1]) / 2) < Math.max(o.hw, o.hh))) continue;
    // la rangée va toujours vers l'est (ou le nord), quel que soit le triangle
    if (c < -1e-3 || (c < 1e-3 && s < 0)) T.reverse();
    if (dit) T.slice(1).forEach((q, j) => { const o = T[j], x = (o[0] + q[0]) / 2, y = (o[1] + q[1]) / 2, cle = `${Math.round(x * 5)} ${Math.round(y * 5)}`; if (vues.has(cle)) return; vues.add(cle); R.push({ genre: RANGS[k][0], x, y, cap: Math.atan2(q[1] - o[1], q[0] - o[0]), long: Math.hypot(q[0] - o[0], q[1] - o[1]), fin: j === T.length - 2 }); });
    if (T.length < 3) continue;
    let n = neufs.get(m); if (!n) neufs.set(m, n = [[], new Set()]); n[1].add(i);
    // un sommet : [le long de la rangée, puis tous ses attributs à la suite]
    let reste = S.map(q => [long(q), ...Object.values(m.att).flatMap(({ a, t }) => [...a.subarray(q[2] * t, (q[2] + 1) * t)])]);
    const tri = (f: number[][]) => { for (let k = 2; k < f.length; k++) n[0].push(f[0], f[k - 1], f[k]); };
    for (const u of T.slice(1, -1).map(long).sort((a, b) => a - b)) { const [apres, avant] = couper(reste, q => q[0] - u); tri(avant); reste = apres; }
    tri(reste);
  }
  yield;
  for (const [m, [S, otes]] of neufs) {
    const n0 = m.att.position.a.length / 3, bouts = m.idx.length - (m.coupes ?? []).reduce((n, c) => n + c[1] * 3, 0); let o = 1;
    for (const k in m.att) { const { a, t } = m.att[k], b = new Float32Array(a.length + S.length * t); b.set(a); S.forEach((q, j) => b.set(q.slice(o, o + t), a.length + j * t)); m.att[k] = { a: b, t }; o += t; }
    const I = [...m.idx.subarray(0, bouts)].filter((_, i) => !otes.has(i - i % 3)); S.forEach((_, j) => I.push(n0 + j)); I.push(...m.idx.subarray(bouts));
    m.idx = n0 + S.length > 65535 ? new Uint32Array(I) : new Uint16Array(I); m.tri = I.length / 3; yield;
  }
  // une lanterne à quatre pans : huit triangles de verre autour de son fût ; ses arêtes donnent le cap
  const pieds: [number, number, number][] = []; for (const t of lampes) amasser(pieds, (t[0] + t[3] + t[6]) / 3, (t[1] + t[4] + t[7]) / 3, 0.35);
  for (const [cx, cy, n] of pieds) {
    if (n !== 8) continue;
    const l = lampes.filter(t => Math.hypot(t[0] - cx, t[1] - cy) < 0.4).flatMap(t => [t.slice(0, 2), t.slice(3, 5), t.slice(6, 8)]), [x, y] = [0, 1].map(c => (Math.min(...l.map(q => q[c])) + Math.max(...l.map(q => q[c]))) / 2);
    R.push({ genre: 'lanterne', x, y, cap: Math.atan2(l[0][1] - y, l[0][0] - x), long: 0, fin: false });
  }
  return p.rangs = R;
}
