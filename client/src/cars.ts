// Voitures : trois modèles originaux générés par code (aucun fichier externe), partagés par les voitures des joueurs et la circulation.
//  - modèle 0 : SUV compact électrique (classe et proportions d'un crossover électrique de 4,7 m), sans calandre, toit vitré ;
//  - modèle 1 : citadine française des années 2000 (classe et proportions d'une 5 portes de 4 m), toit peint, grands phares étirés.
//  - modèle 2 : monoplace de course (cars-f1.ts), un seul exemplaire ;
//  - modèle 3 : moto de course (cars-moto.ts), un seul exemplaire, deux roues, penchée tout entière, pilote montré quand on la conduit.
// Aucun logo, aucun nom, aucune reprise exacte d'une carrosserie réelle.
// Construction : la caisse est un « loft » de sections super-elliptiques le long de l'axe avant-arrière (passages de roue découpés
// dans le bas des sections), le pavillon un second loft posé sur la ceinture de caisse ; vitres, montants et toit sont choisis par
// bande de ce second loft. Phares, joints de portes, poignées… sont des décalques projetés analytiquement sur la caisse.
// Rendu : toutes les voitures sont instanciées. Par modèle : peinture (couleur par instance), vitres (transparentes), garnitures
// et habitacle, feux (le rouge s'allume au freinage), roues (braquage et rotation par instance) ; plus un modèle lointain d'un seul
// tenant, une ombre portée et les halos des feux. 14 draw calls pour les 18 voitures (41 avant).
import * as THREE from 'three';
import { CAISSE_MARGE, ombrePortee, TACHE, taches } from './contact';
import { OMBRE_CENTRE, OMBRE_DEMI, SH } from './soleil';
import { porteur } from './porteurs';
import { deuxFaces, soudee } from './decor/fusion';
import { OMBRE_U } from './decor/sol-texture';
import { buildF1 } from './cars-f1';
import { buildBequille, buildMoto, buildPilote } from './cars-moto';
import { BRAQUE_LISSE, BRAQUE_NORMALE, BRAQUE_SOMMET, BRAQUE_TETE, braquageVu, chiffrer, FOURCHE, placeRoue } from './braquage';
import { C_ALU, C_CHROME, detailsHD, feuxProches, barresLoin, garnituresCommunes, wheelHD } from './cars-hd';
import { debutPhares, DEUX, niveauPhare, PHARES, phareVoiture, poserPhares, UN } from './decor/phares';
import { ECLAIRS, ECLAIRS_GLSL, ECLAIRS_U, eclairTeinte } from './decor/eclairs';
import { peindreSol } from './decor/sol-nuit';
import { SOLEIL_VERNIS, teinteProfonde, VERNIS_PARS, VERNIS_U, vernisPixel } from './cars-vernis';
import { coque, enCoque, maillageLoin } from './cars-coque';
import { conducteur, CONDUCTEUR_TABLES, conducteurGLSL, PIECE_CONDUCTEUR, type Poste } from './cars-conducteur';

import { aPlat, AR_G, AV_G, faussee, retro, tole, vitre } from '@shared/dommages';
import { groundSmooth, WORLD } from '@shared/world';
import type { Secousse } from '@shared/explosion';

export type V3 = [number, number, number];
export type Keys = [number, number][];

// Interpolation monotone (Fritsch–Carlson) : courbes de profil sans dépassement entre les points clés.
export function curve(keys: Keys): (x: number) => number {
  const k = [...keys].sort((a, b) => a[0] - b[0]), n = k.length, d: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  return x => {
    if (x <= k[0][0]) return k[0][1]; if (x >= k[n - 1][0]) return k[n - 1][1];
    let i = 0; while (x > k[i + 1][0]) i++;
    const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * k[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * k[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

// ---------- Description des deux modèles ----------

export interface Spec {
  xF: number; xR: number;                       // bouts de caisse (avant = +x)
  axF: number; axR: number; wr: number; tw: number; wz: number;   // essieux, rayon et largeur de roue, demi-voie
  top: Keys; bot: Keys; hw: Keys; mid: number; nUp: number; nLo: number; tumble: number;
  gF: number; gR: number; roof: Keys; roofW: number; roofH: number;   // pavillon : pied de pare-brise, base de lunette, ligne de toit, demi-largeur et hauteur de toit
  aTop: number; rTop: number;                   // x où le pare-brise rejoint le toit, x où la lunette commence
  sail: number;                                 // avant de la vitre de porte (triangle de rétroviseur devant)
  pillars: [number, number][];                  // montants noirs entre vitres latérales
  rearPaint: number;                            // au-delà (vers l'arrière), le côté du pavillon est peint (montant C/D)
  glassRoof: boolean; paintA: boolean;
  seats: number; interior: number;              // couleurs de sièges et d'habitacle
  clad: number; flare: number;                  // hauteur du bas de caisse sombre, largeur des élargisseurs d'ailes noirs (0 : aucun)
}

const SUV: Spec = {
  xF: 2.32, xR: -2.31, axF: 1.42, axR: -1.47, wr: 0.365, tw: 0.25, wz: 0.77,
  top: [[2.32, 0.86], [2.3, 0.93], [2.24, 0.98], [2.1, 1.02], [1.8, 1.06], [1.5, 1.09], [1.18, 1.11], [1.06, 1.24], [0.3, 1.27], [-1.0, 1.29], [-1.7, 1.3], [-2.0, 1.29], [-2.18, 1.25], [-2.27, 1.18], [-2.31, 1.08]],
  bot: [[2.32, 0.4], [2.27, 0.33], [2.12, 0.3], [1.85, 0.29], [-1.85, 0.29], [-2.1, 0.32], [-2.26, 0.38], [-2.31, 0.46]],
  hw: [[2.32, 0.68], [2.305, 0.79], [2.26, 0.87], [2.15, 0.915], [1.9, 0.943], [1.4, 0.953], [0, 0.958], [-1.4, 0.955], [-1.9, 0.94], [-2.15, 0.905], [-2.27, 0.85], [-2.31, 0.76]],
  mid: 0.42, nUp: 5, nLo: 4, tumble: 0.07,
  gF: 1.18, gR: -2.05, roof: [[1.18, 0.0], [0.94, 0.17], [0.64, 0.33], [0.33, 0.425], [0.05, 0.45], [-0.5, 0.45], [-1.0, 0.42], [-1.4, 0.35], [-1.75, 0.22], [-1.98, 0.07], [-2.05, 0.0]],
  roofW: 0.64, roofH: 0.45, aTop: 0.16, rTop: -1.18, sail: 0.93,
  pillars: [[0.0, -0.09], [-1.0, -1.06]], rearPaint: -1.45,
  glassRoof: true, paintA: false, seats: 0x8f8676, interior: 0x232427, clad: 0.13, flare: 0.07,
};

const CITADINE: Spec = {
  xF: 1.99, xR: -1.99, axF: 1.21, axR: -1.37, wr: 0.3, tw: 0.19, wz: 0.7,
  top: [[1.99, 0.62], [1.975, 0.7], [1.92, 0.77], [1.78, 0.83], [1.5, 0.88], [1.2, 0.93], [1.0, 0.958], [0.92, 0.968], [0.8, 1.1], [0.2, 1.12], [-1.0, 1.13], [-1.5, 1.12], [-1.8, 1.07], [-1.9, 1.02], [-1.96, 0.95], [-1.99, 0.85]],
  bot: [[1.99, 0.36], [1.93, 0.27], [1.75, 0.22], [1.5, 0.21], [-1.6, 0.22], [-1.86, 0.27], [-1.99, 0.38]],
  hw: [[1.99, 0.5], [1.975, 0.64], [1.93, 0.74], [1.82, 0.8], [1.55, 0.84], [1.0, 0.855], [-1.2, 0.86], [-1.65, 0.85], [-1.88, 0.82], [-1.96, 0.77], [-1.99, 0.7]],
  mid: 0.45, nUp: 5, nLo: 3.6, tumble: 0.08,
  gF: 0.92, gR: -1.8, roof: [[0.92, 0.0], [0.65, 0.17], [0.35, 0.33], [0.05, 0.42], [-0.4, 0.44], [-1.0, 0.42], [-1.38, 0.355], [-1.58, 0.22], [-1.74, 0.08], [-1.8, 0.0]],
  roofW: 0.58, roofH: 0.44, aTop: 0.02, rTop: -1.38, sail: 0.7,
  pillars: [[-0.17, -0.26], [-0.92, -0.99]], rearPaint: -1.22,
  glassRoof: false, paintA: true, seats: 0x4b4e55, interior: 0x2e3034, clad: 0.06, flare: 0,
};
export const CAR_MODELS = [SUV, CITADINE];

// ---------- Surface analytique de la caisse ----------

export interface Sec { bot: number; top: number; hw: number; yc: number; arch: number }   // arch : bas découpé par le passage de roue (0 hors des roues)
export interface Body { s: Spec; sec(x: number): Sec; lat(x: number, y: number, cut?: boolean): number; inside(p: V3): boolean; F(p: V3): number; Fn(p: V3): number }   // Fn : sans les passages de roue, pour les normales
export function makeBody(s: Spec): Body {
  const top = curve(s.top), bot0 = curve(s.bot), hw = curve(s.hw), ra = s.wr + 0.075;
  const sec = (x: number): Sec => {
    const b = bot0(x), t = top(x); let a = 0;
    for (const ax of [s.axF, s.axR]) { const d = x - ax; if (Math.abs(d) < ra) a = Math.max(a, s.wr + 0.02 + Math.sqrt(ra * ra - d * d)); }
    return { bot: b, top: t, hw: hw(x), yc: b + (t - b) * s.mid, arch: Math.min(a, t - 0.06) };
  };
  // demi-largeur de la caisse à la hauteur y (négatif hors de la section ou sous le passage de roue)
  const lat = (x: number, y: number, cut = true) => {
    const c = sec(x); if (y < c.bot) return -(c.bot - y); if (y > c.top) return -(y - c.top); if (cut && y < c.arch) return -(c.arch - y);
    const up = y >= c.yc, f = up ? (y - c.yc) / (c.top - c.yc) : (c.yc - y) / (c.yc - c.bot), n = up ? s.nUp : s.nLo;
    return c.hw * Math.pow(Math.max(0, 1 - Math.pow(f, n)), 1 / n) * (up ? 1 - s.tumble * Math.pow(f, 1.5) : 1);
  };
  const F = (p: V3) => Math.max(Math.abs(p[2]) - lat(p[0], p[1]), p[0] - s.xF, s.xR - p[0]);
  const Fn = (p: V3) => Math.max(Math.abs(p[2]) - lat(p[0], p[1], false), p[0] - s.xF, s.xR - p[0]);
  return { s, sec, lat, F, Fn, inside: p => F(p) <= 0 };
}
export function gradN(F: (p: V3) => number, p: V3): V3 {
  const e = 0.004, g: V3 = [0, 0, 0];
  for (let k = 0; k < 3; k++) { const a: V3 = [...p], b: V3 = [...p]; a[k] += e; b[k] -= e; g[k] = F(a) - F(b); }
  const l = Math.hypot(...g) || 1; return [g[0] / l, g[1] / l, g[2] / l];
}

// ---------- Tampons de géométrie ----------

export class Buf {
  p: number[] = []; n: number[] = []; c: number[] = [];
  // T47 — matière par sommet (rugosité, métal, « tourne avec la roue »), en octets ; émise seulement par build(true)
  m: number[] = []; cur: V3 = [158, 26, 255];
  // éléments qui peuvent casser (shared/dommages.ts), par sommet : [élément, m jusqu'au bord de la vitre] ; élément : 0 caisse,
  // 1 rétroviseur, 2 pare-brise, 3 vitres latérales, 4 lunette ; T126 : 5 roue avant et 6 roue arrière cuites dans les niveaux
  // d'un seul tenant (`PIECE_ROUE`), qu'une épave peut perdre. Le côté se lit sur le signe de z.
  k: number[] = []; piece = 0; bord: ((p: V3) => number) | null = null;
  constructor(public alpha = false) {}
  mat(rough: number, metal: number, tourne = 1) { this.cur = [Math.round(rough * 255), Math.round(metal * 255), tourne * 255]; return this; }
  // tampon réunissant celui-ci et un autre (parties communes + parties propres à un niveau)
  plus(o: Buf): Buf { const b = new Buf(this.alpha); b.p = this.p.concat(o.p); b.n = this.n.concat(o.n); b.c = this.c.concat(o.c); b.m = this.m.concat(o.m); b.k = this.k.concat(o.k); return b; }
  v(p: V3, n: V3, col: number, a = 1) {
    this.k.push(this.piece, this.bord ? this.bord(p) : 0);
    this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.m.push(this.cur[0], this.cur[1], this.cur[2]);
    const r = ((col >> 16) & 255) / 255, g = ((col >> 8) & 255) / 255, b = (col & 255) / 255;
    // couleurs données en sRGB : converties en linéaire comme les couleurs de matériau
    this.c.push(Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(b, 2.2)); if (this.alpha) this.c.push(a);
  }
  // triangle orienté selon la normale moyenne ; miroir : copie en z négatif
  tri(a: V3, b: V3, c: V3, na: V3, nb: V3, nc: V3, col: number, mirror: boolean, al = 1) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (Math.hypot(cr[0], cr[1], cr[2]) < 1e-7) return;   // triangle dégénéré (points confondus aux bouts et aux passages de roue)
    const flip = cr[0] * (na[0] + nb[0] + nc[0]) + cr[1] * (na[1] + nb[1] + nc[1]) + cr[2] * (na[2] + nb[2] + nc[2]) < 0;
    if (flip) { this.v(a, na, col, al); this.v(c, nc, col, al); this.v(b, nb, col, al); } else { this.v(a, na, col, al); this.v(b, nb, col, al); this.v(c, nc, col, al); }
    if (mirror) { const m = (q: V3): V3 => [q[0], q[1], -q[2]]; this.tri(m(a), m(b), m(c), m(na), m(nb), m(nc), col, false, al); }
  }
  quad(a: V3, b: V3, c: V3, d: V3, na: V3, nb: V3, nc: V3, nd: V3, col: number, mirror: boolean, al = 1) { this.tri(a, b, c, na, nb, nc, col, mirror, al); this.tri(a, c, d, na, nc, nd, col, mirror, al); }
  // géométrie Three déjà faite (boîtes, tores…) : ajoutée telle quelle avec une couleur, normales lisses d'origine conservées
  geo(g: THREE.BufferGeometry, col: number, mirror = false) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const ng = g.index ? g.toNonIndexed() : g;
    const P = ng.attributes.position, N = ng.attributes.normal;
    for (let i = 0; i < P.count; i += 3) {
      const q = (k: number): V3 => [P.getX(i + k), P.getY(i + k), P.getZ(i + k)], nn = (k: number): V3 => [N.getX(i + k), N.getY(i + k), N.getZ(i + k)];
      this.v(q(0), nn(0), col); this.v(q(1), nn(1), col); this.v(q(2), nn(2), col);
      if (mirror) { const m = (v: V3): V3 => [v[0], v[1], -v[2]]; this.v(m(q(0)), m(nn(0)), col); this.v(m(q(2)), m(nn(2)), col); this.v(m(q(1)), m(nn(1)), col); }
    }
  }
  build(rm = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); if (rm) g.setAttribute('rm', new THREE.Uint8BufferAttribute(this.m, 3, true));
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, this.alpha ? 4 : 3)); g.setAttribute('aPiece', new THREE.Float32BufferAttribute(this.k, 2)); return g;
  }
}

// Couleurs (sRGB). PAINT est le marqueur « peinture » du modèle lointain : la seule couleur à 1,1,1.
// T38 : les vitres proches sont un miroir teinté (leur couleur est la réflectance de face) ; au loin, où le vitrage est opaque
// dans le maillage peint, une teinte de ciel cuite tient lieu de reflet.
export const GLASS = 0x66707c, GLASS_ROOF = 0x4a525c, GLASS_FAR = 0x364b60;
// T185 (B412) : vitrage cuit des niveaux d'un seul tenant (intermédiaire, lointain, coque), par vitre. Un seul bleu nuit opaque
// (GLASS_FAR) se lisait à la bascule de 32 m : de près les vitres latérales laissent voir l'habitacle clair, le pare-brise et le
// toit vitré renvoient le ciel. Teintes cherchées dans la page (12 vues à 34,5 m, pixels qui diffèrent du niveau proche), puis
// ramenées à la règle qui reconnaît le vitrage dans le shader (bleu ≥ 1,5 × rouge en linéaire : VITRAGE_LOIN, VITRE_LOIN). La
// lunette garde la teinte de GLASS_FAR. `avant` : SUV, citadine. T224 (B454) : toutes deux fois plus claires (en linéaire), depuis
// que ce vitrage ne reçoit plus le soleil direct (`vernis`) : la teinte ne rend plus que le ciel et l'habitacle vus au travers.
export const VITRE_CUITE = { cote: 0x7d9199, avant: [0x91a7b2, 0x65767e], arriere: 0x4a6784, toit: 0x9dbbc0 };
export type Vitre = 'cote' | 'avant' | 'arriere' | 'toit';
export const vitreCuite = (model: number, v: Vitre): number => v === 'avant' ? VITRE_CUITE.avant[model] : VITRE_CUITE[v];
// T185 (B412) : jante cuite du niveau intermédiaire, [centre, bord] : dégradé du moyeu sombre à la lèvre claire, à la moyenne de la
// roue proche vue à 34 m (un disque uni gris foncé se lisait comme une roue noire). Le niveau lointain et la coque en prennent la moyenne.
// Gris neutres : une teinte où le bleu domine serait prise pour du vitrage par la règle du shader (VITRAGE_LOIN).
export const JANTE_CUITE = [[0x303030, 0xa4a4a4], [0x939393, 0xc4c4c4]], JANTE_LOIN = [0x8a8a8a, 0xb6b6b6];
// T112 (B137) : vitres latérales du niveau proche. À hauteur d'homme on les regarde presque de face et elles renvoyaient les
// palais en plein soleil par-dessus l'habitacle, qui ne se lisait plus : réflectance de face abaissée et verre un peu plus
// transparent, sur les côtés seulement (pare-brise, lunette et toit gardent GLASS). En incidence rasante Fresnel monte toujours à 1.
export const GLASS_COTE = 0x40474f, ALPHA_COTE = 0.46;
// T112 (B136) : feux stop. Le masque des feux qui s'allument au freinage se calcule sur la couleur de sommet (linéaire) : rouge
// franc seulement (TAIL 0x6a0808 et le filet 0xa01010 du SUV). L'ancien rapport de 3 laissait passer l'orange des clignotants avant (AMBER), qui
// s'éclaircissaient donc à chaque freinage.
export const STOP_RAPPORT = 8;
export const estFeuStop = (r: number, g: number): boolean => r >= g * STOP_RAPPORT + 0.02;
export const PAINT = 0xffffff, BLACK = 0x111214, TYRE = 0x161617, LENS = 0x3a4048, DRL = 0xf4f7ff, TAIL = 0x6a0808, AMBER = 0xff8a1c, PLATE = 0xe6e6e0, EU = 0x1f3fa0;

