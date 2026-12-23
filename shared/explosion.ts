// Chocs entre voitures (T64, T66, T67) : règles communes au client et au serveur, sans rendu.
// Même règle pour toutes les voitures (la mienne, une libre poussée, une automatique, une garée, celle d'un autre joueur).
// Un choc est dosé par la vitesse de rapprochement : léger à partir de CHOC_V (étincelles, poussière), moyen à partir de
// CHOC_FORT_V (fumée grise, débris). Chaque choc compte ; au bout de IMPACTS_HS chocs, ou d'un seul à très haute vitesse, la
// voiture est une épave : elle seule explose, brûle et noircit, inutilisable, remplacée HS_S secondes plus tard. Les personnes
// proches de l'explosion (et le conducteur éjecté) sont renversées et se relèvent, comme après tout choc.
import * as det from './maths';

export const CHOC_V = 3;          // m/s : vitesse de rapprochement d'un choc léger (≈ 11 km/h ; en dessous, simple contact)
export const CHOC_FORT_V = 8;     // m/s : choc moyen (≈ 29 km/h)
export const BOOM_CD = 2.5;       // s : une paire de voitures qui viennent de se heurter ne recommence pas avant (elles restent en contact)
export const BOOM_CD_NET = 0.25;  // s : cadence des chocs annoncés par un joueur (serveur), passé la rafale
export const BOOM_RAFALE = 8;     // chocs qu'un joueur peut annoncer d'un coup (un carambolage : la voiture poussée en heurte d'autres)
export const BOOM_DOUBLON = 1;    // s : la même paire annoncée deux fois dans ce délai est le même choc, vu par deux téléphones
export const BOOM_VOLANT = 3;     // s : après avoir quitté le volant (éjecté de son épave), un joueur annonce encore les chocs de la voiture qu'il a poussée
export const BOOM_R = 6.5;        // m : portée du souffle de l'explosion sur les personnes
export const BOOM_CAR_V = 3.5;    // m/s : élan donné à l'épave, en s'écartant de l'explosion
export const BOOM_HOLD = 2.5;     // s : une voiture automatique heurtée (choc moyen) reste arrêtée
export const CHOC_HOLD = 0.6;     // s : idem après un choc léger

/** Gravité d'un choc à la vitesse de rapprochement v : 0 simple contact, 1 léger, 2 moyen. L'épave se décide par voiture (`abime`). */
export const gravite = (v: number): 0 | 1 | 2 => (v >= CHOC_FORT_V ? 2 : v >= CHOC_V ? 1 : 0);
/** Vitesse (m/s) donnée par le souffle en (x, y) à une personne en (px, py) ; null hors de portée. */
export function blastAt(x: number, y: number, px: number, py: number): [number, number] | null {
  const dx = px - x, dy = py - y, d = det.hypot(dx, dy);
  if (d >= BOOM_R) return null;
  const v = 4 + 5 * (1 - d / BOOM_R);
  return d > 1e-3 ? [dx / d * v, dy / d * v] : [v, 0];
}
/** until : fin du délai de chaque voiture (s). Vrai si la paire (a, b) peut se heurter à l'instant t : l'une des deux au moins est sortie de son délai. */
export const boomLibre = (until: Map<number, number>, a: number, b: number, t: number) => !(t < (until.get(a) ?? -Infinity) && t < (until.get(b) ?? -Infinity));
/** Vrai si la paire (a, b) vient d'être comptée (moins de BOOM_DOUBLON avant t) : le même choc, annoncé par un autre téléphone. */
export const boomDoublon = (until: Map<number, number>, a: number, b: number, t: number) => !boomLibre(until, a, b, t + BOOM_CD - BOOM_DOUBLON);
export function boomPair(until: Map<number, number>, a: number, b: number, t: number): boolean {
  if (!boomLibre(until, a, b, t)) return false;
  until.set(a, t + BOOM_CD); until.set(b, t + BOOM_CD); return true;
}

