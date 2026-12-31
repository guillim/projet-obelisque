// Les enfants devant les vitrines (T482, comportements.md) : par vitrine, une à trois petites familles debout sur le trottoir.
// Places, gestes et horaires sont une fonction de la place et de l'horloge. Ces gens tiennent les dernières places de réserve de la foule
// (vie-zones.ts) : poussés, renversés par une voiture ou par un coup comme les autres passants, avec le même code ; puis ils se relèvent et
// reviennent à leur vitrine. Un enfant (`Ped.enf`) n'est jamais saisi, ni frappé au sol, ni la cible d'un promeneur, et ne frappe personne.
import * as det from '../maths';
import type { AmbCrowd } from '../ambiance';
import { A_IDLE, A_WALK } from '../ambiance';
import { noterRepos } from '../foule-humeur';

/** Une vitrine à regarder : lieu (zones.ts), (x, y) là où se tient le groupe, cap (rad) vers la vitre, nombre de groupes côte à côte. */
export interface Vitrine { zone: string; x: number; y: number; h: number; groupes: number }
const CAP = 104 * Math.PI / 180;
/** T559 : la porte (x) entre les deux lieux du boulevard, `haussmann` à l'ouest, `opera` à l'est. */
const PORTE_X = 202;
/** Les belles vitrines du boulevard (relevé de T530). Une de plus est une ligne de plus. */
export const VITRINES: readonly Vitrine[] = ([
  [12.7, 1039.5, 1], [18.4, 1040.9, 1], [55.8, 1050.4, 2], [106.7, 1063.3, 1], [123.7, 1067.6, 2],
  [157.6, 1076.2, 1], [307.7, 1114.9, 2], [326.1, 1119.6, 1], [354.2, 1126.7, 1], [370.7, 1130.9, 1],
] as const).map(([x, y, groupes]) => ({ zone: x < PORTE_X ? 'haussmann' : 'opera', x, y, h: CAP, groupes }));
/** Écart (m) entre deux groupes d'une même vitrine. */
const PAS_GROUPE = 2.6;

export const GARCON = 0, FILLE = 1, PERE = 2, MERE = 3;
/** Ce que chacun fait surtout : se pencher les mains sur les genoux, montrer, sauter, donner la main, être accroupi, regarder. */
export const PENCHE = 0, MONTRE = 1, SAUTE = 2, MAIN_DANS_MAIN = 3, ACCROUPI = 4, REGARDE = 5;
/** `a` : le long de la vitrine, à droite de qui la regarde (m) ; `b` : vers la vitre, depuis le milieu du groupe (m) ; `cap` : écart au cap de la vitrine ; `taille` (m) ;
 *  `avec` : rang de celui à qui il tient la main ou près de qui il est accroupi, −1 : personne ; `n` : graine. */
export interface Personne { genre: number; role: number; a: number; b: number; cap: number; taille: number; avec: number; n: number; x: number; y: number; h: number; v: number }

type Ligne = readonly [genre: number, role: number, a: number, b: number, cap: number, taille: number, avec: number];
// Les groupes, larges de 2 m environ ; `avec` est le rang dans le groupe
const GROUPES: readonly (readonly Ligne[])[] = [
  // deux enfants, le père derrière
  [[FILLE, PENCHE, -0.42, 0.50, 0.06, 1.18, -1], [GARCON, MONTRE, 0.18, 0.46, -0.12, 1.31, -1], [PERE, REGARDE, -0.05, -0.20, 0.05, 1.78, -1]],
  // la mère accroupie à côté de la petite, le grand saute
  [[MERE, ACCROUPI, 0.5, 0.28, 0.42, 1.68, 1], [FILLE, MONTRE, 0.02, 0.40, -0.1, 1.09, -1], [GARCON, SAUTE, -0.72, 0.26, 0.1, 1.24, -1]],
  // un enfant tient la main de sa mère
  [[MERE, MAIN_DANS_MAIN, 0.34, 0.10, 0.12, 1.66, 1], [GARCON, MAIN_DANS_MAIN, -0.24, 0.34, 0.02, 1.13, 0]],
  // trois enfants serrés, dont une qui saute
  [[GARCON, PENCHE, -0.62, 0.50, 0.08, 1.36, -1], [FILLE, SAUTE, 0.02, 0.32, 0, 1.22, -1], [GARCON, PENCHE, 0.6, 0.50, -0.1, 1.15, -1]],
  // le père accroupi montre au petit
  [[PERE, ACCROUPI, -0.46, 0.26, -0.4, 1.78, 1], [GARCON, PENCHE, 0.02, 0.50, 0.05, 1.08, -1], [FILLE, MONTRE, 0.62, 0.44, 0.14, 1.33, -1]],
];
const hache = (i: number, k: number): number => { let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return (h ^ h >>> 15) >>> 0; };
export const tirage = (i: number, k: number): number => hache(i, k) / 4294967296;