// simple : habitacle et accessoires en boîtes du niveau proche ordinaire ; hd : leur version détaillée (T47). `trim` : commun aux deux.
export interface Out { paint: Buf; glass: Buf; trim: Buf; lamps: Buf; simple: Buf; hd: Buf | null }

// ---------- Caisse : loft des sections ----------

// lv : niveau de détail (2 proche, 1 intermédiaire, 0 lointain)
function stations(s: Spec, lv: number): number[] {
  const xs = new Set<number>(), add = (a: number, b: number, step: number) => { const n = Math.max(1, Math.round(Math.abs(b - a) / step)); for (let i = 0; i <= n; i++) xs.add(+(a + (b - a) * i / n).toFixed(4)); };
  const k = lv === 2 ? 1 : lv === 1 ? 2.2 : 3, ra = s.wr + 0.08;
  add(s.xF, s.xF - 0.3, 0.05 * k); add(s.xF - 0.3, s.axF + ra, 0.12 * k); add(s.axF + ra, s.axF - ra, 0.085 * k); add(s.axF - ra, s.axR + ra, 0.35 * k);
  add(s.axR + ra, s.axR - ra, 0.085 * k); add(s.axR - ra, s.xR + 0.3, 0.12 * k); add(s.xR + 0.3, s.xR, 0.05 * k);
  for (const x of ghStations(s, lv)) xs.add(+x.toFixed(4));   // mêmes stations que le pavillon : la ceinture des deux lofts coïncide
  return [...xs].sort((a, b) => b - a);
}
// Anneau de la caisse (T177, B311) : angles de ses points, du dessous (−90°) au faîte (90°). Proche : tous les 20°. Intermédiaire et
// lointain : six bandes seulement, mais le flanc a les trois points du niveau proche (−30°, −10°, 10°, puis la ceinture à 30°) et les
// normales se prennent sur la même corde de ±20° : du bas de caisse à la ceinture, le flanc renvoie le soleil et le ciel au même
// endroit qu'au niveau proche. Avant, ses points étaient tous les 30° (−30°, 0°, 30°) : la normale s'inclinait de 2° à 30° sur
// toute la hauteur de la porte, d'où une large bande claire au soleil. Le point retiré est celui du dessous (−60°) : le plancher
// est un pan droit de l'axe au bas de caisse, à l'ombre et presque jamais vu.
const PAS_ANNEAU = Math.PI / 9, ANNEAU_LOIN = [-90, -30, -10, 10, 30, 60, 90].map(a => a * Math.PI / 180);
export const anglesAnneau = (lv: number): number[] => lv === 2 ? Array.from({ length: 10 }, (_, j) => -Math.PI / 2 + Math.PI * j / 9) : ANNEAU_LOIN;
/** Point de la section `c` de la caisse à l'abscisse x pour l'angle t, avant la découpe des passages de roue. */
export function pointAnneau(s: Spec, c: Sec, x: number, t: number): V3 {
  const up = t >= 0, n = up ? s.nUp : s.nLo, f = Math.pow(Math.abs(Math.sin(t)), 2 / n);
  const y = up ? c.yc + (c.top - c.yc) * f : c.yc - (c.yc - c.bot) * f;
  let l = c.hw * Math.pow(Math.max(0, Math.cos(t)), 2 / n); if (up) l *= 1 - s.tumble * Math.pow(f, 1.5);
  return [x, y, l];
}
/** Hauteur du dessus de caisse du niveau lv à l'abscisse x, selon la demi-largeur z : la ligne brisée de son anneau, de la ceinture
 *  (30°) au faîte ; −∞ plus large que la ceinture. Le pied de la lunette s'y pose (T177, B320). */
export function dessusCaisse(B: Body, x: number, lv: number): (z: number) => number {
  const c = B.sec(x), P = anglesAnneau(lv).filter(t => t > 0.5).map(t => pointAnneau(B.s, c, x, t));
  return z => { for (let j = 0; j < P.length - 1; j++) if (z >= P[j + 1][2]) { const k = (P[j][2] - z) / Math.max(1e-9, P[j][2] - P[j + 1][2]); return k < 0 ? -Infinity : lerp(P[j][1], P[j + 1][1], k); } return P[P.length - 1][1]; };
}
const J_CAP = 8;   // anneau : indices > J_CAP = dessus de caisse, retiré au-dessus de l'habitacle (le pavillon s'y pose)
// ceinture de caisse (bord de l'ouverture d'habitacle) : hauteur et demi-largeur au point J_CAP de l'anneau
export function beltAt(B: Body, x: number): [number, number] {
  const s = B.s, c = B.sec(x), t = Math.PI / 2 * (J_CAP - 6) / 6, fb = Math.pow(Math.sin(t), 2 / s.nUp);
  return [c.yc + (c.top - c.yc) * fb, c.hw * Math.pow(Math.cos(t), 2 / s.nUp) * (1 - s.tumble * Math.pow(fb, 1.5))];
}

// normales lisses d'une grille [station][anneau] : différences centrées, orientées vers l'extérieur (axe (x, yc(x), 0)),
// puis lissées le long de l'axe avant-arrière pour effacer les petites cassures des courbes de profil (reflets sans bosses)
// `V` : les deux voisins de chaque point le long de l'anneau, quand ce ne sont pas ceux de la grille (niveaux à anneau grossier).
function gridNormals(G: V3[][], axis: (i: number) => [number, number], V: [V3, V3][][] | null = null): V3[][] {
  const I = G.length, K = G[0].length - 1;
  let N = G.map((r, i) => r.map((p, j) => {
    const a = G[Math.max(0, i - 1)][j], b = G[Math.min(I - 1, i + 1)][j], c = V ? V[i][j][0] : r[Math.max(0, j - 1)], d = V ? V[i][j][1] : r[Math.min(K, j + 1)];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    let n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const [ax, ay] = axis(i), out = [p[0] - ax, p[1] - ay, p[2]];
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
    if (j === 0 || j === K) n[2] = 0; const l = Math.hypot(...n); return (l < 1e-9 ? [out[0], out[1], out[2]] : [n[0] / l, n[1] / l, n[2] / l]) as V3;
  }));
  for (let pass = 0; pass < 2; pass++) N = N.map((r, i) => r.map((n, j) => {
    const a = N[Math.max(0, i - 1)][j], b = N[Math.min(I - 1, i + 1)][j], m: V3 = [a[0] + 2 * n[0] + b[0], a[1] + 2 * n[1] + b[1], a[2] + 2 * n[2] + b[2]];
    const l = Math.hypot(...m) || 1; return [m[0] / l, m[1] / l, m[2] / l] as V3;
  }));
  return N;
}

function lowerBody(B: Body, o: Out, lv: number, far: Buf | null) {
  const s = B.s, xs = stations(s, lv), T = anglesAnneau(lv), K = T.length - 1, JC = J_CAP * K / 12;
  const O: V3[][] = [];   // points avant découpe des passages de roue : leurs normales servent aussi aux points découpés
  const W: [V3, V3][][] | null = lv === 2 ? null : [];   // voisins à ±20° le long de l'anneau (au niveau proche : ceux de la grille)
  const ring = (x: number) => {
    const c = B.sec(x), P: V3[] = [], Q: V3[] = [], w: [V3, V3][] = []; O.push(Q); W?.push(w);
    for (let j = 0; j <= K; j++) {
      const [, y, l] = pointAnneau(s, c, x, T[j]);
      if (W) w.push([pointAnneau(s, c, x, Math.max(-Math.PI / 2, T[j] - PAS_ANNEAU)), pointAnneau(s, c, x, Math.min(Math.PI / 2, T[j] + PAS_ANNEAU))]);
      // passage de roue : la section est coupée à plat à la hauteur de l'arche (plafond du passage)
      Q.push([x, y, l]);
      P.push(y < c.arch ? [x, c.arch, Math.min(l, Math.max(0, B.lat(x, c.arch + 1e-4)))] : [x, y, l]);
    }
    return P;
  };
  const R = xs.map(ring), N = gridNormals(O, i => [xs[i], B.sec(xs[i]).yc], W);
  const open = (x0: number, x1: number) => Math.min(x0, x1) >= s.gR - 1e-4 && Math.max(x0, x1) <= s.gF + 1e-4;
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < K; j++) {
    if (j >= JC && open(xs[i], xs[i + 1])) continue;
    const a = R[i][j], b = R[i + 1][j], c = R[i + 1][j + 1], d = R[i][j + 1];
    // plafond des passages de roue : noir
    const onArch = ([k, q]: [number, V3]) => Math.abs(q[1] - B.sec(xs[k]).arch) < 1e-6, Q: [number, V3][] = [[i, a], [i + 1, b], [i + 1, c], [i, d]];
    // parois avant et arrière du passage de roue (facettes de transition tournées vers la roue) : sombres aussi
    const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], fx = Math.abs(u[1] * w[2] - u[2] * w[1]), fz = Math.abs(u[0] * w[1] - u[1] * w[0]);
    const cut = Q.every(onArch) || (Q.some(onArch) && fx > fz);
    // (la partie intérieure est cachée par la doublure de passage de roue : inutile de la dessiner)
    if (cut && Math.max(a[2], b[2], c[2], d[2]) < s.wz - s.tw / 2 - 0.02) continue;
    if (cut) (far ?? o.trim).quad(a, b, c, d, N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1], BLACK, true);
    else (far ?? o.paint).quad(a, b, c, d, N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1], PAINT, true);
  }
  // faces d'extrémité (pare-chocs) : éventail plat
  for (const [i, sx] of [[0, 1], [xs.length - 1, -1]] as const) {
    const r = R[i], cy = (r[0][1] + r[K][1]) / 2, ctr: V3 = [r[0][0], cy, 0], nn: V3 = [sx, 0, 0];
    for (let j = 0; j < K; j++) (far ?? o.paint).tri(ctr, r[j], r[j + 1], nn, nn, nn, PAINT, true);
  }
  // parois verticales qui ferment le dessus de caisse au pied du pare-brise et à la base de la lunette (vues à travers les vitres)
  for (const x of [s.gF, s.gR]) {
    const i = xs.findIndex(v => Math.abs(v - x) < 1e-4), r = R[i], yb = r[JC][1], nn: V3 = [x === s.gF ? -1 : 1, 0, 0];
    const fr = x === s.gF, wb = far ?? (fr ? o.trim : o.paint);
    const nb: V3 = [-nn[0], 0, 0];   // deux faces : le bord extérieur se voit aussi de l'arrière
    for (let j = JC; j < K; j++) for (const n of [nn, nb]) wb.quad([x, yb, r[j][2]], [x, yb, r[j + 1][2]], r[j + 1], r[j], n, n, n, n, fr && !far ? 0x18191b : PAINT, true);
  }
  if (far) return;
  // rebord intérieur de l'ouverture d'habitacle et cuve (couleur d'habitacle), vue à travers les vitres
  const tub = far ?? o.trim, iI = xs.findIndex(x => x <= s.gF + 1e-4), iE = xs.findIndex(x => x <= s.gR + 1e-4);
  const inner: V3[] = [], innerN: V3[] = [];
  for (let i = iI; i <= iE; i++) { const p = R[i][JC]; inner.push([p[0], p[1], p[2]]); innerN.push([0, 0, -1]); }
  const floorY = 0.36;
  for (let i = 0; i < inner.length - 1; i++) {
    const a = inner[i], b = inner[i + 1];
    tub.quad(a, b, [b[0], floorY, b[2] - 0.04], [a[0], floorY, a[2] - 0.04], innerN[i], innerN[i + 1], innerN[i + 1], innerN[i], far ? BLACK : s.interior, true);
    tub.quad([a[0], floorY, a[2] - 0.04], [b[0], floorY, b[2] - 0.04], [b[0], floorY, 0], [a[0], floorY, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0], far ? BLACK : s.interior, true);
  }
  // cloisons avant (tablier) et arrière de la cuve
  for (const [p, nx] of [[inner[0], -1], [inner[inner.length - 1], 1]] as const) {
    const nn: V3 = [nx, 0, 0];
    tub.quad([p[0], floorY, 0], [p[0], floorY, p[2]], [p[0], p[1], p[2]], [p[0], p[1], 0], nn, nn, nn, nn, far ? BLACK : s.interior, true);
  }
  }

// ---------- Pavillon : loft posé sur la ceinture ----------

type Zone = 'seal' | 'side' | 'frame' | 'shoulder' | 'top';
function ghStations(s: Spec, lv: number): number[] {
  const xs: number[] = [], add = (a: number, b: number, n: number) => { for (let i = 0; i < n; i++) xs.push(a + (b - a) * i / n); };
  const cuts = [s.gF, s.sail, s.aTop, ...s.pillars.flat(), s.rTop, s.rearPaint, s.gR].sort((a, b) => b - a);
  for (let i = 0; i < cuts.length - 1; i++) add(cuts[i], cuts[i + 1], Math.max(1, Math.round((cuts[i] - cuts[i + 1]) / (lv === 2 ? 0.2 : lv === 1 ? 0.3 : 0.45))));
  xs.push(s.gR); return xs;
}
// hauteur du pavillon au-dessus de la ceinture
export const roofAt = (roof: (x: number) => number, x: number) => Math.max(0, roof(x));
function greenhouse(B: Body, o: Out, lv: number, far: Buf | null) {
  const s = B.s, roof = curve(s.roof), hi = lv > 0, xs = stations(s, lv).filter(x => x <= s.gF + 1e-4 && x >= s.gR - 1e-4);
  // côté du pavillon : [hauteur relative, zone de la bande qui commence ici], puis 4 points du dessus (arête de toit → milieu)
  const sideZ: [number, Zone][] = hi ? [[0, 'seal'], [0.06, 'side'], [0.4, 'side'], [0.72, 'side'], [0.84, 'frame'], [0.9, 'shoulder']] : [[0, 'side'], [0.88, 'shoulder']];
  const zoneOf = (j: number): Zone => j < sideZ.length ? sideZ[j][1] : 'top';
  // hauteur de toit sous laquelle l'arrière du pavillon est peint : le faîte de la malle au-dessus de la ceinture (B320), 7 cm au moins
  const pied = (x: number) => Math.max(0.07, B.sec(x).top - beltAt(B, x)[0]);
  const ring = (x: number) => {
    const [yb, wb] = beltAt(B, x), H = roofAt(roof, x), r = clamp01(H / s.roofH), wt = lerp(wb, s.roofW, r), P: V3[] = [];
    for (const [u] of sideZ) P.push([x, yb + H * u, lerp(wb, wt, u) + 0.02 * Math.sin(Math.PI * u) * r - (u > 0 ? 0.004 : 0)]);
    const wEdge = wt - Math.min(0.07, 0.25 * H), yEdge = yb + H * 0.97;
    const nt = lv === 2 ? 3 : lv === 1 ? 2 : 1;
    for (let q = 0; q <= nt; q++) P.push([x, yEdge + (H * 0.03 + 0.025 * r) * Math.sin(q / nt * Math.PI / 2), wEdge * (1 - q / nt)]);
    // B320 : à l'arrière le pavillon ne descend jamais sous le dessus de caisse (il rejoignait la ceinture, plus basse que le faîte de
    // la malle : une marche au pied de la lunette). Il se pose sur la ligne brisée de l'anneau de ce niveau, sans jour ni ressaut.
    if (x < s.rTop) { const dy = dessusCaisse(B, x, lv); for (const p of P) p[1] = Math.max(p[1], dy(Math.abs(p[2]))); }
    return P;
  };
  const R = xs.map(ring), K = R[0].length - 1;
  // normales par différences finies sur la grille
  const N = R.map((r, i) => r.map((p, j) => {
    const a = R[Math.max(0, i - 1)][j], b = R[Math.min(R.length - 1, i + 1)][j], c = r[Math.max(0, j - 1)], d = r[Math.min(K, j + 1)];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    let n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const out = [0, p[1] - (R[i][0][1] - 0.3), p[2]]; if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
    if (j === K) n[2] = 0; const l = Math.hypot(...n); return (l < 1e-9 ? [0, 0, 0] : [n[0] / l, n[1] / l, n[2] / l]) as V3;
  }));
  // aux bouts (pavillon de hauteur nulle) la normale n'est pas définie : celle de la station voisine
  for (const [i, k] of [[0, 1], [N.length - 1, N.length - 2]]) N[i] = N[i].map((n, j) => (n[0] || n[1] || n[2]) ? n : N[k][j]);
  // choix de la matière de chaque bande
  const glassA = (x: number, z: Zone) => z === 'top' ? (x > s.aTop ? 0.42 : x < s.rTop ? 0.7 : 0.88) : ALPHA_COTE;
  const pick = (x: number, z: Zone, j: number): { b: 'paint' | 'glass' | 'trim'; col: number } => {
    if (z === 'top' && x < s.rTop && ((j === sideZ.length && lv > 0) || roof(x) < pied(x))) return { b: 'paint', col: PAINT };   // lunette plus étroite que le hayon, bordée en bas
    const inPillar = s.pillars.some(([a, b]) => x <= a && x >= b);
    if (z === 'top') {
      if (x > s.aTop || x < s.rTop) return { b: 'glass', col: GLASS };
      if (s.glassRoof) return Math.abs(x - s.aTop) < 0.07 || Math.abs(x - s.rTop) < 0.07 ? { b: 'trim', col: BLACK } : { b: 'glass', col: GLASS_ROOF };
      return { b: 'paint', col: PAINT };
    }
    if (z === 'shoulder') return s.paintA || x < s.aTop ? { b: 'paint', col: PAINT } : { b: 'trim', col: BLACK };
    if (x < s.rearPaint) return { b: 'paint', col: PAINT };
    if (z === 'seal' || z === 'frame') return { b: 'trim', col: BLACK };
    if (x > s.sail || inPillar) return { b: 'trim', col: BLACK };
    return { b: 'glass', col: GLASS_COTE };
  };
  // distance au joint de la vitre (dents de verre qui y restent quand elle est brisée) : montants et bords en x, puis hauteur ou largeur
  const joints = [s.gF, s.sail, s.aTop, s.rTop, s.rearPaint, ...s.pillars.flat()], basLunette = Math.min(...xs.filter(x => x < s.rTop && roof(x) >= pied(x)), s.rTop);
  const bordVitre = ([x, y, z]: V3, dessus: boolean): number => {
    const [yb, wb] = beltAt(B, x), H = roofAt(roof, x);
    if (dessus) return Math.max(0, Math.min(x > s.aTop ? Math.min(s.gF - x, x - s.aTop) : Math.min(s.rTop - x, x - basLunette), lerp(wb, s.roofW, clamp01(H / s.roofH)) - 0.07 - Math.abs(z)));
    return Math.max(0, Math.min(y - yb - 0.06 * H, yb + 0.84 * H - y, ...joints.map(v => Math.abs(x - v))));
  };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < K; j++) {
    const xm = (xs[i] + xs[i + 1]) / 2, z = zoneOf(j), m = pick(xm, z, j);
    const a = R[i][j], b = R[i + 1][j], c = R[i + 1][j + 1], d = R[i][j + 1];
    if (Math.abs(a[1] - d[1]) < 1e-5 && Math.abs(b[1] - c[1]) < 1e-5 && Math.abs(a[2] - d[2]) < 1e-5) continue;
    const buf = far ?? o[m.b], col = far ? (m.b === 'paint' ? PAINT : m.b === 'glass' ? vitreCuite(s === CAR_MODELS[0] ? 0 : 1, z !== 'top' ? 'cote' : xm > s.aTop ? 'avant' : xm < s.rTop ? 'arriere' : 'toit') : BLACK) : m.col;
    if (m.b === 'glass') { buf.piece = z !== 'top' ? 3 : xm > s.aTop ? 2 : xm < s.rTop ? 4 : 0; buf.bord = q => bordVitre(q, z === 'top'); }
    buf.quad(a, b, c, d, N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1], col, true, m.b === 'glass' ? glassA(xm, z) : 1);
    buf.piece = 0; buf.bord = null;
  }
  return { roof };
}

