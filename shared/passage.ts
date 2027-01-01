// Passage secret (T64a) : toilettes de chantier au pied du pavillon de la statue de Lyon (OSM w54191271, (86,4 ; −87,1)),
// dans la pointe sud-ouest de l'ancien fossé est, derrière la scène du concert. Une seule cabine mène à la place de nuit et
// en revient. Ici : la disposition (pure, la même sur tous les téléphones), la porte et sa portée, et les temps de la séquence.
// Aucun import du monde : world.ts lit CABINES pour les rendre solides.
import * as det from './maths';

/** Rayon solide d'une cabine (corps de 1,12 m de côté, coins arrondis). */
export const CABINE_R = 0.72;
/** Demi-côté du corps de la cabine (m) et hauteur du toit. */
export const CABINE_DEMI = 0.56, CABINE_H = 2.32;
export interface Cabine {
  x: number; y: number;
  /** Cap vers lequel la porte regarde (0 = est, sens trigonométrique). */ h: number;
  /** T736b : le monde de cette cabine donne sa place au joueur dès l'écran noir levé (la course : au volant) ; à l'aller, il n'en ressort pas à pied. */ direct?: true;
  /** T737b, T1323 : cabine posée dans un lieu, hors de la place : son nom (le retour l'attend écran noir, le lieu la rend solide), la teinte de sa coque,
   *  et où l'on est posé si le lieu ne se rouvre pas. */ hote?: { lieu: string; teinte: number; secours: { x: number; y: number; h: number } };
}

// Bord sud-ouest du fossé, de (84,2 ; −101,4) vers (52,7 ; −84,8) : les cabines sont alignées à 2 m à l'intérieur, portes
// tournées vers la demi-place, de travers (écart et cap tirés une fois pour toutes), le premier candélabre du bord laissé libre.
const A = { x: 84.2, y: -101.4 }, B = { x: 52.7, y: -84.8 };
const L = det.hypot(B.x - A.x, B.y - A.y), D = { x: (B.x - A.x) / L, y: (B.y - A.y) / L }, N = { x: D.y, y: -D.x };   // N : vers l'intérieur du fossé
const CAP = det.atan2(-N.y, -N.x);
// [position le long du bord (m), retrait vers l'intérieur (m), écart de cap (rad)]
const RANG: [number, number, number][] = [[5.0, 2.1, 0.09], [6.55, 1.9, -0.05], [8.1, 2.2, 0.13], [9.6, 2.0, -0.11], [11.2, 2.25, 0.04]];
export const CABINES: Cabine[] = RANG.map(([t, r, dh], i) => ({ ...(i === 0 ? { direct: true as const } : null), x: +(A.x + D.x * t + N.x * r).toFixed(2), y: +(A.y + D.y * t + N.y * r).toFixed(2), h: +(CAP + dh).toFixed(3) }));
/** T1435 : la cabine de l'Assaut des Invalides, la première du rang : à l'aller elle donne sa place dès l'écran noir levé (`direct`). */
export const ASSAUT = 0;
/** La cabine du passage : celle du milieu. */
export const SECRETE = 2;
/** La cabine du monde de Noël (Paul, 23 déc.) : la dernière du rang, givrée. */
export const GIVREE = 4;
/** La cabine du Grand Prix (T733) : à part du rang. T737b (demande du propriétaire) : sur le trottoir pavé de l'avenue Winston-Churchill,
 *  à hauteur de la ligne de départ, à 13 m de sa barrière, porte vers la ligne et le Petit Palais ; elle est dans le lieu HOTE, que le passage attend écran noir. */
export const COURSE = 5;
/** T1323 : la cabine du jeu du pigeon, rue de Maubeuge, contre le platane du jeu (shared/pigeon.ts), en retrait des bornes du caniveau (une voiture la frôlait), porte vers la façade ouest. */
export const PIGEON = 6;
/** T737b : le lieu de la cabine du Grand Prix, et combien de secondes on attend un lieu. */
export const HOTE = 'champs', ATTENTE_HOTE = 12;
/** Où l'on ressort quand le lieu de la cabine manque : le trottoir ouest de la place, face à l'obélisque, jamais la chaussée (T1360). */
const SECOURS = { x: -105, y: 20, h: 0 };
/** Toutes les cabines : le rang, puis celles qui sont dans un lieu (Grand Prix, orange chantier ; pigeon, gris-bleu) ; secours sur la place, jamais dans le lieu qui manque. */
export const TOUTES_CABINES: Cabine[] = [...CABINES,
  { x: -529.2, y: -97, h: 0.39, direct: true, hote: { lieu: HOTE, teinte: 0xd9822b, secours: SECOURS } },
  { x: 764.36, y: 1704.47, h: 2.646, direct: true, hote: { lieu: 'maubeuge1', teinte: 0x6d7f96, secours: SECOURS } }];

/** Point devant la porte d'une cabine, à d m de la façade (0 : sur le seuil). */
export function devantPorte(c: Cabine, d: number): { x: number; y: number } {
  const k = CABINE_DEMI + d; return { x: c.x + det.cos(c.h) * k, y: c.y + det.sin(c.h) * k };
}
/** Distance à partir de laquelle on peut entrer : centre de la marche à moins de PORTEE m du point d'arrêt devant la porte. */
export const PORTEE = 1.15, ARRET = 0.66;
export function presPorte(x: number, y: number, i = SECRETE): boolean {
  const p = devantPorte(TOUTES_CABINES[i], ARRET); return det.hypot(x - p.x, y - p.y) < PORTEE;
}

/** Étapes de la séquence et leur durée (s). Dans l'ordre ; `inverse` vaut pour l'aller comme pour le retour. */
export const ETAPES = [
  ['approche', 0.45],   // se place devant la porte, face à elle
  ['ouvre', 0.55],      // la porte pivote sur ses gonds
  ['entre', 0.95],      // on entre
  ['ferme', 0.45],      // la porte claque derrière soi (choc sourd)
  ['noir', 1.9],        // l'écran s'éteint, le grondement monte, la lumière colorée paraît sous la porte
  ['titre', 3.2],       // écran noir et titre ; le monde change au milieu
  ['revele', 1.1],      // l'image revient, porte fermée, lumière sous la porte
  ['rouvre', 0.55],     // la porte s'ouvre
  ['sort', 0.95],       // on ressort
  ['referme', 0.45],    // la porte se referme ; la main revient
] as const;
export type Etape = typeof ETAPES[number][0];
export const DUREE_PASSAGE = ETAPES.reduce((s, e) => s + e[1], 0);
/** Avant cette étape, un coup ou une chute annule le passage ; ensuite on est dans la cabine. */
export const ENGAGE: Etape = 'entre';
/** T736b : le passage par `c` s'arrête à l'étape `e`, le monde changé (`arrive` : on va vers son monde ; le retour à Paris se joue en entier). */
export const finDirecte = (c: Cabine, arrive: boolean, e: Etape): boolean => !!c.direct && arrive && e === 'revele';
/** Étape et avancement (0..1) au temps t (s) depuis le début ; null une fois fini. */
export function etapeA(t: number): { e: Etape; k: number } | null {
  for (const [e, d] of ETAPES) { if (t < d) return { e, k: t / d }; t -= d; }
  return null;
}
