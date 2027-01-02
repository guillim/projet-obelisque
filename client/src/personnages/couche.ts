// Couches de pose (T59b) : chaque comportement du corps (allure, appui des pieds, chute, gestes, plaquage, câlin, selfie, ballon,
// visage) est un fichier de ce dossier qui fabrique une Couche : son état par personne et ses étapes. Le cœur (rendu.ts) range
// toutes les étapes par ORDRE une fois pour toutes, puis pose() les joue l'une après l'autre pour chaque personne.
// Ajouter une pose : un fichier qui exporte une FabriqueCouche, et une ligne dans registre.ts (voir docs/domaines/personnages.md, « Pose layers »).
import type * as THREE from 'three';
import type { Tole } from '@shared/escalade';
import type { Clip, Melange } from './squelette';
import type { VueArc } from './grimpeur';
import type { Mouvement } from './mouvements';
import type { VueGrimpe } from '@shared/escalade';

// act : geste en cours (ACT_*), actT : secondes écoulées depuis son début ; hang : 1 pendu à la ficelle d'un ballon cœur (T25)
// angry : sur le point de frapper (riposte) : froncement de sourcils (T4) ; smile : ami de quelqu'un (T22), léger sourire
// loin : toujours au niveau lointain, quelle que soit la distance (gens de la foule d'ambiance dessinés en personnages complets, T78)
// avec : rang (dans le rendu) de la personne que l'on câline : l'étreinte se pose sur son dos (T76, calin.ts)
// loop : boucle du concert jouée à l'arrêt à la place de l'attente (LOOP_*, T24), loopT : avancement dans la boucle (0..1)
export interface Pose { x: number; y: number; h: number; phase: number; speed: number; lift?: number; tilt?: number; /** chute en avant, à plat ventre (T130 ; décidé par shared/chute.ts) */ avant?: boolean; near?: boolean; hug?: boolean; avec?: number; lull?: boolean; act?: number; actT?: number; hang?: number; angry?: boolean; smile?: boolean; floor?: number; crowd?: boolean; loin?: boolean; /** part de la démarche propre à la personne (0 à 1, 1 sans rien) ; donnée (gens des foules, concert.ts), la longueur du pas est celle du corps, sans tirage (T220) */ propre?: number; /** vitesse (1/s) à laquelle un pied tenu rejoint le clip en marchant (0 sans rien) : quelqu'un des foules près de rendre sa place (T220) */ delie?: number; hold?: boolean; loop?: number; loopT?: number;
  /** Selfie (T43) : 1 téléphone en main devant soi, 2 bras levé à bout de bras ; huddle : serré contre qui le tient, à sa droite (1) ou à sa gauche (-1). */
  selfie?: number; huddle?: number;
  /** Escalade (T56c, escalade.ts) : le geste en cours de shared/escalade.ts, à l'instant dessiné (vueGrimpe) ; lift est alors la hauteur des pieds de la règle. */
  grimpe?: VueGrimpe;
  /** Dessus en pente sous un corps debout là-haut (capot, toit) : la tôle autour de la racine (`Tole` de shared/escalade.ts, T147, T246). */
  pente?: Tole;
  /** Élan avant un geste d'escalade (T147), 0 à 1 : la part du compte de la poussée déjà écoulée ; les mains viennent devant. */
  elan?: number;
  /** Personnage à caractère joué (caractere.ts, T856b) : son numéro, son geste (`G`) et l'âge du geste (s). */
  carac?: number; geste?: number; gesteT?: number; /** ce qu'il vise, dans le repère du corps, et le cas (`Vise`, caracteres/allure.ts) */ viseX?: number; viseY?: number; viseZ?: number; viseCas?: number;
  /** Téléphone en main, regardé à l'arrêt ou en marchant (T125, telephone.ts). */
  tel?: boolean;
  /** T262 : attitude d'une personne de la foule d'ambiance (rang dans ATTITUDES × 2 + côté), poids voulu de ses bras (0 à 1) et pieds écartés (0 ou 1) (attitudes.ts) */
  attitude?: number; attitudeW?: number; attitudeE?: number;
  /** T340, T350 (attitudes.ts, foule-parole.ts) : qui parle, geste (axe) et avancement (0 à 2) ; lacet (rad, repère du corps, positif à gauche)
   *  vers celui qu'on écoute, ou l'auditeur regardé ; hochement de tête (rad) ; part (0 à 1) d'un rire ; écart des pieds pris d'un pas (marcheur). */
  parole?: number; paroleAxe?: number; attitudeVers?: number; hoche?: number; rire?: number; attitudePas?: boolean;
  /** Le vendeur tend une crêpe par-dessus le comptoir (T125, crepe.ts) ; la bouchée de qui tient une crêpe ne demande rien : `hold` suffit. */
  sert?: boolean;
  /** Batte de baseball en main ; batteT : secondes depuis le début du coup (absent : tenue sur l'épaule) ; batteV : 0 à plat, 1 de haut en bas. */
  batte?: boolean; batteT?: number; batteV?: number;
  /** T280 (assis.ts) : part de la pose assise (1 assis, 0 debout). */
  assise?: number;
  /** Foire : racine imposée du corps (repère du siège d'un manège, dans celui du rendu : avant +x, haut +y) ; bras en l'air (0 à 1) ; mains au volant (0 ou 1). */
  wagon?: THREE.Matrix4; bras?: number; volant?: number;
  /** T1221 : ce qui le porte s'est déplacé de (porteX, porteY) m : `x`, `y` sont sa place à bord (foulée, appui des pieds et cap s'y calculent), il est dessiné plus loin. */
  porteX?: number; porteY?: number;
  /** T1023 (assis.ts) : bras le long du corps, mains à plat de part et d'autre des hanches sur le siège haut qu'on quitte (0 à 1). */
  appui?: number;
  /** T352 (assis.ts) : mains sur le dessus d'une pierre derrière soi : à `recul` m derrière les pieds, à `haut` m au-dessus d'eux ; w : 0 à 1. */
  pierre?: { recul: number; haut: number; w: number };
  /** Monde de Noël (glisse.ts) : 1 patins, 2 skis de fond, 3 assis au guidon ; gPhase : avancement du cycle (0 à 1), gPousse : force de la poussée
   *  (0 : en élan), vrille : vitesse de pirouette (rad/s). */
  /** 0 à 1 : en schuss, ramassé, mains devant */ schuss?: number; glisse?: number; gPhase?: number; gPousse?: number; vrille?: number; assisRoulis?: number;
  /** T1253 (skieur.ts) : à skis sur la piste de la Butte ; genoux pliés (0 à 1), carre (-1 à 1, positif : couché à gauche), figure en l'air (1 à 4)
   *  et sa part faite, secondes depuis la chute. */
  ski?: boolean; skiPlie?: number; skiCarre?: number; skiFig?: number; skiFaite?: number; skiChute?: number;
  /** T1282 (grimpeur.ts) : au mur de l'Arc ou en parachute ; un objet gardé par personne, réécrit à chaque image. */
  arc?: VueArc;
  /** T326 (trottinette.ts) : debout sur une trottinette, part de la pose (0 à 1) ; inclinaison en virage (rad, positive à gauche). */
  /** pente sous ses pieds : le corps à terre s'y couche (T670) */ incline?: { gx: number; gy: number }; trott?: number; trottRoulis?: number; /** cabré de l'engin sur une pente (rad, nez en l'air, T594) */ trottTangage?: number; /** Rang dans GENRES (shared/montures.ts) et tour du pédalier (rad). */ trottGenre?: number; trottPhase?: number; /** Angle du guidon (rad, positif à gauche, src/guidon.ts) : les mains le suivent. */ trottBraq?: number;
  /** T866b (selle.ts) : à l'arrêt en selle, part du pied gauche posé au sol ; descendu, part de sa main droite sur le guidon du vélo qu'il pousse à sa droite. */ trottPied?: number; trottCote?: number;
  /** Mains dans le dos, menotté (T1252, menottes.ts) : poids, 0 à 1. */
  menottes?: number;
  /** Geste du corps avec une émoticône (T119, emote.ts) : emo, rang de l'émoticône montrée (shared/emote.ts) ; emoT, secondes depuis qu'elle l'est. */
  emo?: number; emoT?: number;
  /** Réaction visible (T1231, reaction.ts) : genre (REAC_*, shared/comportements/reaction-genres.ts), âge et durée (s), cap du monde vers la cause (rad), force (0 à 1). */
  reac?: number; reacT?: number; reacD?: number; reacVers?: number; reacW?: number;
  /** Empoignade (T1230, empoignade.ts) : place de rendu de l'autre, dont les mains visent les épaules ou l'avant-bras. */
  reacSur?: number;
  /** Maintien à l'arrêt (T73, maintiens.ts) : parle, il parle à quelqu'un (gestes des mains) ; maintien : rang imposé, sinon tiré par personne ;
   *  sobre : apparaît en appui simple et attend avant un maintien à bras (joueurs : sortie de voiture, arrêts brefs) ; cle et heure : clé et
   *  horloge (s) du tirage, les mêmes sur tous les téléphones pour un joueur en ligne (absentes : rang de la personne et horloge des poses). */
  parle?: boolean; maintien?: number; sobre?: boolean; cle?: number; heure?: number;
  /** Endroit de la boucle du maintien imposé (0..1, B197) : celui du corps de foule que la personne quitte ou rejoint ; absent : l'horloge de la pose. */
  maintienT?: number;
  /** Plaquage au sol à deux (ACT_DUO_*, T28) : racine imposée du corps (position et cap), commune aux deux personnes ; actT est alors le temps dans le clip ; aw : poids du geste (élan manqué), absent : 1. */
  ax?: number; ay?: number; ah?: number; aw?: number;
  /** T1471 (mouvements.ts) : mouvement capturé joué à la place de l'allure, et secondes depuis son début ; x, y, h suivent alors la trace de la capture. */
  mvt?: Mouvement; mvtT?: number;
  /** T1495 (choix.ts) : il choisit ses mouvements capturés ; part (0 à 1) du retard que son corps peut prendre sur la simulation ; absent : l'allure d'aujourd'hui. */
  choix?: number; /** écrits par choix.ts : sa marche à lui ; l'endroit de la foulée imposé par le clip joué */ marche?: Clip; pas?: number }

