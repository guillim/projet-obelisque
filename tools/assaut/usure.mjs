// Décor de l'Assaut (T1433) : l'usure. Salissure des pieds de mur et coulures (dans les cartes de lumière), mélange pavés / sable / flaques du sol.
import { MATIERES, NOMS } from './matieres.mjs';

const H = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }, l = t => t * t * (3 - 2 * t), mi = (a, b, t) => a + (b - a) * t;
export const bruit = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = l(x - i), v = l(y - j); return mi(mi(H(i, j), H(i + 1, j), u), mi(H(i, j + 1), H(i + 1, j + 1), u), v); };
export const fbm = (x, y) => 0.5 * bruit(x, y) + 0.28 * bruit(2.1 * x + 9, 2.1 * y + 4) + 0.15 * bruit(4.3 * x + 2, 4.3 * y + 17) + 0.07 * bruit(8.7 * x, 8.7 * y), seuil = (a, b, x) => l(Math.min(1, Math.max(0, (x - a) / (b - a))));
// traces de roues : deux sillons parallèles le long de chemins courbes
const CHEMINS = [[[0, -36], [-0.5, -30], [-4.6, -22], [-5, -8], [-4.8, 8], [-3.6, 18], [-4.4, 30], [-4, 36]], [[21, -36], [21.8, -20], [20.5, -6], [22.5, 6], [17.8, 14], [16.6, 21]], [[-4.8, 10], [0, 11.5], [5, 15], [7.6, 20], [12, 21]], [[-22.5, -36], [-18, -24], [-17.2, -10], [-20, 4], [-21, 18], [-16, 30]], [[-17, 46], [-19, 52], [-23, 60], [-21.5, 69]], [[28.5, 46], [23, 52], [22.5, 62], [20, 69]], [[0, -58], [0.3, -47]]];
const SEG = CHEMINS.flatMap(P => { const F = []; for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < 6; k++) { const q = t => { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; return [0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)); }; F.push([...q(k / 6), ...q((k + 1) / 6)]); } return F; });
function roue(x, y) { let m = 1e9; for (const [a, b, c, d] of SEG) { const u = c - a, v = d - b, t = Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v))), e = Math.hypot(x - a - u * t, y - b - v * t); if (e < m) m = e; } return m; }
/** Facteur de salissure d'un point (0,5 à 1,05). `libre` : ouverture du ciel. */
export function usure([x, y, z], nz, mat, libre) {
  if (mat === 255) return 1; const M = MATIERES[NOMS[mat]], nom = NOMS[mat]; if (M.genre >= 2) return 1;
  if (nz > 0.9 && z < 0.02) {
    const r = roue(x, y), trace = Math.exp(-(((r - 0.72) / 0.13) ** 2)) * (0.55 + 0.45 * fbm(x * 0.7, y * 0.7)), t = fbm(x * 0.35 + 3, y * 0.35);
    return (1 - 0.3 * trace * (M.genre === 1 ? 1 : 0.3)) * (0.86 + 0.24 * t) * (1 - 0.28 * seuil(0.55, 0.1, libre));
  }
  if (Math.abs(nz) < 0.5 && !['caisse', 'latte', 'bache', 'bachev', 'drap', 'filet'].includes(nom)) {
    const s = x + y, pied = Math.exp(-z / 0.45) * (0.5 + 0.7 * fbm(s * 0.9, z)), coule = seuil(0.52, 0.8, bruit(s * 2.3, 3 + z * 0.12)) * (z > 2 ? 1 : 0.35), t = fbm(s * 0.3, z * 0.4 + 7);
    return (1 - 0.3 * pied) * (1 - 0.16 * coule) * (0.88 + 0.2 * t);
  }
  return 1;
}
const FLAQUES = [[-5.6, -15, 1.5, 0.9], [18.8, 12, 1.7, 1], [-20.8, 12.5, 1.3, 1.9], [4.9, 12.2, 1.2, 0.7], [-18.5, 47.3, 1.5, 0.8], [23.6, 50.5, 1.3, 1], [5.2, -43 - 9, 1.6, 0.8], [7, 73.4, 1.4, 0.9]];
/** Mélange du sol : 0 à 127 pavés → sable et gravier, 128 à 255 terre mouillée puis flaque. */
export function solDe([x, y], mat) {
  if (MATIERES[NOMS[mat]].genre !== 1) return 0; const t = fbm(x * 0.42, y * 0.42), dans = Math.abs(x) < 26.8 && Math.abs(y) < 36.8; let g;
  // pavés le long des arcades, devant le porche et sur l'axe du portail ; sable au milieu, grignoté par le passage
  if (dans) { const bord = Math.min(26 - Math.abs(x), 36 - Math.abs(y)), axe = Math.min(Math.abs(x + 2.2 - 1.8 * seuil(-36, -20, y)) - 2.1, 99); g = seuil(-0.25, 0.55, Math.min((bord - 3) * 0.55, axe * 0.9) + (t - 0.5) * 2.2); } else g = seuil(0.52, 0.72, t + (Math.abs(y - 57) < 12 ? 0.1 : 0));
  let v = g * 127, f = 0; for (const [a, b, c, d] of FLAQUES) { const r = Math.hypot((x - a) / c, (y - b) / d) + (fbm(x * 1.6, y * 1.6) - 0.5) * 0.9; f = Math.max(f, seuil(1.25, 0.62, r)); }
  if (f > 0) v = Math.max(v, 127 * Math.min(1, f * 3)) + 128 * seuil(0.3, 1, f); return Math.min(255, v);
}
