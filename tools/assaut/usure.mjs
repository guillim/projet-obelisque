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
    return (1 - 0.38 * trace * (M.genre === 1 ? 1 : 0.3)) * (0.7 + 0.5 * t) * (1 - 0.28 * seuil(0.55, 0.1, libre));
  }
  if (Math.abs(nz) < 0.5 && !['caisse', 'latte', 'bache', 'bachev', 'drap', 'filet'].includes(nom)) {
    const s = x + y, pied = Math.exp(-z / 0.45) * (0.5 + 0.7 * fbm(s * 0.9, z)), coule = seuil(0.52, 0.8, bruit(s * 2.3, 3 + z * 0.12)) * (z > 2 ? 1 : 0.35), t = fbm(s * 0.3, z * 0.4 + 7);
    return (1 - 0.3 * pied) * (1 - 0.16 * coule) * (0.88 + 0.2 * t);
  }
  return 1;
}
/** Salissure d'un mur (0 à 1), découpée ensuite par le grain dans le shader : terre et humidité au pied, coulures sous les corniches et les appuis, suie des voûtes. */
export function saleDe([x, y, z], nz, mat, libre) {
  const M = MATIERES[NOMS[mat]]; if (M.genre === 2 || M.genre === 4) return 0; const s = x + y, t = fbm(s * 0.55 + 20, z * 0.8 + x * 0.3), doux = M.genre === 3 ? 0.45 : ['drap', 'toile', 'lampe'].includes(NOMS[mat]) ? 0.4 : 1;
  if (nz > 0.5) return doux * 0.55 * seuil(0.45, 0.75, fbm(x * 0.9, y * 0.9)) * (z < 0.05 ? 0.6 : 1);
  const pied = seuil(0.95, 0.02, z + (t - 0.5) * 1.3) * 0.95, h = [0.95, 4.25, 4.75, 8.3, 9.6, 12.5].reduce((m, c) => Math.min(m, z < c ? c - z : 99), 99);
  const filet = seuil(0.5, 0.78, bruit(s * 3.1, 3 + z * 0.15)) * (0.55 + 0.45 * bruit(s * 9, z * 0.3)), coule = Math.exp(-h / 0.95) * filet * (z > 7 ? 0.6 : 0.85) * (z > 1 ? 1 : 0.3);
  const plaque = 0.2 * seuil(0.56, 0.78, fbm(s * 0.42 + 5, z * 0.5)), suie = nz < -0.3 ? 0.22 * seuil(0.35, 0.75, t) : 0.12 * seuil(0.35, 0.02, libre) * seuil(0.4, 0.7, t);
  return doux * Math.min(1, pied + coule * 0.95 + plaque + suie);
}
const FLAQUES = [[-0.6, -25.5, 1.5, 2.6], [1.8, -12, 1.1, 2], [-1.2, -51.5, 1.6, 1], [28.4, 6.5, 0.8, 1.7], [-28.6, 5.5, 0.9, 1.6], [13, 16.5, 1.7, 1], [-21.5, 49, 1.3, 1], [-5.6, -15, 1.5, 0.9], [18.8, 12, 1.7, 1], [-20.8, 12.5, 1.3, 1.9], [4.9, 12.2, 1.2, 0.7], [-18.5, 47.3, 1.5, 0.8], [23.6, 50.5, 1.3, 1], [5.2, -43 - 9, 1.6, 0.8], [7, 73.4, 1.4, 0.9]];
/** Mélange du sol : 0 à 127 pavés → sable et gravier, 128 à 255 terre mouillée puis flaque. */
export function solDe([x, y], mat) {
  if (MATIERES[NOMS[mat]].genre !== 1) return 0; const t = fbm(x * 0.42, y * 0.42), dans = Math.abs(x) < 26.8 && Math.abs(y) < 36.8; let g;
  // pavés le long des arcades, devant le porche et sur l'axe du portail ; sable au milieu, grignoté par le passage
  if (dans) { const bord = Math.min(26 - Math.abs(x), 36 - Math.abs(y)), axe = Math.min(Math.abs(x + 2.2 - 1.8 * seuil(-36, -20, y)) - 2.1, 99); g = seuil(-0.25, 0.55, Math.min((bord - 3) * 0.55, axe * 0.9) + (t - 0.5) * 2.2); } else g = seuil(0.52, 0.72, t + (Math.abs(y - 57) < 12 ? 0.1 : 0));
  let v = g * 127, f = 0; for (const [a, b, c, d] of FLAQUES) { const r = Math.hypot((x - a) / c, (y - b) / d) + (fbm(x * 1.6, y * 1.6) - 0.5) * 0.4; f = Math.max(f, seuil(1.5, 0.72, r)); }
  if (f > 0) v = Math.max(v, 127 * Math.min(1, f * 3)) + 128 * seuil(0.3, 1, f); return Math.min(255, v);
}
