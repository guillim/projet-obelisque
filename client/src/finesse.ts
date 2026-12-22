// Remontée de la finesse en jeu (flou, 20 déc.) : le garde-fou ne faisait que descendre ; après un mauvais moment passager (choc,
// foule, pose des textures photo) la partie restait floue jusqu'au bout. Après HAUT_S secondes de suite à IPS_HAUT i/s ou plus, la
// finesse remonte d'un cran, jusqu'au plafond (la finesse maximale). Chaque descente depuis un niveau atteint en remontant, quel que
// soit le délai, compte un échec pour ce niveau : l'attente avant de le retenter double à chaque échec, et après ECHECS_MAX le
// plafond passe sous lui pour le reste de la partie (relecture T55 : un niveau qui tenait 12 s puis lâchait était retenté sans fin).
export const IPS_HAUT = 56, HAUT_S = 6, ECHECS_MAX = 2, CRAN = 0.125;
export interface Remontee { haut: number; plafond: number; niveau: number; echecs: Map<number, number> }
export const remontee = (plafond: number): Remontee => ({ haut: 0, plafond, niveau: 0, echecs: new Map() });
const cle = (f: number) => Math.round(f / CRAN);
/** Une seconde mesurée ; rend la finesse à poser, ou null. `seuil`, `duree` et `pas` : remontée rapide du départ (plus bas). */
export function remonter(r: Remontee, ips: number, finesse: number, seuil = IPS_HAUT, duree = HAUT_S, pas = CRAN): number | null {
  r.haut = ips >= seuil ? r.haut + 1 : 0;
  if (finesse >= r.plafond - 1e-6) return null;
  const vise = Math.min(r.plafond, finesse + pas);
  if (r.haut < duree * 2 ** (r.echecs.get(cle(vise)) ?? 0)) return null;
  r.haut = 0; r.niveau = vise; return vise;
}
/** Le garde-fou descend d'un cran depuis `finesse`. */
export function descendre(r: Remontee, finesse: number): void {
  r.haut = 0;
  if (Math.abs(finesse - r.niveau) > 1e-6) return;   // niveau qui n'a pas été atteint en remontant : pas un échec de remontée
  const n = (r.echecs.get(cle(finesse)) ?? 0) + 1; r.echecs.set(cle(finesse), n); r.niveau = 0;
  if (n >= ECHECS_MAX) r.plafond = Math.min(r.plafond, finesse - CRAN);
}

// ---------------------------------------------------------------- Règle commune (T75, rapport iPhone du 22 déc.)
// On ne baisse la finesse que si cela change quelque chose. Quand le niveau le plus grossier n'est pas plus rapide que le plus fin,
// l'image reste nette : iOS en mode économie d'énergie bride la page à 30 i/s, un téléphone peut aussi être limité par le processeur.
export const IPS_CIBLE = 50, GAIN = 1.12;
/** Cadence d'une page bridée (mode économie d'énergie d'iOS : 30 i/s) : la cible du garde-fou descend alors sous elle. */
const bride = (ips: number) => ips >= 26 && ips <= 31.5;
const cibleBride = (ips: number) => ips * 0.85;

// ---------------------------------------------------------------- Calibrage avant le départ (T34, refait en T75)
// Derrière l'écran d'accueil, la vraie vue du départ est rendue et la cadence mesurée, sans finish() dans les images comptées (il
// mettait CPU et GPU bout à bout : le jeu, lui, les fait travailler en parallèle). Niveau retenu à la dernière visite d'abord, puis
// recherche par moitiés entre un niveau qui tient et un qui ne tient pas. Avant de s'arrêter sous le plus fin, celui-ci est
// réessayé : un téléphone froid est lent aux premiers essais et rapide aux derniers.
export const CAL_IMAGES = 8, CAL_MS = 300, CAL_MAX_MS = 4000, CAL_SAUTS = 2;
export interface Calib {
  niveaux: number[]; i: number; rate: number; tient: number; n: number; t0: number; prec: number; dts: number[];
  saut: number; depuis: number; essais: [number, number][]; ips: Map<number, number>; repli: number | null; fini: Fin | null;
}
/** `bride` : cadence d'une page bridée (sinon null) ; `inutile` : baisser la finesse ne gagne rien. */
export interface Fin { fin: number; bride: number | null; inutile: boolean }
export const calibrage = (niveaux: number[], depart: number): Calib =>
  ({ niveaux, i: depart, rate: -1, tient: niveaux.length, n: 0, t0: 0, prec: 0, dts: [], saut: CAL_SAUTS, depuis: 0, essais: [], ips: new Map(), repli: null, fini: null });
