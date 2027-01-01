// Visage vivant (T1357) : à l'arrêt, un visage n'est jamais figé. Ce fichier dit ce que font les sourcils, les lèvres, les yeux et la tête d'une
// personne que rien n'occupe, à l'instant `t` : une fonction pure de sa clé (son tirage) et du temps, sans état ni allocation ; visage.ts l'efface sous
// une humeur, un geste ou la marche. Deux couches : des dérives lentes qui ne s'arrêtent jamais (bruits de périodes sans rapport entre elles), et des
// petits gestes tirés par tranche de temps (lèvres pressées ou entrouvertes, coin qui tire, déglutition, sourcil levé, regard qui va ailleurs).
import { sstep } from './squelette';

/** Ce que demande le repos, en poids d'expressions (tete-heros.ts) et en angles (rad ; lacet positif à gauche, tangage positif vers le haut). */
export interface Repos { leve: number; fronce: number; inquiet: number; coteH: number; coin: number; presse: number; ouvre: number; moue: number; coteB: number; lacet: number; tangage: number; teteLacet: number; teteTangage: number; teteRoulis: number }
const neuf = (): Repos => ({ leve: 0, fronce: 0, inquiet: 0, coteH: 0, coin: 0, presse: 0, ouvre: 0, moue: 0, coteB: 0, lacet: 0, tangage: 0, teteLacet: 0, teteTangage: 0, teteRoulis: 0 });
const REPOS = neuf();

