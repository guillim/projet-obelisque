// T1282 : ce qui se voit autour du corps à l'Arc : sac du parachute, voile à caissons et ses suspentes, tas de toile du « trop tard », marques de
// magnésie sur les prises, halo de la prochaine prise, éclats d'une prise friable. Dessin seul, piloté par des nombres (le même `VueArc` que la pose,
// personnages/grimpeur.ts) : ni règle, ni bouton, ni caméra. Contrat : docs/domaines/jeu/arc.md, « Drawing ».
// Trois maillages, donc trois appels au plus : `t1282-corps` (sac, voile, suspentes, toile et éclats de toutes les personnes, sommets réécrits),
// `t1282-prises` (toutes les marques) et `t1282-halo`. Créés au chargement, cachés ; aucune allocation par image ; aucun nuanceur nouveau (celui
// de `vcSmooth` et celui des lueurs de cabine).
import * as THREE from 'three';
import { hypot } from '@shared/maths';
import { aoSol, SANS_BRUIT } from '../contact';
import type { People } from '../people';
import { ARC_BOULE, ARC_OUVRE, ARC_POSE, ARC_RANGE, ARC_ROULE, ARC_SAC, ARC_VOILE, DOIGTS, type VueArc } from '../personnages/grimpeur';
import { B, sstep } from '../personnages/squelette';

/** Personnes équipées en même temps : le joueur (place 0) et trois autres. */
export const PLACES = 4;
/** Sortes de prises, dans l'ordre du tableau de `prises`. */
export const PRISE_MAIN = 0, PRISE_REBORD = 1, PRISE_FRIABLE = 2;
/** La voile : demi-angle de l'envergure vu des épaules, longueur des suspentes, corde, épaisseur (m), caissons. */
export const VOILE = { angle: 0.78, long: 4.1, corde: 2.3, epais: 0.36, caissons: 7 } as const;
/** L'ouverture : la voile est gonflée en 0,5 s d'une étape `ARC_OUVRE` de 0,7 s. */
export const gonflee = (a: VueArc): number => a.geste === ARC_OUVRE ? Math.min(1, a.k * 1.4) : a.geste === ARC_VOILE || a.geste === ARC_POSE || a.geste === ARC_ROULE || (a.geste === ARC_RANGE && a.arrive !== 2) ? 1 : 0;
/** Part affalée derrière le corps, à l'atterrissage. */
export const affalee = (a: VueArc): number => a.geste === ARC_POSE ? sstep(0.3, 1, a.k) : a.geste === ARC_ROULE ? sstep(0, 0.5, a.k) : a.geste === ARC_RANGE ? 1 : 0;
/** Part de la toile gonflée autour du corps en boule : elle retombe à ses pieds quand il se redresse. */
export const toile = (a: VueArc): number => a.geste === ARC_BOULE ? 1 - sstep(0.64, 0.84, a.k) : 0;
/** Part de la toile rentrée dans le sac, une fois posé. */
const ramassee = (a: VueArc): number => a.geste === ARC_RANGE ? sstep(0.05, 0.85, a.k) : 0;
/** Hauteur (m) d'où la toile s'abat sur lui, comme une cloche, au début de `ARC_BOULE`. */
export const chuteToile = (a: VueArc): number => a.geste === ARC_BOULE ? 1.9 * Math.max(0, 1 - (a.k / 0.07) ** 2) : 0;

const BLEU = [0.03, 0.12, 0.62], BLANC = [0.9, 0.9, 0.88], ROUGE = [0.75, 0.03, 0.05], NUIT = [0.02, 0.03, 0.08], FIL = [0.72, 0.72, 0.68], JAUNE = [0.95, 0.6, 0.04], GRIS = [0.09, 0.09, 0.1];
// le sac porté a l'orange de celui du présentoir (etoile_sommet.py : ORANGE, VIF), en linéaire
const ORANGE = [1, 0.107, 0.0044], VIF = [1, 0.262, 0.013];
const bandes = [BLEU, BLEU, BLANC, BLANC, BLANC, ROUGE, ROUGE];

