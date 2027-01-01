// T1315 : les roues avant des engins qu'on monte (shared/montures.ts) tournent avec le guidon. Un seul calcul pour moi et pour les
// autres joueurs : l'angle se déduit de ce que l'engin fait (vitesse, changement de cap), rien n'est envoyé. Lu par le maillage
// (jeu/trottinettes.ts, decor/deux-roues.ts) et par les mains du conducteur (personnages/). Affichage seul.

/** Axe de direction d'un genre, dans le plan médian : avant `x` où il coupe le sol, `pente` (rad, le haut vers l'arrière) ; `max` : butée
 *  des roues (rad) ; `empat` : entre les roues (m) ; `volant` : tours du volant pour un de roue (absent : un guidon, solidaire de la fourche). */
export interface Direction { x: number; pente: number; max: number; empat: number; volant?: number }
/** Par genre (rang de GENRES). Le volant de la rosalie a son axe à lui, celui des roues y est vertical. */
export const DIRECTIONS: readonly Direction[] = [
  { x: 0.315, pente: -0.142, max: 0.46, empat: 0.66 },
  { x: 0.526, pente: 0.19, max: 0.42, empat: 1.08 },
  { x: 2.34, pente: 1.107, max: 0.34, empat: 1.4, volant: 2.2 },
  { x: 0.902, pente: 0.434, max: 0.42, empat: 1.4 },
  { x: 1.135, pente: 0.644, max: 0.36, empat: 1.2 },
  { x: 0.767, pente: 0.418, max: 0.36, empat: 1.28 },
  { x: 0.83, pente: 0.352, max: 0.36, empat: 1.42 },
];
/** Braqué un peu plus que la vraie bicyclette à cette vitesse : à la caméra du jeu, 7° ne se voient pas. */
const GAIN = 1.6;
/** Sous cette vitesse (m/s) on braque comme à elle : arrêté, on tourne sur place guidon en butée. */
const V_BAS = 1.2;
/** Lissages (s) : de ce que l'engin fait, à chaque pas ; de l'angle montré, à chaque image (120 par seconde comprises). */
const T_PAS = 0.13, T_IMAGE = 0.07;
/** Sans nouvelle depuis ce temps (ms), plus personne ne le mène : il revient droit. */
const MUET = 250;

export interface Guidon {
  genre: number; /** Rang de l'engin, -1 : inconnu ici, reconnu à sa place (x, y). */ k: number; /** Rang dans DEUX_ROUES, -1 : il n'en est pas. */ rue: number; x: number; y: number;
  h: number; v: number; w: number; vers: number; /** Angle montré (rad, positif à gauche). */ a: number; vu: number;
}
export const guidon = (): Guidon => ({ genre: 0, k: -2, rue: -1, x: 0, y: 0, h: 0, v: 0, w: 0, vers: 0, a: 0, vu: -Infinity });
const liste: Guidon[] = [];
let image = NaN;

/** Angle (rad) que demande un virage de `w` rad/s à `v` m/s : sans à-coup jusqu'à la butée. */
export function braque(genre: number, v: number, w: number): number {
  const d = DIRECTIONS[genre];
  return d.max * Math.tanh(GAIN * d.empat * w / Math.max(V_BAS, Math.abs(v)) / d.max);
}
/** Un pas de simulation de l'engin `k` mené en (x, y), cap `h`, à `v` m/s. `roule` faux (on y monte, on en descend) : il se redresse. */
export function menerGuidon(g: Guidon, genre: number, k: number, rue: number, x: number, y: number, h: number, v: number, roule: boolean, ms: number, dt: number): void {
  if (!liste.includes(g)) liste.push(g);
  // un autre engin part droit ; un rang appris ou perdu en route (-1 : l'engin d'un autre joueur, inconnu ici) est le même, il garde son angle
  if (g.genre !== genre || (g.k !== k && g.k !== -1 && k !== -1)) { g.genre = genre; g.v = g.w = g.vers = g.a = 0; g.h = h; }
  g.k = k;
  if (ms - g.vu > MUET) { g.h = h; g.v = g.w = 0; }
  if (dt <= 0) return;
  const d = Math.atan2(Math.sin(h - g.h), Math.cos(h - g.h)), q = 1 - Math.exp(-dt / T_PAS);
  // un saut de cap (remis ailleurs, paquet perdu) ne compte que pour un virage serré
  const w = roule ? Math.max(-5, Math.min(5, d / dt)) : 0;
  g.rue = rue; g.x = x; g.y = y; g.h = h; g.vu = ms;
  g.w += (w - g.w) * q; g.v += (Math.min(30, v) - g.v) * q; g.vers = braque(genre, g.v, g.w);
}
/** Une fois par image (les appels suivants de la même image ne font rien) : l'angle montré rejoint l'angle voulu. */
export function montrerGuidons(ms: number): void {
  if (ms === image) return;
  const dt = ms > image ? Math.min(0.1, (ms - image) / 1000) : 0, q = 1 - Math.exp(-dt / T_IMAGE); image = ms;
  for (let i = liste.length - 1; i >= 0; i--) {
    const g = liste[i], muet = ms - g.vu > MUET; if (muet) g.vers = 0;
    g.a += (g.vers - g.a) * q;
    if (muet && Math.abs(g.a) < 1e-3) { g.a = 0; liste[i] = liste[liste.length - 1]; liste.pop(); }
  }
}
/** Angle à dessiner pour l'engin de ce genre et de ce rang en (x, y) ; 0 : posé, ou mené tout droit. */
export function angleGuidon(genre: number, k: number, x: number, y: number): number {
  let a = 0;
  // celui qu'on reconnaît à sa place d'abord : faute de rang, il est dessiné au rang 0
  for (let i = 0; i < liste.length; i++) { const g = liste[i]; if (g.k < 0) { if (g.x === x && g.y === y) return g.a; } else if (g.k === k && g.genre === genre) a = g.a; }
  return a;
}
/** De même pour un scooter ou une moto de la place, à son rang dans DEUX_ROUES. */
export function angleRue(rue: number): number {
  for (let i = 0; i < liste.length; i++) if (liste[i].rue === rue) return liste[i].a;
  return 0;
}
/** Tourne le point `p` (repère de l'engin : avant x, haut y, droite z) avec le guidon de ce genre, `cote` : z du milieu du guidon ou du volant. */
export function avecGuidon(p: { x: number; y: number; z: number }, genre: number, a: number, cote: number): void {
  const d = DIRECTIONS[genre], t = a * (d.volant ?? 1), c = Math.cos(t), s = Math.sin(t), ux = -Math.sin(d.pente), uy = Math.cos(d.pente);
  const x = p.x - d.x, y = p.y, z = p.z - cote, k = (ux * x + uy * y) * (1 - c);
  p.x = d.x + x * c + uy * z * s + ux * k; p.y = y * c - ux * z * s + uy * k; p.z = cote + z * c + (ux * y - uy * x) * s;
}
/** Lacet du buste (rad) qui accompagne un guidon braqué de `a` ; au volant, le buste reste droit. */
export const epaules = (genre: number, a: number): number => (DIRECTIONS[genre].volant ? 0 : 0.8 * a);
