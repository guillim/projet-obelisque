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

// ---------------------------------------------------------------- Calibrage avant le départ (T34, T75)
// Derrière l'écran d'accueil, la vraie vue du départ est rendue et la cadence mesurée, sans finish() dans les images comptées (il
// mettait CPU et GPU bout à bout : le jeu, lui, les fait travailler en parallèle). Niveau retenu à la dernière visite d'abord, puis
// recherche par moitiés entre un niveau qui tient et un qui ne tient pas. Avant de s'arrêter sous le plus fin, celui-ci est
// réessayé : un téléphone froid est lent aux premiers essais et rapide aux derniers.
export const IPS_CIBLE = 50, CAL_IMAGES = 8, CAL_MS = 300, CAL_MAX_MS = 4000, CAL_SAUTS = 2;
export interface Calib {
  niveaux: number[]; i: number; rate: number; tient: number; n: number; t0: number; prec: number; dts: number[];
  saut: number; depuis: number; essais: [number, number][]; repli: number | null; fini: Fin | null; depart: number; bride: boolean;
}
export interface Fin { fin: number }
export const calibrage = (niveaux: number[], depart: number): Calib =>
  ({ niveaux, i: depart, depart, bride: false, rate: -1, tient: niveaux.length, n: 0, t0: 0, prec: 0, dts: [], saut: CAL_SAUTS, depuis: 0, essais: [], repli: null, fini: null });
// T140 : cadence bridée. Quand rien ne tient IPS_CIBLE mais que le plus grossier (7 fois moins de pixels) ne va pas au moins
// GAIN_BRIDE fois plus vite que le plus fin, la cadence est limitée par autre chose que les pixels (page intégrée tenue à 30 i/s avant
// le premier toucher, processeur) : baisser la finesse ne rendrait que du flou. On part alors du niveau retenu à la dernière visite
// (`depart`, le plus fin s'il n'y en a pas) et le garde-fou en jeu reste le filet. Sous IPS_BRIDE à l'un des deux bouts, rien ne
// change : un téléphone vraiment faible (ou froid) ne joue pas ses premières secondes en pleine finesse.
export const IPS_BRIDE = 24, GAIN_BRIDE = 1.15;
function bridee(c: Calib): boolean {
  const lu = (i: number) => Math.max(0, ...c.essais.filter(e => e[0] === c.niveaux[i]).map(e => e[1]));
  const fin = lu(0), gros = lu(c.niveaux.length - 1);
  return Math.min(fin, gros) >= IPS_BRIDE && gros <= fin * GAIN_BRIDE;
}
/** Ligne du calibrage dans le rapport iPhone. */
export const ligneCalib = (c: { finesse: number; ms: number; force: boolean; bride: boolean; essais: [number, number][] }): string =>
  `calibrage : x${c.finesse} en ${c.ms} ms${c.force ? ' (départ forcé après 10 s)' : ''}${c.bride ? ' (cadence bridée : la finesse ne la change pas)' : ''} ; essais (finesse:i/s) ${c.essais.map(e => e.join(':')).join(' ')}`;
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
  c.essais.push([c.niveaux[c.i], Math.round(ips * 10) / 10]);
  const N = c.niveaux.length, tard = now - c.depuis > CAL_MAX_MS;
  const essai = (i: number) => { c.i = i; c.saut = CAL_SAUTS; return { poser: i }; };
  const fin = (i: number) => {
    if (i === c.i) return { fin: i };
    c.fini = { fin: i }; c.i = i; return { poser: i };   // l'image suivante paie le changement de taille, pas le jeu
  };
  // rien n'a tenu : le niveau `sinon`, ou celui du départ si la cadence est bridée
  const rien = (sinon: number) => { c.bride = c.tient === N && bridee(c); return fin(c.bride ? c.depart : sinon); };
  // dernier essai du plus fin : s'il tient maintenant (téléphone réchauffé), il est pris
  if (c.repli !== null) return ok ? fin(0) : rien(c.repli);
  const arret = (i: number) => {
    if (i === 0 || tard) return fin(i);
    c.repli = i; return essai(0);
  };
  if (ok) c.tient = c.i; else c.rate = c.i;
  if (tard) return c.tient < N ? fin(c.tient) : rien(N - 1);               // temps écoulé : le plus fin qui a tenu, sinon le plus grossier
  if (c.tient === N) return c.rate < N - 1 ? essai(N - 1) : arret(N - 1); // rien ne tient encore : le plus grossier
  if (c.rate < 0) return c.tient > 0 ? essai(0) : fin(0);                 // rien n'a échoué : le plus fin
  if (c.tient - c.rate > 1) return essai((c.rate + c.tient) >> 1);
  return arret(c.tient);
}