/** Une image dessinée au niveau `c.i`, à l'instant `now` ms. Rend le niveau à poser (indice), la fin, ou null. */
export function calibImage(c: Calib, now: number): { poser: number } | Fin | null {
  if (c.fini) return c.fini;
  // images d'après un changement de taille (ou d'après le préchauffage, que le GPU finit d'absorber) : non comptées
  if (c.saut > 0) { c.saut--; c.n = 0; c.t0 = c.prec = now; c.dts.length = 0; c.depuis ||= now; return null; }
  c.n++; c.dts.push(now - c.prec); c.prec = now;
  const ms = now - c.t0;
  if (c.n < 3 || (c.n < CAL_IMAGES && ms < CAL_MS)) return null;
  // un à-coup isolé (la plus longue image, quand la deuxième plus longue reste sous 1,5 fois la médiane) n'est pas compté (T55) : un seul
  // envoi au GPU ou ramasse-miettes faisait échouer un niveau qui tient ; des à-coups répétés comptent tous (le niveau ne tient pas)
  const tri = [...c.dts].sort((a, b) => a - b), med = tri[tri.length >> 1], seul = tri.length >= 3 && tri[tri.length - 2] <= 1.5 * med;
  const ips = seul ? (tri.length - 1) * 1000 / (ms - tri[tri.length - 1]) : c.n * 1000 / ms, ok = ips >= IPS_CIBLE;
  c.essais.push([c.niveaux[c.i], Math.round(ips * 10) / 10]); c.ips.set(c.i, ips);
  const N = c.niveaux.length, tard = now - c.depuis > CAL_MAX_MS;
  const essai = (i: number) => { c.i = i; c.saut = CAL_SAUTS; return { poser: i }; };
  const fin = (i: number, bridee: number | null = null, inutile = false) => {
    const f: Fin = { fin: i, bride: bridee, inutile };
    if (i === c.i) return f;
    c.fini = f; c.i = i; return { poser: i };   // l'image suivante paie le changement de taille, pas le jeu
  };
  // dernier essai du plus fin : s'il tient maintenant (téléphone réchauffé), il est pris
  if (c.repli !== null) return fin(ok ? 0 : c.repli);
  const arret = (i: number) => {
    if (i === 0 || tard) return fin(i);
    c.repli = i; return essai(0);
  };
  if (ok) c.tient = c.i; else c.rate = c.i;
  if (tard) return fin(c.tient < N ? c.tient : N - 1);   // temps écoulé : le plus fin qui a tenu, sinon le plus grossier
  if (c.tient === N) {                                   // rien ne tient : le plus grossier et le plus fin sont comparés
    if (!c.ips.has(N - 1)) return essai(N - 1);
    if (!c.ips.has(0)) return essai(0);
    const gros = c.ips.get(N - 1)!, net = c.ips.get(0)!;
    if (gros < net * GAIN) return fin(0, bride(net) ? net : null, true);
    return arret(N - 1);
  }
  if (c.rate < 0) return c.tient > 0 ? essai(0) : fin(0);   // rien n'a échoué : le plus fin
  if (c.tient - c.rate > 1) return essai((c.rate + c.tient) >> 1);
  return arret(c.tient);
}

