// Le grand huit de la foire des Tuileries (Paul, 25 déc.) : sa voie, calculée une fois. Une « tortue » pose la voie pas à pas dans son
// propre repère (tangage, lacet, roulis) et tient sa vitesse par l'énergie : là où le train quitte le rail, la voie suit la chute libre
// à cette vitesse exacte, donc il retombe juste sur le rail suivant. Déterministe, sans rendu. Repère du jeu (x est, y nord, z haut).
import * as det from './maths';

const G = 9.81, PAS = 0.2, RAD = Math.PI / 180;
/** Ce que fait la voie à un endroit. */
export const V_RAIL = 0, V_AIR = 1, V_CHAINE = 2, V_FREIN = 3, V_NOIR = 4, V_CATAPULTE = 5, V_EAU = 6, V_GARE = 7;
/** Un point tous les PAS m : position, avant (f), haut du wagon (u), vitesse du train (m/s), genre, instant (s) depuis le départ. */
export interface Voie { n: number; long: number; duree: number; p: Float64Array; f: Float64Array; u: Float64Array; v: Float64Array; t: Float64Array; genre: Uint8Array }
export const GARE = { x: 399, y: 138.4, z: 1.5, long: 14 };

type V3 = [number, number, number];
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sca = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.sqrt(sca(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const tourner = (v: V3, k: V3, a: number): V3 => { const c = det.cos(a), s = det.sin(a), w = croix(k, v), d = sca(k, v) * (1 - c); return [v[0] * c + w[0] * s + k[0] * d, v[1] * c + w[1] * s + k[1] * d, v[2] * c + w[2] * s + k[2] * d]; };
/** Part cumulée d'un geste, douce aux deux bouts (quart d'entrée, quart de sortie). */
const doux = (u: number): number => { const e = 0.25, k = 1 / (1 - e); return u <= 0 ? 0 : u >= 1 ? 1 : u < e ? k * u * u / (2 * e) : u > 1 - e ? 1 - k * (1 - u) * (1 - u) / (2 * e) : k * (u - e / 2); };

class Tortue {
  p: V3 = [GARE.x, GARE.y, GARE.z]; f: V3 = [1, 0, 0]; u: V3 = [0, 0, 1]; v = 3;
  P: number[] = []; F: number[] = []; U: number[] = []; W: number[] = []; g: number[] = [];
  constructor() { this.note(V_GARE); }
  note(genre: number): void { this.P.push(...this.p); this.F.push(...this.f); this.U.push(...this.u); this.W.push(this.v); this.g.push(genre); }
  get tangage(): number { return det.asin(Math.max(-1, Math.min(1, this.f[2]))); }
  /** `L` m de voie en tournant de `tan` (vers le haut du wagon), `lac` (autour de la verticale), `rou` (sur lui-même, aller puis retour si `retour`). `cible` : vitesse atteinte au bout. */
  geste(L: number, o: { tan?: number; lac?: number; rou?: number; retour?: boolean; cote?: number; cible?: number; genre?: number }): this {
    const n = Math.max(1, Math.round(L / PAS)), ds = L / n, v0 = this.v; let a0 = 0, r0 = 0;
    for (let i = 1; i <= n; i++) {
      const a = doux(i / n), r = !o.retour ? a : doux(Math.min(1, i / n * 3)) - doux(Math.max(0, i / n * 3 - 2));
      const da = a - a0, dr = r - r0; a0 = a; r0 = r;
      if (o.tan) { const c = croix(this.u, this.f); this.f = tourner(this.f, c, -o.tan * da); this.u = tourner(this.u, c, -o.tan * da); }
      if (o.lac) { this.f = tourner(this.f, [0, 0, 1], o.lac * da); this.u = tourner(this.u, [0, 0, 1], o.lac * da); }
      if (o.rou) this.u = tourner(this.u, this.f, o.rou * dr);
      this.f = unit(this.f); const d = sca(this.u, this.f); this.u = unit([this.u[0] - this.f[0] * d, this.u[1] - this.f[1] * d, this.u[2] - this.f[2] * d]);
      if (o.cible !== undefined) this.v = v0 + (o.cible - v0) * i / n;
      else this.v = Math.sqrt(Math.max(4, this.v * this.v - 2 * ds * (G * this.f[2] + 0.12 + 0.0009 * this.v * this.v)));
      this.p = [this.p[0] + this.f[0] * ds, this.p[1] + this.f[1] * ds + (o.cote ?? 0) * da, this.p[2] + this.f[2] * ds];
      this.note(o.genre ?? V_RAIL);
    }
    return this;
  }
  droit(L: number, cible?: number, genre?: number): this { return this.geste(L, { cible, genre }); }
  pente(deg: number, R: number, cible?: number, genre?: number): this { const a = deg * RAD - this.tangage; return this.geste(Math.abs(a) * R, { tan: a, cible, genre }); }
  /** Tout droit jusqu'à la hauteur z (la voie monte ou descend déjà). */
  jusque(z: number, cible?: number, genre?: number): this { return this.droit(Math.max(0.2, (z - this.p[2]) / this.f[2]), cible, genre); }
  /** Chute libre jusqu'à ce que la trajectoire penche de `deg` ; `rou` : tonneau en l'air. */
  saut(deg: number, rou = 0): this {
    let w: V3 = [this.f[0] * this.v, this.f[1] * this.v, this.f[2] * this.v]; const h = det.hypot(w[0], w[1]), T = (w[2] - h * det.tan(deg * RAD)) / G;
    let t = 0, r0 = 0;
    for (;;) {
      const dt = Math.min(PAS / this.v, T - t); if (dt <= 1e-9) break;
      t += dt; this.p = [this.p[0] + w[0] * dt, this.p[1] + w[1] * dt, this.p[2] + w[2] * dt - G * dt * dt / 2]; w = [w[0], w[1], w[2] - G * dt];
      const f = unit(w), c = croix(this.f, f), l = Math.sqrt(sca(c, c)); if (l > 1e-12) this.u = tourner(this.u, [c[0] / l, c[1] / l, c[2] / l], det.asin(Math.min(1, l)));
      const r = doux(t / T); if (rou) this.u = tourner(this.u, f, rou * (r - r0)); r0 = r;
      this.f = f; this.v = Math.sqrt(sca(w, w)); this.note(V_AIR);
    }
    return this;
  }
  /** Raccord doux jusqu'au point (x, y, z), en y arrivant vers l'est, à plat. */
  rejoindre(x: number, y: number, z: number, cible: number, k = 1.1): this {
    const a = this.p, d = det.hypot(det.hypot(x - a[0], y - a[1]), z - a[2]) * k, fa = this.f, v0 = this.v, pts: V3[] = [];
    for (let i = 0; i <= 400; i++) { const t = i / 400, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2;
      pts.push([a[0] * h0 + fa[0] * d * h1 + x * h2 + d * h3, a[1] * h0 + fa[1] * d * h1 + y * h2, a[2] * h0 + fa[2] * d * h1 + z * h2]); }
    let L = 0; for (let i = 1; i <= 400; i++) L += Math.sqrt(sca(diff(pts[i], pts[i - 1]), diff(pts[i], pts[i - 1])));
    let s = 0, but = PAS;
    for (let i = 1; i <= 400; i++) { const e = diff(pts[i], pts[i - 1]), l = Math.sqrt(sca(e, e));
      while (s + l >= but) { const q = (but - s) / l; this.p = [pts[i - 1][0] + e[0] * q, pts[i - 1][1] + e[1] * q, pts[i - 1][2] + e[2] * q]; this.f = unit(e);
        const g = Math.min(1, but / L), dev = 0.6 * det.sin(Math.PI * g), c = croix([0, 0, 1], this.f); this.u = unit([-c[0] * -dev, -c[1] * -dev, 1]); const w = sca(this.u, this.f); this.u = unit([this.u[0] - this.f[0] * w, this.u[1] - this.f[1] * w, this.u[2] - this.f[2] * w]);
        this.v = v0 + (cible - v0) * g; this.note(g > 0.75 ? V_FREIN : V_RAIL); but += PAS; }
      s += l; }
    return this;
  }
}
const diff = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

function poser(): Voie {
  const T = new Tortue(), TOUR = 2 * Math.PI;
  T.droit(GARE.long, 3, V_GARE).droit(3, 5, V_CHAINE)
    .pente(38, 11, 5, V_CHAINE).jusque(30, 5, V_CHAINE).pente(0, 9, 3.2, V_CHAINE).droit(1.5, 3)
    .pente(-84, 8).jusque(17).pente(0, 14.5)                                    // la grande chute
    .droit(2).geste(50, { tan: TOUR, cote: 4.2 })                                // la boucle
    .droit(2).pente(44, 13).droit(2).saut(-12)                                   // premier vol, d'un rail à l'autre
    .pente(3, 14).geste(27, { rou: TOUR }).pente(-3, 20)                          // tonneau
    .geste(20.2, { lac: Math.PI, rou: -1.15, retour: true })         // virage penché tout en haut
    .pente(-40, 9).jusque(5.4).pente(0, 15)                                      // plongée dans la gueule
    .droit(8, 9, V_NOIR).geste(12, { lac: 0.35, cible: 8, genre: V_NOIR }).geste(16, { lac: -0.7, cible: 8, genre: V_NOIR }).geste(12, { lac: 0.35, cible: 8, genre: V_NOIR })
    .droit(5, 7, V_NOIR).droit(13, 27.5, V_CATAPULTE)                            // catapulté hors du noir
    .pente(82, 13).jusque(24).pente(38, 9).saut(-56, TOUR)                       // tour, puis second vol en tonneau
    .jusque(7.2).pente(0, 13).droit(17, 8, V_EAU)                                // la chute d'eau
    .geste(28, { lac: Math.PI, rou: -0.7, retour: true, cible: 6 })
    .rejoindre(GARE.x, GARE.y, GARE.z, 3);
  const n = T.g.length, v: Voie = { n, long: (n - 1) * PAS, duree: 0, p: Float64Array.from(T.P), f: Float64Array.from(T.F), u: Float64Array.from(T.U), v: Float64Array.from(T.W), t: new Float64Array(n), genre: Uint8Array.from(T.g) };
  for (let i = 1; i < n; i++) { const d = Math.sqrt((v.p[3 * i] - v.p[3 * i - 3]) ** 2 + (v.p[3 * i + 1] - v.p[3 * i - 2]) ** 2 + (v.p[3 * i + 2] - v.p[3 * i - 1]) ** 2); v.t[i] = v.t[i - 1] + 2 * d / (v.v[i] + v.v[i - 1]); }
  v.duree = v.t[n - 1]; return v;
}
let voie: Voie | null = null;
export const laVoie = (): Voie => voie ??= poser();
export const PAS_VOIE = PAS;