// ---------- Décalques projetés sur la caisse ----------

export type Ray = (u: number, v: number) => [V3, V3];   // point intérieur, direction vers l'extérieur
export const side: Ray = (u, v) => [[u, v, 0], [0, 0, 1]];
export const front = (x0: number): Ray => (u, v) => [[x0, v, u], [1, 0, 0]];
export const back = (x0: number): Ray => (u, v) => [[x0, v, u], [-1, 0, 0]];
export const cylF = (xa: number): Ray => (u, v) => [[xa, v, 0], [Math.cos(u), 0, Math.sin(u)]];
export const cylR = (xa: number): Ray => (u, v) => [[xa, v, 0], [-Math.cos(u), 0, Math.sin(u)]];
export function hit(B: Body, ray: Ray, u: number, v: number): [V3, V3] | null {
  const [p, d] = ray(u, v); if (!B.inside(p)) return null;
  let lo = 0, hi = 3;
  for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (B.inside([p[0] + d[0] * m, p[1] + d[1] * m, p[2] + d[2] * m])) lo = m; else hi = m; }
  const q: V3 = [p[0] + d[0] * lo, p[1] + d[1] * lo, p[2] + d[2] * lo];
  return [q, gradN(B.Fn, q)];
}
// zone [u0,u1] × [lo(u),hi(u)] projetée sur la caisse, décollée de `off`
export function decal(B: Body, buf: Buf, col: number, ray: Ray, u0: number, u1: number, lo: (u: number) => number, hi: (u: number) => number, nu: number, nv: number, mirror = true, off = 0.006, al = 1) {
  const G: ([V3, V3] | null)[][] = [];
  for (let i = 0; i <= nu; i++) { const u = lerp(u0, u1, i / nu), row: ([V3, V3] | null)[] = []; for (let j = 0; j <= nv; j++) { const h = hit(B, ray, u, lerp(lo(u), hi(u), j / nv)); row.push(h && [[h[0][0] + h[1][0] * off, h[0][1] + h[1][1] * off, h[0][2] + h[1][2] * off], h[1]]); } G.push(row); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = G[i][j], b = G[i + 1][j], c = G[i + 1][j + 1], d = G[i][j + 1]; if (!a || !b || !c || !d) continue;
    buf.quad(a[0], b[0], c[0], d[0], a[1], b[1], c[1], d[1], col, mirror, al);
  }
}
export const K_ = (v: number) => () => v;

// ---------- Détails propres à chaque modèle ----------

// lv = 2 : modèle proche (tous les détails) ; lv = 1 : modèle intermédiaire (un seul tampon, feux en aplats éclairés, ni habitacle
// ni joints) — les mêmes formes, moins découpées, pour que le passage de l'un à l'autre ne se voie pas.
// allege (T1080) : formes du niveau intermédiaire, mais les vrais feux, l'habitacle et les chromes du niveau proche (voir `ALLEGE`)
function details(B: Body, o: Out, model: number, lv: number, allege = false) {
  const s = B.s, L = o.lamps, T = o.trim, S = o.simple, near = lv === 2;
  // au niveau intermédiaire, les feux ne passent pas par le matériau des feux : couleurs éclairées équivalentes
  const cm = (c: number) => near || allege ? c : c === TAIL || c === 0xa01010 ? 0xc81414 : c === DRL ? 0xe8ecf2 : c;
  const D = (buf: Buf, col: number, ray: Ray, u0: number, u1: number, lo: (u: number) => number, hi: (u: number) => number, nu: number, nv: number, mirror = true, off = 0.006) =>
    decal(B, buf, cm(col), ray, u0, u1, lo, hi, near ? nu : Math.max(1, Math.ceil(nu * 0.4)), near ? nv : 1, mirror, off);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  // passages de roue : doublures sombres derrière les roues
  for (const ax of [s.axF, s.axR]) T.geo(box((s.wr + 0.07) * 2, s.wr * 0.9, (s.wz - s.tw / 2 - 0.015) * 2, ax, s.wr + s.wr * 0.45 + 0.02, 0), BLACK);
  // bord des passages de roue : bandeau qui suit l'arc, plaqué sur la caisse, avec un retour vers l'intérieur qui cache la tranche
  // de la découpe. Noir et large sur le SUV (élargisseurs d'ailes), fin et peint sur la citadine.
  const ra = s.wr + 0.075, fw = s.flare > 0 ? s.flare : 0.018, fb = s.flare > 0 ? T : o.paint, fc = s.flare > 0 ? 0x1b1c1e : PAINT;
  const na = near ? 18 : 8;
  for (const ax of [s.axF, s.axR]) {
    const row = (u: number, r: number, dz: number): [V3, V3] => {
      const x = ax + r * Math.cos(u), y = s.wr + 0.02 + r * Math.sin(u), z = Math.max(0, B.lat(x, y, false));
      const n = gradN(B.Fn, [x, y, Math.max(z, 0.002)]); return [[x, y, z + dz], n];
    };
    for (let i = 0; i < na; i++) {
      const u0 = lerp(-0.12, Math.PI + 0.12, i / na), u1 = lerp(-0.12, Math.PI + 0.12, (i + 1) / na);
      if (s.wr + 0.02 + (ra + fw) * Math.sin(u0) < B.sec(ax).bot - 0.05) continue;
      const [a0, an] = row(u0, ra - 0.012, s.flare > 0 ? 0.014 : 0.006), [b0, bn] = row(u1, ra - 0.012, s.flare > 0 ? 0.014 : 0.006);
      const [a1, an1] = row(u0, ra + fw, 0.004), [b1, bn1] = row(u1, ra + fw, 0.004);
      fb.quad(a0, b0, b1, a1, an, bn, bn1, an1, fc, true);
      // retour vers l'intérieur du passage de roue
      const ri = (u: number): V3 => [-Math.cos(u), -Math.sin(u), 0], a2: V3 = [a0[0], a0[1], a0[2] - 0.09], b2: V3 = [b0[0], b0[1], b0[2] - 0.09];
      T.quad(a2, b2, b0, a0, ri(u0), ri(u1), ri(u1), ri(u0), s.flare > 0 ? 0x1b1c1e : 0x111214, true);
    }
  }
  // bas de caisse sombre entre les roues, plaqué sur la caisse (pas de planche séparée)
  const ext = 0;
  D(T, model === 0 ? 0x1b1c1e : 0x2a2b2e, side, s.axF - ra - ext, s.axR + ra + ext, u => B.sec(u).bot + 0.012, u => B.sec(u).bot + s.clad, 12, 2, true, model === 0 ? 0.008 : 0.004);
  const belt = (x: number) => B.sec(x).yc + (B.sec(x).top - B.sec(x).yc) * 0.62;
  const doors = model === 0 ? [s.sail + 0.02, -0.045, -1.03] : [s.sail + 0.02, -0.215, -0.955];
  if (near) {
    // joints de portes (du haut du bas de caisse à la ceinture) et poignées
    const sill = (x: number) => B.sec(x).bot + s.clad + 0.02;
    for (const x of doors) decal(B, T, 0x0b0b0c, side, x - 0.004, x + 0.004, sill, belt, 1, 6, true, 0.0015);
    decal(B, T, 0x0b0b0c, side, doors[0], doors[2], u => belt(u) - 0.004, belt, 8, 1, true, 0.0015);
    // T112 (B133) : poignée à plat du niveau proche ordinaire, dans le métal de la poignée en relief du modèle détaillé
    if (model === 0) S.mat(0.3, 1); else S.mat(0.07, 1);
    for (const x of [doors[1] - 0.22, doors[2] - 0.2]) decal(B, S, model === 0 ? C_ALU : C_CHROME, side, x - 0.07, x + 0.07, u => belt(u) - 0.08, u => belt(u) - 0.058, 3, 1, true, model === 0 ? 0.002 : 0.012);
    S.mat(0.62, 0.1);
  }
  const plate = (ray: Ray, y: number) => { D(T, PLATE, ray, -0.26, 0.26, K_(y - 0.055), K_(y + 0.055), 4, 1, false, 0.012); if (near) decal(B, T, EU, ray, -0.26, -0.215, K_(y - 0.05), K_(y + 0.05), 1, 1, false, 0.014); };
  if (model === 0) {
    // phares fins étirés sur les coins, feu de jour en trait, prise d'air basse sans calandre
    D(T, LENS, cylF(1.95), 0.8, 1.47, u => 0.8 + (u - 0.8) * 0.07, u => 0.858 + (u - 0.8) * 0.06, 14, 2);
    D(L, DRL, cylF(1.95), 0.84, 1.42, u => 0.838 + (u - 0.8) * 0.06, u => 0.851 + (u - 0.8) * 0.06, 12, 1, true, 0.009);
    if (near) D(L, AMBER, cylF(1.95), 1.33, 1.44, u => 0.81 + (u - 0.8) * 0.07, u => 0.823 + (u - 0.8) * 0.07, 2, 1, true, 0.009);
    D(T, BLACK, front(2.0), -0.62, 0.62, K_(0.42), K_(0.52), 10, 2, false, 0.006);
    D(T, 0x1b1c1e, cylF(1.95), 0.75, 1.2, K_(0.42), K_(0.56), 4, 2);
    // feux arrière enveloppants sous le becquet, bande sombre de hayon, plaque
    D(L, TAIL, cylR(-1.6), 0.5, 1.22, u => 1.0 - (u - 0.5) * 0.03, u => 1.085 - (u - 0.5) * 0.06, 12, 2);
    if (near) D(L, 0xa01010, cylR(-1.6), 0.55, 1.15, u => 1.05 - (u - 0.5) * 0.045, u => 1.06 - (u - 0.5) * 0.05, 10, 1, true, 0.009);
    D(L, TAIL, back(-2.0), -0.5, 0.5, K_(1.036), K_(1.054), 6, 1, false, 0.008);   // T47 : bandeau lumineux d'un feu à l'autre
    D(T, 0x15161a, back(-2.0), -0.64, 0.64, K_(0.46), K_(0.56), 8, 1, false, 0.005);
    plate(back(-2.0), 0.8); plate(front(2.0), 0.62);
  } else {
    // grands phares en goutte qui remontent sur les ailes, calandre basse, antibrouillards
    D(T, LENS, cylF(1.7), 0.72, 1.66, u => 0.6 + (u - 0.72) * 0.13, u => 0.755 + (u - 0.72) * 0.09, 16, 3);
    D(L, DRL, cylF(1.7), 0.85, 1.15, u => 0.665 + (u - 0.75) * 0.1, u => 0.69 + (u - 0.75) * 0.1, 4, 1, true, 0.009);
    if (near) D(L, AMBER, cylF(1.7), 1.45, 1.64, u => 0.71 + (u - 0.75) * 0.1, u => 0.735 + (u - 0.75) * 0.1, 3, 1, true, 0.009);
    D(T, 0x0e0f11, front(1.75), -0.48, 0.48, K_(0.33), K_(0.48), 8, 2, false, 0.006);
    D(T, 0x0e0f11, front(1.75), -0.3, 0.3, K_(0.58), K_(0.63), 6, 1, false, 0.006);
    if (near) for (const z of [-0.6, 0.6]) decal(B, T, 0xb8bcc2, front(1.75), z - 0.06, z + 0.06, K_(0.38), K_(0.44), 2, 1, false, 0.008);
    // feux arrière hauts et verticaux dans les coins
    D(L, TAIL, cylR(-1.5), 0.6, 1.12, u => 0.74 - (u - 0.6) * 0.04, u => 0.985 - (u - 0.6) * 0.1, 10, 4);
    if (near) D(L, 0xf0f0ec, cylR(-1.5), 0.64, 0.8, K_(0.8), K_(0.84), 2, 1, true, 0.009);
    D(T, 0x18191c, back(-1.85), -0.62, 0.62, K_(0.36), K_(0.45), 8, 1, false, 0.005);
    plate(back(-1.85), 0.64); plate(front(1.75), 0.52);
  }
  // rétroviseurs (coque peinte lisse, glace sombre)
  const mx = s.sail - 0.06, my = beltAt(B, mx)[0] + 0.03, mz = beltAt(B, mx)[1] + 0.12;
  for (const b of [o.paint, T, S]) b.piece = 1;
  o.paint.geo(new THREE.SphereGeometry(0.1, near ? 16 : 8, near ? 10 : 5).scale(0.75, 0.55, 1.05).translate(mx - 0.02, my + 0.04, mz), PAINT, true);
  T.geo(box(0.08, 0.035, 0.1, mx + 0.0, my, mz - 0.1), BLACK, true);
  // glace du rétroviseur : miroir, comme au modèle détaillé (T112, B133)
  if (near) { S.mat(0.03, 1); S.geo(new THREE.CircleGeometry(0.085, 12).scale(1, 0.56, 1).rotateY(-Math.PI / 2).translate(mx - 0.08, my + 0.04, mz + 0.005), 0x77818c, true); S.mat(0.62, 0.1); }
  for (const b of [o.paint, T, S]) b.piece = 0;
  // becquet de la citadine : prolonge le bord arrière du toit, posé dessus (incliné comme le toit) et un peu en surplomb de la lunette
  if (model === 1) {
    const roof = curve(s.roof), ry = (x: number) => { const H = roofAt(roof, x); return beltAt(B, x)[0] + H + 0.025 * clamp01(H / s.roofH); };
    const x0 = s.rTop + 0.04, H = roofAt(roof, x0), wt = lerp(beltAt(B, x0)[1], s.roofW, clamp01(H / s.roofH)), slope = Math.atan2(ry(x0 + 0.05) - ry(x0 - 0.05), 0.1);
    o.paint.geo(new THREE.BoxGeometry(0.17, 0.024, 2 * (wt - 0.1)).rotateZ(slope - 0.1).translate(x0 - 0.06, ry(x0 - 0.06) + 0.002, 0), PAINT);
  }
  if (!near && !allege) { if (lv === 1 && model === 0) barresLoin(B, T); return; }
  feuxProches(B, o, model); garnituresCommunes(B, T, model); if (o.hd) detailsHD(B, o.hd, model);
  // essuie-glaces
  const cw = s.gF - 0.05, cy = beltAt(B, s.gF)[0] + 0.02;   // au pied du pare-brise
  for (const z of [-0.35, 0.2]) S.geo(box(0.025, 0.015, 0.62, 0, 0, 0).rotateY(0.25).translate(cw, cy, z), BLACK);
  // habitacle : sièges, planche de bord, volant (conduite à gauche, côté z négatif)
  const fy = model === 0 ? 0.4 : 0.36, sc = s.seats, xs0 = model === 0 ? 0.05 : -0.05, sw = model === 0 ? 0.5 : 0.46, sz = model === 0 ? 0.38 : 0.35;
  for (const z of [-sz, sz]) {
    S.geo(box(0.5, 0.16, sw, xs0, fy + 0.24, z), sc);
    S.geo(box(0.12, 0.62, sw - 0.04, 0, 0.31, 0).rotateZ(0.2).translate(xs0 - 0.27, fy + 0.3, z), sc);
    S.geo(box(0.1, 0.16, 0.26, xs0 - 0.4, fy + 0.95, z), sc);
  }
  const rx = model === 0 ? -0.82 : -0.85, rw = model === 0 ? 0.72 : 0.64;
  S.geo(box(0.48, 0.16, rw * 2, rx, fy + 0.22, 0), sc);
  S.geo(box(0.12, 0.58, rw * 2, 0, 0.29, 0).rotateZ(0.22).translate(rx - 0.25, fy + 0.3, 0), sc);
  const dx = s.gF - 0.32, dTop = B.sec(s.gF).top - 0.02;
  S.geo(box(0.5, 0.26, Math.max(0.8, beltAt(B, dx)[1] * 2 - 0.06), dx + 0.05, dTop - 0.13, 0), s.interior);
  S.geo(new THREE.TorusGeometry(0.17, 0.022, allege ? 3 : 6, allege ? 8 : 18).rotateY(Math.PI / 2).rotateZ(-0.4).translate(dx - 0.28, dTop - 0.05, -sz), 0x151517);
  if (model === 0) S.geo(box(0.02, 0.2, 0.32, 0, 0, 0).rotateZ(-0.3).translate(dx - 0.2, dTop + 0.06, 0), 0x0d1218);
  else S.geo(box(0.14, 0.06, 0.34, dx - 0.15, dTop - 0.01, -sz), 0x1a1b1d);
  // T128 : le buste du conducteur, dans les garnitures communes aux deux niveaux proches (replié tant que personne ne conduit)
  if (!allege) conducteur(T, posteDe(B, model));
}
/** Poste de conduite des deux modèles (T128 ; conduite à gauche, côté z négatif) : où le conducteur s'assoit, où est le volant. Les
 *  pavillons sont bas (0,87 m au-dessus du coussin pour le SUV, 0,77 m pour la citadine) : le conducteur s'enfonce dans le coussin, et
 *  celui de la citadine a le tronc plus court, pour que la tête reste sous le toit ; il se tient un peu en avant du dossier, sinon
 *  le montant central cache sa tête de profil. Le SUV a son volant loin du siège (28 cm devant le coussin) : son conducteur se tient
 *  aussi en arrière que ses bras tendus le permettent, il reste un jour d'une dizaine de centimètres entre son dos et le dossier. */