// ------------------------------------------------------------------ gabarits (au chargement)
interface Morceau { debut: number; n: number }
class Gabarit {
  pos: number[] = []; col: number[] = []; idx: number[] = [];
  get n(): number { return this.pos.length / 3; }
  s(x: number, y: number, z: number, c: number[], k = 1): number { this.pos.push(x, y, z); this.col.push(c[0] * k, c[1] * k, c[2] * k); return this.n - 1; }
  /** quadrilatère a b c d, dans le sens direct vu du dehors */
  q(a: number, b: number, c: number, d: number): void { this.idx.push(a, b, c, a, c, d); }
  /** nappe de (nu + 1) × (nv + 1) points */
  nappe(nu: number, nv: number, f: (u: number, v: number) => [number, number, number], c: (u: number, v: number) => number[], k: (u: number, v: number) => number = () => 1, envers = false): void {
    const o = this.n; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) this.s(...f(i / nu, j / nv), c(i / nu, j / nv), k(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; if (envers) this.q(a, d, e, b); else this.q(a, b, e, d); }
  }
}
/** Le sac, dans le repère d'accessoires.ts : x = 0 le plan du dos, 0,26 la poitrine ; y = 0 le dessus de l'épaule ; z les côtés. */
function gabaritSac(): Gabarit {
  const g = new Gabarit(), LG = 0.14, H = 0.44, P = 0.12;
  // conteneur bombé, plus épais en haut : une nappe qui en fait le tour, puis ses deux fonds
  const tour = (u: number, v: number): [number, number, number] => { const a = (u - 0.5) * Math.PI, e = Math.min(1, Math.min(v, 1 - v) * 7), r = 0.72 + 0.28 * e, p = P * (0.82 + 0.35 * v) * r; return [0.005 - p * Math.max(0, Math.cos(a)) ** 0.45, -0.47 + H * v, LG * (0.82 + 0.18 * v) * r * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.55]; };
  g.nappe(8, 7, tour, (_, v) => v > 0.62 ? VIF : v > 0.52 ? BLANC : v > 0.12 ? ORANGE : GRIS, (u, v) => 0.62 + 0.38 * v - (Math.abs(u - 0.5) > 0.3 ? 0.14 : 0));
  // le panneau du dos, qu'on voit quand le sac pend à la main
  for (let j = 0; j < 7; j++) g.q(j * 9 + 8, j * 9, j * 9 + 9, j * 9 + 17);
  for (const v of [0, 1]) { const m = g.s(-0.04, -0.47 + H * v, 0, v ? VIF : GRIS, 0.8), o = g.n; for (let i = 0; i <= 8; i++) g.s(...tour(i / 8, v), v ? VIF : GRIS, 0.8); for (let i = 0; i < 8; i++) if (v) g.idx.push(m, o + i + 1, o + i); else g.idx.push(m, o + i, o + i + 1); }
  // bretelles : du haut du sac, sur l'épaule, jusqu'au bas des côtes, puis la sangle sous le bras (tracé d'accessoires.ts) ; la poignée rouge à droite
  const L = [[-0.03, -0.14, 0.07], [0.002, -0.095, 0.088], [0.012, -0.05, 0.1], [0.04, -0.01, 0.105], [0.105, 0.006, 0.105], [0.15, -0.012, 0.105], [0.186, -0.055, 0.105], [0.215, -0.1, 0.106], [0.236, -0.14, 0.106], [0.24, -0.235, 0.098], [0.2, -0.33, 0.156], [0.06, -0.4, 0.172], [-0.02, -0.435, 0.125]];
  for (const s of [1, -1]) {
    const at = (v: number): number[] => L[Math.round(v * (L.length - 1))];
    g.nappe(2, L.length - 1, (u, v) => { const p = at(v), l = v > 0.75 ? 0.014 : 0.026, b = u === 0.5 ? 0.008 : 0, d = hypot(p[0] - 0.13, p[1] + 0.25) || 1; return [p[0] + (p[0] - 0.13) / d * b, p[1] + (p[1] + 0.25) / d * b, s * (p[2] + (u - 0.5) * 2 * l)]; }, () => GRIS, u => u === 0.5 ? 1.7 : 1, s < 0);
  }
  const p0 = g.n, c = [0.24, -0.2, 0.11]; for (const [x, y, z] of [[0, 0.05, -0.02], [0, 0.05, 0.03], [0, -0.05, 0.03], [0, -0.05, -0.02]]) g.s(c[0] + 0.014 + x, c[1] + y, c[2] + z, ROUGE, 1.2); for (const [y, z] of [[0.05, -0.02], [0.05, 0.03], [-0.05, 0.03], [-0.05, -0.02]]) g.s(c[0] - 0.01, c[1] + y, c[2] + z, ROUGE, 0.7);
  g.q(p0, p0 + 1, p0 + 2, p0 + 3); for (let i = 0; i < 4; i++) { const j = (i + 1) & 3; g.q(p0 + i, p0 + 4 + i, p0 + 4 + j, p0 + j); }
  return g;
}
/** Points d'un profil de caisson, du bord d'attaque au bord de fuite : dessus puis dessous ; puis la bouche sombre (deux points). */
const HAUTS = [0, 0.05, 0.16, 0.34, 0.56, 0.8, 1], BASS = [0.04, 0.25, 0.5, 0.75, 1], NP = HAUTS.length + BASS.length, NC = NP + 2;
function gabaritVoile(): Gabarit {
  const g = new Gabarit(), nh = HAUTS.length;
  for (let c = 0; c < VOILE.caissons; c++) {
    const o = g.n, t = bandes[c];
    for (let e = 0; e < 3; e++) { const k = e === 1 ? 1 : 0.8; for (let p = 0; p < nh; p++) g.s(0, 0, 0, t, k); for (let p = 0; p < BASS.length; p++) g.s(0, 0, 0, t, k * 0.82); g.s(0, 0, 0, NUIT); g.s(0, 0, 0, NUIT); }
    for (let e = 0; e < 2; e++) { const a = o + e * NC, b = a + NC;
      for (let p = 0; p < nh - 1; p++) g.q(a + p, b + p, b + p + 1, a + p + 1);
      for (let p = nh; p < NP - 1; p++) g.q(a + p, a + p + 1, b + p + 1, b + p);
      g.q(a + NP, a + NP + 1, b + NP + 1, b + NP); }
  }
  // les deux flancs
  for (const c of [0, VOILE.caissons - 1]) { const o = g.n; for (let p = 0; p < NP; p++) g.s(0, 0, 0, bandes[c], 0.7);
    for (let p = 0; p < 4; p++) { const h = o + 1 + p, h2 = h + 1, l = o + nh + p, l2 = l + 1; if (c) { g.idx.push(h, h2, l, h2, l2, l); } else { g.idx.push(h, l, h2, h2, l, l2); } } }
  // écrite vue du dedans : retournée d'un coup
  for (let t = 0; t < g.idx.length; t += 3) { const b = g.idx[t + 1]; g.idx[t + 1] = g.idx[t + 2]; g.idx[t + 2] = b; }
  return g;
}
/** Suspentes : 8 nervures × 3 rangs, 4 élévateurs, 4 fils de frein, 2 poignées ; prismes à trois faces, sans bouts. */
const RANGS = [0.07, 0.4, 0.74], NERVURES = VOILE.caissons + 1, FILS = NERVURES * RANGS.length + 4 + 4 + 2;
function gabaritFils(): Gabarit {
  const g = new Gabarit();
  for (let f = 0; f < FILS; f++) { const o = g.n, c = f >= FILS - 2 ? JAUNE : f >= NERVURES * 3 && f < NERVURES * 3 + 4 ? GRIS : FIL; for (let e = 0; e < 6; e++) g.s(0, 0, 0, c, e % 3 ? 0.8 : 1); for (let e = 0; e < 3; e++) { const b = (e + 1) % 3; g.q(o + e, o + b, o + 3 + b, o + 3 + e); } }
  return g;
}
const TU = 22, TV = 9;
function gabaritToile(): Gabarit {
  const g = new Gabarit();
  g.nappe(TU, TV, () => [0, 0, 0], u => bandes[Math.floor(u * 13.99) % 7], (u, v) => 0.62 + 0.38 * v + (Math.round(u * TU) & 1 ? -0.16 : 0.06), true); return g;
}
const ECLATS = 7;
function gabaritEclats(): Gabarit { const g = new Gabarit(); for (let e = 0; e < ECLATS; e++) { const o = g.n; for (let p = 0; p < 4; p++) g.s(0, 0, 0, [0.62, 0.55, 0.43], 0.7 + 0.12 * p); g.idx.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 3, o + 1, o + 1, o + 3, o + 2); } return g; }

