// Décor de l'Assaut (T1433) : ce qui se dessine le long d'un mur, panneaux percés, moulures, encadrements, colonnes.
import { ORNE } from './matieres.mjs';

/** Repère d'un mur : origine au sol, tangente horizontale (vers la droite vu de face), normale vers le spectateur. */
export class Mur {
  constructor(m, o, t) { this.m = m; this.o = o; this.t = t; this.n = [t[1], -t[0]]; }
  /** Point à `u` le long du mur, `d` devant lui, hauteur `z`. */
  p(u, d, z) { return [this.o[0] + this.t[0] * u + this.n[0] * d, this.o[1] + this.t[1] * u + this.n[1] * d, z]; }
  /** Rectangle face au spectateur, à `d` devant le mur. */
  rect(u0, z0, u1, z1, d = 0, o) { if (u1 - u0 > 1e-4 && z1 - z0 > 1e-4) this.m.quad(this.p(u0, d, z0), this.p(u1, d, z0), this.p(u1, d, z1), this.p(u0, d, z1), o); return this; }
  image(u0, z0, u1, z1, d, k, o) { this.m.image(this.p(u0, d, z0), this.p(u1, d, z0), this.p(u1, d, z1), this.p(u0, d, z1), k, o); return this; }
  /** Boîte adossée, de `d0` à `d1` devant le mur. Faces : f face, g gauche, d droite, h dessus, b dessous, a arrière. */
  boite(u0, z0, u1, z1, d0, d1, faces = 'fgdh', o) {
    // les chants d'une pièce appliquée de moins de 13 cm ne se voient que de près
    const P = (u, d, z) => this.p(u, d, z), chants = d1 - d0 < 0.13 && /[gdhb]/.test(faces) ? this.m.fin() : this.m, q = (a, b, c, d) => chants.quad(a, b, c, d, o);
    if (faces.includes('f')) this.m.quad(P(u0, d1, z0), P(u1, d1, z0), P(u1, d1, z1), P(u0, d1, z1), o);
    if (faces.includes('a')) this.m.quad(P(u1, d0, z0), P(u0, d0, z0), P(u0, d0, z1), P(u1, d0, z1), o);
    if (faces.includes('g')) q(P(u0, d0, z0), P(u0, d1, z0), P(u0, d1, z1), P(u0, d0, z1));
    if (faces.includes('d')) q(P(u1, d1, z0), P(u1, d0, z0), P(u1, d0, z1), P(u1, d1, z1));
    if (faces.includes('h')) q(P(u0, d1, z1), P(u1, d1, z1), P(u1, d0, z1), P(u0, d0, z1));
    if (faces.includes('b')) q(P(u0, d0, z0), P(u1, d0, z0), P(u1, d1, z0), P(u0, d1, z0));
    return this;
  }
  /** Moulure : profil [[avancée, hauteur]…] de bas en haut, filé de u0 à u1. */
  moulure(u0, u1, prof, o = {}) { this.m.grille(prof.map(([d, z]) => [this.p(u0 - (o.onglet0 ?? 0) * d, d, z), this.p(u1 + (o.onglet1 ?? 0) * d, d, z)]), { dur: true, ...o }); return this; }
  /** Bande d'ornement répétée (denticules, rinceaux), `pas` m par case. */
  frise(u0, u1, z0, z1, d, cas, pas) {
    const n = Math.max(1, Math.round((u1 - u0) / pas)), k = ORNE[cas];
    for (let i = 0; i < n; i++) this.image(u0 + (u1 - u0) * i / n, z0, u0 + (u1 - u0) * (i + 1) / n, z1, d, k);
    return this;
  }
  /** Points de l'arc d'une baie, de gauche à droite : centre `u`, demi-largeur `l`, naissance `z`, flèche `f`. */
  static arc(u, l, z, f, n = 10) { return Array.from({ length: n + 1 }, (_, i) => { const w = Math.PI * (1 - i / n); return [u + l * Math.cos(w), z + f * Math.sin(w)]; }); }
  /**
   * Panneau de mur percé de baies, de u0 à u1 et de z0 à z1, à `d` devant le repère. Baie : { u, l (demi-largeur), z0, z1 (naissance ou linteau), f (flèche de
   * l'arc, 0 : linteau), prof (profondeur du tableau), fond (fonction (mur, baie) qui ferme la baie, ou rien) }.
   */
  panneau(u0, u1, z0, z1, baies, d = 0, o = {}) {
    let u = u0; const n = o.pans ?? 10;
    for (const b of [...baies].sort((p, q) => p.u - q.u)) {
      const a = b.u - b.l, c = b.u + b.l, f = b.f ?? 0;
      this.rect(u, z0, a, z1, d, o); if (b.z0 > z0) this.rect(a, z0, c, b.z0, d, o);
      if (f) {
        const A = Mur.arc(b.u, b.l, b.z1, f, n);
        // écoinçons : une grille de l'arc jusqu'au haut du panneau
        this.m.grille([A.map(([x, z]) => this.p(x, d, z)), A.map(([x]) => this.p(x, d, z1))], { dur: true, ...o, uvs: undefined, ...this._uvplan(A, z1, o) });
        if (b.prof) this.m.grille([A.map(([x, z]) => this.p(x, d - b.prof, z)), A.map(([x, z]) => this.p(x, d + (b.nez ?? 0), z))], { rot: true });
      } else { this.rect(a, b.z1, c, z1, d, o); if (b.prof) this.m.quad(this.p(a, d - b.prof, b.z1), this.p(c, d - b.prof, b.z1), this.p(c, d, b.z1), this.p(a, d, b.z1)); }
      if (b.prof) {
        this.m.quad(this.p(a, d, b.z0), this.p(a, d - b.prof, b.z0), this.p(a, d - b.prof, b.z1), this.p(a, d, b.z1));
        this.m.quad(this.p(c, d - b.prof, b.z0), this.p(c, d, b.z0), this.p(c, d, b.z1), this.p(c, d - b.prof, b.z1));
        if (b.z0 > z0) this.m.quad(this.p(a, d, b.z0), this.p(c, d, b.z0), this.p(c, d - b.prof, b.z0), this.p(a, d - b.prof, b.z0));
      }
      if (b.fond) b.fond(this, b, d - (b.prof ?? 0));
      u = c;
    }
    this.rect(u, z0, u1, z1, d, o);
    return this;
  }
  // les écoinçons gardent les assises du mur : mêmes coordonnées que `_uv` d'un plan
  _uvplan(A, z1, o) {
    const t = o.tuile ?? 1.925, n = A.length - 1, a = [-this.n[1], this.n[0]];
    return { uvs: (i, j) => { const [x, z] = A[Math.round(i * n)], q = this.p(x, 0, 0); return [(q[0] * a[0] + q[1] * a[1]) / t, (j < 0.5 ? z : z1) / t]; } };
  }
  /** Encadrement mouluré autour d'une baie : largeur `l`, saillie `s`. `bas` : hauteur où il commence. */
  cadre(b, l, s, d = 0, bas = b.z0, n = 10, ouvert = false) {
    const A = b.f ? Mur.arc(b.u, b.l, b.z1, b.f, n) : [[b.u - b.l, b.z1], [b.u + b.l, b.z1]];
    const k = b.f ? [(b.l + l) / b.l, (b.f + l) / b.f] : [(b.l + l) / b.l, 1];
    const loin = ([u, z]) => [b.u + (u - b.u) * k[0], b.f ? b.z1 + (z - b.z1) * k[1] : z + l];
    const In = [[b.u - b.l, bas], ...A, [b.u + b.l, bas]], Ex = [[b.u - b.l - l, bas], ...A.map(loin), [b.u + b.l + l, bas]];
    const r = (L, e) => L.map(([u, z]) => this.p(u, d + e, z));
    this.m.grille([r(In, s), r(Ex, s)], { dur: true }); const F = this.m.fin(); F.grille([r(Ex, s), r(Ex, 0)], { dur: true }); if (!ouvert) F.grille([r(In, 0), r(In, s)], { dur: true });
    return this;
  }
  /** Pilastre plat avec base et chapiteau. */
  pilastre(u, l, z0, z1, e = 0.09, d = 0) {
    this.boite(u - l / 2, z0 + 0.3, u + l / 2, z1 - 0.28, d, d + e, 'fgd');
    this.boite(u - l / 2 - 0.05, z0, u + l / 2 + 0.05, z0 + 0.3, d, d + e + 0.05, 'fgdh'); this.boite(u - l / 2 - 0.04, z1 - 0.28, u + l / 2 + 0.04, z1 - 0.16, d, d + e + 0.04, 'fgdhb'); this.boite(u - l / 2 - 0.08, z1 - 0.16, u + l / 2 + 0.08, z1, d, d + e + 0.08, 'fgdhb');
    return this;
  }
}

/** Colonne ronde : base, fût renflé, chapiteau. */
export function colonne(m, x, y, z0, z1, r, n = 10) {
  m.tour(x, y, [[r * 1.35, z0], [r * 1.35, z0 + r * 0.35], [r * 1.12, z0 + r * 0.6], [r, z0 + r * 0.75], [r * 0.98, z0 + (z1 - z0) * 0.4], [r * 0.84, z1 - r * 1.5], [r * 0.95, z1 - r * 1.35], [r * 0.88, z1 - r * 1.1], [r * 1.35, z1 - r * 0.35]], n);
  m.boite(x - r * 1.35, y - r * 1.35, z1 - r * 0.35, x + r * 1.35, y + r * 1.35, z1, 'oesnb');
}
/** Profils de corniche : [avancée, hauteur] à partir du bas. */
export const CORNICHE = [[0, 0], [0.1, 0.05], [0.1, 0.36], [0.42, 0.46], [0.42, 0.58], [0.5, 0.68], [0, 0.7]];
export const BANDEAU = [[0, 0], [0.08, 0.04], [0.14, 0.2], [0.14, 0.27], [0, 0.3]];
export const releve = (prof, z, k = 1) => prof.map(([d, h]) => [d * k, z + h * k]);
