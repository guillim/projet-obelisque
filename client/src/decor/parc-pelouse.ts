// T1397, T1403 : la pelouse du stade : l'herbe peinte au montage (du bruit se comprime mal : elle pèserait plus que le stade), la lumière de
// la tonte, les brins des plans rapprochés ; et les filets.
import * as THREE from 'three';
import { SITE, TERRAIN } from '@shared/match-types';
import { SH } from '../soleil';
import { rng, vcSmooth } from './outils';

/** Lu aussi par tools/parc/parc.py. L'image d'herbe : `cote` × `haut` pixels pour cinq colonnes de `col` mètres sur `long` mètres (deux bandes de tonte ordinaires, puis les
 *  trois devant un but, usées). `ligne` : pixels en travers d'une bande de ligne (`marge` mètres d'herbe, 12 cm de blanc, l'herbe), `trait` : en long. */
export const HERBE = { cote: 2048, haut: 1024, col: 5.75, long: 12, ligne: 48, trait: 512, marge: 0.08, brins: 90000 };
const lisse = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Couleur d'un point d'herbe (0 à 255) : `c` clarté du brin, `j` du bleuté (-1) au jauni (1), `u` usure : vert, brins secs, puis terre. */
function teindre(o: Uint8Array, k: number, c: number, j: number, u: number): void {
  let r = 64 + 66 * c + 9 * j, v = 99 + 70 * c + 2 * j, b = 54 + 46 * c - 7 * j;
  if (u > 0) { const s = Math.min(1, u * 1.6), t = Math.max(0, u * 1.5 - 0.85); r += s * (128 + 44 * c - r); v += s * (124 + 42 * c - v); b += s * (74 + 34 * c - b); r += t * (104 + 40 * c - r); v += t * (86 + 38 * c - v); b += t * (62 + 32 * c - b); }
  o[k] = r; o[k + 1] = v; o[k + 2] = b; o[k + 3] = 255;
}
/** Usure (0 à 1) au point (x vers le but, y), du repère du terrain à droite : le gardien devant sa ligne, le but des six mètres, le point de
 *  penalty et ses élans. Une masse sans contour : c'est le grain des brins et de larges taches qui la déchirent. */
