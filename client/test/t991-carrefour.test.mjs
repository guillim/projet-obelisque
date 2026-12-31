// T991 : le carrefour de la rue La Fayette et le coin de la rue Halévy, lus dans les paquets publiés, sans navigateur.
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const P = {}, NOMS = ['opera', 'fayette', 'haussmann'];
const triangles = (p, f) => p.mailles.filter(m => !m.modele && f(m.nom)).flatMap(m => {
  const Q = m.att.position.a, r = [];
  for (let i = 0; i < m.idx.length; i += 3) r.push([0, 1, 2].map(j => { const k = 3 * m.idx[i + j]; return [Q[k], -Q[k + 2], Q[k + 1]]; }));
  return r;
});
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
beforeAll(async () => { for (const [n, z] of (await Promise.all(NOMS.map(n => charger(n)))).entries()) P[NOMS[n]] = z.paquet; });

describe('T991 : le kiosque du carrefour n’est plus un immeuble (B1470)', () => {
  /** L'emprise du kiosque relevé, à 1 m près : v17 y dressait un pan de façade de 23 m, sa toiture à côté. */
  const pres = t => { const x = (t[0][0] + t[1][0] + t[2][0]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3; return x > 446 && x < 452 && y > 1150 && y < 1156.5; };
  it.each(NOMS)('%s : rien n’y dépasse un kiosque', n => {
    const hauts = triangles(P[n], () => true).filter(t => pres(t) && Math.max(...t.map(p => p[2])) > 5);
    expect(hauts.length).toBe(0);
  });
  it('un kiosque du jeu tient sa place, plein et sur un trottoir', () => {
    const T = triangles(P.opera, m => m === 'opera-volumes').filter(pres), sol = triangles(P.opera, m => m === 'opera-bordures-20');
    expect(Math.max(...T.flat().map(p => p[2]))).toBeGreaterThan(4);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(touche(T, [448.6 - 6 * dx, 1153.6 - 6 * dy, 2], [dx, dy, 0])).toBeLessThan(5);
    expect(P.opera.sim.solides.filter(s => s.tag === 'zone-kiosque' && Math.hypot(s.x - 448.6, s.y - 1153.6) < 0.1).length).toBe(1);
    // la bordure du nez de trottoir, au sud et à l'ouest du kiosque (Ville de Paris) : sans elle il serait posé sur la chaussée
    for (const [x, y] of [[449.1, 1144.8], [444.5, 1150]]) expect(sol.some(t => t.some(p => Math.hypot(p[0] - x, p[1] - y) < 0.7)), `bordure en ${x};${y}`).toBe(true);
  });
});

describe('T991 : la vue de la rue La Fayette ne redouble plus les immeubles d’opera (B1310)', () => {
  /** Les deux immeubles qu'`opera` dessine au nord du carrefour : façades relevées, d'un coin à l'autre, et leur dedans. */
  const BLOCS = [[[402, 1192], [421.5, 1168.5], [437.9, 1168.7], [468.5, 1201.5], [467, 1204], [440, 1206]], [[454, 1159], [457, 1153], [477.2, 1158], [477.2, 1170], [474.5, 1178]]];
  const dans = (c, x, y) => c.every(([a, b], i) => { const [e, f] = c[(i + 1) % c.length]; return (e - a) * (y - b) - (f - b) * (x - a) >= 0; });
  it('aucun mur de la vue dans leur emprise (v18 : 22 triangles)', () => {
    const murs = triangles(P.opera, n => n === 'loin-fayette-volumes').filter(t => {
      const z = t.map(p => p[2]); return Math.max(...z) - Math.min(...z) > 5 && BLOCS.some(c => dans(c, (t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3));
    });
    expect(murs.length).toBe(0);
  });
  it('leurs façades restent pleines sans la vue, mètre par mètre : porte ouverte ou fermée, aucun trou', () => {
    const T = triangles(P.opera, n => n.startsWith('opera-')).filter(t => t.some(p => p[0] > 395 && p[0] < 490 && p[1] > 1145 && p[1] < 1215)), trous = [];
    for (const [a, b] of [[[422.8, 1169.7], [437.4, 1169.7]], [[437.4, 1169.7], [468, 1202.2]], [[458.4, 1154.8], [479, 1160]], [[456, 1160.2], [475, 1179.8]]]) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      // la rue est à droite de la façade parcourue d'ouest en est, à gauche pour la dernière, qui donne sur l'autre côté
      const s = a[0] === 456 ? 1 : -1, n = [-u[1] * s, u[0] * s];
      for (let k = 0.5; k < l; k++) for (const z of [2, 6, 10, 14, 18]) {
        const d = touche(T, [a[0] + u[0] * k + n[0] * 6, a[1] + u[1] * k + n[1] * 6, z], [-n[0], -n[1], 0]);
        if (!(d < 7.5)) trous.push(`${Math.round(a[0] + u[0] * k)};${Math.round(a[1] + u[1] * k)}/${z}`);
      }
    }
    expect(trous).toEqual([]);
  });
});

describe('T991 : le coin de la rue Halévy, `fayette` ouvert (B1440)', () => {
  /** La maison du coin et sa boutique rouge : `opera` la dessine, `fayette` en posait une copie par-dessus. */
  const VUES = [[432, 1098], [436, 1122], [445, 1130]], CIBLES = [[446.2, 1104], [446.6, 1108], [449.5, 1113.4], [452, 1114]];
  const coin = t => t.some(p => p[0] > 440 && p[0] < 470 && p[1] > 1086 && p[1] < 1118);
  const rayons = VUES.flatMap(([x, y]) => CIBLES.flatMap(([a, b]) => [1.5, 3.5, 6, 10, 15].map(z => { const d = [a - x, b - y, z - 2], l = Math.hypot(...d); return [[x, y, 2], d.map(v => v / l), l]; })));
  it('la façade et l’enseigne d’opera passent devant tout ce que dessine fayette (v18 : non)', () => {
    const o = triangles(P.opera, n => n.startsWith('opera-')).filter(coin), f = triangles(P.fayette, n => n.startsWith('fayette-')).filter(coin), couverts = []; let vus = 0;
    for (const [p, d, l] of rayons) { const a = touche(o, p, d); if (a > l + 2) continue; vus++; if (touche(f, p, d) < a + 1) couverts.push(p.concat(d).map(v => v.toFixed(1)).join(';')); }
    expect(vus).toBeGreaterThan(50); expect(couverts).toEqual([]);
  });
  it('`opera` rendu, le coin reste bâti dans la vue de remplacement', () => {
    const r = triangles(P.fayette, n => n.startsWith('repli-')).filter(coin);
    for (const [x, y] of [[446.6, 1108], [451, 1114]]) for (const z of [2, 6, 12, 18]) { const d = [x - 470, y - 1150, 0], l = Math.hypot(...d); expect(touche(r, [470, 1150, z], d.map(v => v / l)), `${x};${y}/${z}`).toBeLessThan(l + 6); }
  });
});
