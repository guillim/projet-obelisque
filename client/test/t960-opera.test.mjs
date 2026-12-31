// T960 : deux trous de `opera`, lus dans les paquets publiés, sans navigateur. La rue La Fayette vue de la place, porte `fayette` fermée (B1396) : trois
// étapes de l'outil la trouaient (seuil des murs vus, `partage.percer`, `pignons.degager`) et son sol s'arrêtait à 82 m. Et la banque (B1397) : une fente
// de 0,7 m entre l'aile ouest et la rotonde.
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

let O, F;
/** Le front de droite de la rue, là où seul `fayette` a des façades : départ, direction, normale vers la gauche (repère du jeu). */
const A = [460, 1172], L = Math.hypot(94, 95), U = [94 / L, 95 / L], N = [-U[1], U[0]];
const long = ([x, y]) => (x - A[0]) * U[0] + (y - A[1]) * U[1], cote = ([x, y]) => (x - A[0]) * N[0] + (y - A[1]) * N[1];
const triangles = (p, f) => p.mailles.filter(m => !m.modele && f(m.nom)).flatMap(m => {
  const P = m.att.position.a, r = [];
  for (let i = 0; i < m.idx.length; i += 3) r.push([0, 1, 2].map(j => { const k = 3 * m.idx[i + j]; return [P[k], -P[k + 2], P[k + 1]]; }));
  return r;
});
const centre = t => [0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3);
const moins = (a, b) => a.map((v, i) => v - b[i]), scal = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), vect = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Distance le long du rayon `d` depuis `o` jusqu'au premier triangle ; Infinity : le ciel. */
function touche(T, o, d) {
  let r = Infinity;
  for (const [a, b, c] of T) {
    const u = moins(b, a), v = moins(c, a), p = vect(d, v), det = scal(u, p); if (Math.abs(det) < 1e-9) continue;
    const s = moins(o, a), i = scal(s, p) / det, q = vect(s, u), j = scal(d, q) / det, t = scal(v, q) / det;
    if (i >= -1e-6 && j >= -1e-6 && i + j <= 1 + 1e-6 && t > 0 && t < r) r = t;
  }
  return r;
}

beforeAll(async () => { [O, F] = await Promise.all(['opera', 'fayette'].map(charger)); });

describe('T960 : les trous de la place de l’Opéra', () => {
  it('fayette fermé : le front de droite de sa rue est plein, mètre par mètre (v16 : ouvert)', () => {
    const pres = t => { const c = centre(t); return long(c) > 15 && long(c) < 75 && cote(c) < -1 && cote(c) > -9; };
    const vue = triangles(O.paquet, n => n.startsWith('loin-fayette-')).filter(pres), vrai = triangles(F.paquet, n => n.startsWith('fayette-murs')).filter(pres), D = [-N[0], -N[1], 0];
    let murs = 0; const trous = [];
    for (let s = 20; s < 68; s++) for (const z of [6, 9, 12, 15]) {
      const o = [A[0] + U[0] * (s + 0.5), A[1] + U[1] * (s + 0.5), z], v = touche(vrai, o, D); if (v > 9) continue;
      murs++; if (!(Math.abs(touche(vue, o, D) - v) < 0.3)) trous.push(`${s}/${z}`);
    }
    expect(murs, 'points sondés sur les vraies façades').toBeGreaterThan(150);
    expect(trous.length / murs, trous.join(' ')).toBeLessThan(0.02);
  });
  it('fayette fermé : le sol de sa rue continue après celui d’opera (v16 : l’horizon jusqu’à terre)', () => {
    const sol = triangles(O.paquet, n => n.startsWith('loin-fayette-') || /^opera-(sol|bordures|peinture)/.test(n)).filter(t => Math.max(...t.map(p => p[2])) < 0.6), vides = [];
    for (let s = 0; s < 130; s += 2) for (const t of [0, 3, -2]) if (touche(sol, [A[0] + U[0] * s + N[0] * (t + 1), A[1] + U[1] * s + N[1] * (t + 1), 3], [0, 0, -1]) === Infinity) vides.push(`${s}/${t}`);
    expect(vides).toEqual([]);
  });
  it('la banque : du trottoir d’en face, aucun rayon ne passe entre l’aile et la rotonde (v16 : une fente de 0,7 m)', () => {
    const T = triangles(O.paquet, n => /^opera-(est|volumes|verre)/.test(n)).filter(t => { const c = centre(t); return c[0] > 325 && c[0] < 365 && c[1] > 1075 && c[1] < 1112; }), ciel = [];
    for (const [x, y] of [[341.1, 1105], [332.4, 1107.5], [350, 1107]]) for (let k = -30; k <= 30; k++) for (const z of [2, 6, 10, 14]) {
      const a = Math.atan2(1096.5 - y, 346 - x) + k * 0.004; if (touche(T, [x, y, z], [Math.cos(a), Math.sin(a), 0]) > Math.hypot(1096.5 - y, 346 - x) + 4) ciel.push(`${x}/${k}/${z}`);
    }
    expect(ciel).toEqual([]);
  });
});