function usure(x: number, y: number): number {
  const d = TERRAIN.demiL - x, p = x - (TERRAIN.demiL - TERRAIN.penalty), g = (a: number, b: number) => Math.exp(-a * a - b * b);
  return 0.5 * g((d - 1.1) / 0.9, (y - 0.3) / 2.5) + 0.3 * g((d - 1.6) / 1.5, (y + 1.9) / 1.3) + 0.34 * g((d - 5) / 1.1, (y - 0.6) / 2.4) + 0.24 * g((d - 3) / 3, y / 3.2)
    + 0.5 * g((p + 0.28) / 0.34, (y - 0.16) / 0.26) + 0.36 * g((p + 0.1) / 0.3, (y + 0.3) / 0.2) + 0.24 * g((p + 1.5) / 1, (y - 0.7 - 0.3 * p) / 0.4);
}
/** Bruit doux sur une grille de `w` × `h` points, `px` × `py` cases, raccordé en hauteur. */
function nappe(r: () => number, w: number, h: number, px: number, py: number, o: Float32Array, k: number): void {
  const g = new Float32Array((px + 2) * py); for (let i = 0; i < g.length; i++) g[i] = r() * 2 - 1;
  for (let y = 0; y < h; y++) { const fy = y / h * py, j = Math.floor(fy), v = lisse(0, 1, fy - j), a = j * (px + 2), b = (j + 1) % py * (px + 2);
    for (let x = 0; x < w; x++) { const fx = x / w * px, i = Math.floor(fx), u = lisse(0, 1, fx - i); o[y * w + x] += k * ((g[a + i] * (1 - u) + g[a + i + 1] * u) * (1 - v) + (g[b + i] * (1 - u) + g[b + i + 1] * u) * v); } }
}
/** Brins couchés surtout dans le sens de la tonte, du plus sombre au plus clair, sur une image de `w` × `h` raccordée. */
function* coucher(r: () => number, w: number, h: number, n: number, travers: boolean): Generator<void, Float32Array> {
  const v = new Float32Array(w * h).fill(0.4);
  for (let b = 0; b < n; b++) {
    let x = r() * w, y = r() * h; const a = (r() + r() + r() - 1.5) * 1.5, c0 = Math.cos(a), s0 = Math.sin(a), dx = travers ? c0 : s0, dy = travers ? s0 : c0, long = 3 + r() * 6, c = 0.28 + 0.34 * b / n + (r() - 0.5) * 0.5;
    for (let k = 0; k < long; k++) { v[((Math.floor(y) + h) % h) * w + (Math.floor(x) + w) % w] = c * (0.7 + 0.5 * k / long); x += dx; y += dy; }
    if ((b & 4095) === 4095) yield;
  }
  return v;
}
/** Les deux images : l'herbe et les lignes. Une tranche toutes les deux rangées. */
export function* peindreHerbe(): Generator<void, { px: Uint8Array; ligne: Uint8Array }> {
  const { cote, haut, col, long, ligne: lh, trait, marge } = HERBE, r = rng(1403), px = new Uint8Array(cote * haut * 4), l2 = Math.ceil(cote * 2 / 5) + 1;
  const v = yield* coucher(r, l2, haut, HERBE.brins, false); yield;
  // larges nuances, au huitième : clarté, teinte, déchirure de l'usure
  const P = 8, gw = Math.ceil(l2 / P) + 2, gh = haut / P, clair = new Float32Array(gw * gh), teinte = new Float32Array(gw * gh), ronge = new Float32Array(gw * gh);
  nappe(r, gw, gh, 40, 42, clair, 0.07); nappe(r, gw, gh, 13, 14, clair, 0.06); nappe(r, gw, gh, 5, 5, clair, 0.05); yield; nappe(r, gw, gh, 34, 36, teinte, 0.3); nappe(r, gw, gh, 9, 10, teinte, 0.28); nappe(r, gw, gh, 4, 3, teinte, 0.2); yield; nappe(r, gw, gh, 46, 50, ronge, 0.5); nappe(r, gw, gh, 16, 18, ronge, 0.5); yield;
  // traces d'appuis : de petites entailles allongées, serrées devant le but ; (x, y, demi-longueur, demi-largeur, angle, force)
  const marques: number[][] = []; for (let i = 0; i < 150; i++) { const d = 0.4 + 13 * Math.pow(r(), 1.3), y = (r() + r() - 1) * (3 + 0.16 * d); marques.push([TERRAIN.demiL - d, y, 0.07 + 0.1 * r(), 0.03 + 0.025 * r(), r() * 3.14, 0.35 + 0.5 * r()]); }
  const bord = (col - 5.25) / 2, m = 5 * col / cote, rang = new Float32Array(cote), nuance = [clair, teinte, ronge].map(t => ({ t, o: new Float32Array(gw) })), [cl, te, ro] = nuance.map(n => n.o);
  for (let y = 0; y < haut; y++) {
    const ym = (y + 0.5) / haut * long - long / 2, gy = y / P, j = Math.floor(gy), fy = gy - j, a = j * gw, b = (j + 1) % gh * gw; rang.fill(0);
    for (const { t, o } of nuance) for (let i = 0; i < gw; i++) o[i] = t[a + i] * (1 - fy) + t[b + i] * fy;
    for (const q of marques) { if (Math.abs(q[1] - ym) > q[2]) continue;
      for (let c = 0; c < 3; c++) { const o = (2 + c) * col + bord - (TERRAIN.demiL - 15.75 + c * 5.25), x0 = Math.max(Math.ceil((2 + c) * col / m), Math.ceil((q[0] + o - q[2]) / m)), x1 = Math.min(Math.floor((3 + c) * col / m), Math.floor((q[0] + o + q[2]) / m)), C = Math.cos(q[4]), S = Math.sin(q[4]);
        for (let x = x0; x <= x1; x++) { const dx = x * m - o - q[0], dy = ym - q[1], e = (dx * C + dy * S) / q[2], f = (dy * C - dx * S) / q[3]; rang[x] = Math.max(rang[x], q[5] * (1 - e * e - f * f)); } } }
    for (let x = 0; x < cote; x++) {
      const xm = (x + 0.5) * m, c = Math.min(4, Math.floor(xm / col)), pair = c < 2 ? c : (c + 1) % 2, dans = xm - c * col, xs = Math.min(l2 - 1, (pair * col + dans) / m | 0), gx = xs / P, i = Math.floor(gx), fx = gx - i;
      let g = v[y * l2 + xs], jaune = te[i] + (te[i + 1] - te[i]) * fx + (pair ? 0.22 : -0.22), u = 0;
      if (c > 1 && Math.abs(ym) < long / 2 - 0.35) {
        const w = usure(TERRAIN.demiL - 15.75 + (c - 2) * 5.25 + dans - bord, ym); u = w > 0.02 || rang[x] > 0 ? Math.max(0, Math.min(1, w * (1.1 + 0.9 * (ro[i] + (ro[i + 1] - ro[i]) * fx)) + 0.5 * rang[x] - 0.45 * g)) : 0; jaune += 0.9 * w;
      }
      g += cl[i] + (cl[i + 1] - cl[i]) * fx - 0.35 * u * g; teindre(px, (y * cote + x) * 4, g, jaune, u);
    }
    if (y & 1) yield;
  }
  const t = yield* coucher(r, trait, lh, 3600, true), ligne = new Uint8Array(trait * lh * 4);
  for (let y = 0; y < lh; y++) for (let x = 0; x < trait; x++) {
    // le blanc est peint sur les brins : bord effrangé, craie plus ou moins chargée, brins verts au travers
    const i = y * trait + x, c = t[i], s = Math.sin(x * 0.0491) + Math.sin(x * 0.1227 + 1), d = Math.abs(y + 0.5 - lh / 2) / (lh * 0.06 / (0.12 + 2 * marge)) + (c - 0.45) * 0.3 + 0.03 * s, k = i * 4;
    teindre(ligne, k, c, 0, 0); const q = 0.97 * (1 - lisse(0.9, 1.12, d)) * (1 - 0.75 * lisse(0.28, 0.16, c + 0.02 * s)), e = 30 * (c - 0.45);
    ligne[k] += q * (226 + e - ligne[k]); ligne[k + 1] += q * (229 + e - ligne[k + 1]); ligne[k + 2] += q * (218 + e - ligne[k + 2]);
  }
  return { px, ligne };
}

