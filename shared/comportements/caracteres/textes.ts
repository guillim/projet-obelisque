// Gestes et phrases numérotés des personnages : tables fixes, lues par le rendu (la bulle est peinte une fois au chargement).
// Une phrase : 30 signes au plus, en français partout. On ajoute à la fin : un numéro ne change jamais de sens.
import { AGENT, BANC, BOUQUINISTE, CHAISIERE, CYCLISTE, GARDIENNE, INFLUENCEUR, PIGEONS, POINTEUR, SERVEUR, TAXI, TIREUR, TOURISTE, VOITURIER } from './postes';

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
  // gardienne : lave à la serpillière (au repos) ; recule et admire ; se penche sur une trace et frotte ; suit les semelles des yeux ; fait lever les pieds de la main ;
  // hoche, sans en revenir (merci) ; efface chaque trace derrière vous (geste signature) ; assise sur son seau, bras croisés (chute)
  LAVE: 46, ADMIRE: 47, FROTTE: 48, SEMELLES: 49, LEVEZ: 50, MERCI: 51, EFFACE: 52, SEAU: 53,
  // cycliste : pédale ; sonne en roulant ; freine, pied à terre ; sonne de plus en plus vite ; salue du guidon (vous êtes à vélo) ;
  // tend le bras vers le vélo peint au sol (signature) ; pousse son vélo à pied ; remonte en selle (chute)
  PEDALE: 54, SONNE: 55, PIED_A_TERRE: 56, SONNE_VITE: 57, SALUT_VELO: 58, PEINTURE: 59, POUSSE: 60, REMONTE: 61,
  // dame du banc : assise, suit un passant des yeux ; fait non de la tête ; pince les lèvres (« Hm. ») ; baisse les lunettes d'un doigt, des chaussures
  // à la tête (signature) ; se pousse et tapote le banc (chute) ; juge les autres avec vous, menton tendu
  GUETTE: 62, NON: 63, PINCE: 64, TOISE: 65, TAPOTE: 66, JUGE: 67,
  // bouquiniste : lit ; mouille son doigt et tourne la page ; cherche ses lunettes ; lâche une fin du coin de la bouche ; baisse son livre, excédé ;
  // lève l'index sans quitter sa page (signature) ; arrive à la dernière page, retourne le livre et le secoue (chute)
  LIT: 68, PAGE: 69, CHERCHE: 70, DIVULGUE: 71, EXCEDE: 72, INDEX: 73, SECOUE: 74,
  // agent : règle à grands gestes (au repos) ; siffle, doigt sur vous ; montre les bandes ; vous fait revenir ; retient une file imaginaire ;
  // main gantée qui arrête tout (signature) ; remplit une contravention ; recule pour la relire ; se siffle et se la donne (chute)
  CIRCULATION: 75, SIFFLE: 76, BANDES: 77, REVENEZ: 78, FILE: 79, STOP: 80, PROCES: 81, RELIT: 82, POUR_MOI: 83,
  // influenceur : trois pas l'air de rien, regard au loin (au repos) ; penché sur l'écran ; dépité, on la refait ; déplace le trépied d'un doigt ;
  // marche « naturellement » (signature) ; l'écran, vous, l'écran : restez (chute) ; vous suit, trépied sous le bras
  TROIS_PAS: 84, ECRAN: 85, REFAIT: 86, TREPIED: 87, NATUREL: 88, RESTEZ: 89, TREPIED_PORTE: 90,
  // chaisière : aligne une chaise (au repos) ; compte les autres du doigt ; note ; réclame la main tendue ; déroule son ruban de tickets ;
  // déchire un ticket sous votre nez (signature) ; traîne le ruban dans le sable ; compte sur ses doigts (chute)
  ALIGNE: 91, COMPTE_CHAISES: 92, NOTE: 93, RECLAME: 94, RUBAN: 95, DECHIRE: 96, RUBAN_TRAINE: 97, CALCULE: 98,
  // dame aux pigeons : sème des miettes (au repos) ; se tourne lentement vers le coupable ; compte le vol sur ses doigts ;
  // compte les pigeons de l'index et s'arrête sur vous (signature) ; jette ses miettes à vos pieds (chute)
  SEME: 99, COUPABLE: 100, COMPTE_VOL: 101, INDEX_PIGEONS: 102, MIETTES: 103,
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
  LAVER: 33, LEVEZ: 34, MERCI: 35, A_VOUS: 36,
  PISTE: 37, ENFIN: 38, JE_DESCENDS: 39,
  HM: 40, ON_COURT: 41, CETTE_HEURE: 42, CES_CHAUSSURES: 43, CELUI_LA: 44,
  LE_MARI: 45, IL_MEURT: 46, MUSEE: 47, MANQUE_FIN: 48,
  LE_PASSAGE: 49, RECOMMENCE: 50, UN_TROTTOIR: 51, CIRCULEZ: 52, C_EST_POUR_MOI: 53,
  ON_LA_REFAIT: 54, ENCORE_UNE: 55, RESTEZ: 56,
  DIX_SOUS: 57, L_AUTRE: 58, TRENTE_SOUS: 59, EN_EUROS: 60,
  GERARD: 61, PAS_FINI: 62, MONIQUE: 63, COURAGE: 64,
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
  { qui: [GARDIENNE], texte: 'Je viens de laver !' },
  { qui: [GARDIENNE], texte: 'Levez les pieds.' },
  { qui: [GARDIENNE], texte: 'Merci.' },
  { qui: [GARDIENNE], texte: 'À vous.' },
  { qui: [CYCLISTE], texte: 'La piste !' },
  { qui: [CYCLISTE], texte: 'Ah ! Enfin.' },
  { qui: [CYCLISTE], texte: 'Je descends. Content ?' },
  { qui: [BANC], texte: 'Hm.' },
  { qui: [BANC], texte: 'On court, maintenant.' },
  { qui: [BANC], texte: 'À cette heure-ci ?' },
  { qui: [BANC], texte: 'Avec ces chaussures ?' },
  { qui: [BANC], texte: 'Et celui-là, alors.' },
  { qui: [BOUQUINISTE], texte: 'C\'est le mari.' },
  { qui: [BOUQUINISTE], texte: 'À la fin, il meurt.' },
  { qui: [BOUQUINISTE], texte: 'C\'est pas un musée.' },
  { qui: [BOUQUINISTE], texte: 'Il manque la fin.' },
  { qui: [AGENT], texte: 'Et le passage ?' },
  { qui: [AGENT], texte: 'Revenez. On recommence.' },
  { qui: [AGENT], texte: 'C\'est un trottoir, ça ?' },
  { qui: [AGENT], texte: 'Circulez !' },
  { qui: [AGENT], texte: 'C\'est pour moi.' },
  { qui: [INFLUENCEUR], texte: 'On la refait.' },
  { qui: [INFLUENCEUR], texte: 'Encore une.' },
  { qui: [INFLUENCEUR], texte: 'En fait… restez.' },
  { qui: [CHAISIERE], texte: 'Dix sous.' },
  { qui: [CHAISIERE], texte: 'Dix sous, l\'autre.' },
  { qui: [CHAISIERE], texte: 'Trente sous.' },
  { qui: [CHAISIERE], texte: 'En euros… rien.' },
  { qui: [PIGEONS], texte: 'Gérard, laisse Monique.' },
  { qui: [PIGEONS], texte: 'Gérard avait pas fini.' },
  { qui: [PIGEONS], texte: 'Il manque Monique.' },
  { qui: [PIGEONS], texte: 'Bon courage.' },
];