// ---------------------------------------------------------------- Garde-fou en jeu (T34, T52, T55, T75)
// Une décision par seconde mesurée. Après 2 s sous IPS_CIBLE : un cran plus bas, puis (au plus grossier) l'ombre et la foule après
// 3 s. Les photos partent après ATTENTE_HD secondes lentes d'affilée (un à-coup de 3 s ne les retire pas). T75 : pendant les
// RAPIDE_S premières secondes, un calibrage trop prudent est rattrapé par deux crans à chaque bonne seconde ; la première remontée
// rapide qui ne tient pas est annulée au bout d'une seconde, et la remontée lente (6 s par cran) reprend.
export const RAPIDE_S = 30, ATTENTE_HD = 4;
export interface Garde { monte: Remontee; bas: number; lent: number; age: number; rapide: boolean; saut: number | null; pari: number; base: { r: number; ips: number } | null; tenir: number; treve: number; tenu: number }
/** Baisse inutile (flou du biathlon, 26 déc.) : si même au plus grossier la cadence n'a pas gagné GAIN_BRIDE, ce ne
 *  sont pas les pixels qui la limitent (processeur, économie d'énergie à 30 i/s) : la finesse d'avant revient, et ne redescend plus pendant
 *  TREVE_S secondes (deux fois plus à chaque fois) tant que la cadence reste la même . L'ombre et la foule sont allégées avant, comme toujours. */
export const TREVE_S = 30;
export const garde = (max: number): Garde => ({ monte: remontee(max), bas: 0, lent: 0, age: 0, rapide: true, saut: null, pari: 0, base: null, tenir: 0, treve: TREVE_S, tenu: 0 });
/** T140 : un départ à cadence bridée est un pari, vite réglé :
 *  PARI_S premières secondes toutes lentes : retour au plus grossier d'un coup, puis le garde-fou d'un départ au plus grossier (remis
 *  à neuf : le pari perdu n'est pas une remontée ratée). T444 : les photos, posées avant le départ, sont cachées avec lui (`photos`)
 *  et reviennent quand la finesse s'est tenue au-dessus du minimum (hd.ts, hdMasquer) : un téléphone en économie d'énergie ne les perd pas. */
