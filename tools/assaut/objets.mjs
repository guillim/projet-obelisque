// Décor de l'Assaut (T1433) : les objets du chantier de restauration. Chacun est dessiné à partir de SA boîte de shared/assaut/carte.ts, à sa taille vraie.
import { Mur } from './murs.mjs';
import { DECA } from './matieres.mjs';
import { hasard } from './fabrique.mjs';

/** Les quatre faces d'une boîte, vues du dehors : [mur, longueur]. Ordre : sud, est, nord, ouest. */
export const faces = (m, x0, y0, x1, y1) => [[new Mur(m, [x0, y0], [1, 0]), x1 - x0], [new Mur(m, [x1, y0], [0, 1]), y1 - y0], [new Mur(m, [x1, y1], [-1, 0]), x1 - x0], [new Mur(m, [x0, y1], [0, -1]), y1 - y0]];
/** Pochoir : une case de la feuille d'encre, posée sur une face. */
export function pochoir(W, cas, u, z, l, h, d = 0.004, mat = 'encre', miroir = false) { const k = DECA[cas]; W.m.mat(mat); W.image(u - l / 2, z - h / 2, u + l / 2, z + h / 2, d, miroir ? [k[2], k[1], k[0], k[3]] : k, { f: 0.5 }); }

/** Caisse de bois : panneaux en retrait, cadre et écharpe à fleur de la boîte. */
export function caisse(m, x0, y0, x1, y1, z0, z1, o = {}) {
  const e = 0.035, c = 0.1, [fond, latte] = o.verte ? ['caissev', 'lattev'] : ['caisse', 'latte'], h = hasard(Math.round((x0 * 71 + y0 * 37 + z0 * 11) * 10)), t = [h(), h()];
  m.mat(fond); m.boite(x0 + e, y0 + e, z0, x1 - e, y1 - e, z1 - e, 'oesnh', { dec: t });
  faces(m, x0, y0, x1, y1).forEach(([W, L], k) => {
    m.mat(latte); const r = { rot: true, dec: [h(), h()], f: 0.9 }, p = { dec: [h(), h()], rot: false, f: 0.9 };
    W.boite(0, z0, c, z1, -e, 0, 'f', r); W.boite(L - c, z0, L, z1, -e, 0, 'f', r); W.boite(c, z0, L - c, z0 + c, -e, 0, 'fh', p); W.boite(c, z1 - c, L - c, z1, -e, 0, 'f', p);
    if (L > 2) for (let i = 1; i < Math.round(L / 1.2); i++) { const u = L * i / Math.round(L / 1.2); W.boite(u - c / 2, z0 + c, u + c / 2, z1 - c, -e, 0, 'fgd', r); }
    else if (o.echarpe !== false && (k + (o.sens ?? 0)) % 2 === 0) {
      const a = c, b = L - c, l = c * 0.7, H0 = z0 + c, H1 = z1 - c, d = -0.008;
      m.poly([W.p(a, d, H0), W.p(a + l, d, H0), W.p(b, d, H1 - l), W.p(b, d, H1), W.p(b - l, d, H1), W.p(a, d, H0 + l)], { uvs: undefined, dec: [h(), h()], f: 0.8 });
      const F = m.fin(); F.poly([W.p(a + l, -e, H0), W.p(b, -e, H1 - l), W.p(b, d, H1 - l), W.p(a + l, d, H0)], { f: 0.2 }); F.poly([W.p(b - l, -e, H1), W.p(a, -e, H0 + l), W.p(a, d, H0 + l), W.p(b - l, d, H1)], { f: 0.2 });
    }
  });
  // dessus : cadre
  m.mat(latte); for (const [a, b, q, r] of [[x0, y0, x1, y0 + c], [x0, y1 - c, x1, y1], [x0, y0 + c, x0 + c, y1 - c], [x1 - c, y0 + c, x1, y1 - c]]) m.boite(a, b, z1 - e, q, r, z1, 'h', { f: 0.8 });
  const P = o.pochoirs ?? [['fragile', 'haut'], ['lot', 'haut']][h() * 2 | 0];
  faces(m, x0, y0, x1, y1).forEach(([W, L], k) => { const q = P[k % P.length]; if (!q) return; const H = z1 - z0, g = ['haut'].includes(q) ? 1 : q === 'lot' || q === 'fleche' ? 2 : 3.1, a = Math.min(H * 0.24, (L - 0.3) / g); pochoir(W, q, L / 2, z0 + H * (q === 'haut' ? 0.66 : 0.34), a * g, a, -0.0005, o.verte ? 'peintureB' : 'encre'); });
}
/** Pile de caisses dans une boîte de la carte. */
export function caisses(m, b, o = {}) {
  const H = b.z1, n = H > 2.3 ? 2 : H > 1.5 ? 2 : 1, L = [b.x1 - b.x0, b.y1 - b.y0], long = L[0] > L[1] ? 0 : 1, q = L[long] > 1.9 ? 2 : 1;
  for (let k = 0; k < n; k++) for (let i = 0; i < q; i++) {
    const a = i / q, c = (i + 1) / q, X = long ? [b.x0, b.x1] : [b.x0 + L[0] * a, b.x0 + L[0] * c], Y = long ? [b.y0 + L[1] * a, b.y0 + L[1] * c] : [b.y0, b.y1];
    caisse(m, X[0], Y[0], X[1], Y[1], H * k / n, H * (k + 1) / n, { verte: (k + i + (o.graine ?? 0)) % 3 === 2, sens: k + i, ...o });
  }
}

