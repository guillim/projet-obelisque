// T710 : la rue des Mathurins ouverte jusqu'au boulevard par la rue Pasquier (docs/lieux/mathurins.md). Sur les paquets livrés, les deux lieux montrés :
// un sol partout et un seul, chaque façade partagée dessinée une fois, une voiture qui passe des deux côtés, et porte fermée un fond qui tient.
import { describe, expect, it } from 'vitest';
import { lieu as A } from '@shared/lieux/augustin';
import { lieu as M } from '@shared/lieux/mathurins';
import { siegesDe } from '@shared/siege';
import { charger } from './lieu/monde.mjs';

const PA = (await charger('augustin', false)).paquet, PM = (await charger('mathurins', false)).paquet;
const porte = M.zone.liens.find(l => l.avec === 'augustin'), C = -porte.ny, S = porte.nx;
/** Repère de la porte : u vers l'est, v vers le boulevard. */
const uv = (x, y) => [(x - porte.x) * C + (y - porte.y) * S, (y - porte.y) * C - (x - porte.x) * S], jeu = (u, v) => [porte.x + u * C - v * S, porte.y + u * S + v * C];
/** Triangles [x, y, z] × 3 des maillages retenus ; `sans` : les coupes que ce voisin montré remplace (rangées à la fin des indices) en moins. */
function triangles(paquet, garde, sans) {
  const r = [];
  for (const m of paquet.mailles) {
    if (m.modele || !garde(m)) continue;
    const q = m.att.position.a; let fin = m.idx.length; const ote = [];
    for (const [cle, n] of [...(m.coupes ?? [])].reverse()) { if (sans && cle.startsWith(sans)) ote.push([fin - n * 3, fin]); fin -= n * 3; }
    for (let k = 0; k < m.idx.length; k += 3) if (!ote.some(([i, j]) => k >= i && k < j)) r.push([0, 1, 2].map(j => { const i = m.idx[k + j]; return [q[i * 3], -q[i * 3 + 2], q[i * 3 + 1]]; }));
  }
  return r;
}
const plat = t => t.every(q => Math.abs(q[2]) < 1);
const dedans = ([u, v, w], x, y) => { const s = (i, j) => (j[0] - i[0]) * (y - i[1]) - (j[1] - i[1]) * (x - i[0]), d = s(u, v), e = s(v, w), f = s(w, u); return (d >= 0 && e >= 0 && f >= 0) || (d <= 0 && e <= 0 && f <= 0); };
const aplat = t => Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1])) > 1e-3;
const SA = triangles(PA, m => m.nom === 'augustin-sol', 'mathurins').filter(t => plat(t) && aplat(t)), SM = triangles(PM, m => m.nom === 'mathurins-sol', 'augustin').filter(t => plat(t) && aplat(t));

