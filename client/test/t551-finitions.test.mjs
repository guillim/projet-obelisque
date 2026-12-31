// T551 : finitions du boulevard. Barrières de porte rouges et blanches ; pas de toit sans mur au bout des rues ; clôture d'un seul tenant devant
// l'Opéra ; la robe rouge dans une vitrine simple sur douze au plus.
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const Z = {};
beforeAll(async () => { for (const n of ['haussmann', 'augustin', 'havre', 'lazare', 'tronchet', 'madeleine', 'royale', 'opera']) Z[n] = (await charger(n)).paquet; });
const mailles = (p, f) => p.mailles.filter(m => f.test(m.nom));
/** Segments où les triangles tournés vers `o` coupent le plan z = `h` : [x0, y0, x1, y1, nx, ny] dans le repère du jeu. */
function coupe(p, h) {
  const S = [];
  for (const m of p.mailles) {
    if (m.modele || /sol$/.test(m.nom) || m.mat === 'z-feuilles') continue;
    const P = m.att.position.a, I = m.idx;
    for (let t = 0; t < I.length; t += 3) {
      const T = [0, 1, 2].map(k => { const i = I[t + k] * 3; return [P[i], -P[i + 2], P[i + 1]]; }), bas = T.filter(q => q[2] < h).length;
      if (!bas || bas === 3) continue;
      const s = []; for (let k = 0; k < 3; k++) { const a = T[k], b = T[(k + 1) % 3]; if ((a[2] < h) !== (b[2] < h)) { const u = (h - a[2]) / (b[2] - a[2]); s.push(a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])); } }
      const [a, b, c] = T, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; S.push([...s, e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2]]);
    }
  }
  return S;
}
/** Distance du premier mur vu de face, de (x, y) dans la direction `a` ; Infinity s'il n'y en a pas. */
const premier = (S, x, y, a) => { const dx = Math.cos(a), dy = Math.sin(a); let r = Infinity;
  for (const [x0, y0, x1, y1, nx, ny] of S) { if (nx * dx + ny * dy >= 0) continue; const ex = x1 - x0, ey = y1 - y0, d = dx * ey - dy * ex; if (Math.abs(d) < 1e-9) continue; const u = ((x0 - x) * dy - (y0 - y) * dx) / d, t = ((x0 - x) * ey - (y0 - y) * ex) / d; if (t > 0.3 && t < r && u > -0.002 && u < 1.002) r = t; }
  return r; };

describe('T551', () => {
  it('toute barrière de porte porte une planche rouge et blanche, à mi-hauteur d’homme, des deux côtés', () => {
    for (const [n, nom] of [['haussmann', 'porte'], ['haussmann', 'porte-augustin'], ['haussmann', 'porte-havre'], ['augustin', 'porte'], ['havre', 'porte'], ['havre', 'porte-lazare'], ['lazare', 'porte'], ['tronchet', 'porte'], ['tronchet', 'porte-haussmann'], ['madeleine', 'porte'], ['madeleine', 'porte-tronchet'], ['royale', 'porte-madeleine'], ['haussmann', 'porte-opera'], ['opera', 'porte']]) {
      const m = Z[n].mailles.find(q => q.nom === nom); expect(m, `${n} ${nom}`).toBeTruthy(); const P = m.att.position.a, C = m.att.color.a, c = m.att.color.c ?? 3; let rouge = 0, blanc = 0;
      for (let i = 0; i < P.length / 3; i++) { if (P[i * 3 + 1] < 0.6) continue; const [r, v, b] = [C[i * c], C[i * c + 1], C[i * c + 2]]; if (r > 4 * v && r > 4 * b) rouge++; else if (v > 0.8 * r && b > 0.6 * r) blanc++; }
      expect(rouge, `${n} ${nom}, rouge`).toBeGreaterThan(20); expect(blanc, `${n} ${nom}, blanc`).toBeGreaterThan(20);
    }
  });
  it('de la porte ouest, aucun toit ne flotte au bout de la rue latérale : sous chaque comble, un mur', () => {
    for (const n of ['haussmann', 'augustin']) {
      const bas = coupe(Z[n], 8), haut = coupe(Z[n], 23.5); let vus = 0, flottent = 0;
      for (const [x, y] of [[-76, 1000], [-90, 1002]]) for (let d = 155; d < 170; d += 0.1) { const a = d * Math.PI / 180; if (premier(haut, x, y, a) === Infinity) continue; vus++; if (premier(bas, x, y, a) === Infinity) flottent++; }
      expect(vus, n).toBeGreaterThan(30); expect(flottent, n).toBe(0);
    }
  });
  it('devant l’Opéra, la barrière arrête sans trou de 0,1 m entre x 267 et 299', () => {
    const S = Z.opera.sim.solides.filter(s => s.tag === 'zone-borne'), n = [0.2453, -0.9694];
    // T625 : la rue Scribe s'ouvre là, du pas 305,6 au pas 319,6 du boulevard (le bras d'aire vers le tour de l'Opéra) : aucune borne dans la bouche, la barrière tient de part et d'autre (à 0,7 m de chaque coin du bras, le dernier panneau s'arrête avant le bord : non jugé)
    for (let x = 267; x < 299; x += 0.1) { const y = 1074.6 + (x - 267) * 0.2531, pas = (x + 15.1) * 0.969445 + (y - 1018.6) * 0.245307, bouche = pas > 305.6 && pas < 319.6; if (!bouche && pas > 304.3 && pas < 320.9) continue; const touche = [-0.6, -0.3, 0, 0.3, 0.6].some(k => S.some(s => { const ca = s.ca ?? 1, sa = s.sa ?? 0, u = x + n[0] * k - s.x, v = y + n[1] * k - s.y; return Math.abs(u * ca + v * sa) <= s.hw && Math.abs(-u * sa + v * ca) <= s.hh + 0.16; })); expect(touche, `x ${x.toFixed(1)}`).toBe(!bouche); }
  });
});
