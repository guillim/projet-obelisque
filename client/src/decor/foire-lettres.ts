// Lettres de forain (T930), dessinées par le jeu : un alphabet « circus » à pleins et déliés, tracé comme à la plume large. Chaque lettre est
// une suite de traits (droites et arcs) échantillonnés en points : les mêmes points peignent l'enseigne sur la planche de la foire
// (foire-atlas.ts) et portent les ampoules rondes de ses lettres (foire-fixe.ts). Aucune police du téléphone n'entre en jeu.

export type P2 = readonly [number, number];
/** Trait : ses points, et l'épaisseur imposée (0 : pleins et déliés selon la direction). */
type Trait = { p: P2[]; e: number };
const GRAS = 0.27, MAIGRE = 0.085;
const L = (x0: number, y0: number, x1: number, y1: number, e = 0): Trait => ({ p: Array.from({ length: 9 }, (_, k): P2 => [x0 + (x1 - x0) * k / 8, y0 + (y1 - y0) * k / 8]), e });
/** Arc d'ellipse, angles en quarts de tour. */
const A = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): Trait => { const n = Math.max(6, Math.round(Math.abs(a1 - a0) * 9)); return { p: Array.from({ length: n + 1 }, (_, k): P2 => { const a = (a0 + (a1 - a0) * k / n) * Math.PI / 2; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; }), e: 0 }; };
const M = MAIGRE, S = 0.05, H = 1 - S;
// largeur, traits ; hauteur de capitale 1
const LETTRES: Record<string, [number, Trait[]]> = {
  ' ': [0.34, []],
  A: [0.84, [L(0.1, 0, 0.4, 1, M), L(0.4, 1, 0.72, 0, GRAS), L(0.2, 0.3, 0.62, 0.3, M)]],
  B: [0.76, [L(0.2, 0, 0.2, 1, GRAS), L(0.2, H, 0.4, H, M), L(0.2, 0.52, 0.4, 0.52, M), L(0.2, S, 0.42, S, M), A(0.38, 0.735, 0.2, 0.215, 1, -1), A(0.4, 0.285, 0.24, 0.235, 1, -1)]],
  C: [0.8, [A(0.42, 0.5, 0.29, 0.45, 0.42, 3.55)]],
  D: [0.82, [L(0.2, 0, 0.2, 1, GRAS), L(0.2, H, 0.38, H, M), L(0.2, S, 0.38, S, M), A(0.36, 0.5, 0.32, 0.45, 1, -1)]],
  E: [0.72, [L(0.2, 0, 0.2, 1, GRAS), L(0.2, H, 0.62, H, M), L(0.2, 0.5, 0.52, 0.5, M), L(0.2, S, 0.64, S, M), L(0.6, 0.8, 0.6, 1, M), L(0.62, 0, 0.62, 0.22, M), L(0.51, 0.4, 0.51, 0.6, M)]],
  F: [0.68, [L(0.2, 0, 0.2, 1, GRAS), L(0.2, H, 0.6, H, M), L(0.2, 0.5, 0.5, 0.5, M), L(0.59, 0.78, 0.59, 1, M), L(0.49, 0.4, 0.49, 0.6, M)]],
  G: [0.86, [A(0.42, 0.5, 0.29, 0.45, 0.42, 3.4), L(0.66, 0.06, 0.66, 0.46, 0.2), L(0.48, 0.45, 0.8, 0.45, M)]],
  H: [0.88, [L(0.2, 0, 0.2, 1, GRAS), L(0.68, 0, 0.68, 1, GRAS), L(0.2, 0.5, 0.68, 0.5, M)]],
  I: [0.42, [L(0.21, 0, 0.21, 1, GRAS)]],
  L: [0.68, [L(0.2, 0, 0.2, 1, GRAS), L(0.2, S, 0.6, S, M), L(0.59, 0, 0.59, 0.26, M)]],
  M: [1.04, [L(0.13, 0, 0.13, 1, M), L(0.15, 1, 0.5, 0.08, 0.22), L(0.5, 0.08, 0.84, 1, M), L(0.84, 0, 0.84, 1, GRAS)]],
  N: [0.88, [L(0.14, 0, 0.14, 1, M), L(0.16, 1, 0.72, 0, 0.23), L(0.74, 0, 0.74, 1, M)]],
  O: [0.86, [A(0.43, 0.5, 0.3, 0.45, 0, 4)]],
  P: [0.74, [L(0.2, 0, 0.2, 1, GRAS), L(0.2, H, 0.4, H, M), L(0.2, 0.45, 0.4, 0.45, M), A(0.38, 0.7, 0.24, 0.25, 1, -1)]],
  R: [0.82, [L(0.2, 0, 0.2, 1, GRAS), L(0.2, H, 0.4, H, M), L(0.2, 0.5, 0.4, 0.5, M), A(0.38, 0.725, 0.22, 0.225, 1, -1), L(0.4, 0.5, 0.68, 0, 0.23)]],
  S: [0.7, [A(0.35, 0.73, 0.22, 0.22, 0.2, 2.7), L(0.2, 0.6, 0.5, 0.4, 0.24), A(0.35, 0.27, 0.22, 0.22, 0.7, -1.85)]],
  T: [0.78, [L(0.39, 0, 0.39, 1, GRAS), L(0.08, H, 0.7, H, M), L(0.09, 0.74, 0.09, 1, M), L(0.69, 0.74, 0.69, 1, M)]],
  U: [0.86, [L(0.2, 0.32, 0.2, 1, GRAS), A(0.44, 0.32, 0.24, 0.27, -2, 0), L(0.68, 0.32, 0.68, 1, M)]],
  X: [0.8, [L(0.14, 1, 0.66, 0, GRAS), L(0.12, 0, 0.66, 1, M)]],
};
LETTRES['À'] = [LETTRES.A[0], [...LETTRES.A[1], L(0.3, 1.27, 0.48, 1.12, 0.11)]];
LETTRES['Ê'] = [LETTRES.E[0], [...LETTRES.E[1], L(0.2, 1.1, 0.36, 1.25, 0.1), L(0.36, 1.25, 0.52, 1.1, 0.1)]];