/** Ce que le cœur partage avec les couches : pose de repos et correction par profil, os de la pose en cours (Q rotations, P positions,
 *  repère du modèle), mélange de clips, et l'état de rendu lu par le regard et écrit pour le nuanceur (expressions, regard). */
export interface Noyau {
  n: number; rest: THREE.Vector3[][]; corr: THREE.Quaternion[][];
  Q: THREE.Quaternion[]; P: THREE.Vector3[]; mix: Melange;
  /** corps de femme, par profil (T1121 : la marche capturée qu'il joue) */
  femme: boolean[];
  /** maillage de repos d'un profil (positions, 4 os et 4 poids par sommet) : mesures du corps affiché (T76) */
  geo(pf: number): { pos: ArrayLike<number>; bi: ArrayLike<number>; bw: ArrayLike<number> };
  /** image précédente : visible, position au sol (x, z du monde), détaillée */
  vis: Uint8Array; px: Float32Array; pz: Float32Array; wasNear: Uint8Array;
  /** visage : poids d'expression (4 par personne), écart du regard (rad), prochain clignement (s) */
  exw: Float32Array; gaze: Float32Array; nextBlink: Float64Array;
  /** visage d'une tête sculptée (T1230, T1357) : LARGE_MINE nombres par personne (tete-heros.ts), écrits par visage.ts */
  mine: Float32Array;
  /** fermeture des mains (T176, poing.ts) : 2 par personne, droite puis gauche, 0 ouverte à 1 poing */
  poing: Float32Array;
}

