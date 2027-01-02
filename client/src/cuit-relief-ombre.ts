// T1470 (essai) : l'ombre que le relief d'une façade se fait à lui-même, calculée une fois à l'ouverture du lieu, rien par image. La façade vue de
// face est presque un relevé de hauteurs : on la dessine dans une grille (ce qui dépasse le plus, en mètres), puis chaque case regarde autour
// d'elle : ce qui lui cache le ciel (rouge de l'image : 1 = rien), et si le soleil du jeu l'atteint (vert). Aucun changement de lumière : le soleil
// et l'ambiance restent ceux du jeu, seules les pièces nouvelles s'y font de l'ombre.
import { HAUT, RETRAIT, S0, S1, type Lot } from './cuit-relief-facade';

/** Mètres par case. */
export const CASE = 0.04;
export const LARGE = Math.ceil((S1 - S0) / CASE), HAUTE = Math.ceil((HAUT + 0.24) / CASE);

/** Les hauteurs d'un côté, à la place finale de chaque sommet. Rien de posé : une arcade ou une devanture du paquet, en retrait. */
export function* relever(lots: readonly Lot[]): Generator<void, Float32Array, void> {
  const g = new Float32Array(LARGE * HAUTE).fill(-9); let n = 0;
  for (const { pos: P, idx: I, coul } of lots) for (let t = 0; t < I.length; t += 3) {
    if (++n % 1024 === 0) yield;
    // le fer est plus fin qu'une case : il ne fait pas d'ombre
    if (coul[3 * I[t]] < 0.05) continue;
    const q = [0, 1, 2].map(k => { const o = 3 * I[t + k]; return [(P[o] - S0) / CASE - 0.5, P[o + 1] / CASE - 0.5, P[o + 2]]; }), [a, b, c] = q, D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(D) < 1e-6) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))), x1 = Math.min(LARGE - 1, Math.floor(Math.max(a[0], b[0], c[0]))), y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))), y1 = Math.min(HAUTE - 1, Math.floor(Math.max(a[1], b[1], c[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / D, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / D; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      const d = a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v, k = y * LARGE + x; if (d > g[k]) g[k] = d;
    }
  }
  for (let i = 0; i < g.length; i++) if (g[i] < -8) g[i] = i < 5.9 / CASE * LARGE ? -RETRAIT : 0;
  return g;
}

const DIRS = Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * Math.PI / 4), Math.sin((i + 0.5) * Math.PI / 4)]), LOIN = [1.5, 3, 6, 11, 18];
/** `soleil` : vers le soleil, par mètre de hauteur : [le long de la rue, hors du mur] ; nul si la façade lui tourne le dos : son propre immeuble l'en prive tout entière, ses pièces en saillie aussi. Écrit deux octets par case. */
export function* ombrer(g: Float32Array, soleil: [number, number] | null, px: Uint8Array, o: number): Generator<void, void, void> {
  const en = (x: number, y: number) => g[Math.min(Math.max(y, 0), HAUTE - 1) * LARGE + Math.min(Math.max(x, 0), LARGE - 1)];
  const pas = 0.75, max = Math.max(...Array.from({ length: HAUTE }, (_, y) => { let m = 0; for (let x = 0; x < LARGE; x++) m = Math.max(m, g[y * LARGE + x]); return m; }));
  for (let y = 0; y < HAUTE; y++) {
    for (let x = 0; x < LARGE; x++) {
      const d = en(x, y); let s = 0;
      for (const [cx, cy] of DIRS) { let t = 0; for (const r of LOIN) { const h = en(Math.round(x + cx * r), Math.round(y + cy * r)) - d; if (h > 0) t = Math.max(t, h / (r * CASE)); } s += t * t / (1 + t * t); }
      let clair = soleil ? 1 : 0;
      if (soleil) for (let k = 1; k < 90; k++) { const z = k * pas * CASE, h = d + soleil[1] * z; if (h > max) break; const e = h - en(Math.round(x + soleil[0] * k * pas), Math.round(y + k * pas)); if (e < 0.03) clair = Math.min(clair, Math.max(0, (e + 0.02) / 0.05)); }
      const i = o + 2 * (y * LARGE + x); px[i] = Math.round(255 * (1 - s / 8)); px[i + 1] = Math.round(255 * clair);
    }
    if (y % 4 === 3) yield;
  }
}