/** Un bloc taillé vu de face : panneau à arêtes abattues, sur un fond en retrait. */
function parement(W, u0, z0, u1, z1, s, o) {
  const e = 0.05, a = [W.p(u0, -s, z0), W.p(u1, -s, z0), W.p(u1, -s, z1), W.p(u0, -s, z1)], b = [W.p(u0 + e, 0, z0 + e), W.p(u1 - e, 0, z0 + e), W.p(u1 - e, 0, z1 - e), W.p(u0 + e, 0, z1 - e)];
  W.m.poly(b, o); const F = W.m.fin(); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; F.poly([a[i], a[j], b[j], b[i]], { f: 0.35 }); }
}
/** Pile de pierres de taille sur des cales : assises de 0,8 à 1,2 m, blocs de 1 à 1,8 m. */
export function pile(m, b, o = {}) {
  const h = hasard(Math.round(b.x0 * 131 + b.y0 * 17) + 5000), z0 = b.z0, H = b.z1 - b.z0, n = Math.max(1, Math.round(H / (o.assise ?? 0.88))), L = [b.x1 - b.x0, b.y1 - b.y0], cale = 0.07;
  m.mat('sombre'); m.boite(b.x0 + 0.1, b.y0 + 0.1, z0, b.x1 - 0.1, b.y1 - 0.1, b.z1 - 0.1, 'oesn', { f: 0.5 });
  for (let k = 0; k < n; k++) {
    const a = z0 + H * k / n + cale, c = z0 + H * (k + 1) / n;
    faces(m, b.x0, b.y0, b.x1, b.y1).forEach(([W, l], f) => {
      const q = Math.max(1, Math.round(l / (1.25 + 0.5 * h()))); let u = 0;
      for (let i = 0; i < q; i++) { const v = i === q - 1 ? l : Math.min(l - 0.5, l * (i + 1) / q + (h() - 0.5) * 0.3); m.mat(h() < 0.25 ? 'taille' : 'bloc'); parement(W, u, a, v, c, 0.07, { dec: [h(), h()] }); u = v; }
      // cales de chêne sous l'assise
      if (f % 2 === 0 || l > 2.5) for (let i = 0; i < Math.max(2, Math.round(l / 1.4)); i++) { const t = (i + 0.5) / Math.max(2, Math.round(l / 1.4)) * l, X = new Mur(m.fin('vieux'), W.o, W.t); X.boite(t - 0.06, a - cale, t + 0.06, a, -0.14, -0.02, 'fgd', { f: 0.4 }); }
    });
  }
  // dessus : deux ou quatre dalles
  const long = L[0] > L[1] ? 0 : 1, q = Math.max(1, Math.round(L[long] / 1.5)); m.mat('bloc');
  if (!o.sansDessus) for (let i = 0; i < q; i++) { const A = i / q, C = (i + 1) / q, e = 0.05, X = long ? [b.x0, b.x1] : [b.x0 + L[0] * A, b.x0 + L[0] * C], Y = long ? [b.y0 + L[1] * A, b.y0 + L[1] * C] : [b.y0, b.y1], z = b.z1; m.quad([X[0] + e, Y[0] + e, z], [X[1] - e, Y[0] + e, z], [X[1] - e, Y[1] - e, z], [X[0] + e, Y[1] - e, z], { dec: [h(), h()] }); }
  if (!o.sansDessus) { m.mat('pierre'); m.quad([b.x0, b.y0, b.z1 - 0.045], [b.x1, b.y0, b.z1 - 0.045], [b.x1, b.y1, b.z1 - 0.045], [b.x0, b.y1, b.z1 - 0.045], { f: 0.5 }); }
  if (o.numeros) faces(m, b.x0, b.y0, b.x1, b.y1).forEach(([W, l], f) => { if ((f + o.numeros) % 2) pochoir(W, 'lot', l * 0.3, z0 + H / n * 0.55, 0.62, 0.31, 0.005, 'peintureR'); });
}
/** Bâche jetée sur un volume : plis, poche entre les appuis, retombée qui bouge au vent. */
export function bache(m, x0, y0, x1, y1, z, o = {}) {
  const c = o.chute ?? 0.7, h = hasard(o.graine ?? 1), f = [h() * 6, h() * 6, h() * 6], X = [], Y = [], n = o.pas ?? 0.7;
  const axe = (a, b, T) => { const k = Math.max(3, Math.round((b - a) / n)); for (const d of [c, c * 0.5]) T.push([a, -d]); for (let i = 0; i <= k; i++) T.push([a + (b - a) * i / k, 0]); for (const d of [c * 0.5, c]) T.push([b, d]); };
  axe(x0, x1, X); axe(y0, y1, Y); const s = v => Math.sign(v);
  const P = Y.map(([y, v]) => X.map(([x, u]) => {
    const d = Math.max(Math.abs(u), Math.abs(v)), r = d ? 0.03 + 0.04 * (1 + Math.sin((Math.abs(u) > Math.abs(v) ? y : x) * 5.2 + f[0])) * d / c : 0, pli = 0.035 * Math.sin(x * 2.3 + f[1]) * Math.sin(y * 1.9 + f[2]) + 0.02 * Math.sin(x * 5 + y * 3);
    const bas = d ? d * (1 + 0.18 * Math.sin((x + y) * 1.7 + f[2])) : 0;
    return [x + s(u) * r, y + s(v) * r, z + 0.03 + (d ? 0 : pli) - bas];
  }));
  m.mat(o.mat ?? 'bache'); m.grille(P, { w: (i, j) => { const d = Math.max(Math.abs(X[i][1]), Math.abs(Y[j][1])) / c; return d > 0.9 ? 110 : d > 0.4 ? 30 : 0; } });
  // cordes qui la tiennent
  if (o.cordes !== false) { m.mat('corde'); const k = Math.max(1, Math.round((x1 - x0) / 2.6)); for (let i = 0; i < k; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / k; m.boite(x - 0.014, y0 - 0.03, z + 0.05, x + 0.014, y1 + 0.03, z + 0.085, 'oeh', { f: 0.3 }); for (const [y, t] of [[y0 - 0.1, 's'], [y1 + 0.1, 'n']]) m.boite(x - 0.014, y - 0.012, z - c * 1.3, x + 0.014, y + 0.012, z + 0.06, 'oe' + t, { f: 0.3 }); } }
}
/** Muret de pierre appareillée et son chaperon. */
export function muret(m, b) {
  const [x0, y0, x1, y1] = [b.x0, b.y0, b.x1, b.y1], h = hasard(Math.round(x0 * 31 + y0 * 7) + 900);
  m.mat('sombre'); m.boite(x0 + 0.08, y0 + 0.08, 0, x1 - 0.08, y1 - 0.08, 0.9, 'oesn', { f: 0.4 });
  faces(m, x0 + 0.03, y0 + 0.03, x1 - 0.03, y1 - 0.03).forEach(([W, l]) => { for (let k = 0; k < 2; k++) { const q = Math.max(1, Math.round(l / 0.95)); for (let i = 0; i < q; i++) { const a = Math.max(0, (i - (k && q > 1 ? 0.35 : 0)) / q * l), c = i === q - 1 ? l : (i + 1 - (k ? 0.35 : 0)) / q * l; m.mat(h() < 0.4 ? 'bloc' : 'taille'); parement(W, a, k * 0.45, c, k * 0.45 + 0.45, 0.05, { dec: [h(), h()] }); } } });
  const q = Math.max(1, Math.round((x1 - x0) / 1.3)); m.mat('pale'); for (let i = 0; i < q; i++) m.boite(x0 + (x1 - x0) * i / q + 0.004, y0, 0.9, x0 + (x1 - x0) * (i + 1) / q - 0.004, y1, 1.1, 'oesnhb', { biseau: 0.035, dec: [h(), h()] });
}
/** Mur de sacs de sable. */
export function sacs(S, m, b) {
  if (!S._sac) {
    const s = S._sac = S.modele('sac', 0.9); s.mat('sac'); const n = 6, P = [];
    for (const [x, k] of [[-0.335, 0.5], [0, 1], [0.335, 0.5]]) P.push(Array.from({ length: n + 1 }, (_, i) => { const w = -i / n * 2 * Math.PI, c = Math.cos(w), d = Math.sin(w), q = v => Math.sign(v) * Math.abs(v) ** 0.7; return [x, q(c) * 0.205 * (0.5 + 0.5 * k), q(d) * 0.115 * k]; }));
    s.grille(P, { ferme: true, rot: true });
  }
  const L = b.x1 - b.x0, l = b.y1 - b.y0, h = hasard(Math.round(b.x0 * 13 + b.y0) + 300), q = Math.round(L / 0.6), pas = L / q;
  m.mat('sombre'); m.boite(b.x0 + 0.16, b.y0 + 0.14, 0, b.x1 - 0.16, b.y1 - 0.14, 0.98, 'oesnh', { f: 0.4 });
  for (let k = 0; k < 5; k++) {
    const z = 0.105 + k * 0.21, dec = k % 2 ? pas / 2 : 0;
    for (const r of [-1, 1]) for (let i = 0; i < q - (k % 2 ? 1 : 0); i++) S.poser(S._sac, b.x0 + pas * (i + 0.5) + dec + (h() - 0.5) * 0.03, (b.y0 + b.y1) / 2 + r * (l / 2 - 0.2 - h() * 0.02), z, (h() - 0.5) * 0.14 + (h() < 0.5 ? Math.PI : 0), { e: [pas / 0.665, 1, 1], clair: 0.86 + 0.28 * h() });
    if (k % 2) for (const x of [b.x0 + 0.2, b.x1 - 0.2]) S.poser(S._sac, x, (b.y0 + b.y1) / 2, z, Math.PI / 2, { e: [l / 0.68, 0.95, 1], clair: 0.9 + 0.2 * h() });
  }
}
/** Deux fûts de bronze couchés sur un lit de pierre et des cales. */
export function canon(m, b) {
  const L = [b.x1 - b.x0, b.y1 - b.y0], long = L[0] > L[1] ? 0 : 1, lo = L[long], la = L[1 - long], V = (u, v, z) => long ? [b.x0 + v, b.y0 + u, z] : [b.x0 + u, b.y0 + v, z];
  m.mat('socle'); m.boite(b.x0, b.y0, 0, b.x1, b.y1, 0.46, 'oesnh', { biseau: 0.04 }); m.mat('vieux');
  for (const t of [0.22, 0.74]) { const a = V(lo * t, 0.04, 0.53), c = V(lo * t, la - 0.04, 0.53); m.barre(a, c, 0.16, 0.14); }
  const r = Math.min(0.265, la / 4 - 0.02), prof = [[0, 0], [0.05, 0.02], [0.075, 0.07], [0.04, 0.12], [0.9 * r, 0.15], [r, 0.18], [r, 0.3], [0.9 * r, 0.33], [0.84 * r, lo * 0.42], [0.92 * r, lo * 0.43], [0.92 * r, lo * 0.47], [0.78 * r, lo * 0.48], [0.62 * r, lo - 0.2], [0.82 * r, lo - 0.08], [0.7 * r, lo - 0.01], [0.34 * r, lo - 0.01], [0.3 * r, lo - 0.25]];
  [0.25, 0.75].forEach((t, q) => {
    const v = la * t, z = 0.6 + r * 0.9; m.mat('bronze');
    m.grille(prof.map(([d, u]) => Array.from({ length: 13 }, (_, i) => { const w = i / 12 * 2 * Math.PI * (long ? 1 : -1); const x = q ? lo - u : u; return V(x, v + Math.cos(w) * d * (q ? -1 : 1), z + Math.sin(w) * d); })), { ferme: true, cassures: [5, 7, 9, 11, 13, 14] });
    const x = q ? lo * 0.55 : lo * 0.45; m.tube(V(x, v - r * 1.15, z), V(x, v + r * 1.15, z), 0.06, 6); m.mat('vieux'); for (const t2 of [0.22, 0.74]) for (const s of [-1, 1]) { const p = V(lo * t2 - 0.07, v + s * r * 0.8 - 0.06, 0.6), p2 = V(lo * t2 + 0.07, v + s * r * 0.8 + 0.06, 0.72); m.boite(Math.min(p[0], p2[0]), Math.min(p[1], p2[1]), 0.6, Math.max(p[0], p2[0]), Math.max(p[1], p2[1]), 0.71, 'oesnh', { f: 0.4 }); }
  });
}
/** Statue sous un drap ficelé : silhouette d'un drapé, sans visage. */
export function drapee(m, x, y, z, H = 2.3, graine = 1, cap = 0) {
  const h = hasard(graine), f = h() * 6, n = 14, prof = [[0.5, 0], [0.47, 0.12], [0.4, 0.3], [0.36, 0.46], [0.37, 0.58], [0.4, 0.7], [0.36, 0.79], [0.2, 0.86], [0.17, 0.93], [0.1, 0.985], [0.0, 1]];
  m.mat('drap'); m.grille(prof.map(([r, t]) => Array.from({ length: n + 1 }, (_, i) => { const w = i / n * 2 * Math.PI, k = 1 + 0.12 * (1 - t) * Math.sin(w * 7 + f) + 0.06 * Math.sin(w * 3 + f * 2 + t * 4), rx = r * k * (t > 0.5 && t < 0.82 ? 1.1 : 1), ry = r * k * 0.82, a = rx * Math.cos(w), b = ry * Math.sin(w) + 0.05 * Math.sin(t * 5); return [x + a * Math.cos(cap) - b * Math.sin(cap), y + a * Math.sin(cap) + b * Math.cos(cap), z + t * H]; })), { ferme: true, w: (i, j) => j < 2 ? 50 : 0 });
  m.mat('corde'); for (const [t, r] of [[0.3, 0.43], [0.52, 0.4], [0.83, 0.27]]) m.grille([0, 0.025].map(d => Array.from({ length: 11 }, (_, i) => { const w = i / 10 * 2 * Math.PI, a = r * 1.1 * Math.cos(w), b = r * 0.9 * Math.sin(w) + 0.05 * Math.sin(t * 5); return [x + a * Math.cos(cap) - b * Math.sin(cap), y + a * Math.sin(cap) + b * Math.cos(cap), z + t * H + d + 0.05 * Math.cos(w)]; })), { ferme: true, f: 0.4 });
}