// ------------------------------------------------------------------ marques des prises (figées)
/** Sommets et triangles d'une marque, de même compte pour toutes les sortes : `montrer` choisit une tranche sans rien réécrire. */
const FISSURE = [[-0.21, 0.07, -0.06, -0.02], [-0.06, -0.02, 0.05, 0.03], [0.05, 0.03, 0.2, -0.06], [-0.05, -0.02, 0.01, -0.15]];
const TOUR = 9, MV = 1 + 2 * TOUR + 16, MT = 3 * TOUR + 16;
/** T1383 : la pierre sous les marques. `pente` : sens du dehors de chaque prise (monde, x, y, hauteur) ; `avance` : ce que la pierre avance à (a, b) de son milieu. */
export interface Relief { pente: ArrayLike<number>; avance: (i: number, a: number, b: number) => number }
/** Une marque dans le repère de la prise : a vers la droite de qui regarde le mur, b vers le haut, c hors du mur. */
function marque(sorte: number, g: number, ecrit: (a: number, b: number, c: number, t: number[], k: number) => void, tri: (a: number, b: number, c: number) => void): void {
  const h = (n: number): number => { const v = Math.sin((g + 1) * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
  const PIERRE = [0.64, 0.56, 0.43], fr = sorte === PRISE_FRIABLE, re = sorte === PRISE_REBORD, craie = fr ? [0.8, 0.72, 0.52] : [0.96, 0.95, 0.91], la = re ? 0.38 : 0.17 + 0.03 * h(1), lb = re ? 0.06 : 0.11, sail = re ? 0.016 : 0.02, inc = re ? 0 : (h(3) - 0.5) * 0.7;
  // un cœur clair à peine bombé, un anneau, un bord irrégulier fondu dans la teinte de la pierre
  ecrit(0, 0, sail, craie, 1);
  for (let r = 0; r < 2; r++) for (let i = 0; i < TOUR; i++) { const t = (i + 0.4 * h(i + 50)) / TOUR * Math.PI * 2, e = (r ? 1.15 : 0.45) * (0.74 + 0.5 * h(i)), x = Math.cos(t) * la * e, y = Math.sin(t) * lb * e; ecrit(x, y + x * inc, r ? 0.003 : sail * 0.8, r ? PIERRE : craie, r ? 1 : 0.97); }
  for (let i = 0; i < TOUR; i++) { const j = (i + 1) % TOUR; tri(0, 1 + i, 1 + j); tri(1 + i, 1 + TOUR + i, 1 + TOUR + j); tri(1 + i, 1 + TOUR + j, 1 + j); }
  // quatre traits : coups de doigts autour de la prise ; sur une prise friable, des fissures sombres qui en partent
  for (let d = 0; d < 4; d++) {
    const o = 1 + 2 * TOUR + d * 4;
    if (fr) {
      // une fissure brisée en trois qui traverse la prise, et une branche
      const [x0, y0, x1, y1] = FISSURE[d], m = g & 1 ? -1 : 1, j = (n: number): number => 0.04 * (h(n) - 0.5), xa = (x0 + j(20 + d)) * m, ya = y0 + j(30 + d), xb = (x1 + j(d === 3 ? 90 : 21 + d)) * m, yb = y1 + j(d === 3 ? 91 : 31 + d);
      const l = hypot(xb - xa, yb - ya), nx = -(yb - ya) / l, ny = (xb - xa) / l, wa = d ? 0.006 : 0.001, wb = d < 2 ? 0.006 : 0.001;
      for (const [x, y, w] of [[xa, ya, -wa], [xa, ya, wa], [xb, yb, wb], [xb, yb, -wb]]) ecrit(x + nx * w, y + ny * w, 0.028, [0.24, 0.18, 0.115], 1);
    } else {
      const t = -0.5 + (d + h(20 + d)) / 4 * 4.4, l0 = 0.45, l1 = 1.15 + 0.55 * h(30 + d), x = Math.cos(t), y = Math.sin(t), w = 0.012 + 0.008 * h(80 + d), n = hypot(x * la, y * lb), nx = -y * lb / n, ny = x * la / n;
      for (const [s, u] of [[-1, 0], [1, 0], [0.6, 1], [-0.6, 1]]) { const e = u ? l1 : l0, X = x * la * e; ecrit(X + nx * w * s, y * lb * e + X * inc + ny * w * s, u ? 0.004 : sail, u ? PIERRE : craie, 1); }
    }
    tri(o, o + 1, o + 2); tri(o, o + 2, o + 3); tri(o, o + 2, o + 1); tri(o, o + 3, o + 2);
  }
}

/** Petite bouffée au point de contact : la fumée des effets du jeu (effects.ts), sans particule nouvelle. force : 0,3 un pas, 1 un atterrissage. */
export function poussiereArc(fx: { puff(x: number, y: number, now: number, z?: number): void }, x: number, y: number, z: number, force: number, nowMs: number): void {
  const n = 1 + Math.round(4 * force); for (let i = 0; i < n; i++) fx.puff(x + Math.cos(i * 2.4) * 0.28 * force, y + Math.sin(i * 2.4) * 0.28 * force, nowMs, z);
}

export interface ObjetsArc {
  /** Marques des prises, une fois (au chargement) : `xyz` monde (x, y, hauteur), `normale` : cap (rad) sortant du mur, `sorte` : PRISE_*. */
  prises(n: number, xyz: ArrayLike<number>, normale: ArrayLike<number>, sorte: ArrayLike<number>, relief?: Relief): void;
  /** Ne dessine que les prises de `debut` à `debut + n − 1` (la face où l'on est) ; n = 0 : aucune. */
  montrer(debut: number, n: number): void;
  /** Une prise friable qui a cédé disparaît (vrai) ou revient (faux). */
  cedee(i: number, partie: boolean): void;
  /** Halo de la prochaine prise ; −1 : aucun. `t` : horloge (s), il respire. */
  viser(i: number, t: number): void;
  /** Éclats de pierre qui tombent de la prise i, à l'instant `t` (s) de `maj`. */
  eclater(i: number, t: number): void;
  /** Équipe la personne `i` (rang dans `people`) à la place `p` (0 le joueur, 1 à 3 les autres), après `people.pose` : `a` la même vue que sa pose
   *  (nulle : elle marche), `sac` : elle porte le parachute ; `sol` : hauteur (m) du sol sous elle, où la toile se pose. */
  equiper(p: number, i: number, a: VueArc | null, sac: boolean, sol: number, t: number): void;
  ranger(p: number): void;
  /** Une fois par image, après les `equiper`. */
  maj(t: number): void;
  /** Tests : bouts des suspentes au corps et à la voile, appels et triangles en cours. */
  mesures(): { epaules: Float32Array; elevateurs(): number[] | null; triangles: number; appels: number; corps: THREE.Mesh; prises: THREE.Mesh; halo: THREE.Mesh };
}

/** Un seul exemplaire, à l'identité : un maillage simple et lisse ferait lier un programme de plus au chargement, le décor n'en a qu'en instances. */
const seul = (g: THREE.BufferGeometry, m: THREE.Material): THREE.InstancedMesh => { const o = new THREE.InstancedMesh(g, m, 1); o.setMatrixAt(0, new THREE.Matrix4()); return o; };
export function creerObjetsArc(scene: THREE.Scene, people: Pick<People, 'os'>): ObjetsArc {
  const mat = aoSol(new THREE.MeshLambertMaterial({ vertexColors: true }), undefined, SANS_BRUIT); mat.name = 't1282';
  // le programme déjà lié du décor lisse en instances, dans sa variante ordinaire : même texte. Jamais inscrit à la trame, qui trouerait le sac et la voile entre l'œil et le joueur
  mat.userData.devant = false; const cle = mat.customProgramCacheKey; mat.customProgramCacheKey = function () { return cle.call(this) + '|devant'; };
  const parts = [gabaritSac(), gabaritVoile(), gabaritFils(), gabaritToile()], ecl = gabaritEclats(), NV = parts.reduce((s, g) => s + g.n, 0), total = NV * PLACES + ecl.n;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), idx: number[] = [], M: Morceau[] = [], I: Morceau[] = [];
  const pose = (g: Gabarit, d: number): void => { col.set(g.col, d * 3); const i0 = idx.length; for (const q of g.idx) idx.push(q + d); I.push({ debut: i0, n: g.idx.length }); M.push({ debut: d, n: g.n }); };
  // les éclats d'abord, puis place par place : la tranche dessinée s'arrête à la dernière place prise
  pose(ecl, 0); for (let p = 0, d = ecl.n; p < PLACES; p++) for (const g of parts) { pose(g, d); d += g.n; }
  const geo = new THREE.BufferGeometry(), A = [pos, nor, col].map(a => new THREE.BufferAttribute(a, 3)); A[0].setUsage(THREE.DynamicDrawUsage); A[1].setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', A[0]); geo.setAttribute('normal', A[1]); geo.setAttribute('color', A[2]); const ind = new Uint16Array(idx); geo.setIndex(new THREE.BufferAttribute(ind, 1));
  const corps = seul(geo, mat); corps.name = 't1282-corps'; corps.frustumCulled = false; corps.matrixAutoUpdate = false; corps.visible = false; scene.add(corps);
  // un morceau est à dessiner, à éteindre (ramené en un point, une fois) ou déjà éteint
  const vif = new Uint8Array(M.length), prise = new Uint8Array(PLACES);
  const eteindre = (m: number): void => { if (!vif[m]) return; vif[m] = 0; pos.fill(0, M[m].debut * 3, (M[m].debut + M[m].n) * 3); };
  const met = (o: number, x: number, y: number, z: number): void => { pos[o * 3] = x; pos[o * 3 + 1] = y; pos[o * 3 + 2] = z; };
  /** Normales d'un morceau par ses triangles (surfaces refermées, sommets partagés dans un caisson seulement). */
  const normales = (m: number): void => {
    const d = M[m].debut * 3, f = d + M[m].n * 3; nor.fill(0, d, f); const { debut, n } = I[m];
    for (let t = debut; t < debut + n; t += 3) {
      const a = ind[t] * 3, b = ind[t + 1] * 3, c = ind[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; nor[a] += x; nor[a + 1] += y; nor[a + 2] += z; nor[b] += x; nor[b + 1] += y; nor[b + 2] += z; nor[c] += x; nor[c + 1] += y; nor[c + 2] += z;
    }
    for (let o = d; o < f; o += 3) { const l = Math.sqrt(nor[o] * nor[o] + nor[o + 1] * nor[o + 1] + nor[o + 2] * nor[o + 2]) || 1; nor[o] /= l; nor[o + 1] /= l; nor[o + 2] /= l; }
  };

  // ---------------------------------------------------------------- corps
  const m3 = new THREE.Matrix4(), mh = new THREE.Matrix4(), rs = new THREE.Vector3(), ru = new THREE.Vector3(), rh = new THREE.Vector3(), ra = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), av = new THREE.Vector3(), dr = new THREE.Vector3(), ha = new THREE.Vector3(), base = new THREE.Vector3(), centre = new THREE.Vector3();
  const mains = [new THREE.Vector3(), new THREE.Vector3()], bouts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], bosses = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], bossesL = new Float32Array(5), epaules = new Float32Array(PLACES * 12);
  const OS_BOSSES = [B.head, B.foot_r, B.foot_l, B.lowerarm_r, B.lowerarm_l];
  const sac = (m: number, i: number, a: VueArc | null): void => {
    const g = parts[0], d = M[m].debut; vif[m] = 1;
    const z = Math.abs(ru.z), ex = 0.52 + 2.8 * z, ez = z / 0.21, x0 = rs.x - 0.12, y0 = ru.y + 0.47 * z, k = a && a.geste === ARC_SAC ? a.k : 1, au = sstep(0.38, 0.56, k);
    // tant qu'il n'est pas passé sur l'épaule, il pend à la main droite, puis il la quitte pour le dos
    if (au < 1) { people.os(i, B.hand_r, mh, rh); v.copy(rh).applyMatrix4(mh); }
    for (let q = 0; q < g.n; q++) {
      w.set(x0 + g.pos[q * 3] * ex, y0 + g.pos[q * 3 + 1], g.pos[q * 3 + 2] * ez).applyMatrix4(m3);
      if (au < 1) { ha.set(v.x + g.pos[q * 3 + 2] * dr.x + g.pos[q * 3] * av.x * 0.7, v.y - 0.06 + g.pos[q * 3 + 1], v.z + g.pos[q * 3 + 2] * dr.z + g.pos[q * 3] * av.z * 0.7); w.lerp(ha, 1 - au); }
      // rangé, il se referme sur lui-même et n'est plus là ; après la boule, il reparaît d'abord
      if (a && a.geste === ARC_RANGE) w.lerp(paquet, 1 - (1 - sstep(0.8, 1, a.k)) * (a.arrive === 2 ? sstep(0, 0.25, a.k) : 1));
      met(d + q, w.x, w.y, w.z);
    }
    normales(m);
  };
  // ce qui place un point de la voile : gonflage, affalement, roulis, sol, horloge
  let sG = 1, sS = 1, sR = 1, sC = 1, sA = 0, cR = 1, siR = 0, cP = 1, siP = 0, solY = 0, vire = 0, tt = 0, froisse = 0, rm = 0;
  /** où se range la toile : le sac, dans le dos */
  const paquet = new THREE.Vector3(), vt = new THREE.Vector3();
  /** Point de la voile : u de −1 à 1 (gauche, droite), c de 0 à 1 le long de la corde, h : part de l'épaisseur (0 dessous, 1 dessus), b : bombé du caisson. */
  const point = (o: THREE.Vector3, u: number, c: number, h: number, b: number): THREE.Vector3 => {
    const th = u * VOILE.angle * sS, prof = 2.6 * Math.sqrt(c) * (1 - c) * (1 - 0.25 * c), tire = Math.max(0, vire * u) * c * c * 0.42, bat = Math.sin(tt * 13 + u * 6) * 0.022 * c * c * sG;
    const bord = 1 - 0.32 * u * u * u * u, r = VOILE.long * sR * (1 + 0.008 * Math.sin(tt * 2.1)) + h * VOILE.epais * prof * sG * bord + b * (h > 0 ? 0.075 : -0.04) * sG * Math.sqrt(Math.max(0, 1 - c * 0.85)) - tire - bat + froisse * 0.16 * Math.sin(u * 11 + c * 9 + tt * 16);
    let x = (0.36 - c) * VOILE.corde * sC * bord + froisse * 0.1 * Math.sin(u * 17 + tt * 11), y = r * Math.cos(th), z = r * Math.sin(th);
    // roulis du virage, puis bascule en arrière quand elle s'affale, autour des épaules
    const y1 = y * cR - z * siR; z = z * cR + y * siR; const x2 = x * cP - y1 * siP; y = x * siP + y1 * cP; x = x2;
    o.set(base.x + av.x * x + dr.x * z, base.y + y, base.z + av.z * x + dr.z * z);
    if (sA > 0) { const pli = solY + 0.05 + h * (0.05 + 0.1 * Math.abs(Math.sin(u * 9 + c * 5))) + 0.05 * Math.abs(Math.sin(u * 23 - c * 12)); if (o.y < pli) o.y = pli; else o.y += (pli - o.y) * sA * sA * sA; }
    if (rm > 0) o.lerp(paquet, rm);
    return o;
  };
  const fil = (o: number, a: THREE.Vector3, b: THREE.Vector3, r: number): void => {
    // trois arêtes autour de l'axe ; `ha` et `ra` servent de base
    ha.copy(b).sub(a); if (Math.abs(ha.y) > Math.abs(ha.x) + Math.abs(ha.z)) ra.set(1, 0, 0); else ra.set(0, 1, 0); ra.cross(ha).normalize().multiplyScalar(r); ha.cross(ra).normalize().multiplyScalar(r);
    for (let e = 0; e < 3; e++) { const x = COS3[e], y = SIN3[e], dx = ra.x * x + ha.x * y, dy = ra.y * x + ha.y * y, dz = ra.z * x + ha.z * y; met(o + e, a.x + dx, a.y + dy, a.z + dz); met(o + 3 + e, b.x + dx, b.y + dy, b.z + dz); }
  };
  const COS3 = [1, -0.5, -0.5], SIN3 = [0, 0.8660254, -0.8660254];
  const voile = (m: number, p: number, a: VueArc): void => {
    const g = gonflee(a), d = M[m].debut, nh = HAUTS.length; vif[m] = 1; tt = a.t; vire = a.geste === ARC_VOILE ? Math.max(-1, Math.min(1, a.vire)) : 0; sA = affalee(a);
    // le paquet part vers le haut au bout de ses fils, s'étale, puis prend l'air
    sR = 0.12 + 0.88 * sstep(0, 0.45, g); sS = (0.07 + 0.93 * sstep(0.28, 1, g)) * (1 - 0.3 * sA); sC = 0.22 + 0.78 * sstep(0.2, 0.75, g); sG = sstep(0.4, 1, g) * (1 - 0.85 * sA); froisse = sstep(0, 0.2, g) * (1 - sstep(0.55, 1, g)) + 0.5 * sA * (1 - sA);
    // T1293 : posée, ses suspentes mollissent avant qu'elle bascule ; le tas reste à ses pieds, loin de l'œil qui le suit
    const mou = sstep(0, 0.6, sA); sR *= 1 - 0.65 * mou; sC *= 1 - 0.5 * mou;
    const ro = 0.36 * vire + 0.02 * Math.sin(tt * 1.7), ta = -0.05 + 1.5 * sA; cR = Math.cos(ro); siR = Math.sin(ro); cP = Math.cos(ta); siP = Math.sin(ta);
    for (let c = 0; c < VOILE.caissons; c++) for (let e = 0; e < 3; e++) {
      const o = d + (c * 3 + e) * NC, u = (c + e / 2) / VOILE.caissons * 2 - 1, b = e === 1 ? 1 : 0;
      for (let q = 0; q < nh; q++) { point(v, u, HAUTS[q], 1, b); met(o + q, v.x, v.y, v.z); }
      for (let q = 0; q < BASS.length; q++) { point(v, u, BASS[q], 0, b); met(o + nh + q, v.x, v.y, v.z); }
      for (let q = 0; q < 2; q++) { const s = (o + (q ? nh : 0)) * 3; met(o + NP + q, pos[s] - av.x * 0.015, pos[s + 1], pos[s + 2] - av.z * 0.015); }
    }
    for (let c = 0; c < 2; c++) { const s = d + (c ? (VOILE.caissons - 1) * 3 + 2 : 0) * NC, o = d + VOILE.caissons * 3 * NC + c * NP; pos.copyWithin(o * 3, s * 3, (s + NP) * 3); }
    normales(m);
    // toile translucide : le dessous reçoit la lumière du dessus, un peu éteinte par sa teinte de sommet
    for (let c = 0; c < VOILE.caissons * 3; c++) for (let q = nh; q < NP; q++) { const o = (d + c * NC + q) * 3; nor[o] = -nor[o]; nor[o + 1] = -nor[o + 1]; nor[o + 2] = -nor[o + 2]; }
    // élévateurs : deux par épaule, un peu écartés ; ils suivent la direction de la voile
    point(w, 0, 0.36, 0, 0).sub(base).normalize(); const D = M[m + 1].debut; vif[m + 1] = 1;
    for (let e = 0; e < 4; e++) { const f = e & 1 ? -1 : 1, s = e < 2 ? 0 : 1, q = p * 12 + e * 3; ha.set(epaules[q], epaules[q + 1], epaules[q + 2]); bouts[e].copy(ha).addScaledVector(w, 0.34).addScaledVector(av, 0.05 * f).addScaledVector(dr, s ? -0.05 : 0.05); rs.copy(ha); fil(D + (NERVURES * 3 + e) * 6, rs, bouts[e], 0.014); }
    let o = D; for (let n = 0; n < NERVURES; n++) for (let r = 0; r < 3; r++, o += 6) { const u = n / VOILE.caissons * 2 - 1; point(v, u, RANGS[r], 0, 0); fil(o, bouts[(u > 0 ? 0 : 2) + (r ? 1 : 0)], v, 0.006); }
    o += 24; for (let s = 0; s < 2; s++) { const sg = s ? -1 : 1; rs.copy(mains[s]).addScaledVector(w, 0.09); for (let j = 0; j < 2; j++, o += 6) { point(v, sg * (j ? 0.92 : 0.55), 1, 0, 0); fil(o, rs, v, 0.006); } fil(D + (FILS - 2 + s) * 6, rs, mains[s], 0.02); }
    // rangement : élévateurs, suspentes et poignées rentrent dans le sac, sans longueur quand ils s'éteignent
    if (rm > 0) { const e = sstep(0.4, 0.82, a.k); for (let q = D; q < D + FILS * 6; q++) { const j = q * 3; met(q, pos[j] + (paquet.x - pos[j]) * e, pos[j + 1] + (paquet.y - pos[j + 1]) * e, pos[j + 2] + (paquet.z - pos[j + 2]) * e); } }
    normales(m + 1);
  };
  /** Le tas de toile : une coque plissée autour du corps, poussée par la tête, les pieds et les coudes ; elle retombe à plat quand `k` baisse. */
  const tas = (m: number, i: number, k: number, haut: number, sol: number, t: number): void => {
    const d = M[m].debut; vif[m] = 1; people.os(i, B.pelvis, mh, rh); centre.copy(rh).applyMatrix4(mh); people.os(i, B.spine_02, mh, rh); centre.add(v.copy(rh).applyMatrix4(mh)).multiplyScalar(0.5); centre.y = sol;
    for (let b = 0; b < 5; b++) { people.os(i, OS_BOSSES[b], mh, rh); bosses[b].copy(rh).applyMatrix4(mh).sub(centre); if (!b) bosses[b].y += 0.1; bossesL[b] = bosses[b].length() || 1; bosses[b].multiplyScalar(1 / bossesL[b]); }
    const plat = 1 - k;
    for (let j = 0, o = d; j <= TV; j++) for (let e = 0; e <= TU; e++, o++) {
      const s = e === TU ? 0 : e, an = s / TU * Math.PI * 2, el = j / TV * Math.PI / 2, ce = Math.cos(el), x = Math.cos(an) * ce, y = Math.sin(el), z = Math.sin(an) * ce, pli = (s & 1 ? 0.05 : -0.03) * ce + 0.03 * Math.sin(an * 5 + j * 1.3);
      let r = 0.52 + 0.14 * ce; for (let b = 0; b < 5; b++) { const c = x * bosses[b].x + y * bosses[b].y + z * bosses[b].z; if (c > 0.2) { const c2 = c * c, l = bossesL[b] + 0.17 - r; if (l > 0) r += l * c2 * c2 * c2; } }
      r += pli + 0.02 * Math.sin(t * 9 + an * 3 + j) * k; const rx = r * (1 + 0.55 * plat), h = r * y * (1 - 0.94 * plat * plat * (3 - 2 * plat));
      vt.set(centre.x + x * rx, sol + 0.02 + haut + Math.max(0, h) + (j === 0 ? 0 : 0.025 * (s & 1)), centre.z + z * rx); if (rm > 0) vt.lerp(paquet, rm);
      met(o, vt.x, vt.y, vt.z);
    }
    normales(m);
  };

  // ---------------------------------------------------------------- éclats d'une prise friable
  const ec = new Float32Array(3); let ecT = -9; const G = [0, 1, 0, 0.9, -0.5, 0.2, -0.8, -0.4, 0.4, 0.1, -0.3, -0.9];
  const eclats = (t: number): void => {
    const u = t - ecT; if (!(u >= 0 && u < 1.6)) { eteindre(0); return; } vif[0] = 1;
    for (let e = 0; e < ECLATS; e++) { const a = e * 2.399, vx = Math.cos(a) * 0.7, vz = Math.sin(a) * 0.7, y = ec[1] + (0.5 + 0.2 * (e % 3)) * u - 4.9 * u * u, r = 0.022 * (1 + 0.35 * (e % 4)) * (1 - sstep(1.2, 1.6, u)), c = Math.cos(u * 9 + e), s = Math.sin(u * 9 + e); for (let q = 0; q < 4; q++) { const X = G[q * 3], Y = G[q * 3 + 1], Z = G[q * 3 + 2]; met(M[0].debut + e * 4 + q, ec[0] + vx * u + r * (X * c - Y * s), y + r * (X * s + Y * c), ec[2] + vz * u + r * Z); } }
    normales(0);
  };

  // ---------------------------------------------------------------- prises et halo
  const pente0 = (a: Float32Array): Float32Array => { const o = new Float32Array(a.length * 3); a.forEach((t, i) => { o[i * 3] = Math.cos(t); o[i * 3 + 1] = Math.sin(t); }); return o; };
  let pente: Float32Array = new Float32Array(0), pg = new THREE.BufferGeometry(), np = 0, xyz0 = new Float32Array(0), nrm = new Float32Array(0), pos0 = new Float32Array(0), vise = -1;
  // T1284 : les marques se lisent aussi sur la face à l'ombre (jouée, la craie y devenait grise sur gris) : un peu de lumière propre, même programme
  const pmat = aoSol(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x4a4842 }), undefined, SANS_BRUIT); pmat.name = 't1284-prises';
  const pmesh = seul(pg, pmat); pmesh.name = 't1282-prises'; pmesh.visible = false; pmesh.matrixAutoUpdate = false; pmesh.frustumCulled = false; scene.add(pmesh);
  // mêmes attributs et réglages que la lueur des cabines (couleur à quatre canaux, normales gardées) : même programme ; mélange ordinaire, l'ajout ne se verrait pas sur la pierre au soleil
  const hn = 20, hp: number[] = [], hc: number[] = [], hno: number[] = [], hi: number[] = [];
  [[0, 0], [0.62, 0.05], [0.8, 0.85], [1, 0]].forEach(([r, al], a) => { for (let e = 0; e < hn; e++) { const t = e / hn * Math.PI * 2; hp.push(Math.cos(t) * r * 0.27, Math.sin(t) * r * 0.21, 0); hno.push(0, 0, 1); hc.push(1, 0.55, 0.06, al); const n = (e + 1) % hn, o = a * hn; if (a) hi.push(o - hn + e, o + e, o + n, o - hn + e, o + n, o - hn + n); } });
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setAttribute('normal', new THREE.Float32BufferAttribute(hno, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(hc, 4)); hg.setIndex(hi);
  const hmat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false }), halo = new THREE.Mesh(hg, hmat); halo.name = 't1282-halo'; halo.visible = false; halo.matrixAutoUpdate = false; halo.frustumCulled = false; halo.renderOrder = 2; scene.add(halo);

  // la tranche à renvoyer : toujours le même objet, que le rendu n'efface pas après l'envoi (addUpdateRange en créerait un par image)
  const tranches = [{ start: 0, count: 0 }, { start: 0, count: 0 }]; for (let q = 0; q < 2; q++) { A[q].updateRanges = [tranches[q]]; A[q].clearUpdateRanges = () => {}; }
  let sale = false;
  return {
    prises(n, xyz, normale, sorte, relief) {
      pg.dispose(); np = n; xyz0 = Float32Array.from(xyz); nrm = Float32Array.from(normale); pente = relief ? Float32Array.from(relief.pente) : pente0(nrm); const P3 = new Float32Array(n * MV * 3), C3 = new Float32Array(n * MV * 3), N3 = new Float32Array(n * MV * 3), ix = new Uint32Array(n * MT * 3);
      for (let i = 0; i < n; i++) {
        const nx = Math.cos(nrm[i]), ny = Math.sin(nrm[i]); let o = i * MV * 3, q = i * MT * 3;
        // à droite de qui regarde le mur : la normale tournée d'un quart de tour dans le sens direct
        marque(sorte[i], i, (a, b, c, t, k) => { const e = c + 0.004 + (relief ? relief.avance(i, a, b) : 0); P3[o] = xyz0[i * 3] - ny * a + nx * e; P3[o + 1] = xyz0[i * 3 + 2] + b; P3[o + 2] = -(xyz0[i * 3 + 1] + nx * a + ny * e); C3[o] = t[0] * k; C3[o + 1] = t[1] * k; C3[o + 2] = t[2] * k; N3[o] = nx; N3[o + 2] = -ny; o += 3; }, (a, b, c) => { ix[q++] = i * MV + a; ix[q++] = i * MV + b; ix[q++] = i * MV + c; });
      }
      pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P3, 3)); pg.setAttribute('normal', new THREE.BufferAttribute(N3, 3)); pg.setAttribute('color', new THREE.BufferAttribute(C3, 3)); pg.setIndex(new THREE.BufferAttribute(ix, 1)); pos0 = P3.slice(); pmesh.geometry = pg; pmesh.visible = false;
    },
    montrer(debut, n) { pmesh.visible = n > 0; if (n > 0) pg.setDrawRange(debut * MT * 3, n * MT * 3); },
    cedee(i, partie) {
      if (i < 0 || i >= np) return; const at = pg.attributes.position as THREE.BufferAttribute, a = at.array as Float32Array, d = i * MV * 3; if (partie) a.fill(0, d, d + MV * 3); else a.set(pos0.subarray(d, d + MV * 3), d);
      at.clearUpdateRanges(); at.addUpdateRange(d, MV * 3); at.needsUpdate = true;
    },
    viser(i, t) {
      halo.visible = i >= 0 && i < np; if (!halo.visible) { vise = -1; return; }
      hmat.opacity = 0.72 + 0.2 * Math.sin(t * 5); if (i === vise) return; vise = i;
      // à plat sur la pierre, T1383 : tourné comme elle
      w.set(pente[i * 3], pente[i * 3 + 2], -pente[i * 3 + 1]); dr.set(w.z, 0, -w.x).normalize(); av.copy(w).cross(dr);
      halo.matrix.makeBasis(dr, av, w).setPosition(xyz0[i * 3] + w.x * 0.045, xyz0[i * 3 + 2] - 0.02 + w.y * 0.045, -xyz0[i * 3 + 1] + w.z * 0.045); halo.matrixWorldNeedsUpdate = true;
    },
    eclater(i, t) { if (i < 0 || i >= np) return; ec[0] = xyz0[i * 3] + Math.cos(nrm[i]) * 0.06; ec[1] = xyz0[i * 3 + 2]; ec[2] = -xyz0[i * 3 + 1] - Math.sin(nrm[i]) * 0.06; ecT = t; },
    equiper(p, i, a, porte, sol, t) {
      const m = 1 + p * 4, ge = a ? a.geste : -1; prise[p] = 1; sale = true;
      if (!people.os(i, B.upperarm_r, mh, ru) || !people.os(i, B.spine_03, m3, rs)) { for (let q = 0; q < 4; q++) eteindre(m + q); return; }
      // repère du corps à plat : l'avant et la droite des épaules (le lacet du buste compris)
      v.copy(ru).applyMatrix4(m3); w.set(ru.x, ru.y, -ru.z).applyMatrix4(m3); dr.copy(v).sub(w); dr.y = 0; dr.normalize(); if (!(dr.lengthSq() > 0.5)) dr.set(0, 0, 1); av.set(dr.z, 0, -dr.x); base.copy(v).add(w).multiplyScalar(0.5);
      const z = Math.abs(ru.z), x0 = rs.x - 0.12, ex = 0.52 + 2.8 * z; for (let e = 0; e < 4; e++) { const q = p * 12 + e * 3; v.set(x0 + (e & 1 ? 0.02 : 0.12) * ex, ru.y + 0.47 * z - (e & 1 ? 0.03 : -0.005), (e < 2 ? 1 : -1) * z * 0.5).applyMatrix4(m3); epaules[q] = v.x; epaules[q + 1] = v.y; epaules[q + 2] = v.z; }
      rm = a ? ramassee(a) : 0; if (rm > 0 || ge === ARC_RANGE) paquet.set(x0, ru.y + 0.47 * z, 0).applyMatrix4(m3);
      if (porte && (ge !== ARC_SAC || a!.k > 0.04) && ge !== ARC_BOULE) sac(m, i, a); else eteindre(m);
      if (gonflee(a ?? RIEN) > 0) {
        for (let s = 0; s < 2; s++) { people.os(i, s ? B.lowerarm_l : B.lowerarm_r, mh, ra); people.os(i, s ? B.hand_l : B.hand_r, mh, rh); v.copy(rh).sub(ra).normalize().multiplyScalar(DOIGTS).add(rh); mains[s].copy(v).applyMatrix4(mh); }
        // le corps bascule pendant l'ouverture : la voile garde le cap, pas le lacet des épaules
        solY = sol; voile(m + 1, p, a!); if ((ge === ARC_ROULE && a!.k > 0.12) || (ge === ARC_RANGE && (a!.arrive === 1 || a!.k > 0.85))) eteindre(m + 2);
      } else { eteindre(m + 1); eteindre(m + 2); }
      const k = a ? toile(a) : 0; if (ge === ARC_BOULE || (ge === ARC_RANGE && a!.arrive === 2)) tas(m + 3, i, k, chuteToile(a!), sol, t); else eteindre(m + 3);
    },
    ranger(p) { if (!prise[p]) return; prise[p] = 0; sale = true; for (let q = 0; q < 4; q++) eteindre(1 + p * 4 + q); },
    maj(t) {
      const avant = vif[0]; eclats(t); if (vif[0] || avant) sale = true; if (!sale) return; sale = false;
      let fin = -1; for (let q = 0; q < vif.length; q++) if (vif[q]) fin = q; corps.visible = fin >= 0; if (fin < 0) return;
      const nv = (M[fin].debut + M[fin].n) * 3; geo.setDrawRange(0, I[fin].debut + I[fin].n); for (let q = 0; q < 2; q++) { tranches[q].count = nv; A[q].needsUpdate = true; }
    },
    mesures: () => ({ epaules, elevateurs: (): number[] | null => vif[3] ? [0, 1, 2, 3].map(e => { const o = (M[3].debut + (NERVURES * 3 + e) * 6) * 3, d = [0, 1, 2].map(c => (pos[o + c] + pos[o + 3 + c] + pos[o + 6 + c] - pos[o + 9 + c] - pos[o + 12 + c] - pos[o + 15 + c]) / 3); return hypot(hypot(d[0], d[1]), d[2]); }) : null, triangles: (corps.visible ? geo.drawRange.count / 3 : 0) + (pmesh.visible ? pg.drawRange.count / 3 : 0) + (halo.visible ? hi.length / 3 : 0), appels: +corps.visible + +pmesh.visible + +halo.visible, corps, prises: pmesh, halo }),
  };
}
const RIEN = { geste: -1 } as VueArc;