/** Tirage de 0 à 1, propre à une personne (`cle`), à une voie et à une tranche de temps. */
export function tirage(cle: number, voie: number, tranche: number): number {
  let h = Math.imul(cle ^ Math.imul(voie, 0x9e3779b1), 0x85ebca6b) ^ Math.imul(tranche | 0, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x27d4eb2d); h ^= h >>> 13; h = Math.imul(h, 0x165667b1); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Dérive entre −1 et 1 : une onde de période 2,7 `T`, pour qu'aucune fenêtre ne soit plate, et une valeur tirée toutes les `T` secondes, reliées en douceur, pour que rien ne se répète. */
const derive = (cle: number, voie: number, t: number, T: number): number => { const x = t / T, i = Math.floor(x), f = x - i, a = tirage(cle, voie, i), b = tirage(cle, voie, i + 1); return 0.5 * Math.sin(2.327 * x + 6.2832 * tirage(cle, voie, -7)) + a + (b - a) * f * f * (3 - 2 * f) - 0.5; };
/** Un palier par tranche de `T` secondes, rejoint en `s` secondes à l'instant que tire la voie `quand` (regard : on fixe, on saute, on fixe)  ; `marge` : ce que l'instant tiré laisse avant la fin de la tranche, au moins `s` ; `retard` : la tête suit les yeux. */
const palier = (cle: number, voie: number, quand: number, t: number, T: number, s: number, marge: number, retard: number, valeur: (r: number) => number): number => { const i = Math.floor((t - retard) / T), x = t - retard - i * T, a = valeur(tirage(cle, voie, i - 1)), b = valeur(tirage(cle, voie, i)); return a + (b - a) * sstep(0, s, x - tirage(cle, quand, i) * (T - marge)); };
/** Un petit geste par tranche : 0, puis 1, puis 0, de `a` à `b` secondes, entier dans sa tranche. */
const geste = (cle: number, voie: number, t: number, T: number, a: number, b: number, monte: number, baisse: number): number => { const i = Math.floor(t / T), d = a + (b - a) * tirage(cle, voie, i), x = t - i * T - (T - d) * tirage(cle, voie + 50, i); return sstep(0, monte, x) * (1 - sstep(d - baisse, d, x)); };

/** Regard au loin : une fois sur deux, droit devant ; sinon d'un côté, jusqu'à 0,26 rad. */
const AILLEURS = (r: number): number => r < 0.45 ? (r - 0.225) * 0.12 : (r < 0.725 ? -1 : 1) * (0.10 + 0.16 * ((r * 7.27) % 1));
const HAUTEUR = (r: number): number => (r - 0.56) * 0.16;
const FIXE = (r: number): number => (r - 0.5) * 0.1;
/** Part du regard au loin que prend la tête, et part des dérives de la tête que les yeux compensent (ils restent sur ce qu'ils fixent). */
const SUIT = 0.42, TIENT = 0.75;

/** Remplit `REPOS` pour la personne de clé `cle` à l'instant `t` (s). */
export function reposer(cle: number, t: number): Repos {
  const r = REPOS, v = 0.85 + 0.35 * tirage(cle, 1, 0), s = (t + 977 * tirage(cle, 2, 0)) * v;
  // sourcils : jamais immobiles, et un petit geste une tranche sur deux
  const gs = geste(cle, 10, s, 4.3, 0.9, 2.6, 0.22, 0.6), ks = tirage(cle, 11, Math.floor(s / 4.3));
  const ds = derive(cle, 12, s, 1.3) * 0.6 + derive(cle, 13, s, 0.57) * 0.4;
  r.leve = 0.105 + 0.10 * ds + (ks < 0.34 ? 0.26 * gs : 0); r.fronce = Math.max(0, -0.09 * ds + 0.05 * derive(cle, 14, s, 2.3)) + (ks >= 0.34 && ks < 0.54 ? 0.26 * gs : 0); r.inquiet = ks >= 0.54 && ks < 0.68 ? 0.20 * gs : 0;
  // un sourcil plus haut que l'autre, du même côté le plus souvent
  r.coteH = (0.35 * (tirage(cle, 3, 0) < 0.5 ? -1 : 1) + 0.5 * derive(cle, 15, s, 7.1));
  // lèvres : un geste par tranche, presque toujours ; un seul à la fois
  const gl = geste(cle, 20, s, 3.4, 0.9, 2.3, 0.28, 0.5), kl = tirage(cle, 21, Math.floor(s / 3.4)), dl = derive(cle, 22, s, 1.25) * 0.65 + derive(cle, 23, s, 0.71) * 0.35;
  // jointes : un rien de pression les tient fermées, les dents derrière (le visage du héros est sculpté bouche entrouverte) ; elles ne s'ouvrent qu'en un geste, une tranche sur quatre
  const avale = kl >= 0.80 && kl < 0.92 ? gl : 0, bee = kl >= 0.24 && kl < 0.50 ? 0.17 * gl : 0;
  r.coin = 0.085 + 0.08 * dl + (kl < 0.24 ? 0.20 * gl : 0) + 0.06 * avale; r.ouvre = bee;
  r.presse = Math.max(0, 0.13 - 0.05 * dl - 0.9 * bee) + (kl >= 0.50 && kl < 0.68 ? 0.28 * gl : 0) + 0.30 * avale; r.moue = (kl >= 0.68 && kl < 0.80 ? 0.20 * gl : 0) + Math.max(0, 0.08 * derive(cle, 24, s, 1.6));
  r.coteB = (0.3 * (tirage(cle, 4, 0) < 0.5 ? -1 : 1) + 0.6 * derive(cle, 25, s, 5.3));
  // tête : elle tourne, penche et respire ; l'inspiration la relève à peine ; avaler l'abaisse
  const dy = 0.030 * derive(cle, 30, s, 2.9) + 0.012 * derive(cle, 31, s, 1.1), souffle = Math.sin(s * 1.52) + 0.25 * Math.sin(s * 0.61 + 1);
  const dz = 0.016 * derive(cle, 32, s, 2.3) + 0.009 * derive(cle, 33, s, 0.9);
  // regard : loin (tranches de 3,7 s), et de petits sauts autour de ce qu'on fixe (0,8 s)
  const loin = palier(cle, 40, 90, s, 3.7, 0.075, 1.35, 0, AILLEURS), haut = palier(cle, 41, 90, s, 3.7, 0.075, 1.35, 0, HAUTEUR), suite = SUIT * palier(cle, 40, 90, s, 3.7, 1.3, 1.35, 0.09, AILLEURS), leveTete = 0.25 * palier(cle, 41, 90, s, 3.7, 1.3, 1.35, 0.09, HAUTEUR);
  r.teteLacet = dy + suite; r.teteTangage = dz + 0.0095 * souffle - 0.022 * avale * (1 - gl * 0.4) + leveTete; r.teteRoulis = 0.030 * derive(cle, 34, s, 3.7) + 0.011 * derive(cle, 35, s, 1.3) + 0.08 * suite;
  r.lacet = loin - suite - TIENT * dy + palier(cle, 42, 92, s, 0.83, 0.045, 0.1, 0, FIXE); r.tangage = haut - leveTete - TIENT * dz + 0.5 * palier(cle, 43, 93, s, 0.97, 0.045, 0.1, 0, FIXE);
  return r;
}

/** Un battement de paupières : part fermée `x` secondes après son début ; `r` : son tirage (0 à 1), qui fait sa durée (0,13 à 0,24 s) et, une fois sur sept, un battement incomplet. */
export const dureeClin = (r: number): number => 0.13 + 0.11 * ((r * 5.3) % 1);
export const clinDe = (x: number, r: number): number => { const d = dureeClin(r), f = 0.36 * d; return x < 0 || x > d ? 0 : (r < 0.14 ? 0.6 : 1) * (x < f ? Math.sin(Math.PI / 2 * x / f) : 0.5 + 0.5 * Math.cos(Math.PI * (x - f) / (d - f))); };
/** Secondes jusqu'au battement suivant : 1,8 à 6 s, ou tout de suite après (un battement double, une fois sur huit). */
export const pauseClin = (r: number): number => r < 0.125 ? 0.16 + 0.8 * r : 1.8 + 4.2 * ((r - 0.125) / 0.875) ** 1.3;
