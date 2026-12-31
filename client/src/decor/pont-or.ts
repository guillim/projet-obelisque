// Pont aux pylônes dorés (T562), hors paquet, de la matière de la ville lointaine, sans texture ni programme de plus. Sa silhouette (138
// triangles) est dans le maillage de la ville ; le détail, à part, l'enveloppe et ne se montre qu'à moins de 320 m (`PONT_PRES`). Il prolonge l'avenue
// Winston-Churchill dans sa vraie direction, vers le dôme des Invalides ; la berge du jeu est 75 m plus près que la vraie : une culée de pierre
// avance d'autant, et les pylônes se dressent au bout de l'aile du Grand Palais, comme en vrai, au lieu de barrer son porche.
import * as THREE from 'three';
import { BLANC, CLAIR, type Maille } from '../lointain';

type V3 = [number, number, number];
/** Point de l'axe sur la berge, cap de l'avenue, avancée de la culée jusqu'aux premiers pylônes (m), écart des pylônes à l'axe. */
export const PONT_OR = { x: -509, cap: -1.198, culee: 75, ecart: 20.5 } as const;
const DORE: V3 = [1.25, 0.78, 0.17], SOMBRE: V3 = [0.1, 0.13, 0.12], ACIER: V3 = [0.33, 0.37, 0.34], ASPHALTE: V3 = [0.24, 0.24, 0.25], CREUX: V3 = [0.5, 0.46, 0.38];

/** Point du jeu à `u` m à gauche de l'axe et `v` m de la berge, en allant vers l'autre rive. */
export function surPont(bank: number, u: number, v: number): [number, number] {
  const c = Math.cos(PONT_OR.cap), s = Math.sin(PONT_OR.cap); return [PONT_OR.x + v * c - u * s, bank + v * s + u * c];
}

/** Distance (m) de l'œil au départ du pont sous laquelle son détail se montre, et marge avant de le cacher. */
export const PONT_PRES = { a: 320, marge: 15 } as const;

/** Écrit la silhouette dans `ville` ; rend le maillage du détail (caché) et ce qui le montre ou le cache, à appeler avant chaque rendu. */
export function poserPont(ville: Maille, m: Maille, bank: number, far: number, mat: THREE.Material): { detail: THREE.Mesh; suivre: (cam: THREE.Camera) => void } {
  pontOr(ville, bank, far, false); pontOr(m, bank, far, true);
  const detail = new THREE.Mesh(m.geo().geo, mat); detail.name = 'pont-dore'; detail.matrixAutoUpdate = false; let pres = detail.visible = false;
  // `visible` n'est écrit qu'au changement : le préchauffage montre tout le temps d'une image
  return { detail, suivre: cam => { const e = cam.matrixWorld.elements, p = Math.hypot(e[12] - PONT_OR.x, e[14] + bank) < PONT_PRES.a + (pres ? PONT_PRES.marge : 0); if (p !== pres) detail.visible = pres = p; } };
}