/** Ce qu'il fait une fois relevé, et après un câlin (phrase -1 : rien à dire). Dans l'ordre des personnages (postes.ts) ; sans ligne ici : APRES_ORDINAIRE. */
export const APRES: readonly { releve: number; calin: number; phrase: number }[] = [
  { releve: G.RAMASSE, calin: G.RAIDE, phrase: P.CONNAIT },
  { releve: G.PLAN_ENVERS, calin: G.REPOS, phrase: -1 },
  { releve: G.EPOUSSETE, calin: G.REPOS, phrase: P.MONTEZ },
  { releve: G.EPOUSSETE, calin: G.REPOS, phrase: -1 },
  { releve: G.EPOUSSETE, calin: G.REPOS, phrase: -1 },
  { releve: G.EPOUSSETE, calin: G.RAIDE, phrase: -1 },
  // les huit suivants : chacun écrit sa ligne avec sa conduite
  // gardienne
  { releve: G.FROTTE, calin: G.MERCI, phrase: P.MERCI },
  // cycliste
  { releve: G.SONNE, calin: G.RAIDE, phrase: -1 },
  // dame du banc
  { releve: G.TOISE, calin: G.PINCE, phrase: P.HM },
  // bouquiniste
  { releve: G.CHERCHE, calin: G.EXCEDE, phrase: P.MUSEE },
  // agent
  { releve: G.PROCES, calin: G.STOP, phrase: P.CIRCULEZ },
  // influenceur
  { releve: G.ECRAN, calin: G.RESTEZ, phrase: P.RESTEZ },
  // chaisière
  { releve: G.NOTE, calin: G.RECLAME, phrase: P.DIX_SOUS },
  // dame aux pigeons
  { releve: G.COMPTE_VOL, calin: G.SEME, phrase: P.GERARD },
];
export const APRES_ORDINAIRE = { releve: G.EPOUSSETE, calin: G.REPOS, phrase: -1 };