export function posteDe(B: Body, model: number): Poste {
  const s = B.s, suv = model === 0, fy = suv ? 0.4 : 0.36, xs0 = suv ? 0.05 : -0.05, sz = suv ? 0.38 : 0.35, dx = s.gF - 0.32, dTop = B.sec(s.gF).top - 0.02;
  return { assise: [xs0 - (suv ? 0.07 : 0.03), fy + (suv ? 0.27 : 0.24), -sz], incl: suv ? 0.12 : 0.16, tronc: suv ? 0.5 : 0.47, volant: [dx - 0.28, dTop - 0.05, -sz], rayon: 0.17, pente: 0.4 };
}

// ---------- Roues ----------

// roues cuites des niveaux intermédiaire (lv 1 : pneu et jante pleine) et lointain (lv 0 : bande et flanc) ; les roues du niveau
// proche et du niveau détaillé sont `wheelHD` (cars-hd.ts)
export function wheelGeo(s: Spec, model: number, lv: 0 | 1): THREE.BufferGeometry {
  const b = new Buf(), R = s.wr, w = s.tw, rim = R * (model === 0 ? 0.74 : 0.66), z0 = w / 2 - 0.02;
  const lathe = (pts: number[][], seg: number) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg).rotateX(Math.PI / 2);
  if (lv === 0) {   // lointain : bande de roulement et flanc extérieur seulement
    b.geo(new THREE.CylinderGeometry(R, R, w, 7, 1, true).rotateX(Math.PI / 2), TYRE);
    b.geo(new THREE.CircleGeometry(R, 7).translate(0, 0, w / 2), TYRE); b.geo(new THREE.CircleGeometry(rim, 7).translate(0, 0, w / 2 + 0.003), JANTE_LOIN[model]); return b.build();
  }
  // intermédiaire : profil du pneu (de l'intérieur vers l'extérieur), flasque de jante, dos
  const seg = 10, prof = [[rim, -w / 2 + 0.02], [R - 0.04, -w / 2 - 0.006], [R, 0], [R - 0.04, w / 2 + 0.006], [rim, w / 2 - 0.02]];
  b.geo(lathe(prof, seg), TYRE);
  // flasque : éventail à la couleur par sommet (centre sombre, bord clair), autant de triangles que le disque uni d'avant T185
  const [cc, cb] = JANTE_CUITE[model], zj = z0 - 0.01, pj = (k: number): V3 => [rim * Math.cos(k / seg * 2 * Math.PI), rim * Math.sin(k / seg * 2 * Math.PI), zj];
  for (let k = 0; k < seg; k++) { b.v([0, 0, zj], [0, 0, 1], cc); b.v(pj(k), [0, 0, 1], cb); b.v(pj(k + 1), [0, 0, 1], cb); }
  b.geo(new THREE.CircleGeometry(rim, seg).rotateY(Math.PI).translate(0, 0, -w / 2 + 0.02), 0x1d1e21);
  return b.build();
}

// roues fixes cuites dans un modèle d'un seul tenant (intermédiaire, lointain), avec leur copie miroir côté gauche
export const PIECE_ROUE = 5;
export function bakeWheels(f: Buf, wl: THREE.BufferGeometry, s: Spec) {
  const P = wl.attributes.position, N = wl.attributes.normal, C = wl.attributes.color, srgb = (k: number) => new THREE.Color(C.getX(k), C.getY(k), C.getZ(k)).getHex();   // getHex convertit déjà du linéaire en sRGB
  const piece = f.piece, bord = f.bord, place = placeRoue(s.axF, s.wz); f.bord = () => place;   // T1316 : où tourne la roue avant
  for (const ax of [s.axF, s.axR]) for (let k = 0; k < P.count; k += 3) {
    f.piece = ax === s.axF ? PIECE_ROUE : PIECE_ROUE + 1;
    for (const q of [0, 1, 2]) f.v([P.getX(k + q) + ax, P.getY(k + q) + s.wr, P.getZ(k + q) + s.wz], [N.getX(k + q), N.getY(k + q), N.getZ(k + q)], srgb(k + q));
    for (const q of [0, 2, 1]) f.v([P.getX(k + q) + ax, P.getY(k + q) + s.wr, -(P.getZ(k + q) + s.wz)], [N.getX(k + q), N.getY(k + q), -N.getZ(k + q)], srgb(k + q));
  }
  f.piece = piece; f.bord = bord;
}

// ---------- Assemblage d'un modèle ----------

export interface ModelGeo { coque?: THREE.BufferGeometry; trimHD: THREE.BufferGeometry; wheelHD: THREE.BufferGeometry; paint: THREE.BufferGeometry; glass: THREE.BufferGeometry; trim: THREE.BufferGeometry; lamps: THREE.BufferGeometry; wheel: THREE.BufferGeometry; roueDos?: THREE.BufferGeometry; paintA?: THREE.BufferGeometry; glassA?: THREE.BufferGeometry; trimA?: THREE.BufferGeometry; lampsA?: THREE.BufferGeometry; mid: THREE.BufferGeometry; far: THREE.BufferGeometry; spec: Spec }
export function buildModel(model: number): ModelGeo {
  const s = CAR_MODELS[model], B = makeBody(s);
  const o: Out = { paint: new Buf(), glass: new Buf(true), trim: new Buf(), lamps: new Buf(), simple: new Buf(), hd: new Buf() };
  lowerBody(B, o, 2, null); greenhouse(B, o, 2, null); details(B, o, model, 2);
  // modèle intermédiaire : un seul tampon, mêmes formes et mêmes feux, roues fixes
  const m = new Buf(), mo: Out = { paint: m, glass: m, trim: m, lamps: m, simple: m, hd: null };
  lowerBody(B, mo, 1, m); greenhouse(B, mo, 1, m); details(B, mo, model, 1); bakeWheels(m, wheelGeo(s, model, 1), s);
  // modèle proche allégé (T1080) : mêmes matières que le proche, sur les formes de l'intermédiaire, roues cuites dans les garnitures
  const a: Out = { paint: new Buf(), glass: new Buf(true), trim: new Buf(), lamps: new Buf(), simple: new Buf(), hd: null };
  lowerBody(B, a, 1, null); greenhouse(B, a, 1, null); details(B, a, model, 1, true); bakeWheels(a.trim, wheelGeo(s, model, 1), s);
  // modèle lointain : un seul tampon, roues fixes, feux en aplats
  const f = new Buf(), fo: Out = { paint: f, glass: f, trim: f, lamps: f, simple: f, hd: null };
  lowerBody(B, fo, 0, f); greenhouse(B, fo, 0, f); bakeWheels(f, wheelGeo(s, model, 0), s);
  if (model === 0) { decal(B, f, 0xc81414, cylR(-1.6), 0.5, 1.22, K_(1.0), K_(1.08), 3, 1); decal(B, f, 0xe8ecf2, cylF(1.95), 0.8, 1.47, K_(0.81), K_(0.86), 3, 1); }
  else { decal(B, f, 0xc81414, cylR(-1.5), 0.6, 1.12, K_(0.74), K_(0.97), 3, 1); decal(B, f, 0xe8ecf2, cylF(1.7), 0.72, 1.66, K_(0.62), K_(0.77), 3, 1); }
  return { coque: coque(B, model), trimHD: o.trim.plus(o.hd!).build(true), wheelHD: wheelHD(s, model), paint: o.paint.build(), glass: o.glass.build(), trim: o.trim.plus(o.simple).build(true), lamps: o.lamps.build(), wheel: wheelHD(s, model, true), roueDos: wheelGeo(s, model, 1), paintA: a.paint.build(), glassA: a.glass.build(), trimA: a.trim.plus(a.simple).build(true), lampsA: a.lamps.build(), mid: m.build(), far: f.build(), spec: s };
}

// Teinte par instance appliquée seulement à une partie des sommets (masque calculé sur la couleur de sommet) :
// feux arrière rouges (s'allument au freinage) ou peinture blanche du modèle lointain.
function maskedTint<M extends THREE.Material>(m: M, mask: string): M {
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
#ifdef USE_INSTANCING_COLOR
  vColor.rgb = color.rgb * mix(vec3(1.0), instanceColor.rgb, ${mask});
#endif`);
  };
  m.customProgramCacheKey = () => mask; return m;
}

// Vernis bon marché (T38, après revue : le `clearcoat` de MeshPhysicalMaterial coûtait 5 à 7 % capot plein cadre et délavait la
// teinte). On ajoute à un matériau standard, sans aucune lecture de texture de plus : le reflet d'environnement déjà lu pour la
// couche de base, repris avec le Fresnel d'un vernis (4 % de face, presque tout en incidence rasante : capot et pavillon renvoient
// le ciel), et un éclat net du soleil (lobe à la puissance 64 par carrés successifs, première lumière directionnelle, sans ombre
// portée). `mask` : expression GLSL du sommet (vec2 : part du reflet du ciel, part de l'éclat du soleil) qui dit où le vernis
// s'applique (niveaux lointains, tout peints dans un seul maillage) ; null : partout. Les deux gains y sont multipliés par sommet :
// par pixel, une multiplication de moins qu'avec un masque commun. Épave (T66) : sa teinte d'instance a le rouge négatif ; la peinture calcinée ne reflète presque plus rien.
function vernis<M extends THREE.MeshStandardMaterial>(m: M, mask: string | null, vitrage = '0.0'): M {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => { avant.call(m, sh, r); Object.assign(sh.uniforms, VERNIS_U);
    // `vitre` (0 ou 1, vitrage cuit seulement) : pas de soleil direct (ni l'éclat du vernis, ni, dans `ombreCuite`, la lumière du pixel)
    if (mask) { sh.vertexShader = 'varying vec2 vVernis; uniform float toneMappingExposure;\n' + sh.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
 float vitre = ${vitrage}, partVernis = ${mask};
 vVernis = vec2( ${VERNIS_ENV.toFixed(2)} * max( partVernis, vitre * ${VERNIS_VITRE.toFixed(2)} ), ${VERNIS_SOLEIL.toFixed(2)} * partVernis );`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vColor.rgb *= mix( vec3( 1.0 ), mix( vec3( ${TEINTE_NUIT.map(v => v.toFixed(2)).join(', ')} ), vec3( ${TEINTE_VITRE.map(v => v.toFixed(2)).join(', ')} ), clamp( toneMappingExposure * 2.0 - 1.0, 0.0, 1.0 ) ), vitre );`); sh.fragmentShader = 'varying vec2 vVernis;\n' + sh.fragmentShader; }
    sh.fragmentShader = VERNIS_PARS + sh.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#ifdef USE_ENVMAP\n radiance = radiance.ggg;\n#ifdef NEIGE\n float nu = 1.0 - smoothstep( 0.4, 0.8, roughnessFactor );   // sous la neige, la lumière garde sa couleur\n iblIrradiance = mix( iblIrradiance, iblIrradiance.ggg, nu ); irradiance = mix( irradiance, irradiance.ggg, nu );\n#else\n iblIrradiance = iblIrradiance.ggg; irradiance = irradiance.ggg;\n#endif\n#endif').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if defined( USE_ENVMAP ) && NUM_DIR_LIGHTS > 0
 { float vf = 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), vf2 = vf * vf; vf = 0.04 + 0.96 * vf2 * vf2 * vf;
   float vs = saturate( dot( reflect( - geometryViewDir, geometryNormal ), directionalLights[ 0 ].direction ) ); vs *= vs; vs *= vs; vs *= vs; vs *= vs; vs *= vs; vs *= vs;
   ${SOLEIL_VERNIS}
   reflectedLight.directSpecular *= 0.4;
#ifdef USE_FOG
   vs *= vAir.z;
#endif
${vernisPixel(mask ? 'vVernis.x' : VERNIS_ENV.toFixed(2), mask ? `( vVernis.x * ${(1 / VERNIS_ENV).toFixed(4)} )` : '1.0')}   reflectedLight.indirectSpecular += vf3 + directionalLights[ 0 ].color * ( vs * ${mask ? 'vVernis.y' : VERNIS_SOLEIL.toFixed(2)} ); }
#endif
 if ( vColor.r < 0.0 ) { reflectedLight.indirectSpecular *= 0.12; reflectedLight.directSpecular *= 0.12; }`).replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = abs( diffuseColor.rgb );'); };
  m.customProgramCacheKey = () => 'vernis|' + cle + '|' + (mask ?? '') + '|' + vitrage; return m;
}

// T47 — matière par sommet du modèle détaillé : l'attribut `rm` porte rugosité et métal (chrome, alu brossé, noir laqué, cuir,
// gomme… dans un seul matériau, donc un seul appel de dessin), et le reflet d'environnement est renforcé sur le métal seulement
// (l'ambiance de la scène, à 0,6, laisserait le chrome gris). `tourne` : roues — la rotation de la roue est appliquée dans le
// vertex shader aux sommets marqués (rm.z = 1) ; les étriers de frein (rm.z = 0) ne tournent pas, et de leurs deux copies
// (avant et arrière de l'axe) seule celle de l'arrière de la voiture est gardée, selon le côté de la roue (aTour.y).
function parSommet<M extends THREE.MeshStandardMaterial>(m: M, tourne: boolean): M {
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec3 rm;\nvarying vec2 vRM;\n' + (tourne ? 'attribute vec3 aTour;\n' : '') + sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vRM = rm.xy;' + (tourne ? `\n if ( abs( aTour.y ) > 1.5 ) { vColor.rgb = vColor.rgb * 0.3 + 0.012; vRM = vec2( 0.9, 0.0 ); }` : ''));
    if (tourne) sh.vertexShader = sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n float tA = aTour.x * step( 0.5, rm.z ), tC = cos( tA ), tS = sin( tA ); mat2 tM = mat2( tC, tS, - tS, tC ); objectNormal.xy = tM * objectNormal.xy;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.xy = tM * transformed.xy;\n // pneu à plat (aTour.z : hauteur de jante qui reste, 0 pour un pneu gonflé) : la gomme s\'écrase sous la roue et déborde\n if ( aTour.z > 0.0 && transformed.y < - aTour.z ) { transformed.z += sign( transformed.z ) * ( - aTour.z - transformed.y ) * 0.55; transformed.y = - aTour.z; }\n if ( rm.z < 0.5 && position.x * aTour.y > 0.0 ) transformed = vec3( 0.0 );\n if ( abs( aTour.y ) > 2.5 && rm.z > 0.9 ) transformed = vec3( 0.0 );');
    sh.fragmentShader = 'varying vec2 vRM;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = vRM.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = vRM.y;')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n#ifdef USE_ENVMAP\n radiance *= 1.0 + vRM.y * ${ENV_METAL.toFixed(2)};\n#endif`);
  };
  m.customProgramCacheKey = () => 't47|' + tourne; return m;
}