describe('T710 : le raccord de la rue Pasquier', () => {
  /** Points de part et d'autre des coutures : la bouche du boulevard, la grille du square, le côté sud du square. */
  const coutures = [[[-7.6, 0], [4, 0], [0, 1]], [[-7.85, -74], [-7.85, -4], [1, 0]], [[-25, -78], [-9, -78], [0, 1]]];
  const points = coutures.flatMap(([[u0, v0], [u1, v1], [nu, nv]]) => { const L = Math.hypot(u1 - u0, v1 - v0), r = []; for (let t = 0.13; t < L; t += 0.9) for (let e = -1.525; e < 1.6; e += 0.05) r.push([u0 + (u1 - u0) * t / L + nu * e, v0 + (v1 - v0) * t / L + nv * e]); return r; });
  const compte = (sa, sm) => { let vide = 0, double = 0; for (const [u, v] of points) { const [x, y] = jeu(u, v), a = sa.some(t => dedans(t, x, y)), m = sm.some(t => dedans(t, x, y)); if (!a && !m) vide++; if (a && m) double++; } return { vide: vide / points.length, double: double / points.length }; };
  it('le sol : ni trou ni double le long des trois coutures, les deux lieux montrés', () => {
    const r = compte(SA, SM);
    expect(r.vide).toBe(0);
    expect(r.double).toBeLessThan(0.01);
    // témoins : sans la coupe d'`augustin` la moitié est en double, avec notre sol reculé de 10 cm une bande est vide
    expect(compte(triangles(PA, m => m.nom === 'augustin-sol').filter(plat), SM).double).toBeGreaterThan(0.4);
    expect(compte(SA, SM.map(t => t.map(([x, y, z]) => { const [u, v] = uv(x, y); return [...jeu(u + 0.1, v - 0.1), z]; }))).vide).toBeGreaterThan(0.01);
  });

  /** Surface de façade (m²) par tranche de `pas` m le long d'un front [u, v] → [u, v], à moins de 0,6 m de son plan, au-dessus du rez-de-chaussée. */
  const front = (T, [a, b], pas = 6) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], r = Array(Math.floor(L / pas)).fill(0);
    for (const q of T) {
      const p = q.map(([x, y]) => uv(x, y)).map(([u, v]) => [(u - a[0]) * t[0] + (v - a[1]) * t[1], (v - a[1]) * t[0] - (u - a[0]) * t[1]]);
      if (p.some(e => Math.abs(e[1]) > 0.6)) continue;
      const s = Math.abs((p[1][0] - p[0][0]) * (q[2][2] - q[0][2]) - (p[2][0] - p[0][0]) * (q[1][2] - q[0][2])) / 2, k = Math.floor((p[0][0] + p[1][0] + p[2][0]) / 3 / pas);
      if (k >= 0 && k < r.length) r[k] += s;
    }
    return r;
  };
  const mur = m => m.mat.startsWith('z-mur'), FRONTS = { pasquier: [[4.18, -2.7], [4.53, -71.9]], brasserie: [[-9.56, -86.65], [-33.85, -89.68]], mathurins: [[6.75, -73.9], [37, -71.2]] };
  it('chaque façade est dessinée une fois, et une seule, les deux lieux montrés', () => {
    const deux = [...triangles(PA, mur, 'mathurins'), ...triangles(PM, mur, 'augustin')], nous = triangles(PM, mur);
    for (const [nom, f] of Object.entries(FRONTS)) {
      const a = front(deux, f), n = front(nous, f);
      a.forEach((s, k) => { expect(n[k], `${nom} ${k}, chez nous`).toBeGreaterThan(40); expect(s / n[k], `${nom} ${k}`).toBeCloseTo(1, 1); });
    }
    // témoin : sans la coupe d'`augustin`, la façade de la rue Pasquier est là deux fois
    const sans = front([...triangles(PA, mur), ...triangles(PM, mur, 'augustin')], FRONTS.pasquier); expect(Math.min(...sans.map((s, k) => s / front(nous, FRONTS.pasquier)[k]))).toBeGreaterThan(1.4);
  });

  it('une voiture va de la rue des Mathurins au boulevard, et retour, sans solide ni bord d\'aire en travers', () => {
    const libre = (x, y, solides, aire) => aire.some(([bx, by, hw, hh, d = 0]) => { const c = Math.cos(d * Math.PI / 180), s = Math.sin(d * Math.PI / 180), dx = x - bx, dy = y - by; return Math.abs(dx * c + dy * s) <= hw - 0.2 && Math.abs(dy * c - dx * s) <= hh - 0.2; })
      && !solides.some(q => { const c = q.ca ?? 1, s = q.sa ?? 0, dx = x - q.x, dy = y - q.y, e = Math.max(0, Math.abs(dx * c + dy * s) - q.hw), f = Math.max(0, Math.abs(dy * c - dx * s) - q.hh); return Math.hypot(e, f) < 1; });
    // l'axe roulé : le milieu de la chaussée, le tournant du carrefour, puis la rue Pasquier jusqu'à 8 m au-delà de la bouche
    const route = [uv(-146.2, 894.7), uv(-200.8, 875.1), [2, -78.6], [-2.6, -72], [-2.6, 8]];
    const arrets = (solides, aire) => route.slice(1).flatMap(([x1, y1], k) => { const [x0, y0] = route[k], L = Math.hypot(x1 - x0, y1 - y0), r = []; for (let t = 0; t <= L; t += 0.25) for (const l of [-0.6, 0, 0.6]) { const u = x0 + (x1 - x0) * t / L - (y1 - y0) / L * l, v = y0 + (y1 - y0) * t / L + (x1 - x0) / L * l; if (!libre(...jeu(u, v), solides, aire)) r.push([u, v].map(q => +q.toFixed(1)).join(' ')); } return r; });
    const solides = [...PA.sim.solides, ...PM.sim.solides], aire = [...A.zone.aire, ...M.zone.aire];
    expect(arrets(solides, aire)).toEqual([]);
    // témoins : une barrière en travers de la bouche, puis l'aire d'avant, qui s'arrêtait au bout de la rue des Mathurins
    const [bx, by] = jeu(-2, -1); expect(arrets([...solides, { x: bx, y: by, hw: 4, hh: 0.2, ca: C, sa: S }], aire).length).toBeGreaterThan(5);
    expect(arrets(solides, [...A.zone.aire, ...M.zone.aire.slice(0, 4)]).length).toBeGreaterThan(50);
  });
});