// --- Dégâts : chocs reçus par chaque voiture (rang dans la flotte), puis épave ---
export const IMPACTS_HS = 3;      // chocs encaissés avant l'épave
export const BOOM_HS_V = 28;      // m/s (≈ 100 km/h) : vitesse de rapprochement qui fait une épave d'un seul coup
export const HS_S = 20;           // s : durée de l'épave avant qu'une voiture neuve la remplace
// n : chocs reçus (par quarts et huitièmes : petits obstacles, coups de batte) ; m : ce qui est cassé, élément par élément (shared/dommages.ts) ; fin (s) : remplacement de l'épave (Infinity avant)
export type Degats = Map<number, { n: number; m: number; fin: number }>;
export const estHS = (d: Degats, i: number) => (d.get(i)?.n ?? 0) >= IMPACTS_HS;
/** La voiture i encaisse un choc à la vitesse v (m/s), à l'instant t (s), qui compte pour `poids` chocs. Vrai si elle devient une épave. */
export function abime(d: Degats, i: number, v: number, t: number, poids = 1): boolean {
  if (estHS(d, i)) return false;
  const e = d.get(i), n = v >= BOOM_HS_V ? IMPACTS_HS : Math.min(IMPACTS_HS, (e?.n ?? 0) + poids), hs = n >= IMPACTS_HS;
  d.set(i, { n, m: e?.m ?? 0, fin: hs ? t + HS_S : Infinity }); return hs;
}
/** Voiture prise à la circulation : ses dégâts la suivent sur sa place de réserve (et ceux de l'ancienne occupante disparaissent). */
export function suitDegats(d: Degats, de: number, vers: number): void {
  const e = d.get(de); d.delete(de); if (e) d.set(vers, e); else d.delete(vers);
}

// --- Poids (T67) : où la voiture est touchée, lacet (simulation), levée et rebonds (rendu seulement) ---
export interface Pose { x: number; y: number; h: number }
export interface Contact { x: number; y: number; nx: number; ny: number }
/** Point de contact de deux voitures faites de cercles alignés sur leur axe (décalages oa, ob) : milieu des deux cercles les plus
 *  proches, et normale unitaire (nx, ny) qui va de b vers a. */
export function contact(a: Pose, oa: readonly number[], b: Pose, ob: readonly number[], out: Contact): Contact {
  let best = Infinity;
  for (const i of oa) for (const j of ob) {
    const ax = a.x + det.cos(a.h) * i, ay = a.y + det.sin(a.h) * i, bx = b.x + det.cos(b.h) * j, by = b.y + det.sin(b.h) * j, d = det.hypot(ax - bx, ay - by);
    if (d >= best) continue;
    best = d; out.x = (ax + bx) / 2; out.y = (ay + by) / 2;
    if (d > 1e-6) { out.nx = (ax - bx) / d; out.ny = (ay - by) / d; } else { out.nx = det.cos(b.h); out.ny = det.sin(b.h); }
  }
  return out;
}
export interface Cote { lx: number; ly: number; bras: number }
const BRAS_M = 1.25;              // m : bras de levier qui donne tout le lacet (un choc sur le coin)
/** Côté touché, dans le repère de la voiture p : (lx vers l'avant, ly vers la gauche), unitaire ; bras de levier de −1 à 1
 *  (positif : la voiture tourne dans le sens trigonométrique). (nx, ny) : sens de la poussée reçue. */
export function cote(p: Pose, x: number, y: number, nx: number, ny: number, out: Cote): Cote {
  const rx = x - p.x, ry = y - p.y, d = det.hypot(rx, ry), c = det.cos(p.h), s = det.sin(p.h);
  out.lx = d > 1e-6 ? (rx * c + ry * s) / d : 1; out.ly = d > 1e-6 ? (-rx * s + ry * c) / d : 0;
  out.bras = Math.max(-1, Math.min(1, (rx * ny - ry * nx) / BRAS_M)); return out;
}
const LACET_K = 0.025, LACET_TAU = 0.3;   // rad par m/s de rapprochement, bras de levier entier ; s : amortissement de la vrille
export const LACET_MAX = 0.45, LACET_HS = 1.2;   // rad : lacet total au plus pour une voiture qui roule encore ; pour une épave
/** Vitesse de lacet (rad/s) donnée par un choc à la vitesse v, selon le bras de levier ; l'épave pivote franchement, même touchée
 *  dans l'axe. Elle s'amortit en LACET_TAU : le lacet total est w × LACET_TAU, acquis à 95 % en 0,9 s. */