// T200 (B172) — une voiture dans une ombre cuite du sol n'est plus éclairée comme au soleil. Comme les personnes (`ombreRecue`,
// personnages/materiaux.ts), chaque sommet lit une fois leur copie de la couche d'ombre cuite (`OMBRE_U`), au point du sol que
// le même rayon de soleil atteint, et `vSoleil` (0 à l'ombre, 1 au soleil) coupe la lumière directe du pixel : diffus et éclat
// de Three.js (par `RE_Direct`, redirigé comme le fait le sol), et l'éclat net du vernis. L'ambiance et le reflet du ciel
// restent : c'est ce que garde aussi le sol à l'ombre. La valeur ne dépend que du point du monde : les quatre niveaux d'une même
// voiture lisent la même chose, rien ne saute à une bascule, et le bord d'une ombre traverse la caisse en dégradé (interpolé
// entre sommets, aucun seuil). Trois gardes, en rampes et non en marches :
//  - hors de la place la couche n'existe pas (la lecture rendrait son dernier texel, étiré à l'infini) : plein soleil, joint
//    sur `OMBRE_BORD` mètres en deçà du bord ;
//  - en l'air (looping, chute), l'ombre du sol ne vaut plus : elle s'efface entre `OMBRE_AIR` m de hauteur du sommet (au sol,
//    le plus haut sommet d'un véhicule, pilote et moto cabrée compris, est en dessous).
//  - une voiture garée a sa propre ombre cuite dans la couche (T172) : lue telle quelle, toute sa caisse y tomberait. Elle lit
//    donc le sol là où le rayon venu du soleil entre sous elle : chaque sommet recule vers le soleil jusqu'à sortir de la boîte
//    `GAREE_BOITE` (demi-longueur, demi-largeur ; elle couvre les deux modèles de `GAREE_OMBRE`) élargie de `GAREE_MARGE` de
//    chaque côté (le flou de la couche, compté en travers du bord et non le long du rayon). L'ombre des arbres et des immeubles lui arrive ainsi comme aux autres, la sienne non. Elle se reconnaît sans
//    attribut : sa matrice d'instance, et celle de ses roues, est étirée de `GAREE_ECH` en hauteur (3 mm au pavillon).
// Limite, la même que pour les personnes : un sommet plus haut que ce qui porte l'ombre (le toit d'une voiture qui longe une
// voiture garée ou une balustrade du côté du soleil) lit quand même cette ombre.
// Un matériau par ligne de `buildFleet` : aucun programme de plus (la clé change pour tous ceux qui en partagent un), aucun
// attribut (la position du monde vient de la matrice d'instance), une unité de texture du nuanceur de sommets.
export const OMBRE_BORD = 2, OMBRE_AIR = [2.6, 4.2], GAREE_ECH = 1.002, GAREE_BOITE = [2.4, 1.0], GAREE_MARGE = 0.6;
const OMBRE_K = { value: new THREE.Vector4(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, SH.dx * SH.k, SH.dy * SH.k) };
const SOLEIL_SOL = [SH.dx / Math.hypot(SH.dx, SH.dy), SH.dy / Math.hypot(SH.dx, SH.dy)].map(v => v.toFixed(5));
export function ombreCuite<M extends THREE.MeshStandardMaterial>(m: M): M {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => { avant.call(m, sh, r);
    const verni = sh.vertexShader.includes('varying vec2 vVernis;');
    sh.uniforms.uOmbre = OMBRE_U; sh.uniforms.uOmbreK = OMBRE_K; Object.assign(sh.uniforms, ECLAIRS_U);
    sh.vertexShader = 'uniform sampler2D uOmbre; uniform vec4 uOmbreK; varying float vSoleil; varying float vPhare;\n' + ECLAIRS_GLSL + sh.vertexShader.replace('#include <project_vertex>', `{ vec4 pO = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
 pO = instanceMatrix * pO;
#endif
 vec3 P = ( modelMatrix * pO ).xyz;
 float hs = max( P.y, 0.0 ), gx = P.x + uOmbreK.z * hs, gz = P.z - uOmbreK.w * hs;
#ifdef USE_INSTANCING
 if ( dot( instanceMatrix[ 1 ].xyz, instanceMatrix[ 1 ].xyz ) > ${((1 + GAREE_ECH * GAREE_ECH) / 2).toFixed(5)} ) {
  float axx = instanceMatrix[ 0 ].x, axz = instanceMatrix[ 0 ].z, azx = instanceMatrix[ 2 ].x, azz = instanceMatrix[ 2 ].z, rx = pO.x - instanceMatrix[ 3 ].x, rz = pO.z - instanceMatrix[ 3 ].z;
  float sx = ${SOLEIL_SOL[1]} * axz - ${SOLEIL_SOL[0]} * axx, sz = ${SOLEIL_SOL[1]} * azz - ${SOLEIL_SOL[0]} * azx, lx = rx * axx + rz * axz, lz = rx * azx + rz * azz;
  sx = abs( sx ) < 0.001 ? 0.001 : sx; sz = abs( sz ) < 0.001 ? 0.001 : sz;
  float recul = max( min( ( ${(GAREE_BOITE[0] + GAREE_MARGE).toFixed(2)} * sign( sx ) - lx ) / sx, ( ${(GAREE_BOITE[1] + GAREE_MARGE).toFixed(2)} * sign( sz ) - lz ) / sz ), 0.0 );
  gx = P.x - ${SOLEIL_SOL[0]} * recul; gz = P.z + ${SOLEIL_SOL[1]} * recul;
 }
#endif
 float ou = 0.5 + gx * uOmbreK.x, ov = 0.5 + gz * uOmbreK.y;
 float dedans = clamp( ( 0.5 - abs( ou - 0.5 ) ) * ${(2 * WORLD.halfW / OMBRE_BORD).toFixed(2)}, 0.0, 1.0 ) * clamp( ( 0.5 - abs( ov - 0.5 ) ) * ${(2 * WORLD.halfH / OMBRE_BORD).toFixed(2)}, 0.0, 1.0 ) * clamp( ( ${OMBRE_AIR[1].toFixed(2)} - P.y ) * ${(1 / (OMBRE_AIR[1] - OMBRE_AIR[0])).toFixed(4)}, 0.0, 1.0 );
 float sol = 1.0 - texture2D( uOmbre, vec2( ou, ov ) ).r * dedans;
 vSoleil = sol${verni ? ' * ( 1.0 - vitre );\n vVernis.y *= sol' : ''};
 // T395 : les phares de la voiture de derrière ou d'en face (decor/eclairs.ts)
 vec3 nPh = objectNormal;
#ifdef USE_INSTANCING
 nPh = mat3( instanceMatrix ) * nPh;
#endif
 vPhare = uPharesN > 0 ? phareRecu( P, normalize( mat3( modelMatrix ) * nPh ) ) : 0.0; }
#include <project_vertex>`);
    // l'éclat du vernis : par sommet là où ses gains le sont déjà (niveaux d'une pièce), sinon une multiplication par pixel
    const eclat = 'directionalLights[ 0 ].color * ( vs * ';
    if (!verni && sh.fragmentShader.includes(eclat)) sh.fragmentShader = sh.fragmentShader.replace(eclat, 'directionalLights[ 0 ].color * ( vSoleil * vs * ');
    sh.fragmentShader = 'varying float vSoleil; varying float vPhare;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 reflectedLight.directDiffuse += ( abs( diffuseColor.rgb ) + 0.03 ) * ${eclairTeinte(ECLAIRS.tole)} * vPhare;`).replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
void RE_Direct_Ombre( in IncidentLight lumiere, const in vec3 gP, const in vec3 gN, const in vec3 gV, const in vec3 gC, const in PhysicalMaterial matiere, inout ReflectedLight recue ) {
	lumiere.color *= vSoleil; RE_Direct_Physical( lumiere, gP, gN, gV, gC, matiere, recue ); }
#undef RE_Direct
#define RE_Direct RE_Direct_Ombre`);
    if (!sh.vertexShader.includes('vSoleil = sol') || !sh.fragmentShader.includes('RE_Direct_Ombre')) throw new Error('voitures : ombre cuite'); };
  m.customProgramCacheKey = () => 'ombre|' + cle; return m;
}

// ---------- Flotte : toutes les voitures, instanciées ----------

export interface Fleet {
  // steer : braquage de la simulation (estimé du lacet si absent) ; `braquageVu` en fait l'angle dessiné, lissé par `commit` ; roll, pitch : caisse. La vitesse (rotation des roues, feux stop) est déduite des positions.
  set(i: number, x: number, y: number, h: number, steer?: number, roll?: number, pitch?: number): void;
  /** voiture dans le looping (shared/looping.ts, PoseTour) : hauteur des roues, cabré, lacet dans le plan de la piste ; 0, 0, 0 au sol */
  tour(i: number, z: number, p: number, l: number, r: number): void;
  /** Vitesse (m/s) des roues arrière qui patinent sur place, en plus de l'allure de la voiture. */
  patine(i: number, v: number): void;
  /** la moto sur une roue (shared/cabre.ts) : angle, positif roue avant en l'air ; elle pivote sur l'axe de la roue posée */
  cabre(i: number, a: number): void;
  /** attitude du pilote de la moto (cars-moto.ts) : déhanché de −1 (gauche) à 1 (droite), couché, relevé (0 à 1) */
  pilote(penche: number, couche: number, releve: number): void;
  /** qui se voit au volant (T128, `auVolant` de cars-conducteur.ts) : 0 personne, sinon 1 + l'allure du conducteur ; la moto montre
   *  son pilote dès que ce nombre n'est pas nul. Jamais montré dans une épave. */
  conduit(i: number, qui: number): void;
  commit(dt: number): void;
  /** voiture heurtée (T67) : mouvement de toute la voiture et de sa caisse (`secousse`, null au repos) ; suie : 0 propre, 2 épave (calcinée et mate, feux éteints) */
  boum(i: number, s: Secousse | null, suie: number): void;
  /** ce qui est cassé sur la voiture (shared/dommages.ts, `visible`) ; 0 : neuve. roue (B140) : la roue qu'une épave a perdue, dans
   *  l'ordre de `APLAT_XY` (shared/dommages.ts, `rouePerdue`), −1 si elle a ses quatre roues */
  degats(i: number, m: number, roue?: number): void;
  /** volet du DRS de la monoplace i (T759) : 0 fermé, 1 ouvert ; sans effet sur une voiture abîmée */
  volet(i: number, k: number): void;
  /** niveau de détail affiché à la dernière image : 3 détaillé (T47), 2 proche, 1 intermédiaire, 0 lointain, −1 coque (T112, voiture garée très loin) */
  lod(i: number): number;
  /** voiture que la caméra suit (celle qu'on conduit), −1 si aucune : toujours détaillée, quelle que soit la distance de la caméra */
  suivie(i: number): void;
  /** point autour duquel la caméra tourne (le personnage, ou la voiture conduite) et son recul habituel : les distances des niveaux de détail se
   *  prennent de là, pour que tourner sur place n'en change aucun (T1080) */
  centre(x: number, y: number, recul: number): void;
  /** T177 (B303) : taille de la voiture, 1 entière, 0 pas dessinée (`fonduBout`, cars-bouts.ts : la circulation s'efface au bout de ses rues) */
  fond(i: number, k: number): void;
  /** Monde de Noël : les voitures prises dans la glace passent aux distances courtes, GEL_NEAR et GEL_MID. */
  figees(on: boolean): void;
}
// T185 (B412) : part (0 à 1) de l'ombre d'une voiture proche que la carte d'ombre ne rend pas, et que la tache étirée doit donc
// rendre à sa place. L'ombre réelle n'existe que là où deux choses se recouvrent : la boîte de la lumière, centrée sur le joueur
// (±OMBRE_DEMI en travers du soleil, ±OMBRE_DEMI / sin(hauteur) le long de son azimut : 47 m à 30°), et ce qui reçoit l'ombre, le
// sol de la place (`decor/sol.ts` ; ni le sol lointain ni celui des zones ne la reçoivent). 0 : l'ombre tient tout entière dedans,
// pas de tache ; 1 : rien n'en est rendu, la tache entière. Entre les deux (la voiture chevauche un bord, sur sa propre largeur),
// la part de l'étendue de l'ombre qui dépasse le bord : la tache sort de sous la caisse pendant que le bord coupe l'ombre réelle,
// sans seuil, donc sans bascule ni clignotement (un cercle de 23 m puis une boîte rognée de 2,6 m donnaient deux ombres l'une sur
// l'autre, ou aucune hors de la place). (x, y, h) : la voiture ; hl, hw : sa demi-longueur et sa demi-largeur.
// OMBRE_H (B138) : hauteur (m) dont la tache d'ombre portée s'allonge, celle de l'épaule de la caisse (1,35 du temps de l'ellipse)
export const OMBRE_H = 1.2;
const OP = [0, 0, 0, 0], OMBRE_LONG = OMBRE_DEMI * Math.sqrt(1 + SH.k * SH.k);
const depasse = (p: number, w: number, lim: number): number => (Math.abs(p) + w - lim) / (2 * w);
export function ombreSansSol(x: number, y: number, h: number, hl: number, hw: number): number {
  const c = Math.cos(h), s = Math.sin(h), e = OMBRE_H * SH.k / 2, dx = x - OMBRE_CENTRE.x, dy = y - OMBRE_CENTRE.y;
  // le soleil dans le repère de la voiture : en long, en travers
  const cl = Math.abs(SH.dx * c + SH.dy * s), ct = Math.abs(SH.dy * c - SH.dx * s);
  return Math.min(1, Math.max(0,
    depasse(dx * SH.dy - dy * SH.dx, ct * hl + cl * hw, OMBRE_DEMI), depasse(dx * SH.dx + dy * SH.dy + e, cl * hl + ct * hw + e, OMBRE_LONG),
    depasse(x + SH.dx * e, Math.abs(c) * hl + Math.abs(s) * hw + SH.dx * e, WORLD.halfW), depasse(y + SH.dy * e, Math.abs(s) * hl + Math.abs(c) * hw + SH.dy * e, WORLD.halfH)));
}
export const TRAFFIC_COLORS = [0xe8e6e1, 0x23262b, 0x8d9299, 0x2c4a7a, 0x7a1f24, 0xd8d2c2, 0x3d4a42, 0x9a6b3a, 0x5b6068, 0xc8ccd2];
// Niveaux de détail, les mêmes pour une voiture qui roule et une voiture garée (T1080) : proche (au plus NEAR_MAX voitures), intermédiaire jusqu'à MID_DIST, lointain au-delà. Hystérésis : une
// voiture garde son niveau tant qu'elle ne s'est pas éloignée de HYST mètres de plus, pour éviter les bascules répétées.
export const NEAR_MAX = 10, NEAR_DIST = 32;
const MID_DIST = 60, HYST = 5;
// T47 — modèle détaillé : parmi les voitures proches, les HD_MAX plus près de la caméra à moins de HD_DIST (la voiture qu'on
// conduit est à ~9 m de la caméra) échangent garnitures et roues contre leur version détaillée ; peinture, vitres et feux sont
// communs. Le coût en triangles est ainsi borné à deux voitures, où que l'on soit (parking, circulation dense).
export const HD_MAX = 2, HD_DIST = 16, HD_HYST = 4;
const ENV_METAL = 1.6;   // gain du reflet d'environnement sur le métal du modèle détaillé
// T38 : couche de base de la peinture (tous niveaux), gains du vernis (reflet d'environnement, éclat du soleil), intensité de
// la carte d'environnement sur les vitres des voitures proches
// T224 (B454) : le vitrage cuit des niveaux d'un seul tenant est opaque, peint et verni comme la carrosserie. Le soleil direct y
// posait ce qu'aucune vitre ne rend : une clarté mate et un large éclat (rugosité 0,32), jusqu'à onze fois la vitre d'à côté quand la
// caméra passait dans cet éclat. T185 ne le corrigeait qu'à contre-jour, par le rayon réfléchi. Il n'en reçoit donc plus rien, à
// aucun azimut ; il garde le ciel, à VERNIS_VITRE du vernis (la vitre proche, transparente, n'en rend que les deux tiers).
// TEINTE_VITRE : les teintes cuites doivent rester bleues pour être reconnues ; ce qu'on voit au travers d'une vitre est un habitacle
// beige et gris. La couleur est donc réchauffée ici, par sommet, une fois le vitrage reconnu. TEINTE_NUIT : la nuit, la lumière rouge du festival ferait de ce
// brun des vitres rouges ; la vitre proche y est sombre et neutre. L'exposition du rendu dit l'heure, comme pour le soleil (soleil.ts).
export const VERNIS_VITRE = 0.68, TEINTE_VITRE = [2.3, 1.15, 0.5], TEINTE_NUIT = [0.55, 0.52, 0.5];
const PAINT_METAL = 0.25, PAINT_ROUGH = 0.32, VERNIS_ENV = 2.6, VERNIS_SOLEIL = 0.8, GLASS_ENV = 1.6, F1_ENV = 1.3;
const MASQUE_LOIN = 'step(0.99, min(color.r, min(color.g, color.b)))', VITRAGE_LOIN = 'color.r * 1.5 <= color.b && color.b >= 0.03', VITRE_LOIN = 'step( color.r * 1.5, color.b ) * step( 0.03, color.b )';