/** Un mot mis en place : polygones à peindre et lignes de cœur, en [0, largeur] × [0, 1]. */
export interface Mot { larg: number; poly: P2[][]; coeur: P2[][] }
const mots = new Map<string, Mot>();
export function mot(texte: string): Mot {
  let r = mots.get(texte); if (r) return r;
  r = { larg: 0, poly: [], coeur: [] };
  for (const lettre of texte) {
    const [l, traits] = LETTRES[lettre] ?? LETTRES[' '], x0 = r.larg;
    for (const { p, e } of traits) {
      const g: P2[] = [], d: P2[] = [], n = p.length - 1;
      p.forEach((q, k) => {
        const a = p[Math.max(0, k - 1)], b = p[Math.min(n, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, w = (e || MAIGRE + (GRAS - MAIGRE) * Math.abs(dy / m) ** 1.4) / 2;
        g.push([x0 + q[0] - dy / m * w, q[1] + dx / m * w]); d.push([x0 + q[0] + dy / m * w, q[1] - dx / m * w]);
      });
      r.poly.push([...g, ...d.reverse()]); r.coeur.push(p.map((q): P2 => [x0 + q[0], q[1]]));
      // empattements des montants, et l'ergot à mi-hauteur qui fait la lettre de cirque
      if (p.length === 9 && (e || 1) > 0.05) { const [a, b] = [p[0], p[8]]; if (Math.abs(b[0] - a[0]) < Math.abs(b[1] - a[1]) * 0.72 && Math.abs(b[1] - a[1]) > 0.6) {
        for (const q of [a, b]) if (q[1] === 0 || q[1] === 1) { const w = (e || GRAS) / 2 + 0.085, s = q[1] ? -1 : 1, x = x0 + q[0]; r.poly.push([[x - w, q[1]], [x + w, q[1]], [x + w, q[1] + s * 0.05], [x + w - 0.07, q[1] + s * 0.1], [x - w + 0.07, q[1] + s * 0.1], [x - w, q[1] + s * 0.05]]); }
        if (e === GRAS && a[0] === b[0]) for (const s of [-1, 1]) { const x = x0 + a[0] + s * GRAS / 2; r.poly.push([[x, 0.6], [x + s * 0.06, 0.5], [x, 0.4]]); } } }
    }
    r.larg += l + 0.07;
  }
  // tous les polygones tournent dans le même sens : peints ensemble, ils s'ajoutent au lieu de se trouer
  for (const g of r.poly) if (g.reduce((a, q, k) => { const w = g[(k + 1) % g.length]; return a + q[0] * w[1] - w[0] * q[1]; }, 0) < 0) g.reverse();
  r.larg = Math.max(0.1, r.larg - 0.07); mots.set(texte, r); return r;
}
/** Mise en forme d'un mot dans un cadre (u, v de 0 à 1, v vers le haut) : `arc` bombe la ligne de base et agrandit le milieu. */
export interface Forme { texte: string; u0: number; u1: number; v0: number; v1: number; arc: number }
export function placer(f: Forme, q: P2): P2 {
  const m = mot(f.texte), t = q[0] / m.larg, b = 1 - (2 * t - 1) ** 2, h = f.v1 - f.v0;
  return [f.u0 + (f.u1 - f.u0) * t, f.v0 + h * f.arc * 0.35 * b + h * (1 - f.arc * (1 - b) * 0.42) * q[1]];
}
/** Où poser des ampoules le long des lettres : points (u, v) du cadre, espacés de `pas` (en hauteurs de capitale). */
export function ampoulesMot(f: Forme, pas: number): P2[] {
  const o: P2[] = [], pris: P2[] = [];
  for (const c of mot(f.texte).coeur) {
    let long = 0; for (let k = 1; k < c.length; k++) long += Math.hypot(c[k][0] - c[k - 1][0], c[k][1] - c[k - 1][1]);
    const n = Math.max(1, Math.round((long - 0.12) / pas)); let k = 1, fait = 0;
    for (let i = 0; i <= n; i++) {
      const but = 0.06 + (long - 0.12) * i / n; let s = Math.hypot(c[k][0] - c[k - 1][0], c[k][1] - c[k - 1][1]);
      while (fait + s < but && k < c.length - 1) { fait += s; k++; s = Math.hypot(c[k][0] - c[k - 1][0], c[k][1] - c[k - 1][1]); }
      const t = Math.min(1, (but - fait) / s), q: P2 = [c[k - 1][0] + (c[k][0] - c[k - 1][0]) * t, c[k - 1][1] + (c[k][1] - c[k - 1][1]) * t];
      if (pris.every(a => Math.hypot(a[0] - q[0], a[1] - q[1]) > pas * 0.72)) { pris.push(q); o.push(placer(f, q)); }
    }
  }
  return o;
}