/** Contexte d'une pose : entrées (personne, pose voulue, instant, pas de temps), puis valeurs publiées par les étapes pour les suivantes. */
export interface Ctx {
  i: number; q: Pose; t: number; dt: number; fresh: boolean; pf: number; R: THREE.Vector3[]; C: THREE.Quaternion[]; hipH: number; tilt: number;
  /** carrure et taille de la personne par rapport à son modèle (1 sauf tenue de foule sur un corps du paquet, T78) */
  ex: number; ey: number;
  /** lissage exponentiel de taux k sur ce pas (1 pour une personne nouvelle) */
  ease(k: number): number;
  /** allure (LISSAGE, ALLURE) : vitesse lissée, part du mouvement (0 arrêt, 1 en marche) */
  sp: number; move: number;
  /** câlin (LISSAGE) : part du câlin, part « bercé » brute et poids de la boucle bercée */
  calin: number; berceA: number; berce: number;
  /** ballon (LISSAGE) : part « pendu » */
  pendu: number;
  /** chute : état (0 debout, 1 tombe, 2 se relève ; image précédente jusqu'à CHUTE), avancement du relevé, part « au sol » (CHUTE) */
  tombe: number; releve: number; sol: number;
  /** chute en cours ou relevé : 1 si la personne est tombée en avant, à plat ventre (CHUTE, T130) */
  avant: number;
  /** plaquage (PRISE) et gestes (GESTE) : prise au sol en cours, son poids, part « posé par l'os le plus bas », poids des jambes du geste */
  duo: boolean; dw: number; fall: number; legA: number;
  /** T76 : écart minimal (m) de chaque pied à la ligne médiane du corps, demandé par le câlin ; 0 : rien. */
  large: number;
  /** T1230 : ce que le buste doit encore avancer (m) pour que les mains de l'empoignade arrivent sur les épaules de l'autre ; 0 : rien. */
  serre: number;
  /** T272 : ce qui doit manquer (m) à un pied tenu pour être à sa place écartée avant qu'il y aille par un petit pas, une fois debout et installé (aplomb.ts) ; 0 : pas encore. */
  pas: number;
  /** T272 : demi-écart voulu des chevilles (m du monde, 0 : rien) et ouverture voulue de chaque pied (rad, signée) ; pieds.ts ne les applique
   *  que pied en l'air, au départ d'un petit pas ou sur une personne nouvelle : un pied posé ne glisse pas (aplomb.ts). */
  ecart: number; ouvG: number; ouvD: number;
  /** T866b : part de chaque bras, gauche et droit, que le geste d'un personnage à caractère prend (TENUE) ; selle.ts lâche d'autant le guidon. */
  lacheG: number; lacheD: number;
  /** virage (VIRAGE) : inclinaison latérale, tangage, part de course */
  lean: number; pitch: number; rk: number;
  /** appui (APPUI) : part « posé au sol » ; cap rendu de la racine (cap.ts dès LISSAGE, T99 ; chute.ts à CAP) */
  gs: number; rh: number;
  /** endroit de la foulée (0 à 1) de la personne, dès ALLURE (locomotion.ts) */
  foulee: number;
}
export interface Etape { ordre: number; run(c: Ctx): void }
/** Un tableau d'état d'une couche, rangé par personne (même nombre de cases pour chacune). */
export type Etat = Float32Array | Float64Array | Uint8Array | Int8Array | Int16Array;
export interface Couche { etapes: Etape[];
  /** (T245) tout ce que la couche garde d'une image à l'autre pour une personne : people.reprend le recopie d'une place à l'autre. Un
   *  tableau oublié ici fait sauter qui sort de la foule (t245-reprise.test.ts). Une couche qui ne garde rien rend []. */
  etat: readonly Etat[];
  /** tests : mesures du corps d'un profil (calin.ts) */ gabarit?(pf: number): number[]; /** au chargement du corps d'un profil ou d'un modèle : ce qui se mesure sur son maillage (T171) */ preparer?(pf: number): void; /** tests, et entrée d'une personne des foules (T83) : fixe le cycle de pas et, si donné, l'avancement du relevé */ debug?(i: number, cycle: number, up?: number): void;
  /** endroit de la foulée (0..1) de la personne i */ foulee?(i: number): number;
  /** part (0..1) dont la crêpe de la personne i est escamotée (coup de poing) */ crepeCachee?(i: number): number }
