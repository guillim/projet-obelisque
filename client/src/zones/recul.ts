// T193 — la place vue d'une zone s'efface par la distance (docs/lieux/moteur.md, « The square seen from a zone »).
// Règle pure, sans rendu. Tant que mon joueur est sur la place (`recul` = 0), rien n'est retiré : la place est dessinée
// exactement comme avant. Dès qu'il la quitte, chaque sorte d'objet a une portée R (m) au-delà de laquelle elle n'est plus
// lisible à la caméra de jeu ; la portée appliquée descend en continu de PORTEE_PLACE (plus que la plus longue ligne de vue
// de la place) à R sur les PROFONDEUR premiers mètres hors de la place. Rien ne bascule donc à une ligne : ce qui part est
// toujours ce qui est le plus loin, au-delà de R, et il part en s'enfonçant ou en rétrécissant sur une bande de distance.
import { WORLD } from '@shared/world';

/** Portée appliquée au bord de la place : sa bande de fondu commence au-delà de la plus longue ligne de vue de la place
 *  (diagonale de 405 m, plus le recul de la caméra), pour que franchir le bord ne retire rien. */
export const PORTEE_PLACE = 520;
/** Mètres hors de la place sur lesquels la portée descend de PORTEE_PLACE à celle de l'objet. */
export const PROFONDEUR = 25;
/** Part de la portée sur laquelle l'objet s'efface (0,2 : de 120 à 150 m pour une personne). Assez large pour que, pendant
 *  la descente de portée, un pas de 0,2 m du joueur change la part visible de moins d'un quart. */
export const BANDE = 0.2;
/** Marge (m) autour de la place où le recul reste nul (un corps poussé contre le bord n'y change rien). */
export const BORD = 1;
/** Une personne (1,75 m) fait moins de 4 px de haut à 150 m sur un écran de 844 × 390 (champ de 60°) : plus lisible. */
export const PORTEE_PERSONNES = 150;
/** Portée par mètre de plus grande dimension : la même taille à l'écran que la personne à 150 m. */
export const PORTEE_PAR_METRE = PORTEE_PERSONNES / 1.75;
/** Aucune portée sous cette valeur : rien ne part à moins de 80 m, quelle que soit sa taille. */
export const PORTEE_MIN = 80;
/** Profondeur (m) dont un corps s'enfonce sous le sol en s'effaçant. */
export const ENFOUI = 2.2;

/** État de l'image, écrit à chaque pas par `jeu/zones.ts`. `recul` (m) de mon joueur hors de la place, 0 sur la place. `autos` : la
 *  même distance mais vers l'est ou l'ouest seulement (le jardin), 0 dans une rue du nord ; `x`, `y` : où est mon joueur. */
export const VUE = { recul: 0, autos: 0, x: 0, y: 0 };

/** Distance (m) d'un point au rectangle de la place, moins BORD ; 0 sur la place. */
export function reculDe(x: number, y: number): number {
  const dx = Math.max(0, Math.abs(x) - WORLD.halfW), dy = Math.max(0, Math.abs(y) - WORLD.halfH);
  return Math.max(0, Math.sqrt(dx * dx + dy * dy) - BORD);
}
/** Portée (m) d'un objet dont la plus grande dimension est `taille` (m). */
export const porteeDe = (taille: number): number => Math.max(PORTEE_MIN, taille * PORTEE_PAR_METRE);
/** Portée appliquée à `recul` mètres hors de la place pour un objet de portée `r`. */
export function portee(r: number, recul: number): number {
  return recul >= PROFONDEUR ? r : r + (PORTEE_PLACE - r) * (1 - recul / PROFONDEUR);
}
/** Part visible (0 à 1) d'un objet de portée `r` vu à `d` mètres, mon joueur à `recul` mètres hors de la place. */
export function fondu(d: number, r: number, recul: number): number {
  if (recul <= 0) return 1;
  const p = portee(r, recul), k = (p - d) / (p * BANDE);
  return k >= 1 ? 1 : k <= 0 ? 0 : k;
}
/** Part visible d'une personne vue à `d` mètres. */
export const fonduPersonne = (d: number): number => fondu(d, PORTEE_PERSONNES, VUE.recul);
/** Vrai quand plus aucune personne de la place ne peut être à portée : la foule locale n'a plus à être simulée. */
export const placeHorsDePortee = (recul: number, marge: number): boolean => recul > PORTEE_PERSONNES + marge;

/** T283 : part (0 à 1) d'une chose d'un paquet de zone vue à `d` mètres, de portée `r` : entière jusqu'aux quatre cinquièmes, puis
 *  elle rétrécit vers son pied jusqu'à rien. Aucun seuil : rien ne bascule. */
export const partPortee = (d: number, r: number): number => { const k = (r - d) / (r * BANDE); return k >= 1 ? 1 : k <= 0 ? 0 : k; };
/** T283 : marge (m) de part et d'autre du recul où la place se voile pour qui est au fond d'une zone. */
export const MARGE_VOILE = 1.5;
/** T283 : la place est-elle voilée (ses pièces basses ou plates, `ZoneCat.voile`, ne sont plus dessinées) à `recul` mètres hors d'elle ? */
export const voilee = (recul: number, avant: boolean, seuil: number): boolean => avant ? recul > seuil - MARGE_VOILE : recul > seuil + MARGE_VOILE;

/** T192 : décalage de la voûte du ciel sur un axe pour une caméra en `c` : nul sur la place, puis elle suit à 300 m. */
export const decalageCiel = (c: number): number => c - Math.max(-300, Math.min(300, c));

// T286 (B604) — les voitures de la place vues du fond du jardin. Jusqu'à AUTOS_DE mètres à l'est de la place (x = 236, la place se
// voit nettement jusque vers 228) rien ne change. Au-delà la portée descend sans palier de PORTEE_PLACE à AUTOS_PORTEE, atteinte à
// AUTOS_A : une voiture plus loin que la portée n'est plus dessinée, et elle rétrécit avant (partPortee). Simulation inchangée.
export const AUTOS_DE = 130, AUTOS_A = 190, AUTOS_PORTEE = 170;
/** Part (0 à 1) d'une voiture posée en (x, y). */
export function partAuto(x: number, y: number): number {
  if (VUE.autos <= AUTOS_DE) return 1;
  const t = Math.min(1, (VUE.autos - AUTOS_DE) / (AUTOS_A - AUTOS_DE));
  return partPortee(Math.sqrt((x - VUE.x) ** 2 + (y - VUE.y) ** 2), PORTEE_PLACE + (AUTOS_PORTEE - PORTEE_PLACE) * t);
}
