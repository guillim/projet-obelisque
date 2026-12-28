// Voyage en métro (T631, docs/lieux/montmartre-spec.md §4) : un lieu trop loin pour une porte (`fermeture` "metro", `porte` -3)
// s'atteint par la bouche de la rue Royale. Ici, sans rendu : la bouche de départ, la portée du bouton et la séquence, dont une
// étape attend que la zone soit ouverte (20 s au plus depuis l'appui, sinon « ligne interrompue » et l'on remonte à la place).
import * as det from './maths';
import { METRO } from './world';
import type { ZoneCat } from './zones';

/** La bouche de départ : celle de la place la plus proche de (34,5 ; 171), côté rue Royale. Les marches descendent vers son cap. */
export const BOUCHE_METRO = METRO.reduce((a, f) => det.hypot(f.x - 34.5, f.y - 171) < det.hypot(a.x - 34.5, a.y - 171) ? f : a);
const L = Math.max(BOUCHE_METRO.hw, BOUCHE_METRO.hh), C = det.cos(BOUCHE_METRO.h), S = det.sin(BOUCHE_METRO.h);
/** Point d'arrêt en haut des marches (0,6 m avant la trémie), face à la descente, et point d'arrivée au bas des marches. */
export const HAUT_MARCHES = { x: BOUCHE_METRO.x - C * (L + 0.6), y: BOUCHE_METRO.y - S * (L + 0.6), h: BOUCHE_METRO.h };
export const BAS_MARCHES = { x: BOUCHE_METRO.x + C * (1.4 - L), y: BOUCHE_METRO.y + S * (1.4 - L), h: BOUCHE_METRO.h };
/** On peut partir à moins de PORTEE_METRO m du point d'arrêt (en haut des marches, ou à la sortie du lieu). */
export const PORTEE_METRO = 1.6;
export const presBouche = (x: number, y: number) => det.hypot(x - HAUT_MARCHES.x, y - HAUT_MARCHES.y) < PORTEE_METRO;
/** Le lieu desservi par le métro (le premier du catalogue donné), ou null. */
export const lieuMetro = (zones: readonly ZoneCat[]): ZoneCat | null => zones.find(z => z.fermeture === 'metro') ?? null;
/** À la sortie du lieu (`acces.vers`), d'où l'on repart. */
export const presSortie = (z: ZoneCat, x: number, y: number) => !!z.acces && det.hypot(x - z.acces.vers[0], y - z.acces.vers[1]) < PORTEE_METRO;

/** Étapes et durées (s). `ligne` dure au moins sa durée, et tant que le lieu n'est pas ouvert. `panne` ne sert qu'après un échec. */
export const ETAPES_METRO = [
  ['approche', 0.35],   // se place en haut des marches, face à elles
  ['descend', 1.1],     // descend les marches
  ['noir', 0.5],        // fondu au noir
  ['ligne', 1.2],       // carton « LIGNE 12 », bruit de rame ; attend le lieu
  ['titre', 1.0],       // carton du nom d'arrivée ; on est déjà posé de l'autre côté
  ['revele', 0.5],      // l'image revient
  ['sort', 0.6],        // on avance de quelques pas ; la main revient
] as const;
export type EtapeMetro = typeof ETAPES_METRO[number][0] | 'panne';
/** Au-delà, on ne descend plus : un coup ou une chute avant cette étape annule le voyage. */
export const ENGAGE_METRO: EtapeMetro = 'noir';
/** Délai (s) depuis l'appui au-delà duquel la ligne est déclarée interrompue ; durée du carton de panne. */
export const ATTENTE_MAX = 20, PANNE_S = 2.2;
export const DUREE_METRO = ETAPES_METRO.reduce((s, e) => s + e[1], 0);
const RANG = (e: EtapeMetro) => e === 'panne' ? 3.5 : ETAPES_METRO.findIndex(s => s[0] === e);
export const avant = (a: EtapeMetro, b: EtapeMetro) => RANG(a) < RANG(b);

export interface Voyage { /** étape */ e: EtapeMetro; /** s dans l'étape */ k: number; /** s depuis l'appui */ t: number; /** vers le lieu (vrai) ou vers la place */ aller: boolean }
export const voyageNeuf = (aller: boolean): Voyage => ({ e: 'approche', k: 0, t: 0, aller });
/** Ce qui arrive pendant le pas : `annule` (dérangé avant le seuil), `bascule` (poser le joueur de l'autre côté, sous le carton),
 *  `panne` (lieu en échec ou trop long : on reste à la place), `fini`. */
export type EvenementMetro = 'rien' | 'annule' | 'bascule' | 'panne' | 'fini';
/** Un pas de `dt` s. `pret` : le lieu d'arrivée est ouvert (ignoré vers la place, toujours prête) ; `echec` : son chargement a échoué ;
 *  `derange` : coup reçu, chute, prise. Change `v` ; aucune allocation. */
export function avancerVoyage(v: Voyage, dt: number, pret: boolean, echec: boolean, derange: boolean): EvenementMetro {
  if (derange && avant(v.e, ENGAGE_METRO)) return 'annule';
  if (!v.aller) pret = true;   // la place est toujours là
  v.t += dt; v.k += dt;
  if (v.e === 'panne') { if (v.k < PANNE_S) return 'rien'; v.e = 'revele'; v.k = 0; v.aller = false; return 'rien'; }
  if (v.e === 'ligne' && v.aller && (echec || (!pret && v.t >= ATTENTE_MAX))) { v.e = 'panne'; v.k = 0; return 'panne'; }
  const i = RANG(v.e), d = ETAPES_METRO[i][1];
  if (v.k < d || (v.e === 'ligne' && !pret)) return 'rien';
  if (i === ETAPES_METRO.length - 1) return 'fini';
  v.e = ETAPES_METRO[i + 1][0]; v.k = 0;
  return v.e === 'titre' ? 'bascule' : 'rien';
}
/** Avancement (0..1) de l'étape en cours. */
export const partEtape = (v: Voyage): number => v.e === 'panne' ? Math.min(1, v.k / PANNE_S) : Math.min(1, v.k / ETAPES_METRO[RANG(v.e)][1]);