export type FabriqueCouche = (k: Noyau) => Couche;

/** Ordre des étapes dans pose() (le cœur prend les siennes entre elles : REMISE, NORMALISE, REPOS, APPUI, SONDE, RACINE ;
 *  ETREINTE vient après APPUI, PIEDS et CAP : les bras du câlin visent un point du monde depuis l'épaule telle qu'elle sera affichée ;
 *  ESCALADE aussi : mains et pieds sont posés dans le monde, T56c). */
export const ORDRE = {
  CHOIX: 5, LISSAGE: 10, LECTURE: 15, VISAGE: 20, ALLURE: 30, CHUTE: 40,
  REMISE: 49, BASE: 50, BASE_BERCE: 52, BASE_CHUTE: 54, NORMALISE: 59, BRAS: 65, DEMARCHE: 67,
  PRISE: 70, GESTE: 72, REPOS: 80,
  CALIN: 90, TENUE: 92, BALLON: 96, VIRAGE: 100, RACCORD: 105,
  APPUI: 110, APLOMB: 111, REACTION: 111.8, PIEDS: 112, CAP: 116, ETREINTE: 117, MENOTTES: 117.5, ESCALADE: 118, SONDE: 119, RACINE: 120,
} as const;

/** Table par profil remplie à la première lecture : un profil ajouté après la création des couches (modèle du paquet des
 *  personnes proches, T74, rendu.ts `modele`) y entre comme les autres. */
export function parProfil<T>(rest: THREE.Vector3[][], f: (R: THREE.Vector3[]) => T): (pf: number) => T {
  const t: T[] = [];
  return pf => t[pf] ??= f(rest[pf]);
}
