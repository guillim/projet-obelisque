// L'Assaut des Invalides (T1431) : types communs à la simulation, au dessin, au son, à l'interface et au serveur.
// Contrat : docs/domaines/jeu/assaut.md. Repère : mètres, x à droite, y vers le Dôme, z en haut ; cap 0 = +x, sens direct.

export interface Vec3 { x: number; y: number; z: number }

/** Matière d'une boîte : dessin, bruit des pas et des impacts. */
export type Matiere = 'pierre' | 'bois' | 'metal' | 'sable' | 'toile' | 'bronze';
/** Genre d'une boîte : ce que le dessin en fait. */
export type Genre = 'mur' | 'facade' | 'pilier' | 'toit' | 'caisse' | 'bloc' | 'palissade' | 'echafaudage' | 'plateau' | 'poteau' | 'canon' | 'marche' | 'muret' | 'sacs' | 'cabane';

export interface Boite {
  // Coins opposés (m), x0 < x1, y0 < y1, z0 < z1.
  x0: number; y0: number; z0: number; x1: number; y1: number; z1: number;
  matiere: Matiere;
  genre: Genre;
  /** Mince : arrête la vue et les corps, les balles la traversent. */
  fine?: boolean;
  /** Nom propre éventuel (`eglise`). */
  nom?: string;
}

/** Rectangle au sol (m). */
export interface Rect { x0: number; y0: number; x1: number; y1: number }

export type Camp = 'attaque' | 'defense';
/** Équipe fixe pour la partie ; son camp change à la mi-temps. */
export type Equipe = 0 | 1;
export type NomSite = 'A' | 'B';
export type Niveau = 'facile' | 'normal' | 'difficile';

export type ArmeId = 'couteau' | 'pistolet' | 'pistolet_lourd' | 'pm' | 'pompe' | 'assaut' | 'carabine' | 'precision';
export type GrenadeId = 'explosive' | 'fumigene' | 'aveuglante';
export type ObjetId = ArmeId | GrenadeId;
export type ArticleId = Exclude<ArmeId, 'couteau'> | GrenadeId | 'armure' | 'casque' | 'kit';

/** Ce qu'un acteur demande pour un pas de 1/60 s. */
export interface Commande {
  /** Avancer, −1 à 1 (repère du regard). */
  avant: number;
  /** Aller à droite, −1 à 1. */
  cote: number;
  /** Cap visé (rad). */
  yaw: number;
  /** Site de visée (rad), positif vers le haut, ±1,5. */
  pitch: number;
  /** Saut demandé (au front montant). */
  saut: boolean;
  /** Accroupi tant que vrai. */
  accroupi: boolean;
  /** Marche lente et silencieuse. */
  marche: boolean;
  /** Détente (ou lancer la grenade en main). */
  tir: boolean;
  /** Visée épaulée ou lunette. */
  viser: boolean;
  /** Recharger (au front montant). */
  recharger: boolean;
  /** Poser, désamorcer, ramasser : tant que vrai. */
  utiliser: boolean;
  /** Prendre cet objet en main, ou null. */
  arme: ObjetId | null;
  /** Acheter cet article (un seul par pas), ou null. */
  achat: ArticleId | null;
  /** Lancer tout de suite cette grenade, ou null. */
  grenade: GrenadeId | null;
  /** Lâcher l'arme en main ou la charge (au front montant). */
  lacher?: boolean;
}

export function commandeVide(): Commande {
  return { avant: 0, cote: 0, yaw: 0, pitch: 0, saut: false, accroupi: false, marche: false, tir: false, viser: false, recharger: false, utiliser: false, arme: null, achat: null, grenade: null };
}

/** Arme portée et ses munitions. */
export interface ArmePortee {
  id: ArmeId;
  /** Cartouches dans le chargeur. */
  chargeur: number;
  /** Cartouches en réserve. */
  reserve: number;
}

/** État lisible d'un soldat (écrit par la seule `Partie`). */
export interface Soldat {
  /** Indice dans `EtatPartie.soldats`, stable toute la partie. */
  id: number;
  equipe: Equipe;
  camp: Camp;
  bot: boolean;
  // Pieds (m).
  x: number; y: number; z: number;
  // Vitesse (m/s).
  vx: number; vy: number; vz: number;
  /** Cap du regard (rad). */
  yaw: number;
  /** Site du regard (rad). */
  pitch: number;
  accroupi: boolean;
  /** Hauteur actuelle du corps (m) : 1,8 ou 1,3. */
  hauteur: number;
  auSol: boolean;
  vivant: boolean;
  /** Santé, 0 à 100. */
  pv: number;
  /** Gilet, 0 à 100. */
  armure: number;
  casque: boolean;
  /** Kit de désamorçage. */
  kit: boolean;
  argent: number;
  /** Objet en main. */
  enMain: ObjetId;
  principale: ArmePortee | null;
  secondaire: ArmePortee | null;
  /** Grenades portées (nombre). */
  grenades: Record<GrenadeId, number>;
  /** Porte la charge. */
  porteCharge: boolean;
  /** Visée en cours (lunette, épaulé). */
  vise: boolean;
  /** Temps de rechargement restant (s), 0 sinon. */
  recharge: number;
  /** Éblouissement restant (s). */
  aveugle: number;
  tues: number;
  morts: number;
  // Recul en cours (rad), à ajouter au regard de la caméra : les balles partent de yaw + reculYaw, pitch + reculPitch.
  reculYaw: number;
  reculPitch: number;
  /** Demi-angle du cône de dispersion actuel (rad), pour la mire. */
  dispersion: number;
}