// stillFrom (T39) : à partir de cet indice, les voitures sont garées et ne bougent jamais : assise au sol calculée une fois. T1080
// (propriétaire, 30 déc.) : mêmes distances que la circulation ; de T39 à T1080 elles n'étaient proches qu'à 9 m, intermédiaires qu'à 26 m.
// Au-delà de COQUE_DIST m (75), une voiture garée n'est plus dessinée au niveau lointain (revue du 20 déc., règle 3b : ~850 triangles
// par voiture, et de la place on en voyait plusieurs à plus de 100 m) mais en coque (T112, B108 : `cars-coque.ts`) ; à 75 m elle fait une trentaine de pixels de long sur l'iPhone.
// GEL_NEAR, GEL_MID : les seuils d'avant T1080, gardés aux voitures prises dans la glace de Noël (budget de triangles de ce monde).
const GEL_NEAR = 9, GEL_MID = 26;
// L'ombre d'une voiture garée de la place est cuite dans le sol (T172), qui garde la plus sombre des deux ombres : l'ombre dynamique
// n'y apporte que son bord net, de près. Au-delà de GAREE_PORTE m, la voiture n'est donc pas dessinée dans la carte d'ombre.
// Dans les rues, où rien n'est cuit, même règle, pour le temps d'image : au-delà, il ne lui reste que la tache de contact sous la caisse.
const GAREE_PORTE = 9;
// Une voiture garée, intacte, à plus de ALLEGE m (T1080) est dessinée par le modèle proche allégé : mêmes matières, formes
// de l'intermédiaire. Elle repasse au proche entier à moins de ALLEGE - ALLEGE_HYST,
// à 16 m, le seuil du modèle détaillé : une seule bascule au lieu de deux.
export const ALLEGE = 19, ALLEGE_HYST = 3;
// La caméra tourne autour du joueur tant qu'elle n'en est pas à plus de son recul habituel et de cette marge, en mètres (secousse, relief).
const PIVOT_MARGE = 1.5;
// T1080 : chaque maillage de la flotte est indexé (`soudee`) : mêmes triangles, même image, trois à cinq fois moins de sommets.
const souder = (g: ModelGeo): ModelGeo => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v instanceof THREE.BufferGeometry ? soudee(v) : v])) as unknown as ModelGeo;
// aiFrom (T39) : à partir de cet indice, les voitures de la circulation automatique, puis les voitures garées : niveau intermédiaire
// jusqu'à MID_AI m seulement, le lointain au-delà (60 m pour les voitures partagées). C'est ce qui paie les voitures ajoutées :
// à 45 m une voiture fait une cinquantaine de pixels de long sur l'iPhone, et le niveau lointain (~850 triangles) y suffit.
const MID_AI = 45;
// Voiture abîmée (shared/dommages.ts) : tout est dans les shaders des voitures, à partir de douze nombres par instance ; aucune géométrie
// ni aucun appel de dessin de plus, et une voiture intacte ne paie qu'un test par sommet. Au sommet : panneaux enfoncés, capot
// plié, rétroviseurs et feux retirés. Au pixel : plis de la tôle (relief), éraflures jusqu'au métal, vitres étoilées ou brisées.
const PLAT = 0.075;                                 // m : un pneu à plat s'affaisse d'autant
// Épave (T126 ; B143, B140). Le quatrième nombre de `aBosse2` porte l'état de l'épave pour tous les maillages de la voiture :
// 1 si elle est calcinée, plus 2 × (1 + la roue perdue, dans l'ordre des roues de la flotte : avant droite, avant gauche, arrière
// droite, arrière gauche). Calcinée : plus aucun vitrage (toit et pare-brise compris, il n'en reste que des dents noircies), garnitures,
// sellerie, feux et roues couverts de suie, et la tôle rougeoie près de ses deux foyers (moteur, habitacle ; pas de lumière ajoutée).
// Roue perdue : aux niveaux d'un seul tenant ses sommets sont repliés ; au niveau proche elle est réduite à son moyeu, sur lequel le
// coin de la caisse repose.
// Moyeu d'une roue perdue (T177, B314) : la roue garde son disque de frein, son étrier, son moyeu et ses goujons, à leur taille,
// et replie pneu, jante et rayons (c'était toute la roue rapetissée : une roue minuscule vue de près). Le coin de la caisse repose
// sur le disque. JANTE : rayon de la jante en part du rayon de la roue, par modèle ; DISQUE : rayon du disque en part de la jante ;
// RESTE : marque `rm.z` des sommets qui restent (ils tournent comme la roue ; 0 : étrier, fixe ; 1 : tout ce qui part avec la roue).
export const JANTE = [0.74, 0.66], DISQUE = 0.87, RESTE = 0.75;
export const moyeu = (model: number): number => (JANTE[model] ?? JANTE[1]) * DISQUE;
export const etatEpave = (suie: number, roue: number, qui = 0) => (suie > 1 ? 1 : 0) + 2 * (roue + 1) + 16 * (suie > 1 ? 0 : qui);
const SUIE = '0.08', LUEUR = 0.3;
const FEU = { value: 0 };                           // s : horloge du rougeoiement, commune à tous les matériaux
const EPAVE_GLSL = 'mod( aBosse2.w, 2.0 ) > 0.5';
const CRAN = [0, 0.42, 0.74, 1];                    // enfoncement d'un panneau selon son cran
const BOSSE_SOMMET = `
 // aBosse : avant gauche, avant droit, flanc gauche, flanc droit ; aBosse2 : arrière gauche, arrière droit, rétroviseurs partis (1 gauche + 2 droit)
 float bosseF = 0.0;
 if ( aBosse.x + aBosse.y + aBosse.z + aBosse.w + aBosse2.x + aBosse2.y + aBosse2.z > 0.0 ) {
  float bG = smoothstep( 0.35, - 0.35, position.z ), bL = step( position.z, 0.0 );
  float bAv = smoothstep( 0.8, 1.75, position.x ) * mix( aBosse.y, aBosse.x, bG ), bAr = smoothstep( 0.8, 1.75, - position.x ) * mix( aBosse2.y, aBosse2.x, bG );
  float bFl = smoothstep( 0.45, 0.8, abs( position.z ) ) * ( 1.0 - smoothstep( 0.75, 1.35, abs( position.x ) ) ) * mix( aBosse.w, aBosse.z, bL );
  float o1 = sin( position.x * 4.3 + position.z * 3.1 + position.y * 1.7 ), o2 = sin( position.z * 4.1 - position.y * 1.9 + position.x * 1.3 + 0.8 );
  transformed.x += ( bAr * smoothstep( 1.4, 2.1, - position.x ) - bAv * smoothstep( 1.4, 2.1, position.x ) ) * ( 0.17 + 0.09 * o2 );
  // capot et malle : pliés en dos d'âne ; le pare-chocs pend
  float bH = smoothstep( 0.7, 0.85, position.y ) * ( 1.0 - smoothstep( 1.15, 1.3, position.y ) );
  transformed.y += ( bAv + bAr ) * ( bH * ( 0.13 + 0.05 * o2 ) * exp( - pow( ( abs( position.x ) - 1.62 ) / 0.24, 2.0 ) ) + 0.035 * o1 - 0.05 * ( 1.0 - bH ) * smoothstep( 1.7, 2.2, abs( position.x ) ) );
  transformed.z -= sign( position.z ) * ( bFl * ( 0.11 + 0.05 * o1 ) * smoothstep( 1.25, 0.8, position.y ) + ( bAv + bAr ) * 0.05 * ( 1.0 + o2 ) * smoothstep( 0.4, 0.8, abs( position.z ) ) );
  bosseF = max( bFl, max( bAv, bAr ) );
  if ( aPiece.x > 0.5 && aPiece.x < 1.5 && ( aBosse2.z > 2.5 || abs( aBosse2.z - 2.0 + bL ) < 0.5 ) ) transformed = vec3( 0.0, 0.5, 0.0 );
 }`;
// Volet du DRS (T759) : une monoplace qui l'ouvre porte −1 (ouvert) à 0 (fermé) à la place de ses rétroviseurs partis ; elle n'a pas de
// dégâts en course. Le volet se couche de 34° autour de son bord arrière, l'air passe dessous. Ses sommets ont aPiece = (0, 1) ;
// ceux de la direction de la moto (-1, 1) ne sont pas un volet (T1316).
export const VOLET_AXE = [-2.36, 1];
const VOLET_SOMMET = `
 if ( aBosse2.z < 0.0 && abs( aPiece.x ) < 0.5 && aPiece.y > 0.5 ) {
  float vA = - 0.6 * aBosse2.z; vec2 vO = vec2( ${VOLET_AXE[0].toFixed(2)}, ${VOLET_AXE[1].toFixed(2)} ), vD = transformed.xy - vO;
  transformed.xy = vO + vec2( cos( vA ) * vD.x - sin( vA ) * vD.y, sin( vA ) * vD.x + cos( vA ) * vD.y );
 }`;
const VITRE_SOMMET = '( aPiece.x < 1.5 ? 0.0 : aPiece.x < 2.5 ? aVitre.x : aPiece.x < 3.5 ? ( position.z < 0.0 ? aVitre.y : aVitre.z ) : aVitre.w )';
type Partie = 'tole' | 'vitre' | 'feu' | 'garniture' | 'loin';
// Teinte d'instance d'une épave, par modèle : un rouge négatif la distingue d'une peinture (`vernis`), et sa valeur donne ses foyers au
// pixel sans attribut ni programme de plus. L'écart ne se voit pas : 0,01 en linéaire, sur une tôle noire.
export const ROUGE_EPAVE = [-0.02, -0.02, -0.025, -0.03];
const seuilEpave = (m: number): string => ((ROUGE_EPAVE[m] + ROUGE_EPAVE[m - 1]) / 2).toFixed(4);
function cabosse<M extends THREE.Material>(m: M, partie: Partie, lueur = 0): M {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey(), pixel = partie === 'tole' || partie === 'vitre' || partie === 'loin';
  m.onBeforeCompile = (sh, r) => { avant.call(m, sh, r);
    const braque = partie !== 'vitre' && partie !== 'feu';   // T1316 : ce qui tourne avec la direction
    sh.vertexShader = `attribute vec2 aPiece; attribute vec4 aBosse; attribute vec4 aBosse2; attribute vec4 aVitre;\n${braque ? BRAQUE_TETE : ''}${partie === 'garniture' || partie === 'loin' ? CONDUCTEUR_TABLES + '\n' : ''}${pixel ? 'varying vec4 vBosse;\n' : ''}${partie === 'vitre' ? 'varying vec3 vBris;\n' : ''}` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${braque ? BRAQUE_NORMALE : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${braque ? '\n' + BRAQUE_SOMMET : ''}${BOSSE_SOMMET}${partie === 'garniture' || partie === 'loin' ? VOLET_SOMMET : ''}
 ${pixel ? 'vBosse = vec4( position, bosseF );' : ''}
 ${partie === 'vitre' ? `vBris = vec3( aPiece, ${EPAVE_GLSL} ? 3.0 : ${VITRE_SOMMET} );` : ''}
 ${partie === 'loin' ? `if ( ${EPAVE_GLSL} ) {
  // épave : tout le vitrage cuit (teinte du ciel : toit et coque compris, qui ne portent pas de marque de vitre) noircit et ne reflète plus
  if ( ${VITRAGE_LOIN} ) { vColor.rgb *= 0.1;${sh.vertexShader.includes('vVernis') ? ' vVernis = vec2( 0.0 );' : ''} }
 } else if ( aPiece.x > 1.5 && aPiece.x < ${PIECE_ROUE - 0.5} ) { float bv = ${VITRE_SOMMET}; if ( bv > 1.5 ) vColor.rgb *= 0.1; else if ( bv > 0.5 ) vColor.rgb = mix( vColor.rgb, vec3( 0.5 ), 0.5 ); }` : ''}
 ${partie === 'feu' ? `if ( bosseF > 0.7 && abs( position.x ) > 1.4 ) transformed = vec3( 0.0, 0.5, 0.0 );
 if ( ${EPAVE_GLSL} ) vColor.rgb *= 0.06;` : ''}
 ${partie === 'garniture' ? `if ( ${EPAVE_GLSL} ) { vColor.rgb = vColor.rgb * ${SUIE} + 0.006;${sh.vertexShader.includes('vRM') ? ' vRM = vec2( 0.95, 0.0 );' : ''} }${conducteurGLSL(EPAVE_GLSL)}` : ''}
 ${partie === 'loin' ? `// buste du pilote de la monoplace au niveau intermédiaire (B321) : replié sans conducteur, jamais verni comme une vitre
 if ( aPiece.x > ${PIECE_CONDUCTEUR - 0.5} ) {${sh.vertexShader.includes('vVernis') ? ' vVernis = vec2( 0.0 );' : ''}${conducteurGLSL(EPAVE_GLSL)}
 } else if ( aPiece.x > ${PIECE_ROUE - 0.5} ) {
  // roue cuite : repliée si l'épave l'a perdue ; jante couverte de suie
  if ( abs( ( aPiece.x - ${PIECE_ROUE}.0 ) * 2.0 + step( position.z, 0.0 ) + 1.0 - floor( mod( aBosse2.w, 16.0 ) * 0.5 ) ) < 0.5 ) transformed = vec3( 0.0, 0.5, 0.0 );
  if ( ${EPAVE_GLSL} ) vColor.rgb *= 0.3;
 }` : ''}`);
    if (lueur > 0) { sh.uniforms.uFeu = FEU; sh.fragmentShader = 'uniform float uFeu;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 if ( vColor.r < 0.0 ) {
  // épave : la tôle rougeoie autour du moteur et de l'habitacle, où brûlent ses foyers (explosion.ts, FOYERS)
  // T224 (B315) : le rouge de l'épave dit de quel modèle elle est (ROUGE_EPAVE) ; vf : place du moteur (x, z) puis de l'habitacle
  bool moto = vColor.r < ${seuilEpave(3)}, course = vColor.r < ${seuilEpave(2)};
  vec4 vf = moto ? vec4( 0.1, 0.62, -0.25, 0.85 ) : course ? vec4( -1.1, 0.62, 0.15, 0.72 ) : vec4( 1.32, 0.9, 0.1, 1.22 );
  vec3 fm = vBosse.xyz - vec3( vf.xy, 0.0 ); vec2 fc = vBosse.xy - vf.zw;
  float fv = 0.78 + 0.22 * sin( uFeu * 11.0 + vBosse.x * 4.0 ) * sin( uFeu * 7.3 + vBosse.z * 5.0 );
  totalEmissiveRadiance += vec3( 1.0, 0.3, 0.05 ) * ( ( exp( - dot( fm, fm ) * 5.5 ) + 0.75 * exp( - fc.x * fc.x * 1.6 - fc.y * fc.y * 26.0 ) ) * fv * ${lueur.toFixed(2)} );
 }`); }
    if (partie === 'tole' || partie === 'loin') sh.fragmentShader = `varying vec4 vBosse;
// relief de la tôle froissée (m) : arêtes vives en éventail et petits plis serrés
// et l'arête la plus proche (0 à 1), où la peinture a sauté
vec2 pli( vec3 p ) {
 vec3 q = p + 0.13 * sin( p.yzx * 4.1 + 1.3 ) + 0.03 * sin( p.zxy * 11.0 );
 vec3 a = 1.0 - abs( sin( vec3( dot( q, vec3( 3.6, 5.2, 1.4 ) ), dot( q, vec3( 2.2, -4.4, 5.0 ) ) + 0.7, dot( q, vec3( 7.7, 3.1, -6.4 ) ) + 1.9 ) ) );
 return vec2( dot( a, vec3( 0.55, 0.45, 0.2 ) ), max( a.x, max( a.y, a.z * 0.96 ) ) );
}
` + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
 vec2 bPli = vec2( 0.0 );
 if ( vBosse.w > 0.01 ) {
  bPli = pli( vBosse.xyz ); float f = vBosse.w, e = sin( vBosse.x * 31.0 + 5.0 * sin( vBosse.y * 9.0 ) + vBosse.z * 13.0 ) * sin( vBosse.y * 47.0 + 3.0 * sin( vBosse.x * 6.0 ) + vBosse.z * 5.0 );
  float nu = smoothstep( 1.0 - 0.09 * f, 1.0 - 0.05 * f, bPli.y + 0.05 * e ) * step( - 0.35, e );   // arêtes : la peinture est partie
  diffuseColor.rgb = mix( diffuseColor.rgb * ( 1.0 - 0.5 * f * ( 1.0 - smoothstep( 0.1, 0.55, bPli.x ) ) ), vec3( 0.3, 0.29, 0.28 ), nu * 0.8 * f );
  roughnessFactor = mix( roughnessFactor, 0.5, max( nu, 0.45 * f ) );
 }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 if ( vBosse.w > 0.01 ) {
  // même calcul que la carte de relief de three.js, sur un relief calculé
  vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float dt = dot( sx, r1 ), h = bPli.x * vBosse.w * 0.1;
  normal = normalize( abs( dt ) * normal - sign( dt ) * ( dFdx( h ) * r1 + dFdy( h ) * r2 ) );
 }`);
    if (partie === 'vitre') sh.fragmentShader = `varying vec4 vBosse; varying vec3 vBris;
float brin( float n ) { return fract( sin( n * 12.9898 ) * 43758.5453 ); }
` + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
 float fele = 0.0;
 if ( vBris.z > 0.5 ) {
  // épave (3) : le toit vitré est tombé tout entier, les autres vitrages, pare-brise compris, ne gardent que des dents noircies
  if ( vBris.z > 2.5 && vBris.x < 1.5 ) discard;
  bool pb = vBris.x < 2.5; float cote = vBosse.z < 0.0 ? 1.0 : 2.0;
  vec2 q = pb ? vec2( vBosse.z + 0.22, ( vBosse.x - 0.72 ) * 1.3 ) : vBris.x < 3.5 ? vec2( vBosse.x + 0.15, vBosse.y - 1.12 ) : vec2( vBosse.z, vBosse.y - 1.15 );
  float r = length( q ), an = atan( q.y, q.x );
  if ( vBris.z > 2.5 || ( vBris.z > 1.5 && ! pb ) ) {
   // verre trempé : tout est tombé, sauf quelques dents dans le joint
   float s = ( vBosse.x * 1.1 + vBosse.y * 0.35 + vBosse.z * 0.9 ) * 10.0 + 0.6 * sin( vBosse.x * 7.0 ), d = 1.0 - abs( fract( s ) - 0.5 ) * 2.0;
   if ( vBris.y > 0.012 + 0.11 * d * brin( floor( s ) + cote * 17.0 ) ) discard;
   fele = vBris.z > 2.5 ? 1.0 : 0.55;
  } else {
   // étoile : rayons et anneaux brisés autour du point touché ; le pare-brise, feuilleté, tient encore, troué quand il est broyé
   float broye = pb && vBris.z > 1.5 ? 1.0 : 0.0, n = 17.0 + 12.0 * broye;
   float a = an * n / 6.28318 + 0.3 * sin( an * 5.0 ) + 0.22 * abs( fract( r * 2.3 ) - 0.5 ), k = floor( a ), trou = 0.17 + 0.16 * brin( k );
   if ( broye > 0.5 && r < trou ) discard;
   float d1 = ( 0.5 - abs( fract( a ) - 0.5 ) ) * r * 6.28318 / n, rr = r * ( 7.0 + 6.0 * broye ) + 0.6 * brin( k + 3.0 ), d2 = ( 0.5 - abs( fract( rr ) - 0.5 ) ) / ( 7.0 + 6.0 * broye );
   float w = 0.0012 + 0.35 * fwidth( r );
   fele = max( ( 1.0 - smoothstep( w, 2.2 * w, d1 ) ) * 0.8, ( 1.0 - smoothstep( w, 2.0 * w, d2 ) ) * step( 0.25, brin( k * 7.0 + floor( rr ) ) ) * 0.55 ) * ( 1.0 - smoothstep( 0.35 + 0.6 * broye, 0.85 + 0.8 * broye, r ) );
   fele = max( fele, ( 0.16 + 0.12 * broye ) * ( 1.0 - smoothstep( 0.3, 1.0, r ) ) ); if ( broye < 0.5 ) fele = max( fele, 0.9 * smoothstep( 0.06, 0.02, r ) );
   if ( broye > 0.5 ) fele = max( fele, 0.9 * smoothstep( trou + 0.03, trou, r ) );
  }
  diffuseColor.rgb = mix( diffuseColor.rgb, vBris.z > 2.5 ? vec3( 0.03 ) : vec3( 0.78, 0.84, 0.84 ), fele ); diffuseColor.a = max( diffuseColor.a, fele ); roughnessFactor = mix( roughnessFactor, 0.55, fele );
 }`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor *= 1.0 - 0.95 * fele;'); };
  m.customProgramCacheKey = () => 'cabosse-' + partie + (lueur > 0 ? '-lueur' : '') + '|' + cle; return m;
}

