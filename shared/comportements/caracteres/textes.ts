// Gestes et phrases numérotés des personnages : tables fixes, lues par le rendu (la bulle est peinte une fois au chargement).
// Une phrase : 30 signes au plus, en français partout. On ajoute à la fin : un numéro ne change jamais de sens.
import { POINTEUR, SERVEUR, TAXI, TIREUR, TOURISTE, VOITURIER } from './postes';

/** Numéro de chaque geste (`Caractere.geste`). */
export const G = {
  REPOS: 0, EPOUSSETE: 1, RAIDE: 2,
  // serveur : essuie la table, attend plateau en main, regarde ailleurs, salue, hoche, tourne le dos, s'en va, pose le café, ramasse
  ESSUIE: 3, PLATEAU: 4, DETOURNE: 5, SALUE: 6, HOCHE: 7, DOS: 8, PART: 9, CAFE: 10, RAMASSE: 11,
  // touriste : lit le plan, le tourne d'un quart, demande, bras en l'air, photo (doigt devant), plan à l'envers
  PLAN: 12, PLAN_QUART: 13, DEMANDE: 14, OH: 15, PHOTO: 16, PLAN_ENVERS: 17,
  // taxi : adossé, montre, soupir, rétroviseur, klaxon, bras au ciel, fait le tour, compte sur ses doigts, écrit dans sa paume
  ADOSSE: 18, MONTRE: 19, SOUPIR: 20, RETRO: 21, KLAXON: 22, CIEL: 23, TOUR: 24, DOIGTS: 25, PAUME: 26,
  // boulistes : pointe, tire, accroupi, mesure, figé, replace le cochonnet, bras croisés
  POINTE: 27, TIRE: 28, ACCROUPI: 29, MESURE: 30, FIGE: 31, REPLACE: 32, BRAS_CROISES: 33,
  // voiturier : droit, tapis, sifflet, courbette, portière, demi-courbette, deux doigts, chaussures, doigt ganté, mouchoir, chapeau
  DROIT: 34, TAPIS: 35, SIFFLET: 36, COURBETTE: 37, PORTIERE: 38, DEMI: 39, DEUX_DOIGTS: 40, CHAUSSURES: 41, DOIGT_GANT: 42, MOUCHOIR: 43, CHAPEAU: 44,
  // taxi, sa voiture partie : debout dans la place vide, bras croisés
  GARDE_PLACE: 45,
} as const;

/** Numéro de chaque phrase (`Caractere.phrase`, -1 : il se tait) : son rang dans PHRASES. */
export const P = {
  QUAND_MEME: 0, BONJOUR_HEIN: 1, CHEZ_VOUS: 2, EN_PAUSE: 3, J_ARRIVE: 4, J_ARRIVE_2: 5, SERA_TOUT: 6, CONNAIT: 7,
  TOUR_EIFFEL: 8, OH: 9, OBELISQUE: 10,
  CONCERT: 11, DIRECTION: 12, MILLE: 13, QUATRE_MILLE: 14, MONTEZ: 15,
  BONNE: 16, PAS_BONNE: 17, ETAIT_BONNE: 18,
  MONSIEUR_DAME: 19, DERRIERE: 20, LIVRAISON: 21,
  TROIS_MILLE: 22, QUATRE_HUIT: 23, CINQ_MILLE: 24, SIX_MILLE: 25, INTERETS: 26, TVA: 27, MA_VOITURE: 28, MA_PLACE: 29, POUET: 30,
  TOUR_OU: 31, OBELISQUE_OU: 32,
} as const;
export interface Phrase { qui: readonly number[]; texte: string }
export const PHRASES: readonly Phrase[] = [
  { qui: [SERVEUR], texte: 'Ah. Quand même.' },
  { qui: [SERVEUR], texte: 'Bonjour, hein.' },
  { qui: [SERVEUR], texte: 'Faites comme chez vous.' },
  { qui: [SERVEUR], texte: 'Je suis en pause.' },
  { qui: [SERVEUR], texte: 'J\'arrive.' },
  { qui: [SERVEUR], texte: 'J\'arrive !' },
  { qui: [SERVEUR], texte: 'Ça sera tout.' },
  { qui: [SERVEUR], texte: 'On se connaît ?' },
  { qui: [TOURISTE], texte: 'Excusez-moi… la tour Eiffel ?' },
  { qui: [TOURISTE], texte: 'OH !' },
  { qui: [TOURISTE], texte: 'Excusez-moi… l\'obélisque ?' },
  { qui: [TAXI], texte: 'Le concert, c\'est derrière !' },
  { qui: [TAXI], texte: 'C\'est pas ma direction.' },
  { qui: [TAXI], texte: 'Mille deux.' },
  { qui: [TAXI], texte: 'Deux mille quatre.' },
  { qui: [TAXI], texte: 'Bon. Montez.' },
  { qui: [TIREUR, POINTEUR], texte: 'Elle est bonne.' },
  { qui: [TIREUR, POINTEUR], texte: 'Elle est pas bonne.' },
  { qui: [TIREUR, POINTEUR], texte: 'Là, elle était bonne.' },
  { qui: [VOITURIER], texte: 'Monsieur dame.' },
  { qui: [VOITURIER], texte: 'Derrière. Tout au fond.' },
  { qui: [VOITURIER], texte: 'Livraison ?' },
  { qui: [TAXI], texte: 'Trois mille six.' },
  { qui: [TAXI], texte: 'Quatre mille huit.' },
  { qui: [TAXI], texte: 'Cinq mille dix.' },
  { qui: [TAXI], texte: 'Six mille douze.' },
  { qui: [TAXI], texte: 'Plus les intérêts.' },
  { qui: [TAXI], texte: 'Plus la TVA.' },
  { qui: [TAXI], texte: 'Ma voiture !' },
  { qui: [TAXI], texte: 'C\'est ma place.' },
  { qui: [TAXI], texte: 'Pouet pouet !' },
  { qui: [TOURISTE], texte: 'La tour Eiffel, c\'est par où ?' },
  { qui: [TOURISTE], texte: 'Et l\'obélisque, c\'est où ?' },
];

/** Ce qu'il fait une fois relevé, et après un câlin (phrase -1 : rien à dire). Dans l'ordre des personnages (postes.ts) ; sans ligne ici : APRES_ORDINAIRE. */
export const APRES: readonly { releve: number; calin: number; phrase: number }[] = [
  { releve: G.RAMASSE, calin: G.RAIDE, phrase: P.CONNAIT },
  { releve: G.PLAN_ENVERS, calin: G.REPOS, phrase: -1 },
  { releve: G.EPOUSSETE, calin: G.REPOS, phrase: P.MONTEZ },
  { releve: G.EPOUSSETE, calin: G.REPOS, phrase: -1 },
  { releve: G.EPOUSSETE, calin: G.REPOS, phrase: -1 },
  { releve: G.EPOUSSETE, calin: G.RAIDE, phrase: -1 },
];
export const APRES_ORDINAIRE = { releve: G.EPOUSSETE, calin: G.REPOS, phrase: -1 };
