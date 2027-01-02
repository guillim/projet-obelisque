// Décor de l'Assaut (T1433) : fabrique de maillages. Repère de la carte (x à droite, y vers le Dôme, z en haut, mètres).
// Un modèle est fait de faces planes et de grilles courbes ; chacune a sa « feuille » : une place à elle dans la carte de lumière, en mètres.
// Un modèle se pose plusieurs fois (`poser`) : sa géométrie n'est écrite qu'une fois dans le paquet, sa lumière à chaque pose.
import { MATIERES, NOMS } from './matieres.mjs';

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norme = a => { const l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dist = (a, b) => { const d = sub(a, b); return Math.sqrt(dot(d, d)); };
/** Hasard semé : le paquet est le même à chaque cuisson. */
export function hasard(graine) {
  let a = graine >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Modele {
  constructor(nom, finesse = 1) { this.nom = nom; this.finesse = finesse; this.p = []; this.n = []; this.uv = []; this.ch = []; this.cu = []; this.m = []; this.w = []; this.i = []; this.feuilles = []; this.couleur = 'pierre'; }
  /** Matière des faces suivantes. */
  mat(nom) { if (!(nom in MATIERES)) throw new Error('matière inconnue : ' + nom); this.couleur = nom; return this; }
  /** Modèle jumeau des détails fins (chants, cales), posé avec lui : il ne se dessine que de près. */
  fin(nom) { if (this.nom.endsWith('-fin')) return this.mat(nom ?? this.couleur); if (!this._fin) { this._fin = this.scene.modele(this.nom + '-fin', this.finesse); if (this.seul) this.scene.poser(this._fin, 0, 0, 0, 0, this.seul); } return this._fin.mat(nom ?? this.couleur); }
  get nv() { return this.p.length / 3; }
  _feuille(l, h, f = 1) { this.feuilles.push({ l: Math.max(l, 0.01), h: Math.max(h, 0.01), f: f * this.finesse }); return this.feuilles.length - 1; }
  _s(p, n, uv, c, cu, w = 0) { this.p.push(...p); this.n.push(...n); this.uv.push(...uv); this.ch.push(c); this.cu.push(...cu); this.m.push(NOMS.indexOf(this.couleur)); this.w.push(w); return this.nv - 1; }

  /** Coordonnées de matière d'un point sur un plan : alignées sur le monde (les assises d'un mur se suivent d'une face à l'autre). */
  _uv(p, n, o) {
    const M = MATIERES[this.couleur], t = o.tuile ?? M.tuile;
    let u, v;
    if (Math.abs(n[2]) > 0.8) { u = p[0]; v = p[1]; } else {
      const a = norme([-n[1], n[0], 0]); u = dot(p, a); v = p[2] / Math.sqrt(Math.max(1 - n[2] * n[2], 0.05));
    }
    if (o.rot) [u, v] = [v, u];
    return [(u + (o.dec?.[0] ?? 0)) / t, (v + (o.dec?.[1] ?? 0)) / t];
  }
  /** Polygone plan convexe, sommets dans le sens direct vu de face. `o.uvs` : coordonnées données (images de la feuille d'ornements). */
  poly(pts, o = {}) {
    const n = o.n ?? norme(cross(sub(pts[1], pts[0]), sub(pts[pts.length - 1], pts[0]))), a = norme(sub(pts[1], pts[0])), b = cross(n, a);
    const l = pts.map(p => [dot(sub(p, pts[0]), a), dot(sub(p, pts[0]), b)]), x0 = Math.min(...l.map(q => q[0])), y0 = Math.min(...l.map(q => q[1]));
    const c = this._feuille(Math.max(...l.map(q => q[0])) - x0, Math.max(...l.map(q => q[1])) - y0, o.f);
    const k = pts.map((p, j) => this._s(p, n, o.uvs ? o.uvs[j] : this._uv(p, n, o), c, [l[j][0] - x0, l[j][1] - y0], o.w ? (Array.isArray(o.w) ? o.w[j] : o.w) : 0));
    for (let j = 1; j + 1 < k.length; j++) this.i.push(k[0], k[j], k[j + 1]);
    return this;
  }
  quad(a, b, c, d, o) { return this.poly([a, b, c, d], o); }
  /** Image d'une case de la feuille d'ornements `[u0, v0, u1, v1]` sur un rectangle (a en bas à gauche, sens direct). */
  image(a, b, c, d, k, o = {}) { return this.poly([a, b, c, d], { ...o, uvs: [[k[0], k[1]], [k[2], k[1]], [k[2], k[3]], [k[0], k[3]]] }); }
  /** Grille de points P[j][i] (i vers la droite, j vers le haut, vue de face). `dur` : arêtes vives ; `ferme` : bouclée en i. */
  grille(P, o = {}) {
    const J = P.length, I = P[0].length, M = MATIERES[this.couleur], t = o.tuile ?? M.tuile;
    const mi = P[J >> 1], su = [0], sv = [0];
    for (let i = 1; i < I; i++) su.push(su[i - 1] + Math.max(...[0, J >> 1, J - 1].map(j => dist(P[j][i], P[j][i - 1]))));
    for (let j = 1; j < J; j++) sv.push(sv[j - 1] + Math.max(dist(P[j][0], P[j - 1][0]), dist(P[j][I >> 1], P[j - 1][I >> 1])));
    const c = this._feuille(su[I - 1], sv[J - 1], o.f), fu = o.repete ? o.repete / su[I - 1] * t : 1;
    const uvde = (i, j) => { if (o.uvs) return o.uvs(i / (I - 1), sv[j] / sv[J - 1]); const q = [(su[i] * fu + (o.dec?.[0] ?? 0)) / t, (sv[j] + (o.dec?.[1] ?? 0)) / t]; return o.rot ? [q[1], q[0]] : q; };
    const face = (i, j) => { const a = P[j][i], b = P[j][i + 1], d = P[j + 1][i + 1], e = P[j + 1][i]; return norme(cross(sub(d, a), sub(e, b))); };
    const w = o.w ?? (() => 0);
    if (o.dur) {
      for (let j = 0; j + 1 < J; j++) for (let i = 0; i + 1 < I; i++) {
        const n = face(i, j), k = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => this._s(P[b][a], n, uvde(a, b), c, [su[a], sv[b]], w(a, b)));
        this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
      }
      return this;
    }
    const k = [];
    for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) {
      let n = [0, 0, 0];
      for (const [a, b] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]) {
        let q = a; if (o.ferme) q = (a + I - 1) % (I - 1);
        if (q < 0 || q > I - 2 || b < 0 || b > J - 2 || (o.cassures && o.cassures.includes(j) && b !== j - (j === J - 1 ? 1 : 0))) continue;
        const f = face(q, b); if (f.every(Number.isFinite)) n = add(n, f);
      }
      k.push(this._s(P[j][i], o.nz ? norme([0, 0, o.nz]) : norme(n), uvde(i, j), c, [su[i], sv[j]], w(i, j)));
    }
    for (let j = 0; j + 1 < J; j++) for (let i = 0; i + 1 < I; i++) {
      const a = j * I + i, q = [k[a], k[a + 1], k[a + I + 1], k[a + I]];
      if (dist(P[j][i], P[j][i + 1]) > 1e-5) this.i.push(q[0], q[1], q[2]);
      if (dist(P[j + 1][i], P[j + 1][i + 1]) > 1e-5) this.i.push(q[0], q[2], q[3]);
    }
    return this;
  }
  /** Boîte droite. Faces : o ouest (−x), e est, s sud (−y), n nord (+y), h dessus, b dessous. `biseau` : arêtes abattues, qui prennent la lumière. */
  boite(x0, y0, z0, x1, y1, z1, faces = 'oesnh', o = {}) {
    const r = o.biseau ?? 0, f = faces;
    const b = (c, v) => f.includes(c) ? v : 0;
    if (!r) {
      if (f.includes('s')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], o);
      if (f.includes('n')) this.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], o);
      if (f.includes('o')) this.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], o);
      if (f.includes('e')) this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], o);
      if (f.includes('h')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], o);
      if (f.includes('b')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], o);
      return this;
    }
    // biseau : un tour fermé à quatre pans coupés (une seule feuille, normales adoucies entre les pans) et un dessus
    const h = b('h', r), tour = (q, z) => { const X0 = x0 + q, X1 = x1 - q, Y0 = y0 + q, Y1 = y1 - q, e = r; return [[X0 + e, Y0, z], [X1 - e, Y0, z], [X1, Y0 + e, z], [X1, Y1 - e, z], [X1 - e, Y1, z], [X0 + e, Y1, z], [X0, Y1 - e, z], [X0, Y0 + e, z], [X0 + e, Y0, z]]; };
    const P = [tour(0, z0), tour(0, z1 - h)]; if (h) P.push(tour(r * 0.9, z1));
    this.grille(P, { ...o, dur: true });
    if (h) { const T = tour(r * 0.9, z1).slice(0, 8); this.poly(T, o); }
    return this;
  }
  /** Barre à quatre pans de `a` à `b`, de côtés `l` × `h` (`haut` : direction de h). */
  barre(a, b, l, h = l, o = {}) {
    const d = norme(sub(b, a)); let u = o.haut ?? (Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]); const s = norme(cross(d, u)); u = cross(s, d);
    const c = (p, i, j) => add(add(p, s, i * l / 2), u, j * h / 2);
    const P = [a, b].map(p => [c(p, 1, -1), c(p, 1, 1), c(p, -1, 1), c(p, -1, -1), c(p, 1, -1)]);
    // le tour se lit dans le sens direct vu du dehors quand on va de a vers b
    this.grille(P.map(r => [...r].reverse()).reverse(), { dur: true, rot: !o.travers, f: 0.7, ...o });
    if (o.bouts !== false) { this.poly([c(a, -1, -1), c(a, -1, 1), c(a, 1, 1), c(a, 1, -1)].reverse(), { f: 0.5 }); this.poly([c(b, 1, -1), c(b, 1, 1), c(b, -1, 1), c(b, -1, -1)].reverse(), { f: 0.5 }); }
    return this;
  }
  /** Tube de `a` à `b`, `n` pans lissés. */
  tube(a, b, r, n = 6, o = {}) {
    const d = norme(sub(b, a)), t = Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], s = norme(cross(d, t)), u = cross(s, d), r2 = o.r2 ?? r;
    const tour = (p, q) => Array.from({ length: n + 1 }, (_, i) => { const w = -i / n * 2 * Math.PI; return add(add(p, s, Math.cos(w) * q), u, Math.sin(w) * q); });
    return this.grille([tour(a, r), tour(b, r2)], { ferme: true, f: 0.6, ...o });
  }
  /** Fil qui pend de `a` à `b` avec une flèche, en `k` bouts. */
  fil(a, b, fleche, r = 0.012, k = 8, o = {}) {
    let p = a;
    for (let i = 1; i <= k; i++) { const t = i / k, q = add(a, sub(b, a), t); q[2] -= fleche * 4 * t * (1 - t); this.tube(p, q, r, 3, { f: 0.3, ...o }); p = q; }
    return this;
  }
  /** Révolution autour de la verticale (x, y) : profil [[r, z]…] de bas en haut. `arc` : [de, à] en radians. */
  tour(x, y, prof, n = 12, o = {}) {
    const [a, b] = o.arc ?? [0, 2 * Math.PI];
    const P = prof.map(([r, z]) => Array.from({ length: n + 1 }, (_, i) => { const w = a + (b - a) * i / n; return [x + r * Math.cos(w), y + r * Math.sin(w), z]; }));
    return this.grille(P, { ferme: !o.arc, ...o });
  }
  /** Maillage quelconque (statue) : six feuilles, une par direction dominante ; les triangles y sont projetés à plat. */
  maillage(pos, idx, o = {}) {
    const N = new Float64Array(pos.length), v = k => [pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]], tri = [];
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]], n = cross(sub(v(b), v(a)), sub(v(c), v(a)));
      for (const k of [a, b, c]) for (let q = 0; q < 3; q++) N[3 * k + q] += n[q];
      const m = n.map(Math.abs), axe = m[0] > m[1] && m[0] > m[2] ? 0 : m[1] > m[2] ? 1 : 2; tri.push([a, b, c, axe * 2 + (n[axe] < 0 ? 1 : 0)]);
    }
    const M = MATIERES[this.couleur], t = o.tuile ?? M.tuile;
    for (let d = 0; d < 6; d++) {
      const T = tri.filter(q => q[3] === d); if (!T.length) continue;
      const axe = d >> 1, A = axe === 0 ? 1 : 0, B = axe === 2 ? 1 : 2, S = [...new Set(T.flatMap(q => q.slice(0, 3)))];
      const mi = (k) => Math.min(...S.map(s => pos[3 * s + k])), ma = k => Math.max(...S.map(s => pos[3 * s + k])), a0 = mi(A), b0 = mi(B);
      const c = this._feuille(ma(A) - a0, ma(B) - b0, o.f), map = new Map();
      for (const s of S) { const p = v(s); map.set(s, this._s(p, norme([N[3 * s], N[3 * s + 1], N[3 * s + 2]]), [p[A] / t, p[B] / t], c, [p[A] - a0, p[B] - b0])); }
      for (const q of T) this.i.push(map.get(q[0]), map.get(q[1]), map.get(q[2]));
    }
    return this;
  }
}

/** La scène : modèles et poses. Une pose : x, y, z, cap (rad), échelles (négative : miroir), clarté, pâté (bloc d'affichage). */
export class Scene {
  constructor() { this.modeles = []; this.poses = []; this.lampes = []; }
  modele(nom, finesse) { const m = new Modele(nom, finesse); m.scene = this; this.modeles.push(m); return m; }
  poser(m, x = 0, y = 0, z = 0, cap = 0, o = {}) { this.poses.push({ m, x, y, z, cap, e: o.e ?? [1, 1, 1], clair: o.clair ?? 1, calque: o.calque ?? 0 }); if (m._fin) this.poser(m._fin, x, y, z, cap, o); return this; }
  /** Modèle posé une seule fois, écrit directement dans le repère de la carte. */
  unique(nom, finesse, o) { const m = this.modele(nom, finesse); m.seul = o ?? {}; this.poser(m, 0, 0, 0, 0, o); return m; }
}