/** La lumière de la tonte. Les brins couchés à l'opposé du regard paraissent clairs, ceux qui viennent vers lui sombres : les bandes
 *  s'échangent quand on passe de l'autre côté et s'effacent quand on regarde en travers. Les « normales » du paquet sont trois
 *  nombres (`normale`, tools/parc/parc.py) ; la matrice des normales, calculée une fois par image et par maillage, les compose :
 *  rien de plus par sommet ni par point. `force` : au plus ; `reste` : gardé quand on regarde en travers ; `ras` : ajouté au ras du sol. */
export const TONTE = { force: 0.17, reste: 0.2, ras: 0.3 };
const l0 = Math.hypot(SH.dx, SH.dy, 1 / SH.k), SOLEIL = [-SH.dx / l0, 1 / SH.k / l0, SH.dy / l0], PLAT = Math.hypot(SH.dx, SH.dy);
/** Part de la tonte visible (signée) dans le sens où regarde la caméra, d'après la matrice de vue `e` (colonnes de Three.js). */
export const tonteVue = (e: ArrayLike<number>): number => { const x = -e[2], h = -e[6], z = -e[10], p = -z / Math.max(0.05, Math.sqrt(x * x + z * z)); return TONTE.force * (TONTE.reste * (1 - p * p) + p) * (1 + TONTE.ras * (1 + Math.max(-1, h * 2))); };
function composer(this: THREE.Matrix3, vue: THREE.Matrix4): THREE.Matrix3 {
  const e = vue.elements, o = this.elements, t = tonteVue(e), a = -SH.dx / PLAT, c = SH.dy / PLAT, [x, y, z] = SOLEIL;
  for (let k = 0; k < 3; k++) { o[k] = e[k] * a + e[8 + k] * c; o[3 + k] = e[4 + k]; o[6 + k] = t * (e[k] * x + e[4 + k] * y + e[8 + k] * z); }
  return this;
}
/** Le groupe du stade ne fait que glisser : la matrice de vue du maillage a les axes du monde. */
export function tondre(o: THREE.Mesh): void { o.normalMatrix.getNormalMatrix = composer; }