export const PARI_S = 2;
export const parier = (g: Garde): void => { g.pari = PARI_S; };
export interface Etat { r: number; min: number; hd: boolean; ombre: boolean; foule: boolean }
export type Action = { type: 'finesse'; r: number; raison: string; photos?: false } | { type: 'hd' } | { type: 'ombre' } | { type: 'foule' } | null;
/** Foule réduite par le garde-fou (dernier recours) : promeneurs encore affichés. */
export const FOULE_REDUITE = 18;
export function seconde(g: Garde, ips: number, e: Etat): Action {
  if (g.pari) {
    if (ips >= IPS_CIBLE) g.pari = 0;
    else if (!--g.pari) { Object.assign(g, garde(g.monte.plafond)); return { type: 'finesse', r: e.min, raison: 'cadence bridée, pari perdu', photos: false }; }
  }
  g.age++; if (g.tenir > 0 && (Math.abs(ips - g.tenu) > g.tenu * (GAIN_BRIDE - 1) || !--g.tenir)) g.tenir = 0;   // la cadence a changé : ce qui la limitait aussi
  if (ips >= IPS_CIBLE) g.base = null;
  const lent = ips < IPS_CIBLE, avant = g.saut; g.saut = null;
  g.bas = lent ? g.bas + 1 : 0; g.lent = lent ? g.lent + 1 : 0;
  if (lent && avant !== null) {
    descendre(g.monte, e.r); g.rapide = false; g.bas = g.lent = 0;
    return { type: 'finesse', r: avant, raison: 'remontée non tenue' };
  }
  const vite = g.rapide && g.age <= RAPIDE_S;
  const plus = vite ? remonter(g.monte, ips, e.r, IPS_HAUT, 1, 2 * CRAN) : remonter(g.monte, ips, e.r);
  if (plus !== null) { if (vite) g.saut = e.r; return { type: 'finesse', r: plus, raison: 'remontée' }; }
  if (g.bas < 2) return null;
  if (e.hd && g.lent >= ATTENTE_HD) { g.bas = 0; return { type: 'hd' }; }
  if (!g.tenir && e.r > e.min + 1e-6) {
    if (!g.base || e.r > g.base.r + 1e-6) g.base = { r: e.r, ips };
    g.bas = 0; descendre(g.monte, e.r);
    return { type: 'finesse', r: Math.max(e.min, e.r - CRAN), raison: 'lenteur' };
  }
  if (e.hd || g.bas < 3) return null;
  g.bas = 0;
  if (e.ombre) return { type: 'ombre' };
  if (e.foule) return { type: 'foule' };
  if (g.base && ips < g.base.ips * GAIN_BRIDE && ips >= IPS_BRIDE && e.r <= e.min + 1e-6) {
    const r = g.base.r; g.base = null; g.bas = g.lent = 0; g.tenir = g.treve; g.treve *= 2; g.tenu = ips;
    return { type: 'finesse', r, raison: 'baisse inutile' };
  }
  return null;
}

// Places de personnage complet des foules (T89) selon la finesse : toutes tant qu'elle est à moins de 3 crans du maximum de l'écran,
// la moitié de 3 à 5 crans, le quart à partir de 6 ; on ne remonte qu'à 4 crans, puis à 1 cran (deux crans d'hystérésis), pour
// qu'une finesse qui oscille d'un cran ne fasse changer personne de corps.
export function placesFoule(r: number, max: number, total: number, avant: number): number {
  const crans = Math.round((max - r) / CRAN), pal = [total, total >> 1, total >> 2], k = Math.max(0, pal.indexOf(avant));
  return pal[k === 0 ? (crans >= 6 ? 2 : crans >= 3 ? 1 : 0) : k === 1 ? (crans >= 6 ? 2 : crans <= 1 ? 0 : 1) : crans <= 1 ? 0 : crans <= 4 ? 1 : 2];
}

// Câblage du garde-fou vers les places (une fois par seconde, T113) : la baisse est immédiate ; un nombre plus haut n'est donné que
// si la finesse l'a permis PLACES_S secondes de suite (`vues` : ce qu'elle permettait aux dernières). Sans cela, la remontée rapide du
// départ (annulée au bout d'une seconde sur un téléphone lent) faisait aller les places 24 → 12 → 24 → 12.
export const PLACES_S = 6;
export interface Places { n: number; vues: number[] }
export function placesSeconde(p: Places, r: number, max: number, total: number): number {
  const vise = placesFoule(r, max, total, p.n);
  if (vise <= p.n) { p.vues.length = 0; return p.n = vise; }
  p.vues.push(vise);
  if (p.vues.length > PLACES_S) p.vues.shift();
  if (p.vues.length === PLACES_S) p.n = Math.min(...p.vues);
  return p.n;
}

/** Place à rendre quand il y en a plus de tenues que le quota (T89). d[k] : distance à la caméra de l'occupant de la place k, négative
 *  si la place est libre ; vu[k] ≠ 0 s'il est dans l'image. On rend d'abord celle de quelqu'un hors de l'image, puis celle du plus
 *  éloigné ; quelqu'un dans l'image à moins de `pres` m ne la rend qu'en dernier recours. Renvoie −1 si aucune place n'est tenue. */
export function placeARendre(d: ArrayLike<number>, vu: ArrayLike<number>, pres: number): number {
  let k = -1, max = -1;
  for (let j = 0; j < d.length; j++) {
    if (d[j] < 0) continue;
    const rang = (vu[j] ? (d[j] < pres ? 0 : 1000) : 2000) + d[j];
    if (rang > max) { max = rang; k = j; }
  }
  return k;
}
