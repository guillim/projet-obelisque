// L'Assaut des Invalides (T1431) : parcours des bots. Grille de 0,5 m à plusieurs niveaux (sol, marches, plateaux) tirée des boîtes,
// A* et lissage sur des tampons réutilisés. Les bots ne sautent pas : seuls les écarts d'une marche relient deux nœuds.
import { DEPARTS, EMPRISE } from './carte';
import { HAUT_DEBOUT, MARCHE_MAX, type Monde, RAYON, chevauche, mondeAssaut, support } from './collision';
import type { Vec3 } from './types';

export const MAILLE = 0.5;
const NIV = 3;

export interface Chemin {
  /** Nombre de points. */
  n: number;
  // x, y, z de chaque point, départ exclu, arrivée comprise.
  pts: Float32Array;
  /** Longueur au sol (m). */
  longueur: number;
}
export const creerChemin = (max = 256): Chemin => ({ n: 0, pts: new Float32Array(max * 3), longueur: 0 });

export class Navigation {
  readonly nx = Math.round((EMPRISE.x1 - EMPRISE.x0) / MAILLE);
  readonly ny = Math.round((EMPRISE.y1 - EMPRISE.y0) / MAILLE);
  // Hauteur des pieds par nœud (case × NIV), NaN sans nœud ; seuls les nœuds reliés aux départs sont gardés.
  haut!: Float32Array;
  private voisins!: Int32Array;
  private g!: Float32Array; private f!: Float32Array; private pere!: Int32Array; private etat!: Int32Array;
  private tas!: Int32Array; private place!: Int32Array; private route!: Int32Array;
  private taille = 0; private tour = 0;

  /** `differe` : la grille n'est pas construite ici, l'appelant déroule `construire` par tranches (serveur). */
  constructor(private m: Monde = mondeAssaut(), differe = false) {
    if (!differe) for (const _ of this.construire()) { /* d'un trait */ }
  }