export function lacet(v: number, bras: number, epave: boolean): number {
  const a = Math.min(LACET_MAX, LACET_K * v) * bras;
  return (epave ? Math.sign(a || 1) * Math.min(LACET_HS, Math.max(0.5, Math.abs(a) * 2.5)) : a) / LACET_TAU;
}
/** Un pas de vrille : tourne la voiture et amortit w. Faux quand la vrille est finie. */
export function stepVrille(e: { w: number }, s: { h: number }, dt: number): boolean {
  s.h += e.w * dt; e.w *= det.exp(-dt / LACET_TAU); return Math.abs(e.w) > 0.02;
}

/** Mouvement d'une voiture heurtée (rendu seulement). Toute la voiture, roues comprises : z (m), rx (roulis : positif, le côté
 *  gauche se lève), rz (tangage : négatif, l'arrière se lève), autour de la ligne des roues restées au sol, ou du centre de la
 *  caisse pendant un tonneau. Caisse seule, sur sa suspension : cx, cz (mêmes sens). */
export interface Secousse { z: number; rx: number; rz: number; cx: number; cz: number; tonneau: boolean }
export const SECOUSSE_S = 3.4;    // s : ensuite la voiture est au repos
export const CHOC = 0, EPAVE = 1, TONNEAU = 2;
const G = 9.81, osc = (t: number, tau: number, hz: number) => (t <= 0 ? 0 : det.exp(-t / tau) * det.sin(6.2832 * hz * t));
const arc = (u: number) => (u <= 0 || u >= 1 ? 0 : 4 * u * (1 - u));
/** Pose `t` secondes après un choc à la vitesse v, reçu du côté (lx, ly) (voir `cote`). genre : CHOC, EPAVE (plus lourd) ou
 *  TONNEAU (un tour complet, à très haute vitesse) ; alea (0 à 1) : jamais deux fois le même mouvement.
 *  Choc léger : la caisse seule oscille. Choc moyen : le côté touché se lève (l'arrière, pour un choc dans l'axe), retombe,
 *  rebondit une fois, puis la caisse s'amortit sur sa suspension. */
export function secousse(t: number, v: number, lx: number, ly: number, genre: number, alea: number, out: Secousse): Secousse {
  out.z = out.rx = out.rz = out.cx = out.cz = 0; out.tonneau = false;
  if (t <= 0 || t >= SECOUSSE_S) return out;
  const a = Math.max(0, Math.min(1, (v - CHOC_V) / (BOOM_HS_V - CHOC_V))), k = 0.85 + 0.3 * alea;
  const fin = Math.min(1, (SECOUSSE_S - t) / 0.6), sg = ly < 0 ? -1 : 1;
  if (genre === TONNEAU) {
    const T = 1.0 + 0.1 * alea, H = G * T * T / 8, T2 = 0.42, s = t - T;
    if (t < T) { const u = t / T; out.z = H * arc(u); out.rx = sg * 6.2832 * u * (1.2 - 0.2 * u); out.tonneau = true; }
    else { out.z = 0.22 * arc(s / T2); out.rx = sg * 0.1 * arc(s / T2); }
    out.cx = -sg * (0.13 * osc(s, 0.5, 1.3) + 0.06 * osc(s - T2, 0.45, 1.5)) * fin;
    return out;
  }
  const al = Math.abs(lx), wl = Math.abs(ly) > 0.2 ? ly : 0, wf = 0.8 * al;
  const th = genre === EPAVE ? (0.2 + 0.28 * a) * k : v >= CHOC_FORT_V ? (0.05 + 0.3 * a * a) * k : 0;
  const T = 2 * Math.sqrt(2 * th * (1.6 * Math.abs(wl) + 2.6 * al) / G), T2 = T * 0.47;
  const g = th * (arc(t / T) + 0.22 * arc((t - T) / T2));
  out.rx = g * wl; out.rz = -g * wf;
  const bal = (0.04 + 0.07 * a) * k * (th > 0 ? 0.5 : 1) * osc(t, 0.4, 1.7), reb = Math.min(0.11, 0.9 * th) * osc(t - T, 0.45, 1.45);
  out.cx = (ly * bal - wl * reb) * fin; out.cz = (-lx * bal + wf * reb) * fin;
  return out;
}
