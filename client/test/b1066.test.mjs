// B1066, B1041 (T580) : la rive gauche que `louvre` montre par ses guichets du quai, porte fermée, est celle de `galerie`. La copie datait : façades et volumes d'un ancien paquet,
// arbres sans tronc, une seule teinte pour le pont et son parapet, pas de barrière sur le pont. Et les voûtes laissaient un croissant de ciel avant le lieu d'après.
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const A = 5 * Math.PI / 180, jeu = (u, v) => [1189.2 + u * Math.cos(A) - v * Math.sin(A), 23.4 + u * Math.sin(A) + v * Math.cos(A)];
/** Triangles [x, y, z] d'un maillage, dans le jeu, avec sa feuille et ses couleurs. */
const lire = m => { const p = m.att.position.a, c = m.att.color, T = []; for (let i = 0; i < m.idx.length; i += 3) { const s = [0, 1, 2].map(k => m.idx[i + k]); T.push({ m, s, t: s.map(v => [p[v * 3], -p[v * 3 + 2], p[v * 3 + 1]]), c: c && [0, 1, 2].map(k => s.reduce((q, v) => q + c.a[v * c.t + k], 0) / 3) }); } return T; };
const moins = (a, b) => a.map((v, i) => v - b[i]), croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Première face avant touchée depuis `o` dans la direction `d`, ou null. */
const rayon = (T, o, d) => {
  let r = null, d2 = Infinity;
  for (const q of T) { const [a, b, c] = q.t, e = moins(b, a), f = moins(c, a), n = croix(e, f), k = scal(n, d); if (k > -1e-9) continue; const s = scal(n, moins(a, o)) / k; if (s < 0.05 || s >= d2) continue; const p = moins(o.map((v, i) => v + d[i] * s), a), l = scal(n, n), u = scal(croix(p, f), n) / l, v = scal(croix(e, p), n) / l; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) { r = q; d2 = s; } }
  return r && { ...r, d: d2 };
};
let L, G, loin, vrai;
beforeAll(async () => {
  [L, G] = (await Promise.all(['louvre', 'galerie'].map(charger))).map(q => q.paquet);
  loin = lire(L.mailles.find(m => m.nom === 'loin-galerie-rue-dos')); vrai = G.mailles.filter(m => !m.modele && (/^loin-arts/.test(m.nom) || !/^(loin-|repli|porte)/.test(m.nom))).flatMap(lire);
  // B1070 : et les statues de Petitot sur les socles du pont, un modèle posé une seule fois
  const [a, z, b, r, e] = G.inst.find(l => l.nom === 'i-petitot').poses, c = Math.cos(r) * e, k = Math.sin(r) * e;
  vrai.push(...lire(G.mailles.find(m => m.nom === 'petitot-loin')).map(q => ({ ...q, t: q.t.map(([x, y, h]) => [a + x * c - y * k, -b + x * k + y * c, h * e + z]) })));
});
/** Le triangle de `galerie` au même endroit (les trois sommets à 3 cm : les deux paquets arrondissent chacun à leur pas). */
const grille = new Map(), centre = t => [0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3), proche = (a, b) => a.every(p => b.some(q => Math.hypot(...moins(p, q)) < 0.03));
const pareil = q => {
  if (!grille.size) for (const v of vrai) { const k = centre(v.t).map(Math.floor).join(); grille.has(k) ? grille.get(k).push(v) : grille.set(k, [v]); }
  const c = centre(q.t).map(Math.floor); for (let i = 0; i < 27; i++) for (const v of grille.get([c[0] + i % 3 - 1, c[1] + (i / 3 | 0) % 3 - 1, c[2] + (i / 9 | 0) - 1].join()) ?? []) if (proche(q.t, v.t)) return v; return null;
};

