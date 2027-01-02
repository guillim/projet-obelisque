// T1398 : l'allure des 22 joueurs et de l'arbitre, une ligne chacun, aucune logique. Les 22 personnes sont celles de
// docs/personnes-autorisees.md et aucune autre ; chacun garde ici ce qui le fait reconnaître de loin, et de près quand il passe
// derrière un visage filmé : peau, coupe, barbe, yeux (T1455). Les traits fins sont ceux des têtes détaillées (tetes.ts). Connaissance publique, arrondie, sans photo. Au retrait d'un nom, sa ligne est remplacée par celle d'un joueur inventé, rien d'autre.
import { BARBE, CRANES, NUANCE, POUSSE } from '../personnages/motifs';

export interface Allure {
  /** Nom au dos, '' : ni nom ni numéro. */ readonly dos: string; readonly numero: number;
  /** Mètres, sans les crampons. */ readonly taille: number;
  /** Largeur du corps, 1 : celle du modèle. */ readonly carrure: number;
  /** Corps du paquet, donc visage et cheveux d'origine : courts, mi-longs ou crépus. */ readonly corps: 'court' | 'long' | 'crepu';
  /** Variante du visage de ce corps : 0, ou 1 (mâchoire, nez et menton plus forts). */ readonly visage: 0 | 1;
  /** Clarté de la peau, 1 : la plus claire. */ readonly peau: number;
  /** Cheveux et barbe, 0xRRVVBB. */ readonly cheveux: number;
  readonly coupe: number; readonly barbe: number;
  /** Rang dans `FOOT.chaussures`. */ readonly chaussures: number;
  /** Yeux clairs ; bruns sinon. */ readonly clairs: boolean;
  /** Où pousse la barbe (`POUSSE`). */ readonly pousse: number;
  /** Ce qui n'a pas la teinte des cheveux (`NUANCE`). */ readonly nuance: number;
}
const { rien, naissante, courte, pleine } = BARBE, C = CRANES, P = POUSSE, N = NUANCE;
const NOIR = 0x14110f, BRUN = 0x2a1d15, CHATAIN = 0x4a3524, FONCE = 0x33241a, CLAIR = 0x7a5c3c, BLOND = 0xb08e5a;
const j = (dos: string, numero: number, taille: number, carrure: number, corps: Allure['corps'], visage: 0 | 1, peau: number, cheveux: number, coupe: number, barbe: number, chaussures: number, plus: Partial<Pick<Allure, 'clairs' | 'pousse' | 'nuance'>> = {}): Allure =>
  ({ dos, numero, taille, carrure, corps, visage, peau, cheveux, coupe, barbe, chaussures, clairs: false, pousse: P.joues, nuance: N.aucune, ...plus });

/** Dans l'ordre du contrat (shared/match-types.ts) : 0 à 10 le PSG, 11 à 21 Arsenal, 22 l'arbitre. */
export const ALLURES: readonly Allure[] = [
  j('SAFONOV', 39, 1.92, 1.02, 'court', 0, 1, 0x6b4d30, C.rase, naissante, 1, { pousse: P.bouc, clairs: true }),
  j('HAKIMI', 2, 1.81, 1, 'crepu', 0, 0.64, NOIR, C.bouclee, naissante, 0),
  j('MARQUINHOS', 5, 1.83, 1, 'crepu', 1, 0.72, NOIR, C.bouclee, courte, 1, { pousse: P.bouc }),
  j('PACHO', 51, 1.88, 1.03, 'crepu', 1, 0.27, NOIR, C.rase, courte, 0, { pousse: P.bouc }),
  j('NUNO MENDES', 25, 1.80, 1.02, 'crepu', 0, 0.32, NOIR, C.rase, rien, 2),
  j('ZAÏRE-EMERY', 33, 1.78, 1, 'crepu', 0, 0.56, NOIR, C.courte, naissante, 0, { pousse: P.bouc }),
  j('VITINHA', 17, 1.72, 0.97, 'court', 1, 0.86, BRUN, C.bouclee, pleine, 0, { pousse: P.bouc }),
  j('JOÃO NEVES', 87, 1.74, 0.97, 'court', 0, 0.94, BRUN, C.bouclee, naissante, 2),
  j('DOUÉ', 14, 1.81, 0.98, 'crepu', 0, 0.5, NOIR, C.bouclee, courte, 3, { pousse: P.menton, nuance: N.pointes }),
  j('DEMBÉLÉ', 10, 1.78, 0.96, 'crepu', 1, 0.33, NOIR, C.rase, naissante, 1, { pousse: P.bouc }),
  j('KVARATSKHELIA', 7, 1.83, 0.99, 'court', 1, 0.94, BRUN, C.courte, pleine, 0),
  j('RAYA', 1, 1.83, 1, 'court', 1, 0.84, NOIR, C.rase, pleine, 1),
  j('WHITE', 4, 1.86, 1, 'court', 1, 0.98, 0x3b291c, C.bouclee, courte, 0, { pousse: P.bouc, nuance: N.rousse, clairs: true }),
  j('KONSA', 15, 1.83, 1, 'crepu', 1, 0.42, NOIR, C.rase, pleine, 0, { pousse: P.menton }),
  j('GABRIEL', 6, 1.90, 1.04, 'crepu', 1, 0.48, NOIR, C.courte, naissante, 1),
  j('CALAFIORI', 33, 1.88, 1.01, 'long', 1, 0.94, CHATAIN, C.corps, rien, 0, { nuance: N.meches, clairs: true }),
  j('RICE', 41, 1.88, 1.03, 'court', 0, 1, FONCE, C.courte, naissante, 2, { nuance: N.rousse, clairs: true }),
  j('BRUNO G.', 39, 1.82, 1.01, 'court', 1, 0.8, NOIR, C.courte, courte, 0),
  j('ØDEGAARD', 8, 1.78, 0.96, 'court', 0, 1, BLOND, C.courte, rien, 0, { clairs: true }),
  j('SAKA', 7, 1.78, 0.99, 'crepu', 0, 0.26, NOIR, C.courte, rien, 3),
  j('HAVERTZ', 29, 1.93, 0.98, 'court', 1, 0.98, CHATAIN, C.courte, courte, 0, { nuance: N.meches, clairs: true }),
  j('TZOLIS', 17, 1.79, 0.98, 'court', 0, 0.94, FONCE, C.courte, rien, 2),
  j('', 0, 1.82, 1, 'court', 0, 0.85, CLAIR, C.rase, rien, 1),
];

/** Maillot et short (bas : voir `FOOT_GLSL`), 0xRRVVBB ; `uni` : ni bande ni manches blanches. */
export interface Tenue { readonly haut: number; readonly bas: number; readonly uni: boolean }
const PSG: Tenue = { haut: 0x101d46, bas: 0x101d46, uni: false }, ARSENAL: Tenue = { haut: 0xc40d1c, bas: 0xe8e8e4, uni: false };
// Gardiens et arbitre : des couleurs qu'aucun joueur de champ ne porte
const GARDIEN_PSG: Tenue = { haut: 0x1f8f4a, bas: 0x1f8f4a, uni: true }, GARDIEN_ARSENAL: Tenue = { haut: 0x6a4bb0, bas: 0x6a4bb0, uni: true }, ARBITRE: Tenue = { haut: 0xd8e021, bas: 0x15161a, uni: true };
export const tenueDe = (i: number): Tenue => i === 22 ? ARBITRE : i === 0 ? GARDIEN_PSG : i === 11 ? GARDIEN_ARSENAL : i < 11 ? PSG : ARSENAL;