/** Les gens de la vitrine de rang v, jamais deux fois le même groupe côte à côte. */
function gensVitrine(v: Vitrine, rang: number, premier = 0): Personne[] {
  const nb = v.groupes, c = det.cos(v.h), s = det.sin(v.h), out: Personne[] = [];
  for (let g = 0; g < nb; g++) {
    const ici = out.length, milieu = (g - (nb - 1) / 2) * PAS_GROUPE + (tirage(rang, g) - 0.5) * 0.16;
    for (const [genre, role, a0, b, cap, taille, avec] of GROUPES[(rang * 2 + g * 3) % GROUPES.length]) {
      const n = premier + out.length, a = milieu + a0, h = v.h + cap;
      // à droite de qui regarde vers h : (sin h, −cos h)
      out.push({ genre, role, a, b, cap, taille: taille * (0.98 + 0.04 * tirage(n, 9)), avec: avec < 0 ? -1 : premier + ici + avec, n, x: v.x + c * b + s * a, y: v.y + s * b - c * a, h, v: rang });
    }
  }
  return out;
}
/** Tous les gens de toutes les vitrines ; `n` : leur rang ici, et leur place dans la foule à partir de `Crowd.vitr`. */
export const GENS: readonly Personne[] = VITRINES.reduce<Personne[]>((l, v, r) => l.concat(gensVitrine(v, r, l.length)), []);
export const estEnfant = (p: Personne): boolean => p.genre <= FILLE;
/** La personne de vitrine qui tient la place i de la foule ; un enfant ? */
export const genVitrine = (c: { vitr?: number }, i: number): Personne | undefined => c.vitr !== undefined && i >= c.vitr ? GENS[i - c.vitr] : undefined;
export const placeEnfant = (c: { vitr?: number }, i: number): boolean => { const p = genVitrine(c, i); return !!p && estEnfant(p); };
/** Pose les gens des vitrines d'un lieu qui ouvre, ou les retire ; rend leurs places. */
export function poserVitrines(c: AmbCrowd, zone: string, ouvert: boolean): number[] {
  const l: number[] = [], a = c.amb; if (c.vitr === undefined) return l;
  for (const p of GENS) if (VITRINES[p.v].zone === zone) {
    const i = c.vitr + p.n; l.push(i);
    c.hx[i] = ouvert ? p.x : LOIN; c.hy[i] = ouvert ? p.y : LOIN; c.h[i] = p.h; c.ox[i] = c.oy[i] = 0; c.act[i] = 0; c.out[i] = ouvert ? 0 : 1;
    c.loop[i] = ouvert ? A_IDLE : A_WALK; a.kind[i] = 0; a.grp[i] = -1; noterRepos(c, i);
  }
  return l;
}
/** Hors du monde : la place d'un absent. */
export const LOIN = 3100;

/** Les gestes à un instant, poids de 0 à 1 : `montre` le bras tendu vers la vitrine, `penche` le buste penché, les mains sur les genoux, `pointe` sur la pointe des pieds,
 *  `bras` les bras levés d'excitation ; `saut` la hauteur des pieds (m), `plie` les genoux ; (rx, ry, rz) le point regardé derrière la vitre : à droite, devant et au-dessus du sol (m),
 *  `vers` : la tête va vers le voisin ; `appui` balancement du bassin (−1 à 1). */