describe('T710 : la rue finie', () => {
  it('porte fermée, le square, le boulevard et ses arbres sont dessinés au loin', async () => {
    const loin = (await charger('mathurins')).paquet.mailles.filter(m => m.nom.startsWith('loin-augustin-')); const nb = r => loin.filter(m => r.test(m.nom)).reduce((n, m) => n + m.idx.length / 3, 0);
    expect(nb(/-sol$/)).toBeGreaterThan(300); expect(nb(/-monument/)).toBeGreaterThan(100); expect(nb(/-feuilles$/)).toBeGreaterThan(200);
  });
  it('la file roulée garde 3 m entre les voitures garées, les terrasses et les potelets, de la rue Tronchet au carrefour', () => {
    const [ux, uy] = [-M.zone.nx, -M.zone.ny], [px, py] = [-uy, ux], R = (x, y) => [M.zone.x - ux * y - px * x, M.zone.y - uy * y - py * x];
    const autos = PM.vie.garees.map(([x, y, h]) => ({ x, y, hw: 2.25, hh: 1, ca: Math.cos(h), sa: Math.sin(h) }));
    const etroit = Q => { const r = []; for (let y = 6; y < 200; y += 0.5) { let g = 0.4, d = 0.4; const pris = x => { const [a, b] = R(x, y); return Q.some(q => { const c = q.ca ?? 1, s = q.sa ?? 0, dx = a - q.x, dy = b - q.y; return Math.abs(dx * c + dy * s) <= q.hw && Math.abs(dy * c - dx * s) <= q.hh; }); }; while (g > -4 && !pris(g)) g -= 0.1; while (d < 4 && !pris(d)) d += 0.1; if (d - g < 3) r.push(y); } return r; };
    expect(autos.length).toBeGreaterThan(12); expect(etroit([...PM.sim.solides, ...autos])).toEqual([]);
    // témoin : une des deux voitures que le brouillon posait dans la file, à 136 m
    const [x, y] = R(0.2, 136.2); expect(etroit([...PM.sim.solides, ...autos, { x, y, hw: 2.25, hh: 1, ca: ux, sa: uy }]).length).toBeGreaterThan(5);
  });
  it('l\'angle de la rue de l\'Arcade est fermé jusqu\'au toit, le voisin montré ou non', () => {
    // le pan de 60 cm entre les deux façades ; `perce` : un trait de 50 cm qui le traverse ne touche aucun triangle à cette hauteur
    const a = [-166.684, 891.989], b = [-166.098, 892.104], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, (a[0] - b[0]) / L];
    const perce = (T, s, z, d = 0) => !T.some(t => {
      const p = t.map(([x, y, h]) => [(x - a[0]) * (b[0] - a[0]) / L / L + (y - a[1]) * (b[1] - a[1]) / L / L, h, (x - a[0]) * n[0] + (y - a[1]) * n[1] - d]);
      return p.every(q => Math.abs(q[2]) < 0.25) && dedans(p, s, z);
    });
    for (const T of [triangles(PM, () => true), triangles(PM, () => true, 'augustin')]) {
      for (const s of [0.1, 0.5, 0.9]) for (const z of [0.5, 4, 12, 22]) expect(perce(T, s, z), `${s} ${z}`).toBe(false);
      // témoin : un mètre devant, sur le trottoir, rien
      expect(perce(T, 0.5, 12, 1) && perce(T, 0.5, 12, -1)).toBe(true);
    }
  });
  it('les terrasses ont de vraies places assises, au devant libre', () => { expect(siegesDe(PM.sim, PM.vie, PM.inst).length).toBeGreaterThanOrEqual(12); });
});