/** Les brins des plans rapprochés : `cote` (m) d'une touffe carrée, `brins` par touffe, `rayon` (m) couvert, fondu dès `plein`, avancé de `avance` vers la caméra ; `loin` (m) :
 *  distance de la caméra au point regardé où ils ont fini de rentrer, `pres` où ils sont entiers. `haut` : m ; `couche` : penché par mètre. */
export const BRINS = { cote: 0.3, brins: 270, rayon: 2, plein: 1.15, avance: 0.6, pres: 5.6, loin: 7, haut: 0.042, couche: 0.45 };
const MAX = 148;
function touffe(): THREE.BufferGeometry {
  const r = rng(77), n = BRINS.brins, p = new Float32Array(n * 9), c = new Float32Array(n * 9), q = new Float32Array(n * 9), i = new Uint16Array(n * 3), px = new Uint8Array(4), K = new THREE.Color(), m = Math.ceil(Math.sqrt(n));
  for (let b = 0; b < n; b++) {
    const a = r() * 6.283, l = 0.0032 + 0.0022 * r(), h = BRINS.haut * (0.55 + 0.6 * r()), x = ((b % m + r()) / m - 0.5) * BRINS.cote * 1.08, z = ((Math.floor(b / m) + r()) / m - 0.5) * BRINS.cote * 1.08, f = 0.55 * h * (r() * 2 - 1), e = 0.55 * h * (r() * 2 - 1), sec = r() < 0.03, v = 0.25 + 0.55 * r(), j = r() * 2 - 1;
    p.set([x - l * Math.cos(a), 0, z - l * Math.sin(a), x + l * Math.cos(a), 0, z + l * Math.sin(a), x + f, h, z + e], b * 9);
    for (let k = 0; k < 3; k++) { teindre(px, 0, k < 2 ? v - 0.45 : v + 0.35, j, sec ? 0.4 : 0); K.setRGB(px[0] / 255, px[1] / 255, px[2] / 255, THREE.SRGBColorSpace).multiplyScalar(1.5).toArray(c, b * 9 + k * 3); q.set([0.3 * (r() - 0.5), 1, 0.3 * (r() - 0.5)], b * 9 + k * 3); i[b * 3 + k] = b * 3 + k; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setIndex(new THREE.BufferAttribute(i, 1)); return g;
}
/** Distance (m) à la ligne blanche la plus proche, axe de la ligne compris dans la surface qu'elle borde. */
export function distanceLigne(x: number, y: number): number {
  const T = TERRAIN, e = 0.06, X = Math.abs(x), Y = Math.abs(y), L = T.demiL - e, W = T.demil - e; let d = Math.min(Y < W ? Math.abs(X - L) : 9, X < L ? Math.abs(Y - W) : 9, Y < W ? X : 9, Math.abs(Math.hypot(X, Y) - T.rond + e));
  for (const [p, l] of [[T.surfaceX, T.surfaceDemi], [T.petiteX, T.petiteDemi]]) d = Math.min(d, Y < l ? Math.abs(X - T.demiL + p - e) : 9, X > T.demiL - p && X < T.demiL ? Math.abs(Y - l + e) : 9);
  const q = T.demiL - T.penalty, k = Math.hypot(X - q, Y); return Math.min(d, k, Math.hypot(X, Y), X < T.demiL - T.surfaceX ? Math.abs(k - T.rond + e) : 9);
}
export class Brins {
  readonly maille: THREE.InstancedMesh;
  private readonly n = new THREE.Vector3(0.5, 0.86, 0);
  private nx = NaN; private ny = NaN;
  constructor(private readonly pelouse: THREE.Mesh) {
    const o = this.maille = new THREE.InstancedMesh(touffe(), vcSmooth, MAX); o.name = 'parc-brins'; o.count = 0; o.visible = false; o.userData.devant = false; o.matrixAutoUpdate = false; o.frustumCulled = false; o.receiveShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // mêmes trois nombres que la pelouse, lus sous le point regardé : la lumière des brins est celle de l'herbe peinte, tonte et ombre du toit comprises
    const n = this.n, M = o.normalMatrix; M.getNormalMatrix = vue => {
      const e = vue.elements, q = M.elements, t = tonteVue(e) * n.z / BRINS.couche, a = -SH.dx / PLAT * n.x, c = SH.dy / PLAT * n.x, [x, y, z] = SOLEIL;
      for (let k = 0; k < 3; k++) { q[k] = 0.5 * e[k]; q[3 + k] = e[k] * a + e[4 + k] * n.y + e[8 + k] * c; q[6 + k] = -t * (e[k] * x + e[4 + k] * y + e[8 + k] * z); }
      return M;
    };
  }
  /** La lumière de l'herbe autour de (x, y) : moyenne des sommets proches, relue tous les 25 cm. */
  private lire(x: number, y: number): void {
    if ((x - this.nx) ** 2 + (y - this.ny) ** 2 < 0.0625) return;
    this.nx = x; this.ny = y; const p = this.pelouse.geometry.attributes.position.array, q = this.pelouse.geometry.attributes.normal; let s = 0, a = 0, b = 0, c = 0;
    for (let i = 0; i < q.count; i++) { const dx = p[i * 3] - x, dz = p[i * 3 + 2] + y, d = dx * dx + dz * dz; if (d > 36) continue; const w = 1 / (d * d + 0.02); s += w; a += w * q.getX(i); b += w * q.getY(i); c += w * Math.abs(q.getZ(i)); }
    if (s) this.n.set(a / s, b / s, c / s);
  }
  /** Point regardé (x, y) du terrain ; hors de portée de la caméra, les brins ne sont pas dessinés. */
  poser(camera: THREE.Camera, x: number, y: number): void {
    const o = this.maille, c = camera.position, entier = 1 - lisse(BRINS.pres, BRINS.loin, Math.hypot(c.x - SITE.x - x, c.y, c.z + SITE.y + y));
    o.visible = entier > 0.01; if (!o.visible) { o.count = 0; return; }
    this.lire(x, y); const C = BRINS.cote, R = BRINS.rayon, m = o.instanceMatrix.array as Float32Array; let n = 0;
    // le premier plan d'abord : le rond avance vers la caméra
    const ax = c.x - SITE.x - x, ay = -c.z - SITE.y - y, av = BRINS.avance / Math.max(1, Math.hypot(ax, ay)); x += ax * av; y += ay * av;
    for (let i = Math.ceil((x - R) / C); i * C <= x + R; i++) for (let j = Math.ceil((y - R) / C); j * C <= y + R && n < MAX; j++) {
      const X = i * C, Y = j * C, d = Math.hypot(X - x, Y - y), ligne = distanceLigne(X, Y), h = entier * (1 - lisse(BRINS.plein, R, d)) * (0.3 + 0.7 * lisse(0.1, 0.24, ligne)) * (1 - Math.min(0.9, 1.5 * usure(Math.abs(X), X < 0 ? -Y : Y)));
      if (h < 0.02 || Math.abs(X) > TERRAIN.demiL + 4 || Math.abs(Y) > TERRAIN.demil + 4) continue;
      // râpés comme l'herbe peinte ; un quart de tour tiré de la case ; penchés dans le sens de la tonte
      const q = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 3 & 3, a = q === 0 ? 1 : q === 2 ? -1 : 0, b = q === 1 ? 1 : q === 3 ? -1 : 0, k = n++ * 16, s = (Math.floor(X / 5.25) & 1 ? 1 : -1) * BRINS.couche;
      m[k] = a; m[k + 1] = 0; m[k + 2] = b; m[k + 3] = 0; m[k + 4] = 0; m[k + 5] = h; m[k + 6] = -s * h; m[k + 7] = 0; m[k + 8] = -b; m[k + 9] = 0; m[k + 10] = a; m[k + 11] = 0; m[k + 12] = X; m[k + 13] = 0.006; m[k + 14] = -Y; m[k + 15] = 1;
    }
    o.count = n; o.instanceMatrix.needsUpdate = true;
  }
}
let brins: Brins | null = null;
/** Le stade monté donne ses brins, et les reprend (null) quand il est rendu. */
export const donnerBrins = (b: Brins | null): void => { brins = b; };
/** À chaque image du match, une fois la caméra placée : (x, y), mètres du terrain, est le point regardé (les pieds du joueur filmé). Ne dessine rien au-delà de `BRINS.loin`. */
export const herbeDePres = (camera: THREE.Camera, x: number, y: number): void => { brins?.poser(camera, x, y); };

/** Le filet au choc : `creux` (m) au plus, sur `rayon` m, en `monte` s, puis il revient en ondulant ; immobile après `duree` s. */
export const FILET = { creux: 0.5, rayon: 0.85, monte: 0.07, amorti: 2.1, pouls: 8.5, duree: 2.4 };
interface Choc { t: number; x: number; y: number; z: number; nx: number; ny: number; nz: number }
/** Les deux filets dans un seul maillage. Repère : celui du groupe du stade (x, hauteur, -y de la simulation). */
export class Filets {
  private readonly pos: THREE.BufferAttribute;
  private readonly repos: Float32Array;
  private readonly libre: Float32Array;
  private readonly chocs: Choc[] = [0, 1].map(() => ({ t: Infinity, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 }));
  constructor(o: THREE.Mesh) {
    this.pos = o.geometry.attributes.position as THREE.BufferAttribute; this.pos.setUsage(THREE.DynamicDrawUsage); this.repos = Float32Array.from(this.pos.array);
    // un point tient au cadre et au sol : il bouge d'autant plus qu'il en est loin
    const q = this.repos, n = q.length / 3, serre = (d: number, l: number) => Math.min(1, Math.max(0, d / l)); this.libre = new Float32Array(n);
    for (let i = 0; i < n; i++) this.libre[i] = serre(Math.abs(q[i * 3]) - TERRAIN.demiL - TERRAIN.poteau, 0.7) * serre(q[i * 3 + 1], 0.5) * (0.2 + 0.8 * serre(TERRAIN.butDemi + TERRAIN.poteau - Math.abs(q[i * 3 + 2]), 0.6));
  }
  /** Ballon dans le but gauche (0) ou droit (1), au point (x, y, z) de la simulation : la nappe la plus proche est poussée vers le dehors. */
  choc(cote: 0 | 1, x: number, y: number, z: number): void {
    const c = this.chocs[cote], s = cote ? 1 : -1, fond = TERRAIN.demiL + TERRAIN.butProf - x * s, flanc = TERRAIN.butDemi - Math.abs(y), haut = TERRAIN.butH - z;
    c.t = 0; c.x = x; c.y = z; c.z = -y; c.nx = c.ny = c.nz = 0;
    if (fond <= flanc && fond <= haut) { c.nx = s; c.x = s * (TERRAIN.demiL + TERRAIN.butProf); } else if (flanc <= haut) { c.nz = y > 0 ? -1 : 1; c.z = c.nz * TERRAIN.butDemi; } else { c.ny = 1; c.y = TERRAIN.butH; }
  }
  image(dt: number): void {
    const p = this.pos.array as Float32Array, q = this.repos; let bouge = false;
    for (let cote = 0; cote < 2; cote++) {
      const c = this.chocs[cote]; if (c.t > FILET.duree) continue;
      c.t += dt; bouge = true; const fin = c.t > FILET.duree, s = cote ? 1 : -1;
      const a = fin ? 0 : FILET.creux * Math.min(1, c.t / FILET.monte) * Math.exp(-FILET.amorti * c.t) * (1 - c.t / FILET.duree);
      for (let i = 0; i < q.length; i += 3) {
        if (q[i] * s < 0) continue;
        const dx = q[i] - c.x, dy = q[i + 1] - c.y, dz = q[i + 2] - c.z, d2 = dx * dx + dy * dy + dz * dz;
        const e = a * this.libre[i / 3] * (Math.exp(-d2 / (2 * FILET.rayon * FILET.rayon)) * 0.8 + 0.2 * Math.exp(-d2 / 12)) * Math.cos(FILET.pouls * Math.max(0, c.t - FILET.monte) - Math.sqrt(d2) * 1.1 * Math.min(1, c.t * 4));
        p[i] = q[i] + e * c.nx; p[i + 1] = q[i + 1] + e * c.ny; p[i + 2] = q[i + 2] + e * c.nz;
      }
    }
    if (bouge) this.pos.needsUpdate = true;
  }
}