function pontOr(m: Maille, bank: number, far: number, detail: boolean): void {
  const L = (far - bank) / Math.sin(PONT_OR.cap), P = (u: number, v: number, h: number): V3 => { const [x, y] = surPont(bank, u, v); return [x, h, -y]; }, D = PONT_OR.culee;
  /** Boîte droite dans le repère du pont ; `berge` : son bout suit la berge du jeu, en biais, sans la passer. */
  const biais = (u: number): number => (1 + u * Math.cos(PONT_OR.cap)) / -Math.sin(PONT_OR.cap);
  const bloc = (u0: number, u1: number, v0: number, v1: number, h0: number, h1: number, t: V3, dessus: V3 = t, kb = 1, berge = false): void => {
    const a0 = berge ? biais(u0) : v0, a1 = berge ? biais(u1) : v0, c: [number, number][] = [[u0, a0], [u0, v1], [u1, v1], [u1, a1]];
    for (let k = 0; k < 4; k++) { const [a, b] = [c[k], c[(k + 1) % 4]]; m.quad(P(a[0], a[1], h0), P(b[0], b[1], h0), P(b[0], b[1], h1), P(a[0], a[1], h1), BLANC, t, kb, 1); }
    m.quad(P(u0, a0, h1), P(u0, v1, h1), P(u1, v1, h1), P(u1, a1, h1), BLANC, dessus); };
  /** Tube le long de points [u, v, h, rayon], à `n` pans, fermé aux deux bouts par sa pointe. */
  const tube = (pts: number[][], n: number, t: V3): void => {
    const R = pts.map((p, i) => { const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1;
      const e = Math.abs(d[2] / l) > 0.8 ? [1, 0, 0] : [0, 0, 1], k = (e[0] * d[0] + e[2] * d[2]) / l / l, f = [e[0] - k * d[0], -k * d[1], e[2] - k * d[2]], q = Math.hypot(f[0], f[1], f[2]), g = [f[0] / q, f[1] / q, f[2] / q];
      const w = [(d[1] * g[2] - d[2] * g[1]) / l, (d[2] * g[0] - d[0] * g[2]) / l, (d[0] * g[1] - d[1] * g[0]) / l];
      return Array.from({ length: n }, (_, j): V3 => { const c = p[3] * Math.cos(2 * Math.PI * j / n), s = p[3] * Math.sin(2 * Math.PI * j / n); return P(p[0] + g[0] * c + w[0] * s, p[1] + g[1] * c + w[1] * s, p[2] + g[2] * c + w[2] * s); }); });
    for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < n; j++) m.quad(R[i][(j + 1) % n], R[i][j], R[i + 1][j], R[i + 1][(j + 1) % n], BLANC, t);
    const b = R[R.length - 1], p = pts[pts.length - 1], q = pts[pts.length - 2], c = P(p[0] + (p[0] - q[0]) * 0.15, p[1] + (p[1] - q[1]) * 0.15, p[2] + (p[2] - q[2]) * 0.15); for (let j = 0; j < n; j++) m.tri(b[(j + 1) % n], b[j], c, t); };

  // la silhouette, toute contenue dans le détail : tablier, fût, corniche, corps du cheval et ailes (la paire de devant)
  if (!detail) {
    const pose = (u: number, v: number): void => { const [x, y] = surPont(bank, u, v); m.objet(x, y); };
    pose(0, (D + L) / 2); bloc(-20, 20, D + 6, L + 4, -0.9, 0.3, ACIER, [0.52, 0.49, 0.43]);
    for (const [v, f] of [[D, -1], [L - 3, 1]]) for (const s of [-1, 1]) { const u = s * PONT_OR.ecart; pose(u, v);
      bloc(u - 1.95, u + 1.95, v - 1.95, v + 1.95, 0.3, 16.2, CREUX, CLAIR, 0.95); bloc(u - 3.7, u + 3.7, v - 3.7, v + 3.7, 16.2, 17, CLAIR); bloc(u - 0.35, u + 0.35, v - 0.9, v + 0.9, 17, 20.6, DORE);
      if (f < 0) for (const k of [-1, 1]) { const a = P(u + 0.27 * k, v - 0.47, 20.7), b = P(u + 0.95 * k, v + 0.6, 21.5), c = P(u + 1.24 * k, v + 1, 22.7); m.tri(a, b, c, DORE); m.tri(a, c, b, DORE); } }
    return;
  }

  // culée de pierre
  bloc(-31, 31, 0, D + 6, -4, 0.3, CLAIR, [0.52, 0.49, 0.43], 1, true);

  // chaussées, arche d'acier d'un seul jet, garde-corps de pierre
  bloc(-14, 14, 0, D + 6, 0.3, 0.36, ASPHALTE, ASPHALTE, 1, true); bloc(-14, 14, D + 6, L + 4, 0.3, 0.36, ASPHALTE);
  for (const s of [-1, 1]) { const n = 6, z = (k: number): number => -3.4 + 2.9 * Math.sin(Math.PI * k / n), v = (k: number): number => D + 6 + (L - D - 6) * k / n;
    for (let k = 0; k < n; k++) { const a = P(s * 20.1, v(k), z(k)), b = P(s * 20.1, v(k + 1), z(k + 1)), c = P(s * 20.1, v(k + 1), 0.3), d = P(s * 20.1, v(k), 0.3); if (s < 0) m.quad(a, b, c, d, BLANC, ACIER); else m.quad(b, a, d, c, BLANC, ACIER); }
    bloc(s * 20 - 0.35, s * 20 + 0.35, D + 6, L + 4, 0.3, 1.35, CLAIR); bloc(s * 30.6 - 0.35, s * 30.6 + 0.35, 0, D + 6, 0.3, 1.35, CLAIR, CLAIR, 1, true);
    // candélabres de bronze à trois globes
    for (let k = 0; k < 8; k++) { const u = s * 20, w = k < 3 ? 14 + k * 22 : D + 16 + (k - 3) * (L - D - 26) / 4; bloc(u - 0.6, u + 0.6, w - 0.6, w + 0.6, 0.3, 1.9, CLAIR); bloc(u - 0.16, u + 0.16, w - 0.16, w + 0.16, 1.9, 6.2, SOMBRE); bloc(u - 0.1, u + 0.1, w - 1.2, w + 1.2, 5, 5.2, SOMBRE);
      for (const [e, h] of k < 3 ? [[-1.1, 5.2], [0, 6.2], [1.1, 5.2]] : [[0, 5.6]]) bloc(u - 0.28, u + 0.28, w + e - 0.28, w + e + 0.28, h, h + 0.65, [1.9, 1.8, 1.5]); } }

  // pylônes : socle à cartouches, figure assise au pied, quatre colonnes engagées, corniche en dalle, cheval ailé doré tenu par une renommée
  for (const [v, f] of [[D, -1], [L - 3, 1]]) for (const s of [-1, 1]) {
    const u = s * PONT_OR.ecart, b = (a: number, h0: number, h1: number, t: V3, kb = 1): void => bloc(u - a, u + a, v - a, v + a, h0, h1, t, CLAIR, kb);
    // la paire de l'autre rive est à plus de 200 m de toute place où l'on marche : colonnes carrées, ni figure au pied ni jambes
    const pres = f < 0;
    b(4.1, 0.3, 1.6, CLAIR, 0.8); b(3.6, 1.6, 4.7, CLAIR); b(4, 4.7, 5.3, CLAIR); b(3.3, 5.3, 6, CLAIR);
    for (const p of [-1, 1]) for (const q of [-1, 1]) { if (pres) tube([[u + p * 1.75, v + q * 1.75, 6, 0.85], [u + p * 1.75, v + q * 1.75, 14.6, 0.72]], 6, CLAIR); else bloc(u + p * 1.75 - 0.7, u + p * 1.75 + 0.7, v + q * 1.75 - 0.7, v + q * 1.75 + 0.7, 6, 14.5, CLAIR); if (pres) bloc(u + p * 1.75 - 0.95, u + p * 1.75 + 0.95, v + q * 1.75 - 0.95, v + q * 1.75 + 0.95, 14.5, 15.4, CLAIR); }
    b(3, 15.4, 16.2, CREUX); b(2.3, 17, 18, CLAIR);
    if (pres) { tube([[u, v + f * 4.2, 0.5, 1.1], [u, v + f * 4.1, 2.2, 0.8], [u, v + f * 3.9, 3.4, 0.5]], 6, CLAIR); tube([[u, v + f * 3.9, 3.4, 0.2], [u, v + f * 3.9, 4, 0.4], [u, v + f * 3.9, 4.4, 0.15]], 5, CLAIR); tube([[u + 1.1, v + f * 4.2, 3.1, 0.3], [u + 1.1, v + f * 4.2, 3.6, 0.3]], 5, DORE); }
    // le cheval regarde le long du pont, cabré ; k : mètres du modèle
    const k = 1.35, G = (a: number, c: number, h: number, r: number): number[] => [u + s * c * k, v + f * a * k, 18 + h * k, r * k];
    tube([G(-1, 0, 0.95, 0.15), G(-0.75, 0, 1.1, 0.4), G(0, 0, 1.5, 0.36), G(0.6, 0, 1.95, 0.4), G(0.75, 0, 2.05, 0.2)], pres ? 6 : 4, DORE); tube([G(0.55, 0, 2.1, 0.32), G(0.85, 0, 2.75, 0.17)], pres ? 5 : 4, DORE); tube([G(0.75, 0, 2.9, 0.15), G(1.25, 0, 2.45, 0.08)], 4, DORE); tube([G(-0.95, 0, 1.2, 0.16), G(-1.5, 0, 0.8, 0.05)], 3, DORE);
    for (const c of [-0.2, 0.2]) { if (pres) { tube([G(-0.7, c, 1, 0.24), G(-0.95, c, 0.5, 0.11), G(-0.8, c, 0, 0.1)], 4, DORE); tube([G(0.6, c, 1.75, 0.18), G(1.2, c, 1.9 + c, 0.1), G(1.35, c, 1.4 + c, 0.07)], 4, DORE); }
      tube([G(0.35, c, 2, 0.14), G(-0.2, 3.2 * c, 2.75, 0.3), G(-0.75, 4.6 * c, 3.5, 0.1)], 4, DORE); }
    tube([G(0.1, 0.85, 0, 0.34), G(0.15, 0.8, 0.9, 0.22), G(0.2, 0.75, 1.4, 0.24), G(0.2, 0.75, 1.62, 0.08)], pres ? 6 : 4, DORE); tube([G(0.2, 0.75, 1.6, 0.07), G(0.22, 0.75, 1.78, 0.14), G(0.22, 0.75, 1.9, 0.08)], pres ? 5 : 3, DORE); tube([G(0.2, 0.95, 1.4, 0.08), G(0.35, 1.05, 1.9, 0.07), G(0.3, 1.05, 2.5, 0.06)], 4, DORE);
  }
}