export interface Geste { montre: number; penche: number; pointe: number; bras: number; saut: number; plie: number; rx: number; ry: number; rz: number; vers: number; appui: number }
export const geste = (): Geste => ({ montre: 0, penche: 0, pointe: 0, bras: 0, saut: 0, plie: 0, rx: 0, ry: 3, rz: 1, vers: 0, appui: 0 });
const lisse = (x: number): number => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
/** Créneau adouci : monte en `m` s à partir de t0, redescend en `m` s jusqu'à t0 + d. */
const creneau = (t: number, t0: number, d: number, m: number): number => lisse((t - t0) / m) * lisse((t0 + d - t) / m);
const onde = (t: number, p: number, ph: number): number => det.sin(2 * Math.PI * (t / p + ph));
/** Un bond : 0,42 s, de `haut` m ; trois à la suite, puis l'on se tient tranquille. */
export const BOND = 0.42, BONDS = 3, HAUT = 0.11;

/** Temps (s) passé à regarder chaque objet. */
export const REGARD = 2.6;
/** Le geste de p à l'instant t (s). Une période à soi par personne, donc jamais deux voisins ensemble ; continu, sans mémoire. */
export function gesteDe(p: Personne, t: number, o: Geste): Geste {
  const q = p.n, per = 9 + 5 * tirage(q, 1), brut = t / per + tirage(q, 2), tour = Math.floor(brut), u = (brut - tour) * per;
  const r = (k: number) => tirage(q * 131 + tour, k);
  o.montre = o.penche = o.pointe = o.bras = o.saut = o.plie = o.vers = 0;
  // le regard va d'un objet à l'autre dans toute la vitrine : en bas, en haut, au fond, sur les côtés ; REGARD s sur chacun à peu près, et 0,45 s pour y passer
  const rt = t / REGARD + 40 * tirage(q, 3), ri = Math.floor(rt), w = lisse((rt - ri) * REGARD / 0.45), ou = (k: number, de: number, a: number) => { const x0 = tirage(q * 977 + ri - 1, k), x1 = tirage(q * 977 + ri, k); return de + (a - de) * (x0 + (x1 - x0) * w); };
  o.rx = ou(11, -2, 2); o.ry = ou(12, 1.6, 3.4); o.rz = ou(13, 0.4, 2.9);
  o.appui = onde(t, 7.4 + 2 * tirage(q, 7), tirage(q, 6));
  // il se penche vers ce qui est posé en bas, puis se hausse sur la pointe des pieds
  if (p.role === PENCHE) { o.penche = creneau(u, 0.6 + r(1), 3.4, 0.7); o.pointe = creneau(u, 5 + r(1), 2.4, 0.45); }
  // l'autre bras montre, une fois par période ; qui montre se tourne ensuite vers son voisin
  const m0 = 1 + 1.6 * r(2), dm = p.role === MONTRE ? 3.4 + 1.6 * r(3) : 2.4;
  if (p.role === MONTRE || (p.role === ACCROUPI || p.role === REGARDE) && r(4) < 0.6) { o.montre = creneau(u, m0, dm, 0.38); o.vers = creneau(u, m0 + dm * 0.45, dm * 0.8, 0.5); }
  else if (r(5) < 0.55) o.vers = creneau(u, 3 + 2 * r(6), 2.6, 0.5);
  if (p.role === SAUTE) {
    const t0 = 1.5 + 1.5 * r(7), d = u - t0, w = BOND * BONDS; o.bras = creneau(u, t0 - 0.3, w + 0.9, 0.3);
    if (d > 0 && d < w) { const k = d / BOND, f = k - Math.floor(k), h = 4 * f * (1 - f); o.saut = HAUT * h; }
    // genoux : fléchis à l'appel et à chaque retour au sol, continus au départ et à l'arrivée
    if (d > -0.3 && d < w + 0.3) { const k = d / BOND, f = k - Math.floor(k); o.plie = d < 0 ? lisse(d / 0.3 + 1) : d > w ? lisse(1 - (d - w) / 0.3) : 1 - lisse(Math.min(f, 1 - f) * 5); }
  }
  return o;
}