/** Arme tombée au sol, que l'on peut ramasser. */
export interface ArmeSol {
  /** Numéro unique dans la partie. */
  num: number;
  arme: ArmePortee;
  x: number; y: number; z: number;
}

export interface Charge {
  etat: 'absente' | 'portee' | 'tombee' | 'posee' | 'desamorcee' | 'explosee';
  /** Id du porteur, ou null. */
  porteur: number | null;
  // Position (m) : au sol, posée, ou celle du porteur.
  x: number; y: number; z: number;
  site: NomSite | null;
  /** Avant l'explosion (s), charge posée. */
  restant: number;
  /** Avancement de la pose ou du désamorçage (s). */
  progression: number;
  /** Durée de la pose ou du désamorçage en cours (s), 0 sinon. */
  duree: number;
  /** Id de celui qui désamorce, ou null. */
  desamorceur: number | null;
}

/** Grenade en vol. */
export interface GrenadeVol {
  /** Numéro unique dans la partie. */
  num: number;
  genre: GrenadeId;
  lanceur: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** Avant l'éclat (s). */
  meche: number;
}

/** Nuage de fumigène : coupe la vue des soldats et des bots. */
export interface Fumee {
  num: number;
  x: number; y: number; z: number;
  /** Rayon (m). */
  rayon: number;
  /** Durée restante (s). */
  restant: number;
}

export type PhaseManche = 'achat' | 'action' | 'posee' | 'finManche' | 'finPartie';

export interface EtatPartie {
  /** Pas simulés depuis le début (1/60 s chacun). */
  pas: number;
  phase: PhaseManche;
  /** Temps restant de la phase (s). */
  restant: number;
  /** Numéro de la manche, à partir de 1. */
  manche: number;
  /** Manches gagnées, par équipe. */
  score: [number, number];
  /** Équipe qui attaque en ce moment. */
  attaquants: Equipe;
  /** Vainqueur de la partie, null tant qu'elle dure. */
  vainqueur: Equipe | 'nul' | null;
  soldats: Soldat[];
  charge: Charge;
  grenades: GrenadeVol[];
  fumees: Fumee[];
  armesSol: ArmeSol[];
}

export type ZoneCorps = 'tete' | 'torse' | 'ventre' | 'jambes';
export type RaisonFin = 'elimination' | 'temps' | 'explosion' | 'desamorcage';

/** Ce qui s'est passé pendant un pas ; positions en m. */
export type Evenement =
  // Départ d'un coup : origine et direction unitaire.
  | { type: 'tir'; tireur: number; arme: ArmeId; x: number; y: number; z: number; dx: number; dy: number; dz: number }
  // Balle dans une boîte (`boite` = −1 : le sol) : point et normale.
  | { type: 'impact'; x: number; y: number; z: number; nx: number; ny: number; nz: number; matiere: Matiere; boite: number }
  | { type: 'touche'; tireur: number; cible: number; zone: ZoneCorps; degats: number; x: number; y: number; z: number }
  | { type: 'mort'; tueur: number | null; victime: number; cause: ObjetId | 'charge'; tete: boolean }
  | { type: 'achat'; soldat: number; article: ArticleId }
  // Arme (ou charge) ramassée ou lâchée.
  | { type: 'ramassage'; soldat: number; objet: ArmeId | 'charge' }
  | { type: 'abandon'; soldat: number; objet: ArmeId | 'charge'; x: number; y: number; z: number }
  | { type: 'rechargement'; soldat: number; arme: ArmeId }
  | { type: 'pose'; soldat: number; site: NomSite }
  | { type: 'poseFin'; soldat: number; site: NomSite; x: number; y: number; z: number }
  | { type: 'desamorcage'; soldat: number }
  | { type: 'desamorcageFin'; soldat: number }
  | { type: 'explosion'; source: 'charge' | 'grenade'; x: number; y: number; z: number }
  | { type: 'grenade'; phase: 'lancee' | 'rebond' | 'eclat' | 'dissipee'; genre: GrenadeId; num: number; x: number; y: number; z: number }
  | { type: 'debutManche'; manche: number }
  | { type: 'finManche'; vainqueur: Equipe; camp: Camp; raison: RaisonFin }
  | { type: 'miTemps' }
  | { type: 'finPartie'; vainqueur: Equipe | 'nul' }
  // Pas audible (jamais en marche lente) sur `matiere`.
  | { type: 'pas'; soldat: number; x: number; y: number; z: number; matiere: Matiere }
  /** `vitesse` : chute à l'arrivée (m/s, positive). */
  | { type: 'atterrissage'; soldat: number; x: number; y: number; z: number; vitesse: number };

/** Options de la `Partie` (classe écrite par T1432). */
export interface OptionsPartie {
  /** Graine du hasard : même graine et mêmes commandes, même partie. */
  graine: number;
  niveau: Niveau;
  /** Soldats par équipe (4). */
  parEquipe: number;
  /** Ids tenus par des humains ; les autres sont des bots. Ids 0…parEquipe−1 : équipe 0. */
  humains: readonly number[];
  /** Manches à gagner (7). */
  manches?: number;
  /** Manche après laquelle on change de camp (6). */
  miTemps?: number;
}


/** Surface que `Partie` doit offrir : `new Partie(options: OptionsPartie)`. */
export interface InterfacePartie {
  /** Avance d'1/60 s ; commandes par id de soldat (humains seuls : les bots décident dans la partie). */
  pas(commandes: ReadonlyMap<number, Commande>): void;
  readonly etat: EtatPartie;
  /** Événements du dernier pas (liste réutilisée : à lire avant le pas suivant). */
  readonly evenements: readonly Evenement[];
}