  /** Construit la grille, en rendant la main entre deux tranches de travail. */
  *construire(): Generator<void> {
    const m = this.m;
    const total = this.nx * this.ny * NIV;
    let lot = 0;
    const haut = new Float32Array(total).fill(NaN);
    // Hauteurs possibles d'une case : le sol et le dessus des boîtes sous l'emprise du corps, si le corps debout y tient.
    const tops: number[][] = Array.from({ length: this.nx * this.ny }, () => [0]);
    for (const b of m.boites) {
      if (b.z1 > 6) continue;
      const i0 = Math.max(0, Math.floor((b.x0 - RAYON - EMPRISE.x0) / MAILLE)), i1 = Math.min(this.nx - 1, Math.ceil((b.x1 + RAYON - EMPRISE.x0) / MAILLE));
      const j0 = Math.max(0, Math.floor((b.y0 - RAYON - EMPRISE.y0) / MAILLE)), j1 = Math.min(this.ny - 1, Math.ceil((b.y1 + RAYON - EMPRISE.y0) / MAILLE));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = this.cx(i), y = this.cy(j);
        if (x + RAYON > b.x0 + 1e-3 && x - RAYON < b.x1 - 1e-3 && y + RAYON > b.y0 + 1e-3 && y - RAYON < b.y1 - 1e-3) tops[j * this.nx + i].push(b.z1);
      }
    }
    for (let c = 0; c < tops.length; c++) {
      const x = this.cx(c % this.nx), y = this.cy((c / this.nx) | 0);
      let n = 0, avant = -1;
      for (const z of tops[c].sort((p, q) => p - q)) {
        if (n === NIV || z - avant < 0.05 || chevauche(m, x, y, z, HAUT_DEBOUT)) continue;
        haut[c * NIV + n++] = z; avant = z;
      }
      if (++lot % 600 === 0) yield;
    }
    // Huit voisins ; une diagonale exige les deux cases de côté (pas de coin coupé).
    const voisins = new Int32Array(total * 8).fill(-1);
    const vers = (c: number, dx: number, dy: number, z: number) => {
      const i = c % this.nx + dx, j = ((c / this.nx) | 0) + dy;
      if (i < 0 || j < 0 || i >= this.nx || j >= this.ny) return -1;
      const k = (j * this.nx + i) * NIV;
      for (let l = 0; l < NIV; l++) if (Math.abs(haut[k + l] - z) <= MARCHE_MAX) return k + l;
      return -1;
    };
    const D = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let k = 0; k < total; k++) {
      const z = haut[k];
      if (z !== z) continue;
      const c = (k / NIV) | 0;
      if (++lot % 2000 === 0) yield;
      for (let d = 0; d < 8; d++) {
        const [dx, dy] = D[d];
        if (d >= 4 && (vers(c, dx, 0, z) < 0 || vers(c, 0, dy, z) < 0)) continue;
        voisins[k * 8 + d] = vers(c, dx, dy, z);
      }
    }
    yield;
    // Ne garder que ce qu'on atteint depuis un départ.
    const garde = new Uint8Array(total), file: number[] = [];
    for (const d of [...DEPARTS.attaque, ...DEPARTS.defense]) {
      const c = this.caseDe(d.x, d.y) * NIV;
      if (haut[c] === haut[c] && !garde[c]) { garde[c] = 1; file.push(c); }
    }
    for (let t = 0; t < file.length; t++) for (let d = 0; d < 8; d++) {
      const v = voisins[file[t] * 8 + d];
      if (v >= 0 && !garde[v]) { garde[v] = 1; file.push(v); }
    }
    for (let k = 0; k < total; k++) if (!garde[k]) haut[k] = NaN;
    yield;
    this.haut = haut; this.voisins = voisins;
    this.g = new Float32Array(total); this.f = new Float32Array(total); this.pere = new Int32Array(total);
    this.etat = new Int32Array(total); this.tas = new Int32Array(total); this.place = new Int32Array(total); this.route = new Int32Array(total);
  }

  private cx(i: number) { return EMPRISE.x0 + (i + 0.5) * MAILLE; }
  private cy(j: number) { return EMPRISE.y0 + (j + 0.5) * MAILLE; }
  private caseDe(x: number, y: number) {
    const i = Math.max(0, Math.min(this.nx - 1, Math.floor((x - EMPRISE.x0) / MAILLE)));
    const j = Math.max(0, Math.min(this.ny - 1, Math.floor((y - EMPRISE.y0) / MAILLE)));
    return j * this.nx + i;
  }
  /** Position (pieds) du nœud `k`, écrite dans `out`. */
  position(k: number, out: Vec3): Vec3 {
    const c = (k / NIV) | 0;
    out.x = this.cx(c % this.nx); out.y = this.cy((c / this.nx) | 0); out.z = this.haut[k];
    return out;
  }

  /** Nœud atteignable le plus proche (à 2 m près au plus), −1 sinon. */
  noeud(x: number, y: number, z: number): number {
    const c = this.caseDe(x, y), i0 = c % this.nx, j0 = (c / this.nx) | 0;
    let mieux = -1, score = Infinity;
    for (let r = 0; r <= 4; r++) {
      for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
        if ((r > 0 && Math.abs(i - i0) !== r && Math.abs(j - j0) !== r) || i < 0 || j < 0 || i >= this.nx || j >= this.ny) continue;
        for (let l = 0; l < NIV; l++) {
          const k = (j * this.nx + i) * NIV + l, h = this.haut[k];
          if (h !== h) continue;
          const dx = this.cx(i) - x, dy = this.cy(j) - y, dz = (h - z) * 3, s = dx * dx + dy * dy + dz * dz;
          if (s < score) { score = s; mieux = k; }
        }
      }
      if (mieux >= 0 && score < (r * MAILLE) * (r * MAILLE)) break;
    }
    return mieux;
  }

  private monter(i: number) {
    const k = this.tas[i], f = this.f[k];
    while (i > 0) {
      const p = (i - 1) >> 1, q = this.tas[p];
      if (this.f[q] <= f) break;
      this.tas[i] = q; this.place[q] = i; i = p;
    }
    this.tas[i] = k; this.place[k] = i;
  }
  private sortir(): number {
    const tete = this.tas[0], k = this.tas[--this.taille], f = this.f[k];
    let i = 0;
    for (;;) {
      let e = 2 * i + 1;
      if (e >= this.taille) break;
      if (e + 1 < this.taille && this.f[this.tas[e + 1]] < this.f[this.tas[e]]) e++;
      if (this.f[this.tas[e]] >= f) break;
      this.tas[i] = this.tas[e]; this.place[this.tas[i]] = i; i = e;
    }
    this.tas[i] = k; this.place[k] = i;
    return tete;
  }

  private estime(k: number, but: number) {
    const a = (k / NIV) | 0, b = (but / NIV) | 0;
    const dx = Math.abs(a % this.nx - b % this.nx), dy = Math.abs(((a / this.nx) | 0) - ((b / this.nx) | 0));
    return (Math.max(dx, dy) + 0.41421356 * Math.min(dx, dy)) * MAILLE;
  }

  /** Segment marchable en ligne droite : à chaque quart de mètre, le corps ne mord rien et ses appuis ne sautent pas plus d'une marche. */
  droit(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, n = Math.ceil(Math.sqrt(dx * dx + dy * dy) / 0.25);
    let z = az;
    for (let s = 1; s <= n; s++) {
      const x = ax + dx * s / n, y = ay + dy * s / n;
      // L'appui réel du corps à cet endroit, non celui de la maille : au bord d'un escalier, les deux diffèrent.
      const i = support(this.m, x, y, z + MARCHE_MAX), h = i < 0 ? 0 : this.m.boites[i].z1;
      if (Math.abs(h - z) > MARCHE_MAX || chevauche(this.m, x, y, Math.max(h, z), HAUT_DEBOUT)) return false;
      z = h;
    }
    return Math.abs(z - bz) < 0.05;
  }

  /** Chemin de `de` à `a` (pieds) dans `out` ; faux si l'un des bouts est hors de portée. */
  chemin(de: Vec3, a: Vec3, out: Chemin): boolean {
    out.n = 0; out.longueur = 0;
    const s = this.noeud(de.x, de.y, de.z), but = this.noeud(a.x, a.y, a.z);
    if (s < 0 || but < 0) return false;
    const { g, f, pere, etat, voisins, haut } = this;
    const ouvert = ++this.tour * 2, clos = ouvert + 1;
    this.tour |= 0;
    g[s] = 0; f[s] = this.estime(s, but); pere[s] = -1; etat[s] = ouvert;
    this.tas[0] = s; this.place[s] = 0; this.taille = 1;
    let trouve = false;
    while (this.taille > 0) {
      const k = this.sortir();
      if (k === but) { trouve = true; break; }
      etat[k] = clos;
      for (let d = 0; d < 8; d++) {
        const v = voisins[k * 8 + d];
        if (v < 0 || haut[v] !== haut[v] || etat[v] === clos) continue;
        // Longer un mur coûte un peu plus : les bots gardent leurs distances.
        let bord = 0;
        for (let e = 0; e < 4; e++) if (voisins[v * 8 + e] < 0) bord = 0.15;
        const cout = g[k] + (d < 4 ? MAILLE : MAILLE * 1.41421356) + bord;
        const neuf = etat[v] !== ouvert;
        if (!neuf && cout >= g[v]) continue;
        g[v] = cout; f[v] = cout + this.estime(v, but); pere[v] = k;
        if (neuf) { etat[v] = ouvert; this.tas[this.taille] = v; this.place[v] = this.taille++; }
        this.monter(this.place[v]);
      }
    }
    if (!trouve) return false;
    // Remonter, puis tendre la ficelle : on ne garde un nœud que si la ligne droite ne passe plus.
    let n = 0;
    for (let k = but; k >= 0; k = pere[k]) this.route[n++] = k;
    let ax = this.cx(((s / NIV) | 0) % this.nx), ay = this.cy((((s / NIV) | 0) / this.nx) | 0), az = haut[s];
    const max = out.pts.length / 3;
    const p = this.tmp;
    for (let i = n - 2; i >= 0 && out.n < max; i--) {
      if (i > 0) {
        this.position(this.route[i - 1], p);
        const px = p.x - ax, py = p.y - ay;
        if (px * px + py * py < 144 && this.droit(ax, ay, az, p.x, p.y, p.z)) continue;
      }
      this.position(this.route[i], p);
      out.longueur += Math.sqrt((p.x - ax) * (p.x - ax) + (p.y - ay) * (p.y - ay));
      out.pts[out.n * 3] = p.x; out.pts[out.n * 3 + 1] = p.y; out.pts[out.n * 3 + 2] = p.z; out.n++;
      ax = p.x; ay = p.y; az = p.z;
    }
    return true;
  }
  private tmp: Vec3 = { x: 0, y: 0, z: 0 };
}

let defaut: Navigation | null = null;
/** Parcours de la carte du jeu, construit une fois (à l'entrée dans le monde). */
export const navigation = (): Navigation => defaut ??= new Navigation();
/** La même, construite par tranches : un serveur qui relaie des joueurs ne s'arrête pas pour elle. */
export function* navigationParTranches(): Generator<void> {
  if (defaut) return;
  const n = new Navigation(mondeAssaut(), true);
  yield* n.construire();
  defaut ??= n;
}
