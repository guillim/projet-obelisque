// B883 (T580) : le quai fermé, vu de la place, est le maillage `quai-loin` de la page ; le paquet `quai` le remplace sous les yeux du joueur. La copie avait les
// teintes et les formes de la rue de Rivoli : mur lisse et pâle, chaussée bleutée, trottoirs sur une autre ligne. Même tracé et mêmes tons que le lieu ouvert, ici.
import './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import { quaiLoin } from '../src/decor/sorties-est';
import { Maille } from '../src/lointain';
import { charger } from './lieu/index.mjs';

/** Triangles d'un maillage : sommets [x, z, y] de la simulation, hauteur en second. */
const triangles = (p, ind) => { const T = []; for (let i = 0; i < ind.length; i += 3) T.push([0, 1, 2].map(k => [p[ind[i + k] * 3], p[ind[i + k] * 3 + 1], -p[ind[i + k] * 3 + 2]])); return T; };
/** Hauteur du sol le plus haut sous 0,5 m en (x, y), ou null. */
const sol = (T, x, y) => {
  let h = null;
  for (const [a, b, c] of T) {
    if (Math.max(a[1], b[1], c[1]) > 0.5) continue;
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-6) continue;
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (y - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (y - c[2])) / d; if (u < 0 || v < 0 || u + v > 1) continue;
    const z = a[1] * u + b[1] * v + c[1] * (1 - u - v); if (h === null || z > h) h = z;
  }
  return h;
};
/** Bords (hauteur du sol qui change) le long d'une coupe nord-sud. */
const bords = (T, x, seuil) => { const B = []; let av = null; for (let y = -157; y > -180.5; y -= 0.1) { const h = sol(T, x, y), haut = h === null ? null : h > seuil; if (av !== null && haut !== null && haut !== av) B.push(y); if (haut !== null) av = haut; } return B; };

let copie, C, vrai;
beforeAll(async () => {
  C = new Maille(() => [1, 1, 1]); quaiLoin(C); copie = triangles(C.p, C.i);
  const m = (await charger('quai')).paquet.mailles.find(q => q.nom === 'quai-sol'); vrai = triangles(m.att.position.a, m.idx);
});
/** Teinte moyenne (lumière à 1) des faces de la copie dont le centre passe `garde(x, h, y, normale)`, pondérée par leur surface. */
const teinte = garde => {
  let s = 0; const t = [0, 0, 0];
  for (let i = 0; i < C.i.length; i += 3) {
    const V = [0, 1, 2].map(k => C.i[i + k]), [a, b, c] = V.map(v => C.p.slice(v * 3, v * 3 + 3)), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], A = Math.hypot(...n), m = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3);
    if (!garde(m[0], m[1], -m[2], n.map(v => v / A))) continue; s += A; for (const v of V) for (let k = 0; k < 3; k++) t[k] += C.c[v * 3 + k] * A / 3;
  }
  expect(s).toBeGreaterThan(0); return t.map(v => v / s);
};

describe('B883 : le quai fermé a l\'air du quai ouvert', () => {
  it('les trottoirs ont leurs bords au même endroit', () => {
    for (const x of [110, 130, 160, 200, 260, 330, 400, 500, 580]) { const a = bords(copie, x, 0.1), b = bords(vrai, x, 0.05); expect(b.length, `x ${x}, lieu`).toBe(2); expect(a.length, `x ${x}, copie`).toBe(2); a.forEach((v, k) => expect(Math.abs(v - b[k]), `x ${x}, bord ${k}`).toBeLessThan(0.15)); }
  });
  it('le mur, la chaussée, la promenade et le parapet ont le ton du lieu ouvert', () => {
    // teintes sous une lumière de 1, celles qui donnent à l'écran les tons du lieu ouvert (captures de la porte, PROGRESS.md, T580)
    const T = [['mur', (x, h, y, n) => x > 120 && x < 220 && h > 0.7 && h < 4 && y > -160 && n[2] > 0.9, [0.53, 0.51, 0.485]],
      ['chaussée', (x, h, y, n) => x < 400 && Math.abs(h - 0.06) < 0.01 && n[1] > 0.9, [0.335, 0.336, 0.336]],
      ['promenade à l\'entrée', (x, h, y, n) => x < 115 && Math.abs(h - 0.12) < 0.01 && y < -174 && n[1] > 0.9, [0.75, 0.82, 0.93]],
      ['promenade plus loin', (x, h, y, n) => x > 140 && x < 400 && Math.abs(h - 0.12) < 0.01 && y < -174 && n[1] > 0.9, [0.5, 0.505, 0.53]],
      ['parapet', (x, h, y, n) => x < 230 && h < 1 && y < -181 && n[2] < -0.9, [1.17, 1.13, 1.02]]];
    for (const [nom, garde, but] of T) teinte(garde).forEach((v, k) => expect(Math.abs(v / but[k] - 1), `${nom}, couleur ${k} : ${v.toFixed(3)}`).toBeLessThan(0.08));
  });
  it('le mur est en blocs de tons différents, sans pilastre ni balustrade, avec sa lisse à 5,5 m', () => {
    const mur = []; let haut = 0; for (const t of copie) { const x = t.reduce((s, p) => s + p[0], 0) / 3, h = t.map(p => p[1]), y = t.reduce((s, p) => s + p[2], 0) / 3; if (x < 120 || x > 220 || y < -157) continue; if (Math.min(...h) > 0.6 && Math.max(...h) < 4.2 && Math.max(...h) - Math.min(...h) > 0.1) mur.push(Math.max(...t.map(p => p[0])) - Math.min(...t.map(p => p[0]))); if (Math.abs(Math.max(...h) - Math.min(...h) - 0.15) < 0.01 && y > -157) haut = Math.max(haut, ...h); }
    expect(mur.length / 2).toBeGreaterThan(200); expect(Math.max(...mur)).toBeLessThan(5.3); expect(haut).toBeCloseTo(5.5, 2);
  });
  it('la terrasse s\'arrête avec les Tuileries, avant l\'aile du Louvre', () => {
    let bout = 0; for (const t of copie) if (Math.max(...t.map(p => p[1])) > 3 && t.every(p => p[2] > -170)) bout = Math.max(bout, ...t.map(p => p[0])); expect(bout).toBeGreaterThan(790); expect(bout).toBeLessThan(796);
  });
});