export function buildFleet(scene: THREE.Scene, models: number[], colors: number[], stillFrom = models.length, aiFrom = stillFrom): Fleet {
  const n = models.length, G = [buildModel(0), buildModel(1), buildF1(), buildMoto()].map(souder);
  // T38 — reflets du ciel. La couche de base de la peinture est celle d'avant T38 (teinte aussi saturée), identique aux trois
  // niveaux de détail : pas de saut de teinte à la bascule. Le vernis s'ajoute par-dessus (voir `vernis`).
  const env = scene.environment;
  const paintMat = ombreCuite(cabosse(vernis(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: PAINT_METAL, roughness: PAINT_ROUGH }), null), 'tole', LUEUR));
  paintMat.name = 't38-peinture';
  // ombre portée pleine : la caisse est une coque ouverte sous le pavillon, ses faces arrière seules laissaient un trou dans l'ombre
  paintMat.shadowSide = THREE.DoubleSide;
  // Vitres : miroir teinté. Métal plein, la couleur de sommet est la réflectance de face (≈ 0,15) et Fresnel monte à 1 en incidence
  // rasante : le ciel et les nuages se lisent sur le vitrage, l'habitacle reste visible à travers (transparence par sommet).
  const glassMat = ombreCuite(cabosse(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, transparent: true, roughness: 0.04, metalness: 1, envMap: env, envMapIntensity: GLASS_ENV, depthWrite: false }), 'vitre'));   // T390 : les deux faces sont dans la géométrie (`deuxFaces`), un seul passage
  glassMat.name = 't38-vitres-voiture';
  // garnitures sans matière par sommet : pilote de la moto, et point de départ de la monoplace et de la moto
  const trimMat = ombreCuite(cabosse(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.1 }), 'garniture')); trimMat.name = 'garnitures-simples';
  // roues du niveau proche : même matière par sommet et même rotation dans le shader que les roues détaillées (même programme)
  const wheelMat = ombreCuite(parSommet(new THREE.MeshStandardMaterial({ vertexColors: true }), true)); wheelMat.name = 'voiture-roues';
  const trimHDMat = ombreCuite(cabosse(parSommet(new THREE.MeshStandardMaterial({ vertexColors: true }), false), 'garniture')); trimHDMat.name = 't47-garnitures';
  // T112 (B133) : les garnitures du niveau proche ordinaire lisent la même matière par sommet (même programme que les détaillées) :
  // leur entourage de vitres, leurs barres de toit et leurs joncs sont le même chrome qu'au modèle détaillé
  const trimProcheMat = ombreCuite(cabosse(parSommet(new THREE.MeshStandardMaterial({ vertexColors: true }), false), 'garniture')); trimProcheMat.name = 'voiture-garnitures';
  const wheelHDMat = ombreCuite(parSommet(new THREE.MeshStandardMaterial({ vertexColors: true }), true)); wheelHDMat.name = 't47-roues';
  // la moto ne change jamais de place ; la monoplace a huit places, les concurrents du Grand Prix s'y repeignent (jeu/gp.ts)
  const cnt = [n, n, Math.max(8, models.filter(m => m === 2).length), models.filter(m => m === 3).length];
  // capacité de n par modèle : le modèle d'une voiture peut changer en jeu (T21 : voiture prise à la circulation)
  const tour = (g: THREE.BufferGeometry, c: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(c * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aTour', a); return a; };
  const lampMat = cabosse(maskedTint(new THREE.MeshBasicMaterial({ vertexColors: true }), `step(color.g * ${STOP_RAPPORT.toFixed(1)} + 0.02, color.r)`), 'feu');
  const farMat = ombreCuite(cabosse(vernis(maskedTint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: PAINT_ROUGH, metalness: PAINT_METAL }), MASQUE_LOIN), MASQUE_LOIN, VITRE_LOIN), 'loin', LUEUR));
  const mk = (g: THREE.BufferGeometry, m: THREE.Material, c: number, shadow = false) => { const im = new THREE.InstancedMesh(g, m, Math.max(1, c)); im.frustumCulled = false; if (shadow) { porteur(im, { h: 2.2, r: 3.5 }); im.userData.muets = 0; let vus = 0; im.onBeforeShadow = () => { vus = im.count; im.count -= im.userData.muets; }; im.onAfterShadow = () => { im.count = vus; }; } im.count = 0; scene.add(im);   // T390 : porteurs.ts
    // dégâts par instance ; le tampon n'est renvoyé au processeur graphique que lorsqu'une valeur change
    if (g.attributes.aPiece && m !== wheelMat && m !== wheelHDMat) { const b = new THREE.InstancedInterleavedBuffer(new Float32Array(Math.max(1, c) * 12), 12).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer;
      g.setAttribute('aBosse', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aBosse2', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.setAttribute('aVitre', new THREE.InterleavedBufferAttribute(b, 4, 8)); im.userData.casse = b; }
    return im; };
  // `br` : braquage chiffré (braquage.ts), pour ce qui tourne dans le shader : la moto, et la roue avant des modèles d'un seul tenant
  const marque = (im: THREE.InstancedMesh, k: number, v: Float32Array, br = 0) => { const b = im.userData.casse as THREE.InstancedInterleavedBuffer, a = b.array; for (let q = 0, o = k * 12; q < 12; q++, o++) { const x = q === 8 ? Math.fround(v[8] + br) : v[q]; if (a[o] !== x) { a[o] = x; b.needsUpdate = true; } } };
  const M = G.map((g, k) => ({
    // les vitres projettent aussi une ombre (pleine) : sans elles, le toit vitré laissait un trou dans l'ombre de la voiture
    paint: mk(g.paint, paintMat, Math.min(cnt[k], NEAR_MAX), true), glass: mk(deuxFaces(g.glass), glassMat, Math.min(cnt[k], NEAR_MAX), true), trim: mk(g.trim, g.trim.attributes.rm ? trimProcheMat : trimMat, Math.min(cnt[k], NEAR_MAX)),
    lamps: mk(g.lamps, lampMat, Math.min(cnt[k], NEAR_MAX)), wheel: mk(g.wheel, wheelMat, Math.min(cnt[k], NEAR_MAX) * 4), mid: mk(g.mid, farMat, cnt[k]), far: mk(g.far, farMat, cnt[k]), spec: g.spec, coque: g.coque ? mk(g.coque, farMat, n - stillFrom) : null,
    trimHD: mk(g.trimHD, trimHDMat, HD_MAX), wheelHD: mk(g.wheelHD, wheelHDMat, HD_MAX * 4), tour: tour(g.wheelHD, HD_MAX * 4), tourN: tour(g.wheel, Math.min(cnt[k], NEAR_MAX) * 4),
    // roue d'une garée intacte dont la face extérieure tourne le dos à la caméra : la jante ne peut pas se voir, il n'en reste que le pneu et le dos (T1080)
    dos: g.roueDos ? mk(g.roueDos, trimMat, Math.min(cnt[k], NEAR_MAX) * 4) : null,
    leger: g.paintA ? [mk(g.paintA, paintMat, Math.min(cnt[k], NEAR_MAX)), mk(g.lampsA!, lampMat, Math.min(cnt[k], NEAR_MAX)), mk(deuxFaces(g.glassA!), glassMat, Math.min(cnt[k], NEAR_MAX)), mk(g.trimA!, trimProcheMat, Math.min(cnt[k], NEAR_MAX))] : [],
  }));
  // Monoplace : laque de course, presque miroir, sur la carrosserie comme sur les rouges, les jaunes et le carbone. Mêmes programmes
  // que les autres voitures (seuls des uniformes changent) ; les mêmes maillages, donc aucun appel de dessin de plus.
  const laque = <T extends THREE.MeshStandardMaterial>(m: T, rough: number, metal: number, gain: number): T => { m.roughness = rough; m.metalness = metal; m.envMap = env; m.envMapIntensity = gain; return m; };
  const f1 = M[2], moto = M[3];
  f1.paint.material = laque(ombreCuite(cabosse(vernis(new THREE.MeshStandardMaterial({ color: 0xffffff }), null), 'tole', LUEUR)), 0.07, 0.85, F1_ENV * 0.65); f1.paint.material.name = 'f1-laque'; f1.paint.material.shadowSide = THREE.DoubleSide;
  f1.trim.material = laque(ombreCuite(cabosse(new THREE.MeshStandardMaterial({ vertexColors: true }), 'garniture')), 0.2, 0.3, F1_ENV); f1.trim.material.name = 'f1-garnitures';
  const farF1 = laque(ombreCuite(cabosse(vernis(maskedTint(new THREE.MeshStandardMaterial({ vertexColors: true }), MASQUE_LOIN), MASQUE_LOIN, VITRE_LOIN), 'loin', LUEUR)), 0.12, 0.8, F1_ENV * 0.65); farF1.name = 'f1-loin';
  f1.mid.material = f1.far.material = farF1;
  // la moto partage ces matériaux de course
  moto.paint.material = f1.paint.material; moto.trim.material = f1.trim.material; moto.mid.material = moto.far.material = farF1;
  const corps = buildPilote(), pilote = mk(corps.geo, trimMat, 1, true); pilote.name = 'moto-pilote';
  const bequille = mk(buildBequille(), trimMat, 1); bequille.name = 'moto-bequille';   // dessinée quand le pilote ne l'est pas : un appel de dessin de plus quand la moto garée est à l'écran
  const white = new THREE.Color(1, 1, 1);
  for (const mm of M) for (const im of [mm.paint, mm.lamps, ...mm.leger.slice(0, 2), mm.mid, mm.far, ...(mm.coque ? [mm.coque] : [])]) for (let k = 0; k < im.instanceMatrix.count; k++) im.setColorAt(k, white);
  // taches au sol : par voiture, un contact doux sous la caisse (T45) et, sans ombre dynamique, la tache d'ombre portée (T36) ; un seul draw call
  const { im: shadow, tuile } = taches(n * 4); shadow.name = 'ombres-voitures'; shadow.count = 0; scene.add(shadow);
  // halos des feux (additifs), 4 par voiture ; les rouges s'intensifient au freinage
  const tex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d')!, gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const hg = new THREE.BufferGeometry(), hp = new Float32Array(n * 12), hc = new Float32Array(n * 12);
  hg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.BufferAttribute(hc, 3));
  const halos = new THREE.Points(hg, new THREE.PointsMaterial({ map: tex, size: 0.9, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  halos.frustumCulled = false; scene.add(halos); hg.setDrawRange(0, Math.min(n, stillFrom) * 4);   // pas de feux pour les voitures garées (les dernières de la flotte)
  const LAMP = [{ hx: 2.29, hy: 0.83, hz: 0.72, tx: -2.3, ty: 1.05, tz: 0.74, av: 1 }, { hx: 1.95, hy: 0.7, hz: 0.62, tx: -1.97, ty: 0.88, tz: 0.7, av: 1 }, { hx: 2.3, hy: 0.36, hz: 0.6, tx: -2.4, ty: 0.325, tz: 0.02, av: 0 }, { hx: 0, hy: 0.4, hz: 0, tx: -1.08, ty: 1.115, tz: 0.02, av: 0 }];   // av : feux avant (aucun sur la monoplace ni la moto)

  const st = Array.from({ length: n }, () => ({ porte: false, leger: false, hd: false, lod: 0, x: 0, y: 0, h: 0, vf: 0, px: NaN, py: 0, steer: 0, vu: 0, est: true, roll: 0, pitch: 0, spin: 0, spinAr: 0, pat: 0, prevVf: 0, prevH: NaN, brake: 0, hold: 0, steerEst: 0, gc: null as number[] | null, hid: false, z: 0, rx: 0, rz: 0, cx: 0, cz: 0, ton: false, suie: 0, m: 0, casse: new Float32Array(12), plat: [false, false, false, false], fauss: 0, oz: 0, op: 0, ol: 0, oz0: 0, or: 0, qui: 0, roue: -1, cab: 0, ech: 1 }));
  const col = new THREE.Color(), brakeCol = new THREE.Color(4, 4, 4), off = new THREE.Color(1, 1, 1), veille = new THREE.Color().setScalar(PHARES.feuVeille);
  const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), solM = new THREE.Matrix4(), tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), eb = new THREE.Euler(0, 0, 0, 'ZYX'), up = new THREE.Vector3(0, 1, 0), axeZ = new THREE.Vector3(0, 0, 1), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const frustum = new THREE.Frustum(), sphere = new THREE.Sphere(new THREE.Vector3(), 3.2), pv = new THREE.Matrix4(), order: { i: number; d: number; r: number; vue: boolean }[] = [];
  const INTACT = new Float32Array(12);
  const axeF = new THREE.Vector3(...FOURCHE.u), qf = new THREE.Quaternion();   // direction de la moto
  const sz = new THREE.Vector3(), echV = new THREE.Vector3(), gareeV = new THREE.Vector3(1, GAREE_ECH, 1);   // garée : marque lue par `ombreCuite`

  let suivie = -1, figees = false, pivotX = NaN, pivotY = NaN, pivotRecul = 0;
  /** Prise dans la glace du monde de Noël (toutes, garées comprises, sauf le scooter qui tient la place de la moto). */
  const gelee = (i: number) => figees && i !== suivie;
  const porteurs = [0, 0, 0, 0], muets = [0, 0, 0, 0];   // par modèle : voitures proches qui passent dans la carte d'ombre, puis les autres
  function assign(camera: THREE.Camera) {
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pv);
    order.length = 0;
    const cp = camera.position;
    // Tourner sur place ne change le niveau d'aucune voiture (T1080) : toutes celles à portée se disputent les places, vues ou non, et la
    // distance est celle qu'aurait la caméra tournée vers la voiture, derrière son pivot. Vue imposée, loin du pivot : distance de la caméra.
    const autour = Math.hypot(cp.x - pivotX, cp.z + pivotY) <= pivotRecul + PIVOT_MARGE;
    for (let i = 0; i < n; i++) { const c = st[i]; sphere.center.set(c.x, 0.8 + c.oz, -c.y);
      const d = autour ? Math.hypot(Math.hypot(c.x - pivotX, c.y - pivotY) + pivotRecul, sphere.center.y - cp.y) : sphere.center.distanceTo(cp);
      if (d > 2000) { c.hid = true; c.hd = false; continue; }   // rangée hors du monde (monde de Noël)
      if (c.ech <= 0.002) { c.hd = false; c.px = NaN; continue; }   // effacée au bout de sa rue (B303), ou place de zone vide (T281)
      if (i >= stillFrom) c.hid = enCoque(d, c.hid);   // voiture garée très loin : en coque (hystérésis : pas de clignotement à la limite)
      order.push({ i, d, r: i === suivie ? -1 : c.lod === 2 ? d - HYST : d, vue: frustum.intersectsSphere(sphere) }); }
    for (const mm of M) { mm.paint.count = mm.glass.count = mm.trim.count = mm.lamps.count = mm.wheel.count = mm.mid.count = mm.far.count = mm.trimHD.count = mm.wheelHD.count = 0; if (mm.dos) mm.dos.count = 0; for (const im of mm.leger) im.count = 0; if (mm.coque) mm.coque.count = 0; }
    shadow.count = 0; pilote.count = 0; bequille.count = 0;
    // Une voiture proche garde sa place tant qu'une autre n'est pas plus près de HYST m ; la suivie passe avant toutes. Avec les voitures
    // garées (T1080), les places peuvent être prises : sans cela, dix voitures à 30 m priveraient du modèle proche celle qu'on touche.
    order.sort((a, b) => a.r - b.r);
    // T47 : les deux voitures détaillées. Une voiture déjà détaillée garde sa place tant qu'une autre n'est pas plus près de HD_HYST.
    // Une voiture gelée n'est au niveau proche qu'à moins de GEL_NEAR : au-delà, elle ne prend pas de place détaillée.
    let h0 = -1, h1 = -1, e0 = Infinity, e1 = Infinity;
    for (const { i, d } of order) { const was = st[i].hd, eff = i === suivie ? -1 : d - (was ? HD_HYST : 0); if (eff >= HD_DIST || (gelee(i) && d >= GEL_NEAR + (st[i].lod === 2 ? HYST : 0))) continue; if (eff < e0) { h1 = h0; e1 = e0; h0 = i; e0 = eff; } else if (eff < e1) { h1 = i; e1 = eff; } }
    let nearN = 0; porteurs.fill(0); muets.fill(0);
    for (const { i, d, vue } of order) {
      const c = st[i], g = gelee(i), isNear = nearN < NEAR_MAX && d < (g ? GEL_NEAR : NEAR_DIST) + (c.lod === 2 ? HYST : 0);
      c.lod = isNear ? 2 : d < (g ? GEL_MID : i >= aiFrom ? MID_AI : MID_DIST) + (c.lod >= 1 ? HYST : 0) ? 1 : 0;
      c.porte = isNear && (i < stillFrom || d < GAREE_PORTE + (c.porte ? HYST : 0));
      c.leger = isNear && i >= stillFrom && i !== h0 && i !== h1 && !c.porte && M[models[i]].leger.length > 0 && c.m === 0 && c.suie === 0 && c.roue < 0 && d > ALLEGE - (c.leger ? ALLEGE_HYST : 0);
      if (isNear) { nearN++; if (vue && !c.leger) (c.porte ? porteurs : muets)[models[i]]++; } }
    for (let k = 0; k < M.length; k++) { M[k].paint.userData.muets = M[k].glass.userData.muets = muets[k]; muets[k] = porteurs[k]; porteurs[k] = 0; }   // dès ici, les deux rangs suivants : porteurs devant, muets derrière
    for (const { i, vue } of order) {
      const c = st[i], mm = M[models[i]], sp = mm.spec, isNear = c.lod === 2;
      const hd = isNear && (i === h0 || i === h1); c.hd = hd;
      if (!vue) continue;
      // Sur un dallage (T16 D-2) : hauteur du sol sous chaque roue (lissée), d'où levée, tangage et roulis de la caisse
      // quand elle chevauche une bordure. Rendu seulement : la conduite n'en sait rien.
      const fx = Math.cos(c.h), fy = Math.sin(c.h), rx = fy, ry = -fx, w = sp.wz || 0.2;
      const gc = c.gc ?? [groundSmooth(c.x + fx * sp.axF + rx * w, c.y + fy * sp.axF + ry * w), groundSmooth(c.x + fx * sp.axF - rx * w, c.y + fy * sp.axF - ry * w),
        groundSmooth(c.x + fx * sp.axR + rx * w, c.y + fy * sp.axR + ry * w), groundSmooth(c.x + fx * sp.axR - rx * w, c.y + fy * sp.axR - ry * w)];
      if (i >= stillFrom) c.gc = gc;
      const gFR = gc[0], gFL = gc[1], gRR = gc[2], gRL = gc[3];
      // pneus à plat : la caisse penche vers eux
      // roue perdue (B140) : ce coin descend jusqu'à reposer sur le moyeu
      const bas = (w: number) => (c.roue === w ? sp.wr * (1 - moyeu(models[i])) : c.plat[w] ? PLAT : 0), sFR = bas(0), sFL = bas(1), sRR = bas(2), sRL = bas(3);
      const gp = ((gFR + gFL) - (gRR + gRL)) / 2 / (sp.axF - sp.axR) - ((sFR + sFL) - (sRR + sRL)) / 2 / (sp.axF - sp.axR), gr = ((gFL + gRL) - (gFR + gRR) - (sFL + sRL) + (sFR + sRR)) / 4 / w;
      p.set(c.x, (gFR + gFL + gRR + gRL) / 4, -c.y); q.setFromAxisAngle(up, c.h); base.compose(p, q, c.ech < 1 ? echV.setScalar(c.ech) : i >= stillFrom ? gareeV : one); solM.copy(base);   // solM : au sol, pour les ombres
      const boucle = c.oz !== 0 || c.op !== 0;   // dans le looping ou sur une pente : hauteur, cabré, lacet dans le plan de la piste, roulis
      if (boucle) { p.set(0, c.oz, 0); q.setFromEuler(eb.set(c.or, c.ol, c.op)); base.multiply(tmp.compose(p, q, one)); }
      if (c.cab !== 0) { q.setFromAxisAngle(axeZ, c.cab); sz.set(c.cab > 0 ? sp.axR : sp.axF, sp.wr, 0); p.copy(sz).applyQuaternion(q).negate().add(sz); base.multiply(tmp.compose(p, q, one)); }
      if (c.z > 0 || c.rx !== 0 || c.rz !== 0) {
        // choc (T67) : la voiture entière, roues comprises, se lève en pivotant sur la ligne des roues restées au sol (l'essieu
        // avant quand l'arrière se lève, les roues du côté opposé au choc), ou autour du centre de la caisse pendant un tonneau
        q.setFromEuler(e.set(c.rx, 0, c.rz)); sz.set(c.ton ? 0 : c.rz < 0 ? sp.axF : sp.axR, c.ton ? 0.62 : 0, c.ton ? 0 : c.rx > 0 ? sp.wz : -sp.wz);
        p.copy(sz).applyQuaternion(q).negate().add(sz); p.y += c.z; base.multiply(tmp.compose(p, q, one));
      }
      const cahot = c.m && c.plat.includes(true) ? Math.sin(c.spin) * Math.min(0.014, Math.abs(c.vf) * 0.002) : 0;   // la jante cogne à chaque tour
      p.set(0, -(sFR + sFL + sRR + sRL) / 4, 0); q.setFromEuler(e.set(c.roll + gr + c.cx + cahot, 0, c.pitch + gp + c.cz + cahot * 0.5)); tmp.compose(p, q, one); m4.multiplyMatrices(base, tmp);
      teinteProfonde(col.setHex(colors[i])); if (c.suie > 1) col.setRGB(ROUGE_EPAVE[models[i]] ?? ROUGE_EPAVE[0], 0.017, 0.015);   // rouge négatif : épave (voir `vernis`)
      if (c.leger) {
        const [pa, la] = mm.leger, k = pa.count; for (const im of mm.leger) { im.setMatrixAt(k, m4); marque(im, k, c.casse); im.count++; }
        pa.setColorAt(k, col); la.setColorAt(k, off);
      } else if (isNear) {
        const k = (c.porte ? porteurs : muets)[models[i]]++;
        const deux = sp.wz === 0, br = deux ? chiffrer(c.vu) : 0;   // moto : deux roues dans l'axe, penchées avec elle ; sa direction tourne dans le shader
        mm.paint.count++; mm.glass.count++; mm.lamps.count++;
        for (const im of [mm.paint, mm.glass, mm.lamps]) { im.setMatrixAt(k, m4); marque(im, k, c.casse, br); }
        const tr = hd ? mm.trimHD : mm.trim; marque(tr, tr.count, c.casse, br); tr.setMatrixAt(tr.count++, m4);
        mm.paint.setColorAt(k, col); mm.lamps.setColorAt(k, c.brake > 0.5 ? brakeCol : niveauPhare(i) > 0.5 ? veille : off);
        const intacte = i >= stillFrom && c.m === 0 && c.suie === 0 && c.roue < 0, lateral = (cp.x - c.x) * rx + (-cp.z - c.y) * ry;   // caméra à droite de l'axe de la voiture : positif
        for (let w = 0; w < 4; w += deux ? 2 : 1) {
          const fr = w < 2, right = w % 2 === 0, sgn = right ? 1 : -1;
          const partie = c.roue === w, pl = c.plat[w] && !partie, tordue = fr && (right ? c.fauss < 0 : c.fauss > 0);   // roue de la direction faussée : ouverte et penchée
          p.set(fr ? sp.axF : sp.axR, partie ? sp.wr * moyeu(models[i]) : sp.wr - (pl ? PLAT : 0), sgn * sp.wz);
          q.setFromEuler(e.set(tordue ? 0.13 : pl ? -0.05 : 0, (fr && !deux ? c.vu : 0) + (right ? 0 : Math.PI) + (tordue ? sgn * -0.2 : 0), 0, 'YXZ')); if (deux && fr) q.premultiply(qf.setFromAxisAngle(axeF, c.vu)); tmp.compose(p, q, one);   // roue partie : son axe descend à la hauteur du disque de frein, posé au sol
          // rotation de la roue dans le shader (étrier fixe) ; |aTour.y| = 2 : roue calcinée, 3 : roue partie, il n'en reste que le frein et le moyeu
          if (mm.dos && intacte && sgn * lateral < sp.wz) { const kd = mm.dos.count++; mm.dos.setMatrixAt(kd, tmp.premultiply(base)); marque(mm.dos, kd, c.casse); continue; }
          const im = hd ? mm.wheelHD : mm.wheel, kw = im.count++;
          (hd ? mm.tour : mm.tourN).setXYZ(kw, partie ? 0 : (right ? 1 : -1) * (c.spin + (fr ? 0 : c.spinAr)), partie ? sgn * 3 : c.suie > 1 ? sgn * 2 : sgn, pl ? sp.wr - PLAT : 0); im.setMatrixAt(kw, tmp.premultiply(deux ? m4 : base));
        }
      } else { const im = mm[maillageLoin(c.hid, !!mm.coque, c.lod)] as THREE.InstancedMesh, k = im.count++; im.setMatrixAt(k, m4); im.setColorAt(k, col); marque(im, k, c.casse, im === mm.coque ? 0 : chiffrer(c.vu)); }   // T1316 : la roue avant cuite braque aussi ; celles de la coque, à plat sur le flanc, restent droites
      if (sp.wz === 0 && c.qui > 0) { marque(pilote, 0, INTACT, chiffrer(c.vu)); pilote.setMatrixAt(0, m4); pilote.count = 1; pilote.instanceMatrix.needsUpdate = true; }
      else if (sp.wz === 0) { bequille.setMatrixAt(0, m4); bequille.count = 1; bequille.instanceMatrix.needsUpdate = true; }
      if (boucle) continue;   // en l'air : pas de tache au sol
      const L = sp.xF - sp.xR + 0.7, W = sp.hw.reduce((a, b) => Math.max(a, b[1]), 0) * 2 + 0.55;
      // T36 : une voiture sans ombre dynamique (hors du niveau proche, qui seul la projette ; hors de sa portée ou du sol qui la
      // reçoit, `ombreSansSol` ; ombre coupée par le garde-fou) allonge sa tache du côté opposé au soleil, de la hauteur de la caisse
      // × l'allongement des ombres.
      const ext = OMBRE_H * SH.k * (c.lod !== 2 || !OMBRE_CENTRE.on ? 1 : ombreSansSol(c.x, c.y, c.h, (L - 0.7) / 2, (W - 0.55) / 2)), ch = Math.cos(c.h), shh = Math.sin(c.h), ex = (SH.dx * ch + SH.dy * shh) * ext, ey = (SH.dy * ch - SH.dx * shh) * ext;
      q.identity();
      // B363 (T172) : l'ombre portée d'une voiture garée est cuite dans le sol (`ombresGarees`, `decor/sol-texture.ts`), pas de tache étirée
      // T185 (B138) : tuile à la forme de la voiture, couchée vers l'opposé du soleil (côtés du parallélogramme dans le repère de la voiture)
      if (ext && i < stillFrom) { ombrePortee(L - 0.7, W - 0.55, ex, ey, OP); tmp.set(OP[0], 0, -OP[2], ex / 2, 0, 1, 0, 0, -OP[1], 0, OP[3], -ey / 2, 0, 0, 0, 1); tuile.array[shadow.count] = TACHE.VOITURE; shadow.setMatrixAt(shadow.count++, tmp.premultiply(solM)); }
      // T45 : contact sous la caisse, toujours là (bord estompé, noir sous le plancher et au pied des pneus, T396) : la voiture est posée,
      // ombre dynamique ou non ; projetée en l'air, elle n'assombrit plus le sol (`pres` : 1 posée, 0 à 1,5 m)
      const pose = c.cab ? Math.max(0.3, 1 - Math.abs(c.cab) * 1.1) : 1, pres = Math.max(0, 1 - c.z / 1.5);   // moto sur une roue : le contact se resserre sous la roue posée
      if (!pres) continue;
      p.set((sp.xF + sp.xR) / 2 + (1 - pose) * (c.cab > 0 ? sp.axR : sp.axF), 0, 0); tmp.compose(p, q, sz.set((L - 0.7 + 2 * CAISSE_MARGE) * pose * pres, 1, (W - 0.55 + 2 * CAISSE_MARGE) * pres));
      tuile.array[shadow.count] = sp.wz ? TACHE.CAISSE : TACHE.PIEDS; shadow.setMatrixAt(shadow.count++, tmp.premultiply(solM));
      // T396 : la moto n'a que deux pneus, dans son axe : une tache chacun, celle de la roue levée se referme
      if (!sp.wz) for (const ax of [sp.axF, sp.axR]) { const k = pres * (c.cab * ax > 0 ? Math.max(0, 1 - Math.abs(c.cab) * 6) : 1); p.set(ax, 0, 0); tmp.compose(p, q, sz.set(k, 1, 0.62 * k)); tuile.array[shadow.count] = TACHE.PIEDS; shadow.setMatrixAt(shadow.count++, tmp.premultiply(solM)); }
    }
    for (const mm of M) { mm.tour.needsUpdate = mm.tourN.needsUpdate = true; for (const im of [mm.paint, mm.glass, mm.trim, mm.lamps, mm.wheel, mm.mid, mm.far, mm.trimHD, mm.wheelHD, ...mm.leger, ...(mm.dos ? [mm.dos] : []), ...(mm.coque ? [mm.coque] : [])]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } }
    shadow.instanceMatrix.needsUpdate = tuile.needsUpdate = true;
  }
  const prev = scene.onBeforeRender;
  scene.onBeforeRender = (r, sc, camera, ...rest) => { prev.call(scene, r, sc, camera, ...rest); assign(camera); if (PHARES.nuit) { poserPhares(camera.position); peindreSol(camera as THREE.PerspectiveCamera); } };

  return {
    lod: i => st[i].hd ? 3 : st[i].hid ? -1 : st[i].lod, suivie(i) { suivie = i; }, centre(x, y, recul) { pivotX = x; pivotY = y; pivotRecul = recul; }, figees(on) { figees = on; },
    set(i, x, y, h, steer, roll = 0, pitch = 0) { const c = st[i]; c.x = x; c.y = y; c.h = h; c.roll = roll; c.pitch = pitch; c.est = steer === undefined; if (steer !== undefined) c.steer = steer; if (Number.isNaN(c.px)) c.vu = braquageVu(models[i], c.steer); },
    tour(i, z, p, l, r) { const c = st[i]; c.oz = z; c.op = p; c.ol = l; c.or = r; }, conduit(i, qui) { const c = st[i]; if (c.qui === qui) return; c.qui = qui; c.casse[7] = etatEpave(c.suie, c.roue, qui); }, cabre(i, a) { st[i].cab = a; }, pilote: corps.pose,
    volet(i, k) { const c = st[i]; if (c.m === 0) c.casse[6] = 0 - k; },
    boum(i, s, suie) { const c = st[i]; c.z = s ? s.z : 0; c.rx = s ? s.rx : 0; c.rz = s ? s.rz : 0; c.cx = s ? s.cx : 0; c.cz = s ? s.cz : 0; c.ton = !!s && s.tonneau; c.suie = suie; c.casse[7] = etatEpave(suie, c.roue, c.qui); },
    degats(i, m, roue = -1) {
      // les roues d'ici : droite puis gauche
      const c = st[i], w = roue < 0 || models[i] > 1 ? -1 : roue ^ 1; if (c.m === m && c.roue === w) return; c.m = m; c.roue = w; const a = c.casse; a[7] = etatEpave(c.suie, w, c.qui);
      for (let p = 0; p < 6; p++) a[p] = CRAN[tole(m, p)];
      a[6] = (retro(m, 0) ? 1 : 0) + (retro(m, 1) ? 2 : 0); for (let v = 0; v < 4; v++) a[8 + v] = vitre(m, v);
      for (let k = 0; k < 4; k++) c.plat[k] = aPlat(m, k ^ 1);   // les roues d'ici : droite puis gauche
      c.fauss = faussee(m);
    },
    patine(i, v) { st[i].pat = v; }, fond(i, k) { st[i].ech = k; },
    commit(dt) {
      if (dt > 0) FEU.value = (FEU.value + dt) % 600;
      // T257 : la nuit du festival, phares et feux allumés (decor/phares.ts) ; de jour, rien ne change
      const nuit = PHARES.nuit; if (nuit) debutPhares();
      for (let i = 0; i < n; i++) {
        const c = st[i], sp = M[models[i]].spec;
        if (dt > 0) {
          // vitesse longitudinale lissée, d'après le déplacement depuis l'image précédente (vaut aussi pour les voitures distantes)
          const v = Number.isNaN(c.px) ? 0 : c.op ? Math.hypot(c.x - c.px, c.y - c.py, c.oz - c.oz0) / dt : ((c.x - c.px) * Math.cos(c.h) + (c.y - c.py) * Math.sin(c.h)) / dt;
          c.px = c.x; c.py = c.y; c.oz0 = c.oz; c.vf += (Math.max(-64, Math.min(64, v)) - c.vf) * Math.min(1, dt * 12);
          c.spin = (c.spin - c.vf * dt / sp.wr) % (Math.PI * 2);
          c.spinAr = (c.spinAr - c.pat * dt / sp.wr) % (Math.PI * 2);   // roues arrière qui patinent (shared/drift.ts)
          // feux stop : décélération franche, ou arrêt juste après un freinage
          const acc = (c.vf - c.prevVf) / dt, braking = (c.vf > 0.3 && acc < -2.2) || (c.vf < -0.3 && acc > 2.2);
          if (braking) c.hold = 0.35; else if (Math.abs(c.vf) < 0.3 && c.hold > 0) c.hold = 0.35; else c.hold -= dt;
          c.brake = c.hold > 0 && c.suie <= 1 ? 1 : 0;
          if (c.est) { // braquage estimé du lacet pour la circulation
            const yaw = Number.isNaN(c.prevH) ? 0 : Math.atan2(Math.sin(c.h - c.prevH), Math.cos(c.h - c.prevH)) / dt;
            const target = Math.abs(c.vf) > 0.5 ? Math.max(-0.5, Math.min(0.5, Math.atan((sp.axF - sp.axR) * yaw / c.vf))) : c.steerEst;
            c.steerEst += (target - c.steerEst) * Math.min(1, dt * 6); c.steer = c.steerEst;
          }
          c.vu += (braquageVu(models[i], c.steer) - c.vu) * (1 - Math.exp(-dt * BRAQUE_LISSE));   // T1316
          c.prevVf = c.vf; c.prevH = c.h;
        }
        const L = LAMP[models[i]], sp0 = M[models[i]].spec, cx = Math.cos(c.h), cy = Math.sin(c.h); let bk = c.brake ? 1 : 0.05;   // plein jour (T36) : feux arrière éteints hors freinage, feux de jour discrets à l'avant
        // T257 : niveau des feux (0 de jour) ; la moto n'a qu'un phare ; T430 : la monoplace en a deux petits, la nuit seulement
        const genre = models[i] === 3 ? UN : DEUX, nez = genre === UN ? sp0.axF + 0.25 : L.hx;
        const nv = nuit && i < stillFrom ? phareVoiture(i, c.x, c.y, c.h, genre, nez, L.hz, L.tx, L.tz, c.qui > 0, Math.abs(c.vf), c.suie > 1 || c.op !== 0 || c.hid, c.brake, c.ech, dt) : 0;
        if (nuit && !c.brake) bk = 0.05 + (PHARES.haloArriere - 0.05) * nv;
        const av = (c.suie > 1 || c.op ? 0 : L.av) * c.ech, ar = (c.op ? 0 : 1) * c.ech;   // dans le looping, pas de halos
        for (let k = 0; k < 4; k++) {
          const head = k < 2, f = (head ? L.hx : L.tx) * c.ech, sd = (k % 2 ? 1 : -1) * (head ? L.hz : L.tz) * c.ech, o = (i * 4 + k) * 3;
          hp[o] = c.x + cx * f + cy * sd; hp[o + 1] = (head ? L.hy : L.ty) * c.ech + c.z; hp[o + 2] = -(c.y + cy * f - cx * sd);
          if (L.tz < 0.03 && !head) {   // moto : le feu suit la moto penchée ou sur une roue
            const y1 = L.ty * Math.cos(c.roll), z1 = L.ty * Math.sin(c.roll), px = c.cab > 0 ? sp0.axR : sp0.axF, py = sp0.wr, ca = Math.cos(c.cab), sa = Math.sin(c.cab), x2 = px + (L.tx - px) * ca - (y1 - py) * sa, y2 = py + (L.tx - px) * sa + (y1 - py) * ca;
            if (sp0.wz === 0) { hp[o] = c.x + cx * x2 + cy * z1; hp[o + 1] = y2 + c.z; hp[o + 2] = -(c.y + cy * x2 - cx * z1); }
          }
          const casse = tole(c.m, (head ? AV_G : AR_G) + (k % 2)) >= 2 ? 0 : 1;   // feu brisé : plus de halo
          if (head && nv > 0) {   // T257 : phare allumé (moto : un seul, au nez)
            const e = (genre === DEUX ? (models[i] === 2 && c.suie <= 1 && !c.op ? 0.6 * c.ech : av) * casse : genre === UN ? c.ech * 0.5 : 0) * (1 + (PHARES.haloAvant - 1) * nv);
            hc[o] = 0.22 * e; hc[o + 1] = 0.2 * e; hc[o + 2] = 0.17 * e;
            if (genre === UN) { hp[o] = c.x + cx * nez; hp[o + 1] = 0.86 * Math.cos(c.roll) + c.z; hp[o + 2] = -(c.y + cy * nez); }
          } else if (head) { hc[o] = 0.22 * av * casse; hc[o + 1] = 0.2 * av * casse; hc[o + 2] = 0.17 * av * casse; } else { hc[o] = bk * casse * ar; hc[o + 1] = 0.1 * bk * casse * ar; hc[o + 2] = 0.07 * bk * casse * ar; }
        }
      }
      hg.attributes.position.needsUpdate = true; hg.attributes.color.needsUpdate = true;
    },
  };
}
