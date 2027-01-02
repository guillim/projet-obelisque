// L'Assaut des Invalides (T1432) : niveaux et mémoire des bots. Tout est donnée simple : la partie s'exporte avec.
import type { GrenadeId, Niveau, NomSite } from './types';

export interface FicheNiveau {
  /** Temps entre voir et agir (s). */
  reaction: number;
  /** Demi-champ de vision (rad). */
  champ: number;
  /** Vitesse de visée au plus (rad/s) et nervosité du suivi (1/s). */
  tourne: number; suivi: number;
  // Erreur de visée : à la découverte, puis au mieux (rad), et vitesse de correction (1/s).
  erreur0: number; erreur: number; corrige: number;
  /** Balles par rafale à moyenne distance, pause entre deux (s). */
  rafale: number; pause: number;
  /** Lenteur du coup par coup (× la cadence de l'arme). */
  semi: number;
  /** Part du recul compensée. */
  compense: number;
  /** Chance de viser la tête. */
  tete: number;
  /** Pas de côté, accroupi, repli. */
  ruse: number;
}

export const NIVEAUX: Readonly<Record<Niveau, FicheNiveau>> = {
  facile: { reaction: 0.75, champ: 0.85, tourne: 2.6, suivi: 5, erreur0: 0.17, erreur: 0.038, corrige: 1.6, rafale: 3, pause: 0.7, semi: 2.2, compense: 0.2, tete: 0.03, ruse: 0 },
  normal: { reaction: 0.42, champ: 1.05, tourne: 5, suivi: 9, erreur0: 0.12, erreur: 0.022, corrige: 2.5, rafale: 5, pause: 0.4, semi: 1.5, compense: 0.6, tete: 0.18, ruse: 0.6 },
  difficile: { reaction: 0.26, champ: 1.15, tourne: 8, suivi: 13, erreur0: 0.07, erreur: 0.009, corrige: 4, rafale: 7, pause: 0.25, semi: 1.15, compense: 0.9, tete: 0.45, ruse: 1 },
};

export interface Cerveau {
  yaw: number; pitch: number;
  // Par soldat : pas depuis lequel il est vu sans interruption (−1), dernier pas vu, dernière place vue.
  depuis: number[]; vuA: number[]; vx: number[]; vy: number[]; vz: number[];
  cible: number;
  // Erreur de visée courante.
  errY: number; errP: number;
  /** Vise la tête de la cible. */
  tete: boolean;
  /** Facteur du temps de réaction sur cette cible. */
  lenteur: number;
  /** Avant le prochain appui (s). */
  pause: number;
  /** Détente tenue au pas précédent. */
  gachette: boolean;
  // Pas de côté : sens et temps restant.
  cote: number; coteT: number;
  accroupi: boolean;
  // Bruit entendu : où et à quel pas.
  bx: number; by: number; ba: number;
  // But : place (pieds), cap de veille, tenir (immobile et attentif une fois arrivé).
  gx: number; gy: number; gz: number; regard: number; tenir: boolean; marche: boolean;
  /** Étape de l'attaque : 0 approche, 1 site. */
  etape: number;
  // Chemin : points x, y, z, indice courant, arrivée calculée.
  pts: number[]; ip: number; cx: number; cy: number; cz: number;
  /** Pas du dernier calcul de chemin. */
  calcul: number;
  // Blocage : place et pas du dernier contrôle, essais, écart en cours (direction et temps).
  lx: number; ly: number; lp: number; essais: number; ecartT: number; ex: number; ey: number;
  veut: boolean;
  /** Abri choisi pour recharger, jusqu'au pas `abriA`. */
  ax: number; ay: number; az: number; abriA: number;
  // Lancer préparé : genre, cap, site, expiration (pas).
  lancer: GrenadeId | null; ly0: number; lp0: number; lA: number;
  lances: number;
}

export function creerCerveau(n: number, yaw: number, x: number, y: number): Cerveau {
  const t = (v: number) => new Array<number>(n).fill(v);
  return {
    yaw, pitch: 0, depuis: t(-1), vuA: t(-100000), vx: t(0), vy: t(0), vz: t(0), cible: -1, errY: 0, errP: 0, tete: false, lenteur: 1, pause: 0, gachette: false,
    cote: 1, coteT: 0, accroupi: false, bx: 0, by: 0, ba: -100000, gx: x, gy: y, gz: 0, regard: yaw, tenir: true, marche: false, etape: 0,
    pts: [], ip: 0, cx: 1e9, cy: 1e9, cz: 0, calcul: -100000, lx: x, ly: y, lp: 0, essais: 0, ecartT: 0, ex: 0, ey: 0, veut: false,
    ax: 0, ay: 0, az: 0, abriA: -100000, lancer: null, ly0: 0, lp0: 0, lA: 0, lances: 0,
  };
}

export type Style = 'rush' | 'lent' | 'separe' | 'milieu';
export type Bourse = 'pistolet' | 'eco' | 'force' | 'complet';

/** Plan d'une équipe pour une manche. */
export interface Plan {
  site: NomSite;
  style: Style;
  /** Attaque : attente avant d'entrer (pas depuis le début de l'action). */
  attente: number;
  bourse: Bourse;
  /** Soldat qui achète le fusil de précision, −1 sinon. */
  tireur: number;
  /** Par soldat : point tenu (indice dans POINTS, −1), point d'approche. */
  poste: number[];
  approche: number[];
  /** Défense : site vers lequel on s'est déplacé. */
  rotation: NomSite | null;
}

/** Ce qu'une équipe sait de chaque soldat adverse. */
export interface Connu { x: number; y: number; a: number }