describe('rive gauche vue des guichets, porte fermée', () => {
  it('chaque triangle de la copie est un triangle de `galerie`', () => { expect(loin.length).toBeGreaterThan(400); expect(loin.filter(q => !pareil(q)).length).toBe(0); });
  it('chaque arbre de la copie est à sa place dans `galerie`, avec son tronc', () => {
    const poses = l => Array.from({ length: l.poses.length / 5 }, (_, i) => l.poses.slice(i * 5, i * 5 + 5)), B = poses(L.inst.find(l => l.nom === 'loin-galerie-arbres')), V = poses(G.inst.find(l => l.nom === 'arbres-fond')), fautes = [];
    expect(B.length).toBeGreaterThan(10);
    for (const [x, z, y, , e] of B) {
      if (!V.some(v => Math.hypot(v[0] - x, v[1] - z, v[2] - y) < 0.02 && Math.abs(v[4] - e) < 0.01)) fautes.push(`${x.toFixed(0)} : pas dans galerie`);
      const n = loin.filter(q => q.t.every(p => Math.hypot(p[0] - x, p[1] + y) < 0.5 * e) && Math.max(...q.t.map(p => p[2])) - Math.min(...q.t.map(p => p[2])) > 2 * e).length; if (n !== 4) fautes.push(`${x.toFixed(0)} : ${n} triangles de tronc`);
    }
    expect(fautes).toEqual([]);
  });
  it('chaque volume a la teinte qu\'il a dans `galerie` : le pont n\'est plus pâle comme son parapet', () => {
    // l'image est une photo encodée, illisible ici : deux volumes qui prennent leur teinte au même point de la feuille sont de même couleur dans `galerie`
    const uv = loin[0].m.att.uv.a, srgb = v => 255 * Math.min(1, v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), points = new Map(), aire = q => Math.hypot(...croix(moins(q.t[1], q.t[0]), moins(q.t[2], q.t[0]))) / 2;
    for (const q of loin) { const v = pareil(q); if (!v?.c || v.m.att.uv) continue; const k = `${uv[q.s[0] * 2]} ${uv[q.s[0] * 2 + 1]}`; points.has(k) || points.set(k, []); points.get(k).push([aire(q), v.c.map(srgb)]); }
    let S = 0, E = 0; for (const C of points.values()) { const s = C.reduce((q, [a]) => q + a, 0), m = [0, 1, 2].map(k => C.reduce((q, [a, c]) => q + a * c[k], 0) / s); S += s; E += C.reduce((q, [a, c]) => q + a * Math.max(...c.map((v, k) => Math.abs(v - m[k]))), 0); }
    expect(S).toBeGreaterThan(3000); expect(E / S, 'écart moyen, sur 255, pesé par l\'aire').toBeLessThan(10);
  });
  it('une barrière rouge et blanche ferme le pont, dans le maillage qui part quand `galerie` s\'ouvre', () => {
    const [a, b] = [[1053.6, -178.0], [1087.0, -175.4]], u = [(b[0] - a[0]), (b[1] - a[1])], l = Math.hypot(...u), T = lire(L.mailles.find(m => m.nom === 'porte-galerie')).filter(q => q.t.every(p => Math.abs((p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]) / l < 0.6));
    const rouge = T.filter(q => q.c[0] > 0.3 && q.c[1] < 0.2), blanc = T.filter(q => q.c[1] > 0.5), S = V => V.flatMap(q => q.t.map(p => ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]) / l));
    expect(rouge.length).toBeGreaterThan(20); expect(Math.min(...S(blanc))).toBeLessThan(1); expect(Math.max(...S(blanc))).toBeGreaterThan(l - 1);
    // tournée vers le Louvre : on la voit d'ici
    const o = [1064.8, -112, 2.9], c = [...a.map((v, i) => (v + b[i]) / 2), 0.9]; let vus = 0; for (let k = -4; k <= 4; k++) { const p = [c[0] + u[0] / l * k * 1.5, c[1] + u[1] / l * k * 1.5, Math.max(...blanc.flatMap(q => q.t.map(v => v[2]))) - 0.12], d = moins(p, o), n = Math.hypot(...d), r = rayon(T, o, d.map(v => v / n)); if (r) vus++; } expect(vus).toBe(9);
  });
});

describe('passages : ni ciel entre la voûte et le lieu d\'après, ni plafond plat', () => {
  const bati = P => P.mailles.filter(m => !m.modele && !/^(repli|loin-|porte)/.test(m.nom)).flatMap(lire), pres = (T, x, y, r) => T.filter(q => Math.min(...q.t.map(p => p[0])) < x + r && Math.max(...q.t.map(p => p[0])) > x - r && Math.min(...q.t.map(p => p[1])) < y + r && Math.max(...q.t.map(p => p[1])) > y - r);
  /** Rayons de l'œil (repère du palais) vers les points `P` : ceux que rien n'arrête à moins de `marge` m derrière leur point. */
  const fuites = (T, o, P, marge) => { const e = [...jeu(o[0], o[1]), o[2]]; return P.filter(p => { const d = moins([...jeu(p[0], p[1]), p[2]], e), l = Math.hypot(...d), r = rayon(T, e, d.map(v => v / l)); return !r || r.d > l + marge; }).length; };
  it.each([[-149.8, 3.9], [-137.7, 3.8], [-125.8, 3.8]])('guichet du quai en u %d, quai ouvert', (u0, r) => {
    // le bord de l'arche de `galerie`, 4 à 36 cm autour de son vide, d'une naissance à l'autre par la clef
    const T = pres([...bati(L), ...vrai], ...jeu(u0, -138), 14), P = [0.04, 0.2, 0.36].flatMap(e => Array.from({ length: 33 }, (_, k) => { const a = Math.PI * (k + 0.5) / 33; return [u0 + (r + e) * Math.cos(a), -143.2, 4.9 + (r + 0.2 + e) * Math.sin(a)]; }));
    for (const v of [-131, -136]) for (const d of [-1.5, 0, 1.5]) expect(fuites(T, [u0 + d, v, 2.9], P, 2.5), `œil ${d}, ${v}`).toBe(0);
  });
  it('passage de l\'Horloge, au retour de la cour Carrée : la voûte va jusqu\'à l\'arche, sans plafond plat', async () => {
    const T = pres([...bati(L), ...bati((await charger('carree')).paquet)], ...jeu(129, 1.05), 9), P = [0.08, 0.3, 0.5].flatMap(e => Array.from({ length: 25 }, (_, k) => { const a = Math.PI * (k + 0.5) / 25; return [126.4, 1.05 + (1.5 + e) * Math.cos(a), 4.3 + (1.5 + e) * Math.sin(a)]; }));
    for (const u of [130, 134]) for (const v of [0.4, 1.05, 1.7]) expect(fuites(T, [u, v, 2.9], P, 2.5), `œil ${u}, ${v}`).toBe(0);
    const [x, y] = jeu(127.4, 1.05), plats = T.filter(q => { const n = croix(moins(q.t[1], q.t[0]), moins(q.t[2], q.t[0])), l = Math.hypot(...n), c = centre(q.t); return n[2] < -0.99 * l && l > 1 && c[2] > 4 && c[2] < 7 && Math.hypot(c[0] - x, c[1] - y) < 2.5; });
    expect(plats.length).toBe(0);
  });
});