// ---------------------------------------------------------------- Garde-fou en jeu (T75)
// Une décision par seconde mesurée. La finesse d'abord (réversible) ; si elle ne gagne rien, elle est rendue. Ce qui ne revient
// pas (photos, ombre, foule) n'est retiré qu'après une lenteur qui dure : un mauvais moment passager ne le retire pas. Pendant les
// premières RAPIDE_S secondes, la remontée va par deux crans toutes les secondes (calibrage trop prudent) ; une remontée ratée est
// annulée au bout d'une seconde.
export const RAPIDE_S = 30, ATTENTE_HD = 10, ATTENTE_OMBRE = 12, ATTENTE_FOULE = 15, ECART_ESSAI = 0.7;
export interface Garde {
  cible: number; monte: Remontee; bas: number; lent: number; age: number; rapide: boolean; inutile: boolean;
  essai: { ips: number; r: number } | null; saut: number | null;
}
export function garde(max: number, depart?: { bride: number | null; inutile: boolean }): Garde {
  const b = depart?.bride;
  return { cible: b ? cibleBride(b) : IPS_CIBLE, monte: remontee(max), bas: 0, lent: 0, age: 0, rapide: true, inutile: !!depart?.inutile, essai: null, saut: null };
}
export interface Etat { r: number; min: number; hd: boolean; ombre: boolean; foule: boolean }
export type Action = { type: 'finesse'; r: number; raison: string } | { type: 'hd' } | { type: 'ombre' } | { type: 'foule' } | null;
export function seconde(g: Garde, ips: number, e: Etat): Action {
  g.age++;
  if (ips >= IPS_CIBLE) { g.cible = IPS_CIBLE; g.inutile = false; }
  const lent = ips < g.cible, avant = g.saut; g.saut = null;
  g.bas = lent ? g.bas + 1 : 0; g.lent = lent ? g.lent + 1 : 0;
  if (!lent) g.essai = null;
  if (lent && avant !== null) {   // la remontée de la seconde précédente ne tient pas
    descendre(g.monte, e.r); g.rapide = false; g.bas = g.lent = 0;
    return { type: 'finesse', r: avant, raison: 'remontée non tenue' };
  }
  const vite = g.rapide && g.age <= RAPIDE_S;
  const plus = vite ? remonter(g.monte, ips, e.r, g.cible * 1.15, 1, 2 * CRAN) : remonter(g.monte, ips, e.r, g.cible * 1.12);
  if (plus !== null) { g.saut = e.r; return { type: 'finesse', r: plus, raison: 'remontée' }; }
  if (!lent) return null;
  if (g.bas >= 2 && e.r > e.min + 1e-6 && !g.inutile) {
    g.bas = 0;
    if (g.essai && ips >= g.essai.ips * GAIN) g.essai = null;   // la baisse gagne : nouvelle référence
    g.essai ??= { ips, r: e.r };
    const { r } = g.essai;
    if (e.r <= r * ECART_ESSAI + 1e-6) return rendre(g, ips, r);
    const pas = ips < g.cible * 0.8 ? 2 * CRAN : CRAN;
    descendre(g.monte, e.r);
    return { type: 'finesse', r: Math.max(e.min, e.r - pas), raison: 'lenteur' };
  }
  // au plus grossier sans gain : la finesse est rendue
  if (g.bas >= 2 && g.essai && e.r <= e.min + 1e-6 && ips < g.essai.ips * GAIN) { g.bas = 0; return rendre(g, ips, g.essai.r); }
  if (g.essai && e.r > e.min + 1e-6) return null;   // on ne sait pas encore si la finesse suffit
  if (e.hd && g.lent >= ATTENTE_HD) { g.bas = 0; return { type: 'hd' }; }
  if (e.r > e.min + 1e-6 && !g.inutile) return null;
  if (e.ombre && g.bas >= 3 && g.lent >= ATTENTE_OMBRE) { g.bas = 0; return { type: 'ombre' }; }
  if (e.foule && g.bas >= 3 && g.lent >= ATTENTE_FOULE) { g.bas = 0; return { type: 'foule' }; }
  return null;
}
/** La baisse n'a rien gagné : la finesse d'avant est rendue, sans compter d'échec ; page bridée, la cible descend. */
function rendre(g: Garde, ips: number, r: number): Action {
  g.essai = null; g.inutile = true; g.monte.echecs.clear(); g.monte.plafond = Math.max(g.monte.plafond, r); g.monte.niveau = 0;
  if (bride(ips)) { g.cible = cibleBride(ips); g.lent = 0; }
  return { type: 'finesse', r, raison: bride(ips) ? 'page bridée à 30 i/s' : 'sans gain' };
}
