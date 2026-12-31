// T710, suites (B1012, B959, B960) : rue de Maubeuge, le couloir porte « BUS » dans le sens où l'on y roule, les bureaux sans vitrine ont
// leur plaque lisse à côté de la porte, et deux maisons qui se touchent, d'un front au suivant aussi, n'ont pas le même dessin.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const lire = (n, f) => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${n}/${f}.json`, import.meta.url), 'utf8'));
const repere = n => { const [x0, y0, cap] = lire(n, 'fiche').paquet.style.repere, a = (cap - 90) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return (x, y) => [(x - x0) * c + (y - y0) * s, (y - y0) * c - (x - x0) * s]; };
const ecart = (axe, y) => { if (!axe) return 0; if (y <= axe[0][0]) return axe[0][1]; for (let i = 1; i < axe.length; i++) if (y <= axe[i][0]) { const [a, u] = axe[i - 1], [b, v] = axe[i]; return u + (v - u) * (y - a) / (b - a); } return axe.at(-1)[1]; };
// un ruban déborde de 0,2 m à chaque bout (bord adouci) ; fût d'une lettre : 2,8 m pour le B, 0,88 fois autant pour le U
const MARGE = 0.2, B = 2.8 + 2 * MARGE, U = 2.8 * 0.88 + 2 * MARGE;

/** Les fûts droits des lettres (rubans le long de la rue), dans la rue redressée : { x, y, l }. */
async function futs(n) {
  const { paquet: P } = await charger(n), l = repere(n), Q = lire(n, 'fiche').paquet.style.profil, R = [];
  for (const m of P.mailles.filter(q => /-peinture/.test(q.nom) && !/^(loin|repli)-/.test(q.nom))) {
    const p = m.att.position.a;
    for (let i = 0; i < p.length / 3; i += 4) {
      const K = [0, 1, 2, 3].map(j => l(p[3 * (i + j)], -p[3 * (i + j) + 2])).map(([x, y]) => [x - ecart(Q.axe, y), y]), X = K.map(k => k[0]), Y = K.map(k => k[1]);
      R.push({ x: (Math.min(...X) + Math.max(...X)) / 2, large: Math.max(...X) - Math.min(...X), y: (Math.min(...Y) + Math.max(...Y)) / 2, l: Math.max(...Y) - Math.min(...Y) });
    }
  }
  return R.filter(r => r.large < 1.1);
}

describe('T710 : « BUS » peint dans le couloir de la rue de Maubeuge', () => {
  it.each(['maubeuge1', 'maubeuge2', 'maubeuge3'])('%s : au moins deux mots, lus en roulant vers la place', async n => {
    const R = await futs(n), b = R.filter(r => Math.abs(r.l - B) < 0.06), u = R.filter(r => Math.abs(r.l - U) < 0.06); let mots = 0;
    for (const k of b) {
      // le B est à gauche de qui descend la rue, donc du côté des x croissants, et les deux fûts du U à sa droite
      const v = u.filter(q => Math.abs(q.y - k.y) < 0.4 && Math.abs(q.x - k.x) < 1.6).map(q => k.x - q.x).sort((p, q) => p - q);
      if (v.length !== 2) continue;
      expect(v[0]).toBeGreaterThan(0.5); expect(v[1] - v[0]).toBeCloseTo(0.52, 1); mots++;
    }
    expect(mots).toBeGreaterThanOrEqual(2);
  });
});

describe('T710 : plaques lisses des bureaux sans vitrine', () => {
  const POSES = ['maubeuge2', 'maubeuge3', 'peletier'].map(n => [n, (lire(n, 'fiche').paquet.style.pieces ?? []).filter(q => q.genre === 'plaques').flatMap(q => q.liste)]);
  it.each(POSES)('%s : posée en saillie d’un mur, entre 1,4 et 1,8 m', async (n, L) => {
    expect(L.length).toBeGreaterThan(0);
    const { paquet: P } = await charger(n), l = repere(n), murs = lire(n, 'rangees').rangees.map(r => [l(r[0], r[1]), l(r[2], r[3])]);
    for (const [x, y] of L) {
      const d = Math.min(...murs.map(([a, b]) => { const L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / L2)); return Math.hypot(x - a[0] - t * (b[0] - a[0]), y - a[1] - t * (b[1] - a[1])); }));
      expect(d, `plaque (${x} ; ${y}) au nu du mur`).toBeLessThan(0.15);
      let haut = 0; for (const m of P.mailles) { const p = m.att.position?.a; if (!p) continue; for (let i = 0; i < p.length; i += 3) { const [u, v] = l(p[i], -p[i + 2]); if (Math.hypot(u - x, v - y) < 0.3 && Math.abs(p[i + 1] - 1.78) < 0.01) haut++; } }
      expect(haut, `plaque (${x} ; ${y})`).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('T651, T710 : deux maisons qui se touchent n’ont pas le même dessin', () => {
  it.each(['fayette', 'peletier', 'maubeuge1', 'maubeuge2', 'maubeuge3', 'maubeuge4'])('%s', n => {
    const R = lire(n, 'rangees').rangees, st = lire(n, 'fiche').paquet.style, pareilles = [];
    expect(st.variantes).toBe(true);
    // un immeuble récent (`recents`, un point derrière sa façade) a son propre dessin, que `rangees.json` note 0
    const l = repere(n); for (const [x, y] of st.recents ?? []) for (const [x0, y0, x1, y1, , , , m] of R) { const [a, b] = [l(x0, y0), l(x1, y1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), s = ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / L, d = Math.abs((x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0])) / L; for (const q of m) if (s > q[0] && s < q[1] && d < 20) q[3] = 3; }
    // bout de rangée [x, y], normale, dessin de la maison qui le touche (3 : immeuble récent)
    const bouts = R.flatMap(([x0, y0, x1, y1, nx, ny, , m], i) => (m.length ? [{ i, p: [x0, y0], n: [nx, ny], d: m[0][3] }, { i, p: [x1, y1], n: [nx, ny], d: m.at(-1)[3] }] : []));
    R.forEach(r => r[7].forEach((m, k) => { if (k && m[3] === r[7][k - 1][3]) pareilles.push(`dans la rangée ${r.slice(0, 2)}`); }));
    bouts.forEach((a, k) => bouts.slice(k + 1).forEach(b => { if (a.i !== b.i && a.d === b.d && a.d < 3 && Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) < 1 && a.n[0] * b.n[0] + a.n[1] * b.n[1] > 0.5) pareilles.push(`${a.p} et ${b.p}`); }));
    expect(pareilles).toEqual([]);
  });
});
