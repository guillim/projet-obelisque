// T1398 : l'allure des 22 joueurs et de l'arbitre, une ligne chacun, aucune logique. Les 22 personnes sont celles de
// docs/personnes-autorisees.md et aucune autre ; le visage reste celui, générique, du corps du jeu. Tailles et traits : connaissance
// publique, arrondie, sans photo ni mesure. Au retrait d'un nom, sa ligne est remplacée par celle d'un joueur inventé, rien d'autre.
import { BARBE, CRANES } from '../personnages/motifs';

export interface Allure {
  /** Nom au dos, '' : ni nom ni numéro. */ readonly dos: string; readonly numero: number;
  /** Mètres, sans les crampons. */ readonly taille: number;
  /** Largeur du corps, 1 : celle du modèle. */ readonly carrure: number;
  /** Cheveux du corps choisi : courts ou mi-longs. */ readonly corps: 'court' | 'long';
  /** Clarté de la peau, 1 : la plus claire. */ readonly peau: number;
  /** Cheveux et barbe, 0xRRVVBB. */ readonly cheveux: number;
  readonly coupe: number; readonly barbe: number;
  /** Rang dans `FOOT.chaussures`. */ readonly chaussures: number;
}
const { rien, naissante, courte } = BARBE, C = CRANES;
const NOIR = 0x14110f, BRUN = 0x2a1d15, CHATAIN = 0x4a3524, CLAIR = 0x7a5c3c, BLOND = 0xb08e5a;
const j = (dos: string, numero: number, taille: number, carrure: number, corps: 'court' | 'long', peau: number, cheveux: number, coupe: number, barbe: number, chaussures: number): Allure =>
  ({ dos, numero, taille, carrure, corps, peau, cheveux, coupe, barbe, chaussures });

/** Dans l'ordre du contrat (shared/match-types.ts) : 0 à 10 le PSG, 11 à 21 Arsenal, 22 l'arbitre. */
export const ALLURES: readonly Allure[] = [
  j('SAFONOV', 39, 1.92, 1.02, 'court', 1, CHATAIN, C.courte, naissante, 1),
  j('HAKIMI', 2, 1.81, 1, 'court', 0.62, NOIR, C.bouclee, naissante, 0),
  j('MARQUINHOS', 5, 1.83, 1, 'court', 0.78, NOIR, C.courte, courte, 1),
  j('PACHO', 51, 1.87, 1.03, 'court', 0.27, NOIR, C.rase, rien, 0),
  j('NUNO MENDES', 25, 1.80, 1.02, 'court', 0.34, NOIR, C.bouclee, naissante, 2),
  j('ZAÏRE-EMERY', 33, 1.78, 1, 'court', 0.36, NOIR, C.courte, rien, 0),
  j('VITINHA', 17, 1.72, 0.97, 'court', 0.9, BRUN, C.courte, naissante, 0),
  j('JOÃO NEVES', 87, 1.74, 0.97, 'court', 0.94, BRUN, C.courte, rien, 2),
  j('DOUÉ', 14, 1.81, 0.98, 'court', 0.42, NOIR, C.bouclee, rien, 3),
  j('DEMBÉLÉ', 10, 1.78, 0.96, 'court', 0.33, NOIR, C.courte, naissante, 1),
  j('KVARATSKHELIA', 7, 1.83, 0.99, 'long', 0.94, BRUN, C.corps, courte, 0),
  j('RAYA', 1, 1.83, 1, 'court', 0.88, BRUN, C.courte, courte, 1),
  j('WHITE', 4, 1.86, 1, 'court', 0.98, CHATAIN, C.courte, naissante, 0),
  j('KONSA', 15, 1.83, 1, 'court', 0.36, NOIR, C.rase, courte, 0),
  j('GABRIEL', 6, 1.90, 1.04, 'court', 0.48, NOIR, C.courte, courte, 1),
  j('CALAFIORI', 33, 1.88, 1.01, 'long', 0.92, BRUN, C.corps, naissante, 0),
  j('RICE', 41, 1.88, 1.03, 'court', 1, CHATAIN, C.courte, naissante, 2),
  j('BRUNO G.', 39, 1.82, 1.01, 'court', 0.8, NOIR, C.courte, courte, 0),
  j('ØDEGAARD', 8, 1.78, 0.96, 'long', 1, BLOND, C.corps, rien, 0),
  j('SAKA', 7, 1.78, 0.99, 'court', 0.34, NOIR, C.bouclee, naissante, 3),
  j('HAVERTZ', 29, 1.93, 0.98, 'long', 0.98, CHATAIN, C.corps, naissante, 0),
  j('TZOLIS', 17, 1.79, 0.98, 'court', 0.92, BRUN, C.courte, naissante, 2),
  j('', 0, 1.82, 1, 'court', 0.85, CLAIR, C.courte, rien, 1),
];

/** Maillot et short (bas : voir `FOOT_GLSL`), 0xRRVVBB ; `uni` : ni bande ni manches blanches. */
export interface Tenue { readonly haut: number; readonly bas: number; readonly uni: boolean }
const PSG: Tenue = { haut: 0x101d46, bas: 0x101d46, uni: false }, ARSENAL: Tenue = { haut: 0xc40d1c, bas: 0xe8e8e4, uni: false };
// Gardiens et arbitre : des couleurs qu'aucun joueur de champ ne porte
const GARDIEN_PSG: Tenue = { haut: 0x1f8f4a, bas: 0x1f8f4a, uni: true }, GARDIEN_ARSENAL: Tenue = { haut: 0x6a4bb0, bas: 0x6a4bb0, uni: true }, ARBITRE: Tenue = { haut: 0xd8e021, bas: 0x15161a, uni: true };
export const tenueDe = (i: number): Tenue => i === 22 ? ARBITRE : i === 0 ? GARDIEN_PSG : i === 11 ? GARDIEN_ARSENAL : i < 11 ? PSG : ARSENAL;
