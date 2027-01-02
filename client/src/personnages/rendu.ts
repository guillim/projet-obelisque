// Cœur du rendu des personnages (T59b, tiré de people.ts) : dix profils fabriqués hors ligne (tools/humans) à partir du maillage
// humain MakeHuman (CC0) ; un maillage instancié par profil et par niveau de détail, déformé par un squelette de 22 os dont les
// matrices sont rangées dans une petite texture (une ligne par personne) ; foule du concert à bas coût.
// La pose de chaque os vient des couches de pose (registre.ts), jouées dans l'ordre ORDRE (couche.ts) ; le cœur y ajoute ses
// propres étapes : remise à zéro du mélange, normalisation, pose de repos, appui au sol, racine et matrices.
import * as THREE from 'three';
import { groundSmooth } from '@shared/world';
import { META, BIN, BODY, FACE, MASK } from '../humans-data';
import { ANIM } from '../anim-data';
import { FAR_LOD, FAR_BIN } from '../far-data';
import { unpackBlob } from '../blob';
import { OMBRE_CENTRE, SH } from '../soleil';
import { CORPS_MARGE, TACHE, taches } from '../contact';
import { B, CLIPS, NB, FS, creerMelange, sstep, miroir, type Clip } from './squelette';
import { FOULE, geometriesFoule, teinteLoin, type Tenue } from './foule';
import { FIN, listeFine, poserFin } from './foule-fine';
import { normalesDuNiveau, teteEntiere } from './normales';
import { ombrePossible } from '../porteurs';
import { cachee } from './caches';
import { sujetVise } from '../decor/efface';
import { Fiches, Lot, PAR_RANG, boutABout, fiche, lotir, parClasse, type Plan } from './lots';
import { LENTILLE, butLentille, suivreLentille } from './proximite';
import { partFoule, palierPieton } from './pieton-loin';
import { POSE_PAS } from './foule-marche';
import { ASSIS_F, poserAssis } from './foule-assis';
import { TEL_BOUCLES, TEL_F, TEL_SELFIE, TEL_LEVE, PASSAGE } from './foule-telephone';
import { ATT_BOUCLES, ATT_F, ATT_PARLE, SEGMENTS, decollerBras, ecarterJambes, gabaritAttitude, poserAttitude, poserParole } from './attitudes';
import { brasTel, coupOeil, poserTel } from './telephone';
import { brasSelfie, brasTenu, poserSelfie, poserTenu } from './selfie';
import { silhouettes, type Silhouettes } from './silhouettes';
import type { Habit } from './caracteres/allure';
import type { CorpsRepos } from './caracteres/objets';
import { JEAN_PEINT, HAUTS, BAS, ORIGINE_HAUT, ORIGINE_BAS, MONDE, hautMonde, basMonde, habitsHiver } from './tenues';
import { HIVER_U, codeJoueur } from './hiver';
import { basPlace, coiffurePlace, hautPlace, modelePlace } from './sosies';
import { splitPlanes, patch, crowdMat, texturerFoule, matFondu, suivreLumiere, ombreRecue, SKIN_LIGHT } from './materiaux';
import { duvet } from './meches';
import { ESSAI, RANG_ESSAI, TEXELS_CAPSULES, articulations } from './essai-corps';
import { SANS_PEAU, SANS_TETE, cartesAttente, detacherCheveux, garderCheveux, matProche, profondeurProche, type CartesProche, type Proche } from './proches';
import { ORDRE, type Ctx, type Etape, type Etat, type Noyau, type Pose } from './couche';
import { COUCHES } from './registre';
import { YCC_GLSL } from '../ycc';
import { envoyerLignes } from './envoi';
import { creerEnfants, type CorpsPose, type Enfants } from './enfants';
import { mechesHeros } from './coiffe-heros';
import type { Tenue3D } from './tenue-fichier';
import { TenueHeros } from './tenue-heros';
import { LARGE_MINE, TetesSculptees, gabaritsTete, type GroupeTetes, type Mine, type TetesModele } from './tete-heros';
import { MOTIF_JOUEUR, TENUE_GLSL, corpsMotif, coupeSecours, coupeTenue, grainePromeneur, graineTenue, mesurerMotif, motifDe } from './motifs';
import { DEGAGE_S, PRISE_S, accessoires } from './accessoires';
import { CHARGE_D, CRANS, cranDe, reglage, suivre, type Reglage } from './charge';
import { hypot } from '@shared/maths';
import { OS_AVANT_BRAS, OS_MAINS, POING_NUL, mesurerPoing } from './poing';

/** Foule du concert (T24) : spectateurs dessinés au niveau « foule » (tools/humans/foule.mjs), poses tirées d'images de boucles précalculées. */
export interface CrowdMesh {
  /** T371 : le niveau fin (3) du modèle `slot` est prêt (paquet posé, textures en place). */
  fin(slot: number): boolean;
  /** Commence une image ; puis add() pour chaque spectateur dessiné, et end(). */
  begin(): void;
  /** slot : modèle de la foule (0..3) ; tier : niveau (0 premiers rangs ~750 triangles, 1 milieu ~300, 2 fond ~110, 3 fin : foule-fine.ts) ;
   *  (x, y) au sol à la hauteur g ; cap h ; boucle et avancement (0..1) ; tenue : TENUE nombres lus dans ten à partir de o
   *  (foule.ts). Appeler du plus proche au plus loin. */
  add(slot: number, tier: number, x: number, y: number, g: number, h: number, loop: number, phase: number, ten: Float32Array, o: number, /** ombre au sol : 0 aucune, 1 entière, entre les deux raccourcie vers les pieds (T220) */ tache?: number): void;
  /** Ombre au sol seule (T245 : celle des silhouettes) ; k comme `tache` de add(). */
  ombre(x: number, y: number, g: number, k: number): void;
  /** T241 : point tenu dans la main droite et yeux (monde du rendu) de la personne que add() dessine avec les mêmes nombres. */
  main(slot: number, x: number, y: number, g: number, h: number, loop: number, phase: number, ten: Float32Array, o: number, out: THREE.Vector3, yeux: THREE.Vector3, /** T443 : la main gauche */ gauche?: boolean, /** T443 : reçoit le sens de l'avant-bras */ sens?: THREE.Vector3): void;
  /** T443 : une tache d'ombre au sol, de `l` × `w` m, tournée au cap h (tuile de contact.ts). */
  tache(x: number, y: number, g: number, l: number, w: number, h: number, tuile: number): void;
  /** T155 : la même personne en silhouette lointaine (silhouettes.ts) ; cycle de marche de 0 à 1, négatif à l'arrêt. */
  loin: Silhouettes['add'];
  /** T280 : une personne assise (mêmes arguments que `add`, sans ombre au sol : son siège a la sienne). */
  assis(slot: number, tier: number, x: number, y: number, g: number, h: number, phase: number, ten: Float32Array, o: number): void;
  /** T482 : les gens des vitrines (enfants.ts) ; leurs ombres entre begin() et end(). */
  enfants: Enfants;
  /** Fin de l'image : visible = la foule est dans le champ (sinon rien n'est dessiné). */
  end(visible: boolean): void;
  drawn(): number; tris(): number;
  /** Tests : par maillage (niveau × modèle), triangles du corps et personnes dessinées ; texture : un matériau en lit une. */
  etat(): { tris: number[]; n: number[]; /** silhouettes lointaines dessinées (T155) */ loin: number; texture: boolean };
}
export interface People {
  ready: Promise<void>; limit(count: number): void; look(i: number, profile: number, shirt: number, genre?: number, tenue?: Tenue): void; pose(i: number, p: Pose, t: number): void;
  hide(i: number): void;
  /** Prépare l'image : niveau de détail selon la distance à (cx, cz) ; avec cam, les personnes simplifiées hors du champ ne sont pas dessinées. */
  commit(cx?: number, cz?: number, cam?: THREE.Camera): void; profileOf(i: number): number;
  /** Code de motif de la personne i (sa laine et son bonnet, hiver.ts) ; vrai si son corps porte lui-même son bonnet (corps du paquet, T437). */
  code(i: number): number; coiffe(i: number): boolean;
  /** Hauteur du haut de la tête de la personne i debout (m, cheveux compris), selon son profil : les bulles d'émoji s'y posent. */
  height(i: number): number;
  /** Paquet des personnes proches (T74) : ajoute un modèle (proches.ts) qui remplace les profils d'aujourd'hui `profils` chez les
   *  promeneurs et `joueurs` chez les joueurs (look : genre GENRE_JOUEUR). `rang` parmi les `total` modèles du paquet : le promeneur
   *  i porte le modèle i mod total (jamais deux fois le même dans un groupe de peds.ts, parts égales), dans la variante
   *  (teinte des cheveux ou null pour l'origine, gain de la peau) ⌊i / total⌋ mod variantes.length. Chaque personne change de
   *  corps hors du champ de la caméra, cachée ou au loin, toutes d'un coup si `tout`. Les personnes tirées de la foule
   *  (GENRE_FOULE) gardent leur corps. */
  modele(m: Proche, cartes: CartesProche, rang: number, total: number, joueurs: number[], variantes: [number | null, number][], tout: boolean, tenue?: Tenue3D, /** T1230, T1231 : têtes sculptées de ses joueurs et de ses passants */ tete?: TetesModele): void;
  /** Nombre de personnes visibles dessinées avec un modèle du paquet, et de celles qui attendent d'être hors champ pour en changer ;
   *  `tenue` de la personne i : modèle/haut/bas/variante (rangs, -1 : vêtement d'origine). */
  proches(i?: number): { poses: number; attente: number; profil: number; foule: number[] | null; tenue: string };
  /** T298 : par rang de modèle, les rangs des modèles dont le corps peut le remplacer tant qu'il n'est pas posé, par ordre de
   *  préférence (paquet.ts, à la lecture du manifeste) ; null : aucune doublure. */
  doublures(pref: number[][] | null): void;
  /** T298 : un modèle vient d'être posé sur tous d'un coup (personne ne regarde) et aucune image n'a été préparée depuis : les
   *  places de personnage complet des foules se prennent toutes à cette image (concert.ts). */
  aveugle(): boolean;
  /** Tests : changement de corps en fondu en cours (personne, avancement de 0 à 1). */
  enFondu(): { i: number; k: number } | null;
  /** T482 : la personne i est dessinée ailleurs (enfants.ts) : elle garde sa pose, sans corps ni ombre ici. */
  ailleurs(i: number, oui: boolean): void;
  /** Sa dernière pose (rotations, places, repos, corrections et racine) ; null : cachée, ou dessinée ici. */
  corpsPose(i: number): CorpsPose | null;
  /** T398 : part effacée (0 à 1) de la personne i, qui passe contre l'objectif devant le joueur (proximite.ts). */
  voile(i: number): number;
  /** Tests : corps dessinés à la place de la personne i (deux le temps d'un fondu). */
  corps(i: number): number;
  /** Un corps du paquet est en place pour ce rang de modèle : le sien, ou sa doublure (T298) ; une personne de la foule peut alors
   *  être dessinée en personnage complet. Ne redevient jamais faux. */
  modelePret(rang: number): boolean;
  /** Tests : fixe le cycle de pas (0..1) et, si donné, l'avancement du relevé (0..1) ; la vitesse suivante est prise sans lissage. */
  debug(i: number, cycle: number, up?: number): void;
  /** Une autre personne prend la place i (foules, T83) : sa prochaine pose est prise sans lissage, à cet endroit de la foulée s'il est donné (0..1). */
  entree(i: number, cycle?: number): void;
  /** Endroit de la foulée (0..1) de la personne i à sa dernière pose. */
  foulee(i: number): number;
  /** part (0..1) dont sa crêpe est escamotée (B313) */
  crepeCachee(i: number): number;
  /** Cap du corps tel qu'il est dessiné (rad) à la dernière pose de la personne i : il suit celui de la simulation avec un court retard (cap.ts, T99) ; tout objet tenu en main s'oriente avec lui. */
  cap(i: number): number;
  /** T245 (B521) : la place `vers`, déjà habillée comme `de` (look), continue la personne que `de` montrait, allures lissées, pieds tenus et
   *  gestes en cours compris : sa prochaine pose s'enchaîne comme si c'était la même place. Aucune allocation. */
  reprend(de: number, vers: number): void;
  /** Tests : articulations de la personne i à sa prochaine pose, dans son repère (avant +x, haut +y), trois nombres par os dans l'ordre de META.bones. */
  probe(i: number): Float32Array;
  /** T171 (B181) : place de chaque promeneur dans la garde-robe (sosies.ts), donnée une fois à la création du jeu, avant la première
   *  image : elle ne change plus ensuite, ni en vue ni d'un niveau de détail à l'autre. */
  places(t: ArrayLike<number>): void;
  /** Corps que prend la personne i (profil de secours, ou modèle du paquet une fois arrivé) : deux personnes de même corps se ressemblent. */
  silhouette(i: number): number;
  /** Tenue d'un personnage à caractère (T856b), null : la sienne. Mise seulement quand la personne est hors de l'image. */
  habiller(i: number, h: Habit | null): void;
  /** Corps affiché (numéro de profil) de qui porte la tenue demandée, -1 sinon. */ habille(i: number): number;
  /** Maillage de repos et os de ce corps, pour y coudre un vêtement. */ reposDe(i: number): CorpsRepos;
  /** Par profil de secours, le rang dans le paquet du modèle que portent les joueurs de ce profil, −1 tant que ce modèle n'est pas
   *  arrivé (jamais sans paquet) : la table vivante elle-même, la même à chaque appel (le buste au volant y lit son allure, T177). */
  modelesJoueurs(): Int8Array;
  /** Tests : maillage de repos du corps affiché pour la personne i (positions, 4 os et 4 poids par sommet), triangles de son niveau proche et charnières de ses doigts (poing.ts). */
  maillage(i: number): { pos: ArrayLike<number>; bi: ArrayLike<number>; bw: ArrayLike<number>; idx: ArrayLike<number>; poing: Float32Array };
  /** Tests : fermeture des mains de la personne i, droite puis gauche (T313, poing.ts). */
  poing(i: number): [number, number];
  /** tests : mesures du corps affiché pour la personne i (calin.ts), ses articulations au repos, sa carrure et sa taille, son profil */
  gabarit(i: number): { g: number[]; R: number[]; ech: number[]; pf: number } | null;
  /** Nombre de personnes détaillées à la fois (NEAR_MAX par défaut) : moins dans le monde de Noël, dont le décor coûte davantage. */
  detaillees(max?: number): void;
  /** T184 : charge de la place au dernier commit (le même objet à chaque appel) : n joueurs et promeneurs en vue, cran voulu,
   *  niveau montré (0 à 3), places laissées aux gens des foules dessinés en personnages complets (charge.ts). */
  charge(): { n: number; cran: number; niv: number; places: number };
  /** Tests : l'allègement de T184 coupé (faux) ou rétabli, pour mesurer la même scène avec et sans. */
  alleger(on?: boolean): void;
  /** Monde de Noël : ni couvre-chef d'été ni lunettes de soleil, les bonnets les remplacent (accessoires.ts). */
  hiver(on: boolean): void;
  /** Tests : nombre de personnes dessinées (maillages détaillés et simplifiés) au dernier commit. */
  drawn(): number;
  /** Creux de la main droite de la personne i à sa dernière pose, en coordonnées du monde (objet tenu, T26) ; false si cachée. head : y reçoit ses yeux (selfie, T43). */
/** Matrice de l'os b de la personne i (du modèle au repos vers le monde) et sa place au repos ; faux si elle n'est pas affichée. */
  os(i: number, b: number, out: THREE.Matrix4, repos: THREE.Vector3): boolean;
    hand(i: number, out: THREE.Vector3, head?: THREE.Vector3): boolean;
  /** Tests : triangles des personnes au dernier commit, [maillages détaillés, simplifiés] (sans l'ombre portée). */
  tris(): number[];
  /** Tests : prochain clignement de la personne i à l'instant t (s) ; expr() : ses poids d'expression à la dernière pose (clignement, sourire, grimace, colère). */
  blinkAt(i: number, t: number): void; expr(i: number): number[];
  /** Foules (T24, T78) : un maillage instancié par modèle de la foule et par niveau, au plus cap personnes (ombres au sol comprises). */
  crowd(cap: number): CrowdMesh;
}
export const PROFILE_COUNT = META.profiles.length;
/** Rangs des modèles de femme du paquet (T1121 : la marche qu'ils jouent). */
const FEMMES = new Set(FOULE.filter(m => m.nom[0] === 'f').map(m => m.rang));
/** Genre d'une personne pour le paquet des personnes proches (look) : promeneur, joueur (le sien ou un autre), tirée de la foule. */
export const GENRE_PROMENEUR = 0, GENRE_JOUEUR = 1, GENRE_FOULE = 2;
// Tenues d'été des promeneurs du paquet (T74, listes dans tenues.ts). La « place » d'un promeneur choisit tout : modèle, cheveux, haut
// et bas (sosies.ts, T171 : les places sont réparties d'après les voisins ; aucune ne partage modèle et haut avec une autre).
// Une personne qui attend son nouveau corps et reste en vue le prend quand même au-delà de SWAP_DIST de la caméra (les deux corps
// y sont à leur niveau lointain, hauts d'une vingtaine de pixels), la plus lointaine d'abord, une seule toutes les SWAP_MS (en
// temps et non en images : dix personnes en 3 s quelle que soit la cadence)
/** Joueurs habillés en tissu à la fois, par corps (T1161) : NEAR_MAX borne déjà les corps détaillés. */
// T1161 : le vrai tissu et les mèches pour le joueur suivi et l'autre joueur le plus proche (`loin` m, `marge` de plus pour les perdre) ; ils sortent du corps et y
// rentrent en `duree` s. Les autres gardent la tenue peinte, aux mêmes couleurs.
const HABIT = { loin: 8, marge: 1.5, duree: 0.5 };
const TENUES_MAX = 4;
// T1230 : ce que donne une personne à sa tête sculptée, un seul objet réemployé ; dans une presse où elle n'a pas de corps détaillé si près, sa tête est simple aussi
const MINE: Mine = { mine: [], o: 0, clin: 0, lacet: 0, code: 0, trame: 0, chev: [-1, 0, 0], peau: 1, simple: false }, SERRE_D = 7;
// clarté du tissu peint des profils de secours, ramenée à 1 sous la tenue du joueur (T224), comme `uTissu` sur ceux du paquet
const HAUT_CLAIR = 1.3;
const SWAP_DIST = 22, SWAP_MS = 300;
// Plus près et en vue (le joueur l'est toujours) : le changement se fait en fondu tramé de FONDU_S secondes, une personne à la
// fois, les joueurs d'abord, après ATTENTE_S secondes laissées à un moment naturel (voiture, hors champ) ; aussitôt pendant un
// coup, une chute ou un plaquage, qui le couvrent
const FONDU_S = 0.4, ATTENTE_S = 1;

// T33d : au-delà de FAR_DIST de la caméra, troisième niveau (~1 100 à 1 500 triangles, far-data.ts) ; on n'en revient qu'à
// FAR_DIST − FAR_KEEP (pas de va-et-vient d'une image à l'autre pour qui marche sur la limite).
const FAR_DIST = 30, FAR_KEEP = 3;
// Corps du paquet des personnes proches (T83) : leur troisième niveau (20 à 26 % des triangles, mêmes textures) dès FAR_PAQUET m ; à la
// taille de l'écran du propriétaire les deux niveaux ne se distinguent plus à 18 m (comparés à 14, 18 et 22 m : comportements.md)
// T391 : dès 13,5 m (retour à 10,5) : ce niveau est la liste du niveau fin de la foule, à moins de 16 mm du précédent pour 95 % des sommets, soit moins
// d'un pixel à cette distance (26 mm par pixel à x2, 20 mm à 10,5 m ; t391.test.ts)
const FAR_PAQUET = 13.5;
// Gens des foules dessinés en personnages complets (Pose.loin, T89 : le réglage de la page essayée sur le téléphone du propriétaire) : le
// niveau à 40 % à moins de LOIN_FAR m de la caméra, le troisième au-delà, retour LOIN_KEEP m plus près
const LOIN_FAR = 7.5, LOIN_KEEP = 2;
// T371 : et parmi les LOIN_MAX plus proches de la caméra seulement (au milieu du public les 24 y étaient tous, 3 700 triangles chacun) ;
// qui l'a déjà le garde LOIN_RANG m plus loin que le dernier de ces rangs
const LOIN_MAX = 8, LOIN_RANG = 0.6;
const LOD_DIST = 13;   // m (11 avec T4 + ballons ; revenu à 13 après la revue T4 : niveau lointain plus riche, budget tenu)
// Une ligne de la texture des os par personne : 3 texels par os, puis un texel de regard (décalage de la pastille de l'iris)
const ROW = (NB * 3 + 1) * 4;
// Expressions et regard s'effacent entre ces distances, avant le passage au niveau simplifié (pas de saut à la coupure, revue T4)
const EX_FADE = [LOD_DIST - 2.2, LOD_DIST - 0.6];
// Regard : décalage de la pastille (u, v) pour un écart d'un radian
const GAZE_U = 0.0449;
// Au plus NEAR_MAX personnes en maillage détaillé à la fois (les plus proches) : sans ce plafond, une foule groupée près
// de la caméra dépassait le budget de triangles. Hystérésis : qui était détaillé garde 2,5 m d'avance, pour éviter le clignotement.
// Prioritaires dans LOD_DIST : le personnage du joueur (Pose.near) et quiconque est dans un câlin,
// bercé ou dans une action à deux (coup, plaquage : Pose.act) ; ils passent avant les plus proches.
const NEAR_MAX = 6, NEAR_KEEP = 2.5;
/** Avance (m) de qui fait ou reçoit un geste, double pour mon joueur : toujours avant les autres et, entre eux, les plus proches d'abord :
 *  dans une mêlée aussi, jamais plus de NEAR_MAX. */
const PRIO = 100;
/** T432 : au-delà (mètres de la caméra, à l'horizontale), le corps détaillé garde sa tête et prend, dessous, les triangles du niveau suivant (70 % en
 *  tout), à 0,6 pixel des siens au plus sur 95 % des sommets ; la caméra du jeu est à 4,7 m. Matériau, relief, ombre, doigts et regard sont ceux du niveau proche. */
export const DETAIL_D = 4.1, DETAIL_MARGE = 0.4;
let nearMax = NEAR_MAX;
// T184 : charge de la place (charge.ts) ; horloge : instant de la dernière pose, qui donne le temps écoulé au suivi du cran
const charge = { n: 0, cran: 0, niv: 0, places: CRANS[0].places, on: true }, allege: Reglage = { ...CRANS[0] };
let horloge = 0, chargeT = 0, lentT = 0;
// Pose.crowd : personnes immobiles serrées au même endroit (file du camion à crêpes, T26) ; parmi elles, seules les CROWD_NEAR plus
// proches de la caméra sont détaillées, les autres gardent le niveau simplifié (sans cela, la file ajoutait 3 à 5 corps détaillés).
const CROWD_NEAR = 1;
// Chute après un choc : la hauteur du vol balistique de la simulation n'est montrée qu'en partie (les pieds quittent à peine le sol, le corps est poussé en arrière)
const FALL_LIFT = 0.4;
// Boucles de la foule à bas coût : les trois du concert, puis attente, discussion et marche (foule d'ambiance, T39 : A_IDLE, A_TALK, A_WALK)
// puis les maintiens de T73 que prennent les gens arrêtés de la foule d'ambiance (T78, B161 ; rangs 6 à 11, tirés dans foule.ts)
const CROWD_LOOPS = [CLIPS.foule_balance, CLIPS.foule_tape, CLIPS.foule_bras, CLIPS.idle, CLIPS.idle_parle, CLIPS.marche,
  CLIPS.pose_appui, miroir(CLIPS.pose_appui), CLIPS.pose_hanche, miroir(CLIPS.pose_poche), CLIPS.pose_dos, CLIPS.pose_hanches];
// images précalculées par boucle (une ligne de la texture des os chacune) : 24, et 12 pour un maintien, qui ne fait que respirer
// T340 : une seule pour la discussion nue (boucle 4) : qui parle joue l'appui et les segments de parole (attitudes.ts, T350).
// T350 : 12 aussi pour l'attente (boucle 3, un maintien parmi d'autres : une personne debout sur vingt ; un marcheur arrêté prend l'appui).
// T220 : 72 pour la marche (à 24, une image de marche tenait deux à trois images d'écran, puis tout le corps sautait : ça se voyait
// d'un coup quand un corps de foule remplaçait un personnage complet).
// Rangs 12 et 13 (POSE_PAS, T220, B329) : un marcheur qui s'arrête pieds côte à côte (phases 0,25 et 0,75 de la marche) se pose
// jusqu'à l'appui pieds écartés du même côté (T350, avant : l'attente, pieds serrés) ; jouées à l'envers quand il part. foule-marche.ts choisit la boucle.
const CROWD_POSE: [number, number][] = [[POSE_PAS, 0.25], [POSE_PAS + 1, 0.75]], N_POSE = 10;
const CROWD_F = [...CROWD_LOOPS.map((_, l) => l === 5 ? 72 : l === 4 ? 1 : l < 3 ? 24 : 12), N_POSE, N_POSE, ...TEL_F, ...ATT_F, ASSIS_F];   // puis les téléphones (T241, rangs TEL_BOUCLES et suivants), les attitudes et l'assise (T280)
const ASSIS = CROWD_F.length - 1;

function bytes(): ArrayBuffer { return unpackBlob(BIN, META.blob.segs, META.blob.size); }
const OMBRE_CAP = Math.atan2(SH.dy, SH.dx);   // rotation (autour de la verticale) qui couche une tache d'ombre dans l'axe du soleil
/** Normale du plan de la paume en pose de repos : plus petit axe d'inertie des sommets que l'os `os` tient à plus de moitié, à
 *  moins de 7,5 cm du poignet `c` (le métacarpe reste plat même doigts repliés). */
function paume(lots: { pos: ArrayLike<number>; bi: ArrayLike<number>; bw: ArrayLike<number> }[], os: number, c: THREE.Vector3): THREE.Vector3 {
  let k = 0, mx = 0, my = 0, mz = 0; const pts: number[] = [];
  for (const { pos, bi, bw } of lots) for (let i = 0; i < pos.length / 3; i++) {
    let w = 0; for (let j = 0; j < 4; j++) if (bi[i * 4 + j] === os) w += bw[i * 4 + j];
    if (w > 0.5 && Math.hypot(pos[i * 3] - c.x, pos[i * 3 + 1] - c.y, pos[i * 3 + 2] - c.z) < 0.075) { pts.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); mx += pos[i * 3]; my += pos[i * 3 + 1]; mz += pos[i * 3 + 2]; k++; }
  }
  if (k < 8) throw new Error('proches : main introuvable (os ' + os + ')');
  mx /= k; my /= k; mz /= k; let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0;
  for (let i = 0; i < pts.length; i += 3) { const x = pts[i] - mx, y = pts[i + 1] - my, z = pts[i + 2] - mz; xx += x * x; yy += y * y; zz += z * z; xy += x * y; xz += x * z; yz += y * z; }
  // plus petit vecteur propre : itérations de puissance sur (trace · I − C)
  const tr = xx + yy + zz, v = new THREE.Vector3(0.61, 0.53, 0.59);
  for (let it = 0; it < 200; it++) v.set((tr - xx) * v.x - xy * v.y - xz * v.z, -xy * v.x + (tr - yy) * v.y - yz * v.z, -xz * v.x - yz * v.y + (tr - zz) * v.z).normalize();
  return v;
}
// T431, lots (lots.ts) : ce que le nuanceur lit dans les fiches au lieu des attributs d'instance. Foule : matrice, haut et ligne des os, bas et
// motif, cheveux. Corps éloignés du paquet (os dans le monde, sans matrice) : haut et motif, bas, cheveux, part de fondu.
const ORDRE_FOULE = [FIN, 0, 1, 2];
const CLASSE = parClasse('aClasse'), PLAN_FOULE: Plan = { niveau: CLASSE.niveau, matrice: true, champs: [...CLASSE.champs, ['aShirt', 'lotT( 3 ).xyz'], ['aBas', 'lotT( 4 ).xyz'], ['aChev', 'lotT( 5 )'], ['aRow', 'vec2( lotT( 3 ).w, lotT( 4 ).w )']] };
const LOIN_PLEIN: Plan = { ...PAR_RANG, matrice: false, champs: [['aShirt', 'lotT( 0 )'], ['aBas', 'lotT( 1 )'], ['aChev', 'lotT( 2 )']] }, LOIN_FONDU: Plan = { ...LOIN_PLEIN, champs: [...LOIN_PLEIN.champs, ['aFondu', 'lotT( 3 ).x']] };

export function buildPeople(scene: THREE.Scene, n: number, crowdCap = 0): People {
  const buf = bytes(), nC = META.nC, nS = META.nS;
  const view = <T>(C: new (b: ArrayBuffer, o: number, l: number) => T, r: number[]) => new C(buf, r[0], r[1]);
  const uv = view(Uint16Array, META.uv), uv2 = view(Uint16Array, META.uv2), fw = view(Uint8Array, META.fw), sm = view(Uint8Array, META.sm), ds = view(Uint16Array, META.ds), bi = view(Uint8Array, META.bi), bw = view(Uint8Array, META.bw);
  const farBuf = unpackBlob(FAR_BIN, FAR_LOD.segs, FAR_LOD.size), farView = (r: number[]) => new Uint16Array(farBuf, r[0], r[1]);
  const idx = [view(Uint16Array, META.hi), view(Uint16Array, META.lo), farView(FAR_LOD.body)];
  // Expressions : sommet rendu → sommet du visage (aMi, -1 ailleurs) et texture des déplacements (octets signés → unités du maillage)
  const XM = META.morph, xmap = view(Uint16Array, XM.map), xd = view(Int8Array, XM.d), MI = new Float32Array(nC).fill(-1);
  for (let k = 0; k < xmap.length; k += 2) MI[xmap[k]] = xmap[k + 1];
  const mRows = Math.ceil(XM.n / 1024) * 4, mData = new Float32Array(1024 * mRows * 4);
  for (let k = 0; k < XM.n; k++) for (let ch = 0; ch < 4; ch++) { const o = ((Math.floor(k / 1024) * 4 + ch) * 1024 + k % 1024) * 4, a = (k * 4 + ch) * 3; for (let c = 0; c < 3; c++) mData[o + c] = xd[a + c] / 127 * XM.scale; }
  const morphTex = new THREE.DataTexture(mData, 1024, mRows, THREE.RGBAFormat, THREE.FloatType); morphTex.needsUpdate = true;
  const loader = new THREE.TextureLoader(), pending: Promise<unknown>[] = [];
  // avant le décodage des images : gris neutre (Y = 0,5, chrominance nulle)
  const flat = (data: number[], f: THREE.PixelFormat) => { const t = new THREE.DataTexture(new Uint8Array(data), 1, 1, f); t.needsUpdate = true; return t; };
  const grayY = flat([128], THREE.RedFormat), grayC = flat([128, 128], THREE.RGFormat);
  // une carte en plans : les textures sont posées dans les uniformes (u.y, u.c) dès que l'image est décodée
  const planes = (url: string) => { const u = { y: { value: grayY as THREE.Texture }, c: { value: grayC as THREE.Texture } };
    pending.push(new Promise<void>(r => { const im = new Image(); im.onload = () => { const p = splitPlanes(im); u.y.value = p.y; u.c.value = p.c; r(); }; im.onerror = () => r(); im.src = url; }));
    return u; };
  const load = (url: string, srgb = true) => { const t = loader.load(url); pending.push(new Promise(r => { const im = new Image(); im.onload = im.onerror = r; im.src = url; })); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const mask = load(MASK, false);

  // plus : le maillage découpé (cheveux) d'un modèle du paquet, même texture des os et même nombre d'instances que im ;
  // bas : pour un modèle du paquet, teinte du bas du vêtement et clignement de chaque personne
  // T431 : les deux niveaux éloignés d'un modèle du paquet sont les fiches d'un lot (`paire` vide) : comptés et remplis comme les autres, dessinés ensemble
  // pres (T432) : distance de la personne détaillée la plus proche dessinée dans l'image, liste complète ou non, et les deux suites d'indices
  // vus, ombres (T391) : instances dessinées dans l'image, et dans la carte d'ombre (les premières sont les mêmes)
  // caps (T1470, « ?corps=1 ») : range les bouts des capsules après les os ; pas : flottants d'une ligne de la texture des os
  interface Mesh { pas: number; caps?: (src: Float32Array, off: number, vers: Float32Array, o: number) => void; /** cheveux découpés d'un corps de joueur (T1161) : nombre d'indices sans et avec ses mèches, portées à cette image */ meches?: { g: THREE.BufferGeometry; sans: number; avec: number; on: boolean }; vus: number; ombres: number; pres?: { d: number; fin: boolean; suite: [number, number][] }; paire: [THREE.Material, THREE.Material][]; fondu: THREE.InstancedBufferAttribute; im: THREE.InstancedMesh; bones: THREE.DataTexture; data: Float32Array; shirt: THREE.InstancedBufferAttribute; ex: THREE.InstancedBufferAttribute | null; plus?: THREE.InstancedMesh[]; joueur?: boolean; bas?: THREE.InstancedBufferAttribute; chev?: THREE.InstancedBufferAttribute; motif?: THREE.InstancedBufferAttribute; vari?: Float32Array; /** T1161 : le tissu des joueurs, sur le corps détaillé */ tenue?: TenueHeros; /** T1230 : têtes sculptées des joueurs, sur le premier niveau ; `nues` : personnes dessinées à cette image avec leur tête d'origine */ tete?: TetesModele; nues: number; /** T1233 : la tête sculptée de ses passants a ses propres cheveux */ refaits?: boolean }
  const meshes: Mesh[][] = [], lots: (() => void)[] = [], rest: THREE.Vector3[][] = [];
  // T176 : charnières des doigts de chaque corps (profils, puis modèles du paquet dans l'ordre de leur arrivée)
  const poingsU: Float32Array[] = [];
  /** Carte d'ombre : tous les porteurs du maillage (ceux hors de l'image aussi), avec la liste de triangles allégée rangée après celle du corps
   *  (`de`, `nb` indices ; 0 : la même). L'ombre d'une personne tient sur quelques dizaines de texels : 20 % des triangles la dessinent. */
  function porterOmbre(m: { ombres: number }, im: THREE.InstancedMesh, de = 0, nb = 0): void { let c = 0; const g = im.geometry;
    let a = 0, b = de;
    im.onBeforeShadow = () => { c = im.count; if (m.ombres > c) im.count = m.ombres; if (nb) { a = g.drawRange.start; b = g.drawRange.count; g.setDrawRange(de, nb); } };
    im.onAfterShadow = () => { im.count = c; if (nb) g.setDrawRange(a, b); }; }
  const doubler = (...ims: THREE.InstancedMesh[]): [THREE.Material, THREE.Material][] => ims.map(im => [im.material as THREE.Material, matFondu(im.material as THREE.Material)]);
  /** T431 : les sommets d'un modèle du paquet, une seule fois pour ses trois niveaux, puis ceux du niveau 2 recopiés : leur rang dit au nuanceur du
   *  lot quelle moitié de la texture des os et des fiches lire. `deux` : les listes de triangles du niveau 2 sur ces copies. */
  function sommetsProche(mod: Proche, loin: ArrayLike<number>[]) {
    const nv = mod.pos.length / 3, rangs = new Map<number, number>(), src: number[] = [], deux = loin.map(ix => Array.from(ix, i => { let r = rangs.get(i); if (r === undefined) { rangs.set(i, r = nv + src.length); src.push(i); } return r; }));
    const plus = <A extends Float32Array | Uint8Array | Uint16Array>(a: A, s: number) => { const t = new (a.constructor as new (k: number) => A)((nv + src.length) * s); t.set(a); src.forEach((i, k) => { for (let q = 0; q < s; q++) t[(nv + k) * s + q] = a[i * s + q]; }); return new THREE.BufferAttribute(t, s); };
    return { deux, at: [['position', plus(mod.pos, 3)], ['normal', plus(mod.nrm, 3)], ['uv', plus(mod.uv, 2)], ['aBi', plus(mod.bi, 4)], ['aBw', plus(mod.bw, 4)]] as [string, THREE.BufferAttribute][] };
  }
  /** T434 : les normales du lot. Chaque niveau a celles de sa propre surface (normales.ts), les mèches gardent celles de leur boule (T100) ;
   *  sur 8 bits comme dans le paquet : 4 octets par sommet au lieu des 12 du corps proche, dont ces sommets ne servent plus. */
  function normalesLot(mod: Proche, loin: ArrayLike<number>[], { at, deux }: ReturnType<typeof sommetsProche>): THREE.BufferAttribute {
    const t = new Int8Array(at[0][1].count * 4), j = mod.listes.findIndex(l => !l.coupe);
    const poser = (nrm: Float32Array, ix: ArrayLike<number>, rang: ArrayLike<number>) => { for (let k = 0; k < ix.length; k++) for (let q = 0; q < 3; q++) t[rang[k] * 4 + q] = Math.round(nrm[ix[k] * 3 + q] * 127); };
    mod.listes.forEach((l, k) => { poser(k === j ? normalesDuNiveau(mod.pos, mod.nrm, mod.uv, l.idx[1]) : mod.nrm, l.idx[1], l.idx[1]); poser(k === j ? normalesDuNiveau(mod.pos, mod.nrm, mod.uv, loin[k]) : mod.nrm, loin[k], deux[k]); });
    return new THREE.BufferAttribute(t, 4, true);
  }
  /** T431 : le lot des niveaux 1 et 2 du modèle `rang` (corps, et mèches s'il en a) ; rend ce qui le remplit à chaque image. */
  function lotProche(rang: number, mod: Proche, { at, deux }: ReturnType<typeof sommetsProche>, normales: THREE.BufferAttribute, niveaux: Mesh[], mat: (coupe: boolean) => THREE.MeshStandardMaterial): () => void {
    const f = new Fiches(n, 4, 2), nv = mod.pos.length / 3, dessines: { l: Lot; paire: [THREE.Material, THREE.Material] }[] = [];
    mod.listes.forEach((l, j) => {
      const un = l.idx[1], ix = new Uint32Array(un.length + deux[j].length); if (!ix.length) return; ix.set(un); ix.set(deux[j], un.length);
      const g = new THREE.InstancedBufferGeometry(); for (const [nom, t] of at) g.setAttribute(nom, nom === 'normal' ? normales : t); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.instanceCount = 0;
      const paire: [THREE.Material, THREE.Material] = [lotir(mat(l.coupe), LOIN_PLEIN, f, nv), lotir(matFondu(mat(l.coupe)), LOIN_FONDU, f, nv)];
      const lot = new Lot(`lot-proche-${rang}${l.coupe ? '-coupe' : ''}`, g, paire[0], [0, un.length], [un.length, deux[j].length], l.coupe ? 1 : 0); scene.add(lot); dessines.push({ l: lot, paire });
    });
    return () => {
      let t = 0; const d = f.data;
      for (let j = 0; j < 2; j++) { const m = niveaux[j + 1], nb = m.im.count, H = m.shirt.array, L = m.bas!.array, C = m.chev!.array, F = m.fondu.array;
        for (let k = 0; k < nb; k++) { const o = f.ou(j, k); for (let q = 0; q < 4; q++) { d[o + q] = H[k * 4 + q]; d[o + 4 + q] = L[k * 4 + q]; d[o + 8 + q] = C[k * 4 + q]; } if ((d[o + 12] = F[k]) !== 0) t = 1; }
        f.envoyer(j, nb); for (let k = 0; k < dessines.length; k++) dessines[k].l.compter(j, nb); }
      for (let k = 0; k < dessines.length; k++) { const q = dessines[k]; if (q.l.material !== q.paire[t]) q.l.material = q.paire[t]; }
      if (niveaux[1].im.count + niveaux[2].im.count) envoyerLignes(niveaux[1].bones, niveaux[1].im.count, ROW, 0, niveaux[2].im.count, n);
    };
  }
  const matOf: ((bones: THREE.DataTexture, lod: number) => THREE.MeshStandardMaterial)[] = [];
  META.profiles.forEach((pm, pi) => {
    const nV = nC + pm.nE, AMI = new Float32Array(nV).fill(-1); AMI.set(MI); AMI.fill(-2, nC, nC + pm.nEye);   // -2 : sommets des globes (regard)
    const pq = view(Int16Array, pm.pos), nq = view(Int8Array, pm.nrm), euv = view(Uint16Array, pm.euv), eidx = [view(Uint16Array, pm.eidx), view(Uint16Array, pm.eidxLo), farView(FAR_LOD.extra[pi])];
    const pos = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), U = new Float32Array(nV * 2), SM = new Float32Array(nV * 2), U2 = new Float32Array(nV * 2), FW = new Float32Array(nV), BI = new Float32Array(nV * 4), BW = new Float32Array(nV * 4);
    for (let i = 0; i < nV; i++) {
      // sommets nS → nC (bandes des ourlets) : pas stockés, recopiés plus bas depuis leur source
      const si = i < nS ? i : i - (nC - nS);
      if (i >= nS && i < nC) { const d = ds[i - nS]; pos.copyWithin(i * 3, d * 3, d * 3 + 3); nrm.copyWithin(i * 3, d * 3, d * 3 + 3); }
      else {
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = pq[si * 3 + k] / 32767 * 1.25 + (k === 1 ? 1 : 0);
      // normale en projection octaédrique (deux octets)
      let ox = nq[si * 2] / 127, oy = nq[si * 2 + 1] / 127; const oz = 1 - Math.abs(ox) - Math.abs(oy);
      if (oz < 0) { const tx = (1 - Math.abs(oy)) * (ox >= 0 ? 1 : -1), ty = (1 - Math.abs(ox)) * (oy >= 0 ? 1 : -1); ox = tx; oy = ty; }
      const nl = Math.hypot(ox, oy, oz) || 1; nrm[i * 3] = ox / nl; nrm[i * 3 + 1] = oy / nl; nrm[i * 3 + 2] = oz / nl;
      }
      if (i < nC) { U[i * 2] = uv[i * 2] / 65535; U[i * 2 + 1] = uv[i * 2 + 1] / 65535; U2[i * 2] = uv2[i * 2] / 65535; U2[i * 2 + 1] = uv2[i * 2 + 1] / 65535; FW[i] = fw[i] / 255; SM[i * 2] = sm[i] & 1; SM[i * 2 + 1] = sm[i] >> 1; for (let k = 0; k < 4; k++) { BI[i * 4 + k] = bi[i * 4 + k]; BW[i * 4 + k] = bw[i * 4 + k] / 255; } }
      else { const e = i - nC; U[i * 2] = euv[e * 2] / 65535; U[i * 2 + 1] = euv[e * 2 + 1] / 65535; BI[i * 4] = B.head; BW[i * 4] = 1; }
    }
    rest.push(pm.joints.map(j => new THREE.Vector3(j[0], j[1], j[2])));
    const { corps, coupe } = coupeSecours(rest[pi][B.upperarm_l], rest[pi][B.hand_l], pos, SM, pm.long);
    const body = planes(BODY[pi]), face = planes(FACE[pi]);
    matOf[pi] = (bones, lod) => {
      const mat = new THREE.MeshStandardMaterial({ map: grayY, roughness: 0.74, metalness: 0, envMapIntensity: 0.55 });
      mat.onBeforeRender = () => { mat.map = body.y.value; };   // luminance du corps une fois décodée (la carte reste présente : pas de recompilation)
      patch(mat, bones, sh => {
        ombreRecue(sh); sh.uniforms.uFace = face.y; sh.uniforms.uFaceC = face.c; sh.uniforms.uBodyC = body.c; sh.uniforms.uMask = { value: mask }; sh.uniforms.uSel = { value: new THREE.Vector2(pm.long ? 0 : 1, pm.long ? 1 : 0) };
        // tenue du joueur (T224, B384) : le blouson des modèles du paquet, peint par la même fonction ; un rouge sous −0,5 la demande
        sh.uniforms.uCorps = { value: corps }; sh.uniforms.uCoupe = { value: coupe };
        sh.vertexShader = 'varying vec4 vRepos;\n' + sh.vertexShader.replace('vShirt = aShirt;', 'vRepos = vec4( position, step( aShirt.r, -0.5 ) ); vShirt = vec3( mix( aShirt.r, -1.0 - aShirt.r, vRepos.w ), aShirt.gb );');
        sh.fragmentShader = 'varying vec4 vRepos; uniform vec2 uCorps; uniform vec3 uCoupe;\n' + TENUE_GLSL + 'uniform sampler2D uFace; uniform sampler2D uFaceC; uniform sampler2D uBodyC; uniform sampler2D uMask; uniform vec2 uSel; varying vec2 vUv2; varying float vFw; varying vec3 vShirt; varying vec2 vSm; varying float vSoleil;\nfloat gSkin = 0.0;\n' + sh.fragmentShader
          .replace('#include <lights_physical_pars_fragment>', SKIN_LIGHT + YCC_GLSL).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
	material.specularColor *= 1.0 - 0.5 * gSkin; material.specularF90 *= 1.0 - 0.6 * gSkin;   // peau du visage : moins de reflet « plastique »`)
          .replace('#include <map_fragment>', `
	vec4 mk = texture2D( uMask, vMapUv );
	if ( mk.b < 0.5 ) discard;   // mèches des cartes de cheveux (transparence par seuil)
	vec3 pc = yccLin( mix( vec3( texture2D( map, vMapUv ).r, texture2D( uBodyC, vMapUv ).rg ), vec3( texture2D( uFace, vUv2 ).r, texture2D( uFaceC, vUv2 ).rg ), vFw ) );
	// haut teinté : drapeau par sommet (exact au niveau proche, où le maillage est coupé aux ourlets) ; sur une face à cheval (niveau lointain), le masque peint
	float fs = dot( vSm, uSel );
	float sm = ( fs > 0.01 && fs < 0.99 ? smoothstep( 0.05, 0.4, dot( mk.rg, uSel ) ) : fs ) * ( 1.0 - vFw );
	if ( vRepos.w > 0.5 ) {
		float pliT = dot( pc, vec3( 0.2126, 0.7152, 0.0722 ) ) * ${HAUT_CLAIR.toFixed(2)}, peauT = ( 1.0 - sm ) * ( 1.0 - vFw );
		vec3 blouson = tenueJoueur( vRepos.xyz, vShirt, uCorps, uCoupe, length( fwidth( vRepos.xyz ) ) * 0.6, sm, pliT, peauT, 1.0 );
		diffuseColor.rgb *= mix( pc, min( blouson * pliT, vec3( 0.94 ) ), sm );
	} else diffuseColor.rgb *= pc * mix( vec3( 1.0 ), vShirt, sm );`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	// yeux humides : la pastille de l'œil (carte du corps) presque lisse, cornée plus encore ; lèvres un peu satinées (carte du visage)
	vec2 eo = ( vMapUv - vec2( 0.0625, 0.4531 ) ) / 0.0449;
	if ( max( abs( eo.x ), abs( eo.y ) ) < 1.08 ) roughnessFactor = mix( 0.05, 0.3, smoothstep( 0.45, 0.6, length( eo ) ) );
	// hors du visage ces termes sont nuls : les sauter paie le test de la tenue
	if ( vFw > 0.0 ) { float lo = length( ( vUv2 - vec2( 0.5, 0.25 ) ) / vec2( 0.075, 0.04 ) );
		roughnessFactor = mix( roughnessFactor, 0.42, vFw * smoothstep( 1.0, 0.6, lo ) );
		gSkin = vFw * smoothstep( 0.7, 1.1, lo ); }`);
      }, lod === 0 ? { tex: morphTex, s: pm.s } : undefined);
      return mat;
    };
    // T176 : les dix profils gardent leur main cuite (leurs doigts simplifiés se retournent en se refermant, personnages.md)
    poingsU.push(POING_NUL);
    const a = (arr: Float32Array, s: number) => new THREE.BufferAttribute(arr, s);
    // les trois niveaux ne diffèrent que par leur liste de triangles : les sommets sont créés une fois par profil et partagés
    // (un seul jeu de tampons sur le GPU au lieu d'un par niveau)
    const verts: [string, THREE.BufferAttribute][] = [['position', a(pos, 3)], ['normal', a(nrm, 3)], ['uv', a(U, 2)], ['aUv2', a(U2, 2)], ['aFw', a(FW, 1)], ['aSm', a(SM, 2)], ['aBi', a(BI, 4)], ['aBw', a(BW, 4)]];
    meshes.push([0, 1, 2].map(lod => {
      const g = new THREE.BufferGeometry();
      for (const [name, at] of verts) g.setAttribute(name, at);
      const ix = new Uint16Array(idx[lod].length + eidx[lod].length); ix.set(idx[lod]); ix.set(eidx[lod], idx[lod].length); g.setIndex(new THREE.BufferAttribute(ix, 1));
      const shirt = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); g.setAttribute('aShirt', shirt);
      const ex = lod === 0 ? new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4) : null;
      const fondu = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aFondu', fondu);
      if (ex) { g.setAttribute('aEx', ex); g.setAttribute('aMi', a(AMI, 1)); }
      const data = new Float32Array(ROW * n), bones = new THREE.DataTexture(data, NB * 3 + 1, n, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;
      const mat = matOf[pi](bones, lod);
      const im = new THREE.InstancedMesh(g, mat, n); im.count = 0; im.frustumCulled = false; im.castShadow = lod === 0; im.receiveShadow = false;
      if (lod === 0) {   // ombre portée : les cartes de cheveux découpées comme à l'écran (opacité dans le canal B du masque)
        const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: mask, alphaTest: 0.5 });
        patch(dm, bones, sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <alphamap_fragment>', '#ifdef USE_ALPHAMAP\n\tdiffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).b;\n#endif'); });
        im.customDepthMaterial = dm;
      }
      const paire = doubler(im);
      scene.add(im); const m: Mesh = { pas: ROW, nues: 0, vus: 0, ombres: 0, im, bones, data, shirt, ex, fondu, paire };
      if (lod === 0) porterOmbre(m, m.im);
      return m;
    }));
  });
  // Gabarits des programmes de fondu des profils d'aujourd'hui (niveau proche et lointain), compilés au préchauffage
  for (const lod of [0, 1]) { const src = meshes[0][lod].im, im = new THREE.InstancedMesh(src.geometry, meshes[0][lod].paire[0][1], 1);
    im.count = 0; im.frustumCulled = false; im.castShadow = false; im.visible = false; im.name = `gabarit-fondu-${lod}`; scene.add(im); }
  const { im: shadow, tuile } = taches(n + crowdCap); shadow.name = 'ombres-personnes';
  shadow.count = 0; scene.add(shadow);

  // État par personne (rendu ; chaque couche de pose garde le sien)
  // Paquet des personnes proches (T74) : gabarits vides aux mêmes variantes de matériau que les vrais modèles (proche ou lointain,
  // opaque ou découpé, ombre portée), pour que le préchauffage compile leurs programmes avant le départ ; aucun dessin tant qu'ils
  // n'ont pas d'instance, et ils n'en ont jamais. Invisibles (le préchauffage les montre le temps de son image) : le programme
  // d'une ombre portée dépend du nombre de lumières de l'image précédente (aucune à la toute première image de la page), et ceux
  // des vrais modèles, créés en jeu, doivent retrouver exactement ceux-ci.
  { const attenteLot = new Fiches(1, 4, 2);
    const k = cartesAttente(), data = new Float32Array(ROW), bones = new THREE.DataTexture(data, NB * 3 + 1, 1, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;
    for (const pres of [true, false]) for (const coupe of [false, true]) {
      const g = new THREE.BufferGeometry(), z = (s: number) => new THREE.BufferAttribute(new Float32Array(3 * s), s);
      for (const [nom, s] of [['position', 3], ['normal', 3], ['uv', 2], ['aBi', 4], ['aBw', 4]] as [string, number][]) g.setAttribute(nom, z(s));
      // T474 : mêmes normales que les vrais lots (T434, normalesLot) : le format des sommets fait partie de l'état que la carte prépare
      if (!pres) g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(12), 4, true));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1)); g.setAttribute('aShirt', new THREE.InstancedBufferAttribute(new Float32Array(4), 4)); g.setAttribute('aBas', new THREE.InstancedBufferAttribute(new Float32Array(4), 4)); g.setAttribute('aChev', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
      const nom = `gabarit-proche-${pres ? 'pres' : 'loin'}${coupe ? '-coupe' : ''}`;
      // les deux niveaux éloignés sont dessinés par lots (T431) : leurs gabarits aussi
      if (!pres) { const q = boutABout([g], '', [0]); for (const f of [false, true]) { const m = matProche(k, bones, false, coupe, scene); scene.add(new Lot(nom + (f ? '-fondu' : ''), q.g, lotir(f ? matFondu(m) : m, f ? LOIN_FONDU : LOIN_PLEIN, attenteLot, 3), q.debuts, q.nombres, coupe ? 1 : 0)); } continue; }
      const im = new THREE.InstancedMesh(g, matProche(k, bones, pres, coupe, scene), 1); im.count = 0; im.frustumCulled = false; im.castShadow = pres; im.receiveShadow = false; im.visible = false;
      im.name = nom; if (pres) im.customDepthMaterial = profondeurProche(k, bones, coupe); if (coupe) im.renderOrder = 1;
      scene.add(im);
      g.setAttribute('aFondu', new THREE.InstancedBufferAttribute(new Float32Array(1), 1));
      const f = new THREE.InstancedMesh(g, matFondu(im.material), 1); f.count = 0; f.frustumCulled = false; f.castShadow = false; f.visible = false; f.name = im.name + '-fondu';
      if (coupe) f.renderOrder = 1;
      scene.add(f);
    }
    gabaritsTete(scene); }
  // prof : profil demandé (look) ; eff : profil dessiné (celui du paquet qui le remplace, une fois la personne passée hors champ)
  const eff = new Int16Array(n), genre = new Uint8Array(n), remplJ = new Int16Array(PROFILE_COUNT).fill(-1), rangJ = new Int8Array(PROFILE_COUNT).fill(-1), parRang: number[] = [], hautProche: number[] = [];
  let attente = false, toutEchanger = false, nbModeles = 0, echange = -1e9;
  // fondu en cours (une personne) : profil qui arrive, début (horloge de ses poses, −1 : pas encore posé sur les deux corps), ses
  // matrices ; attDep : depuis quand une personne en vue attend ; couvert : dans un coup, une chute ou une prise à cette image
  let fondu: { i: number; e: number; t0: number; pret: boolean } | null = null;
  const corpsN = new Uint8Array(n), attDep = new Float64Array(n).fill(-1), couvert = new Uint8Array(n), mats2 = new Float32Array(NB * 12);
  // variante (cheveux, peau) du promeneur i parmi celles de son modèle : la k-ième personne d'un modèle prend la k-ième
  // (jamais les cheveux d'origine sur un modèle que porte un joueur : pas de sosie à côté de lui)
  const variante = (p: number, v: Float32Array, joueur?: boolean): number => coiffurePlace(p, v.length / 4, !!joueur, v[0] < 0, nbModeles || undefined);
  // T856b : un personnage à caractère garde la sienne, quel que soit le promeneur qui le joue
  const coiffe = (i: number, v: Float32Array, joueur?: boolean): number => habit[i] ? habit[i].coiffure % (v.length / 4) : variante(pl[i], v, joueur);
  // place de chaque promeneur dans la garde-robe (sosies.ts) : son rang tant que le jeu n'a rien réparti
  const pl = Int16Array.from({ length: n }, (_, i) => i);
  // tenue d'une personne tirée de la foule (T78) : rang de son modèle dans le paquet (−1 : aucune) et ses douze nombres (foule.ts :
  // teintes, hâle, puis taille et carrure, appliquées au corps du paquet seulement)
  const tenRang = new Int8Array(n).fill(-1), ten = new Float32Array(n * 12);
  // T158 : objets portés (accessoires.ts) ; accK : leur présence, qui s'efface pendant un câlin ou une prise ; accFin : temps écoulé
  // depuis la fin de ce geste, plafonné à DEGAGE_S, en deçà duquel ils ne reviennent pas encore (T164) ; graine : qui porte quoi
  // et quel motif (un promeneur : sa place ; une personne des foules : sa tenue, la même dans son corps de foule ; un joueur : rien)
  // T856b : tenue d'un personnage à caractère, portée et demandée
  const habit: (Habit | null)[] = Array(n).fill(null), habitVoulu: (Habit | null)[] = Array(n).fill(null); let essayage = false;
  // dessinée depuis sa dernière disparition : tant que non, elle peut changer de tenue
  const dejaVu = new Uint8Array(n);
  const objets = accessoires(n, scene), accK = new Float32Array(n).fill(1), accFin = new Float64Array(n).fill(DEGAGE_S);
  const graine = (i: number): number => genre[i] === GENRE_PROMENEUR ? grainePromeneur(i) : tenRang[i] >= 0 ? graineTenue(ten, i * 12) : -1;
  /** Code de motif (motifs.ts) de la personne i : sa graine, ou celui de son joueur. */
  const codeJ = new Float32Array(n).fill(MOTIF_JOUEUR), codeDe = (i: number): number => { if (habit[i]) return habit[i].motif; const g = graine(i); return g >= 0 ? motifDe(g) : genre[i] === GENRE_JOUEUR ? codeJ[i] : 0; };
  // Nuit du festival (T64c) : une personne des foules porte le haut et le bas de festival tirés de sa graine, dans ses deux corps
  // comme dans sa silhouette (tenues.ts) ; le jour, rien ne change.
  const tenueMonde = (sh: THREE.BufferAttribute | THREE.InstancedBufferAttribute, ba: THREE.BufferAttribute | THREE.InstancedBufferAttribute, k: number, t: ArrayLike<number>, o: number): void => {
    if (!MONDE.on) return; const gt = graineTenue(t, o), h = hautMonde(gt), b = basMonde(gt), H = MONDE.hauts, B = MONDE.bas;
    sh.setXYZ(k, H[h], H[h + 1], H[h + 2]); ba.setXYZ(k, B[b], B[b + 1], B[b + 2]);
  };
  // T298 : tant que le paquet arrive, qui attend un modèle pas encore posé prend le corps d'un modèle déjà là (sa doublure, dans
  // l'ordre de préférence donné par paquet.ts : même sexe d'abord), avec ses propres teintes, cheveux et carrure, plutôt que le
  // profil de secours ou le corps de foule ; il prend le sien ensuite par le même passage que tout changement de corps. Jamais un
  // joueur (son modèle est demandé le premier). Sans préférences données (bancs d'essai), rien ne change.
  let doubl: number[][] | null = null;
  const doublure = (rang: number): number => { const d = doubl?.[rang]; if (d) for (let j = 0; j < d.length; j++) { const pf = parRang[d[j]]; if (pf !== undefined) return pf; } return -1; };
  const corpsDe = (rang: number): number => parRang[rang] ?? doublure(rang);
  // propre : le corps de la personne elle-même (ce à quoi elle ressemblera, sosies.ts) ; cible : celui qu'elle doit montrer maintenant
  const propre = (i: number): number => { const r = genre[i] === GENRE_FOULE ? (tenRang[i] >= 0 ? parRang[tenRang[i]] ?? -1 : -1) : genre[i] === GENRE_JOUEUR ? remplJ[prof[i]] : nbModeles ? parRang[habit[i]?.corps ?? modelePlace(pl[i], nbModeles)] ?? -1 : -1; return r < 0 ? habit[i]?.profil ?? prof[i] : r; };
  const cible = (i: number): number => { const r = genre[i] === GENRE_FOULE ? (tenRang[i] >= 0 ? corpsDe(tenRang[i]) : -1) : genre[i] === GENRE_JOUEUR ? remplJ[prof[i]] : nbModeles ? corpsDe(habit[i]?.corps ?? modelePlace(pl[i], nbModeles)) : -1; return r < 0 ? habit[i]?.profil ?? prof[i] : r; };
  const prof = new Int8Array(n), vis = new Uint8Array(n), px = new Float32Array(n), pz = new Float32Array(n), ph_ = new Float32Array(n), col = new Float32Array(n * 3), mats = new Float32Array(n * NB * 12);
  const prio = new Uint8Array(n), gy = new Float32Array(n), couche = new Float32Array(n), wasNear = new Uint8Array(n), wasFar = new Uint8Array(n), nearD = new Float32Array(n), cand = new Float32Array(n);
  const frustum = new THREE.Frustum(), PV = new THREE.Matrix4(), sphere = new THREE.Sphere(), V3 = new THREE.Vector3();
  const lastT = new Float64Array(n).fill(-1e9), snap = new Uint8Array(n);
  const capR = new Float32Array(n);
  const handTmp = new THREE.Vector3();
  // T25 : hauteur au-dessus du sol (ombre plus petite, tri hors champ)
  const lf = new Float32Array(n), crowd = new Uint8Array(n), geste = new Uint8Array(n), lent = new Float32Array(n).fill(-1), lentOui = new Uint8Array(n), vetu = new Float32Array(n).fill(-1), tissu = new Uint8Array(n), crowdD = new Float32Array(n), loinD = new Float32Array(LOIN_MAX);
  let probed = -1; const probeOut = new Float32Array(NB * 7 + 3);   // positions des os (repère du corps), cap rendu, puis rotations des os
  // Visage (T4) : prochain clignement (s, horloge des poses), poids envoyés au nuanceur, regard lissé (écart en radians) ; écrits par visage.ts
  const nextBlink = new Float64Array(n).fill(-1e9), exw = new Float32Array(n * 4), gaze = new Float32Array(n), mine = new Float32Array(n * LARGE_MINE);
  // Correction de pose de repos, par profil : amène chaque os de notre pose en A sur la pose en T des clips (les rotations des clips sont relatives à celle-ci)
  const corriger = (R: THREE.Vector3[]) => { const C = META.bones.map((_, b) => { const d = ANIM.dirs[b], kid = META.parent.indexOf(b); return d ? new THREE.Quaternion().setFromUnitVectors(R[kid].clone().sub(R[b]).normalize(), new THREE.Vector3(d[0], d[1], d[2])) : new THREE.Quaternion(); });
    C[B.hand_l].copy(C[B.lowerarm_l]); C[B.hand_r].copy(C[B.lowerarm_r]); C[B.ball_l].copy(C[B.foot_l]); C[B.ball_r].copy(C[B.foot_r]); return C; };
  const corr = rest.map(corriger);
  // Rayon approximatif du corps autour de chaque os, pour poser au sol une personne allongée
  const RAD = META.bones.map(nm => /pelvis|spine/.test(nm) ? 0.09 : /head/.test(nm) ? 0.1 : /neck|clav|thigh/.test(nm) ? 0.07 : 0.045);
  const Q = Array.from({ length: NB }, () => new THREE.Quaternion()), P = Array.from({ length: NB }, () => new THREE.Vector3());
  // le corps à terre pivote avec la surface, à la mesure de sa chute
  const axe = new THREE.Vector3(), rotation = new THREE.Matrix4();
  const coucher = (m: THREE.Matrix4, g: { gx: number; gy: number }, part: number) => {
    const pente = Math.sqrt(g.gx * g.gx + g.gy * g.gy);
    if (pente > 0) m.premultiply(rotation.makeRotationAxis(axe.set(g.gy, 0, g.gx).divideScalar(pente), Math.atan(pente) * Math.min(1, part)));
  };
  const e = new THREE.Euler(), v = new THREE.Vector3(), M = new THREE.Matrix4(), Rm = new THREE.Matrix4(), T = new THREE.Matrix4(), c = new THREE.Color(), ONE = new THREE.Vector3(1, 1, 1);
  const mix = creerMelange(), acc = mix.acc, o4 = NB * 4;

  // Couches de pose (registre.ts) et étapes du cœur, rangées une fois par ORDRE
  const geo = (pf: number) => { const g = meshes[pf][0].im.geometry; return { pos: g.getAttribute('position').array, bi: g.getAttribute('aBi').array, bw: g.getAttribute('aBw').array }; };
  const poings = new Float32Array(n * 2);
  const femme = META.profiles.map(p => !p.male);
  const noyau: Noyau = { n, rest, corr, Q, P, mix, femme, geo, vis, px, pz, wasNear, exw, gaze, nextBlink, mine, poing: poings };
  const couches = COUCHES.map(f => f(noyau));
  // mesures des corps faites au chargement (profils ici, modèles du paquet à leur arrivée) : aucune au milieu d'une chute (T171)
  for (let pf = 0; pf < meshes.length; pf++) for (const k of couches) k.preparer?.(pf);
  const PIEDS = [B.foot_l, B.ball_l, B.foot_r, B.ball_r];
  const ctx: Ctx = { i: 0, q: { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, t: 0, dt: 0, fresh: true, pf: 0, R: rest[0], C: corr[0], hipH: 0, tilt: 0, ex: 1, ey: 1,
    ease(k) { return this.fresh ? 1 : 1 - Math.exp(-this.dt * k); },
    sp: 0, move: 0, calin: 0, berceA: 0, berce: 0, pendu: 0, tombe: 0, releve: 0, sol: 0, avant: 0, duo: false, dw: 0, fall: 0, legA: 0, large: 0, serre: 0, pas: 0, ecart: 0, ouvG: 0, ouvD: 0, lacheG: 0, lacheD: 0, lean: 0, pitch: 0, rk: 0, gs: 0, rh: 0 };
  const coeur: Etape[] = [
    { ordre: ORDRE.REMISE, run() { acc.fill(0); mix.wsum = 0; } },
    { ordre: ORDRE.NORMALISE, run() {
      for (let k = o4; k < FS; k++) acc[k] /= mix.wsum;
      for (let b = 0; b < NB; b++) { const k = b * 4; Q[b].set(acc[k], acc[k + 1], acc[k + 2], acc[k + 3]).normalize(); }
    } },
    { ordre: ORDRE.REPOS, run(cx) {
      const { R, C, hipH } = cx;
      for (let b = 0; b < NB; b++) Q[b].multiply(C[b]);
      P[B.pelvis].set(R[B.pelvis].x + acc[o4] * hipH, R[B.pelvis].y + acc[o4 + 1] * hipH, R[B.pelvis].z + acc[o4 + 2] * hipH);
    } },
    { ordre: ORDRE.APPUI, run(cx) {
      const { R, hipH, sol, fall, duo } = cx;
      // Positions le long de la chaîne, puis appui : debout, le pied le plus bas est à la hauteur voulue par le clip ; allongé, rien ne passe sous le sol
      for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P[b].copy(v.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); }
      let feet = 1e9, low = 1e9; const gs = cx.gs = Math.max(sol, fall);
      for (let k = 0; k < 4; k++) feet = Math.min(feet, P[PIEDS[k]].y - R[PIEDS[k]].y);
      if (gs > 0) { for (let b = 0; b < NB; b++) low = Math.min(low, P[b].y - RAD[b]); if (!fall || duo) low = Math.min(low, 0); }   // prise au sol : rien sous le sol, sans descendre le corps posé par son clip
      const dy = (feet - acc[o4 + 3] * hipH) * (1 - gs) + (gs > 0 ? low * gs : 0);
      for (let b = 0; b < NB; b++) P[b].y -= dy;
    } },
    { ordre: ORDRE.SONDE, run(cx) { if (cx.i === probed) for (let b = 0; b < NB; b++) { P[b].toArray(probeOut, b * 3); Q[b].toArray(probeOut, NB * 3 + 1 + b * 4); } } },
    { ordre: ORDRE.RACINE, run(cx) {
      const { i, q, R, dw, lean, pitch, rk } = cx;
      // Racine : position et cap (la pose allongée vient du clip, plus de bascule du corps entier)
      const g0 = groundSmooth(q.x, q.y) + (q.floor ?? 0);   // dallage surélevé (bordures, T16 D-2), en rampe douce (revue D-2)
      // Plaquage au sol : la racine que le jeu impose, au poids du clip (au départ et à la fin elle rejoint la position de la simulation sans que le corps bouge)
      const ox = q.porteX ?? 0, oy = q.porteY ?? 0; let rx = q.x + ox, ry = q.y + oy, rh = cx.rh;
      if (i === probed) { probeOut[NB * 3] = rh; probeOut[NB * 7 + 1] = lean; probeOut[NB * 7 + 2] = pitch; }
      capR[i] = rh;
      if (dw > 0) { rx += (q.ax! - rx) * dw; ry += (q.ay! - ry) * dw; rh += Math.atan2(Math.sin(q.ah! - rh), Math.cos(q.ah! - rh)) * dw; }
      Rm.makeRotationY(rh); if (lean !== 0 || pitch !== 0) Rm.multiply(T.makeRotationFromEuler(e.set(-lean * (1 - 0.5 * rk), 0, -pitch, 'YXZ'))); if (tenRang[i] >= 0 && eff[i] >= PROFILE_COUNT) Rm.scale(V3.set(ten[i * 12 + 11], ten[i * 12 + 10], ten[i * 12 + 11]));
      if (q.incline && cx.fall > 0) coucher(Rm, q.incline, cx.fall);
      Rm.setPosition(rx, (q.lift ?? 0) * (cx.tombe === 1 ? FALL_LIFT : 1) + g0, -ry);
      if (q.wagon) { Rm.copy(q.wagon); if (tenRang[i] >= 0 && eff[i] >= PROFILE_COUNT) Rm.scale(V3.set(ten[i * 12 + 11], ten[i * 12 + 10], ten[i * 12 + 11])); }   // assis dans un manège, tête en bas s'il le faut
      const ab = absents[i]; if (ab) { ab.R = R; ab.C = cx.C; ab.M.copy(Rm); for (let b = 0; b < NB; b++) { ab.Q[b].copy(Q[b]); ab.P[b].copy(P[b]); } }
      const o = i * NB * 12;
      for (let b = 0; b < NB; b++) {
        M.compose(P[b], Q[b], ONE); T.makeTranslation(-R[b].x, -R[b].y, -R[b].z); M.multiply(T).premultiply(Rm);
        const m = M.elements, k = o + b * 12;
        mats[k] = m[0]; mats[k + 1] = m[4]; mats[k + 2] = m[8]; mats[k + 3] = m[12]; mats[k + 4] = m[1]; mats[k + 5] = m[5]; mats[k + 6] = m[9]; mats[k + 7] = m[13]; mats[k + 8] = m[2]; mats[k + 9] = m[6]; mats[k + 10] = m[10]; mats[k + 11] = m[14];
      }
      vis[i] = 1; px[i] = q.x + ox; pz[i] = -q.y - oy; ph_[i] = q.h;
      couvert[i] = q.act !== undefined || cx.fall > 0 ? 1 : 0; geste[i] = couvert[i] || q.hug || (q.avec ?? -1) >= 0 ? 1 : 0;
      if (fondu && fondu.i === i) { autreCorps(i, fondu.e, R, cx.C); fondu.pret = true; if (fondu.t0 < 0) fondu.t0 = cx.t; }
      if (dw > 0) { v.copy(P[B.pelvis]).applyMatrix4(Rm); px[i] = v.x; pz[i] = v.z; } couche[i] = Math.min(1, Math.max(0, dw));   // l'ombre au sol et le niveau de détail suivent le bassin (la racine est fixe, le corps s'en éloigne)
      gy[i] = g0; lf[i] = q.lift ?? 0; prio[i] = q.near ? 2 : q.hug || q.lull || (q.hang ?? 0) > 0 || q.act !== undefined ? 1 : 0; // Pose.loin cède devant un geste, subi ou fait (prise à deux comprise), un câlin ou un bercement : détail quel que soit le rang
      crowd[i] = q.loin && q.act === undefined && !q.hug && !q.lull ? 2 : q.crowd ? 1 : 0;
    } },
  ];
  // La pose qu'on vient de calculer, reportée sur le corps qui arrive (mêmes rotations, ses os, le pied le plus bas à la même
  // hauteur), pour les FONDU_S secondes où les deux sont dessinés ; Rm est la racine de cette personne
  // T482 : par personne dessinée ailleurs, la pose de cette image
  const absents: (CorpsPose | undefined)[] = [], caches = new Uint8Array(n);
  const Q2 = new THREE.Quaternion(), P2 = Array.from({ length: NB }, () => new THREE.Vector3());
  const autreCorps = (i: number, e: number, R: THREE.Vector3[], C: THREE.Quaternion[]) => {
    const R2 = rest[e], C2 = corr[e], Qs = Q.map((q, b) => Q2.copy(C[b]).invert().premultiply(q).multiply(C2[b]).clone());
    P2[B.pelvis].copy(P[B.pelvis]).sub(R[B.pelvis]).multiplyScalar(R2[B.pelvis].y / R[B.pelvis].y).add(R2[B.pelvis]);
    for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P2[b].copy(v.copy(R2[b]).sub(R2[pa]).applyQuaternion(Qs[pa])).add(P2[pa]); }
    const bas = Math.min(...PIEDS.map(f => P[f].y - R[f].y)), dy = bas - Math.min(...PIEDS.map(f => P2[f].y - R2[f].y));
    const racine = Rm.clone(); if (tenRang[i] >= 0 && e >= PROFILE_COUNT && eff[i] < PROFILE_COUNT) racine.scale(V3.set(ten[i * 12 + 11], ten[i * 12 + 10], ten[i * 12 + 11]));
    for (let b = 0; b < NB; b++) {
      P2[b].y += dy; M.compose(P2[b], Qs[b], ONE); T.makeTranslation(-R2[b].x, -R2[b].y, -R2[b].z); M.multiply(T).premultiply(racine);
      const m = M.elements, k = b * 12;
      mats2[k] = m[0]; mats2[k + 1] = m[4]; mats2[k + 2] = m[8]; mats2[k + 3] = m[12]; mats2[k + 4] = m[1]; mats2[k + 5] = m[5]; mats2[k + 6] = m[9]; mats2[k + 7] = m[13]; mats2[k + 8] = m[2]; mats2[k + 9] = m[6]; mats2[k + 10] = m[10]; mats2[k + 11] = m[14];
    }
  };

  const etapes = [...couches.flatMap(k => k.etapes), ...coeur].sort((a, b) => a.ordre - b.ordre);
  const nE = etapes.length;
  // T245 (B521) : tout l'état d'une personne d'une image à l'autre, couches et cœur ; l'apparence (look) n'en est pas
  /** Niveau de la tête sculptée à l'image d'avant (marge entre deux niveaux). */
  /** Le joueur que suit la caméra : sa tête n'est jamais allégée par une presse (T1357). */ let vedette = -1;
  const nivTete = new Uint8Array(n).fill(1), tetes: TetesSculptees[] = [], groupes = new Map<GroupeTetes, TetesSculptees>();
  const etats: Etat[] = [...couches.flatMap(k => k.etat), exw, gaze, nextBlink, mine, lastT, snap, vis, px, pz, ph_, prio, gy, couche, lf, crowd, wasNear, wasFar, accK, accFin, capR, couvert, geste, lent, lentOui, vetu, tissu, mats, poings, nivTete];

  /** Pose la tête sculptée de la personne `i`, dessinée à la place `k` du corps (`pf`, `lvl`), os dans `src` à partir de `off`. Rend ce qui s'ajoute à son code de motif pour retirer la tête du corps (proches.ts) ; 0 : elle la garde. */
  const poserTete = (i: number, pf: number, lvl: number, k: number, src: Float32Array, off: number, trame: number, cam: THREE.Camera | undefined, cx: number | undefined, cz: number | undefined): number => {
    const x = meshes[pf][0].tete, v = x && (genre[i] === GENRE_JOUEUR ? x.joueur : x.passant), chev = meshes[pf][lvl].chev; if (!v || !chev) return 0;
    const h = off + B.head * 12, r = rest[pf][B.head], ox = cam ? cam.position.x : cx ?? px[i], oz = cam ? cam.position.z : cz ?? pz[i], dy = cam ? src[h + 4] * r.x + src[h + 5] * r.y + src[h + 6] * r.z + src[h + 7] - cam.position.y : 0;
    MINE.mine = mine; MINE.o = i * LARGE_MINE; MINE.clin = exw[i * 4]; MINE.lacet = gaze[i]; MINE.code = codeDe(i); MINE.trame = trame;
    MINE.chev[0] = chev.getX(k); MINE.chev[1] = chev.getY(k); MINE.chev[2] = chev.getZ(k); MINE.peau = chev.getW(k); MINE.simple = lvl > 0 && nearD[i] < SERRE_D && i !== vedette;
    const niv = groupes.get(v.g)!.poser(v.visage, src, off, hypot(hypot(px[i] - ox, pz[i] - oz), dy), cam ? cam.projectionMatrix.elements[5] : 2, MINE, nivTete[i]); if (niv < 0) return 0;
    nivTete[i] = niv; return v === x.passant ? SANS_PEAU : SANS_TETE;
  };

  // Foule du concert (T24) : matrices des os d'une image de boucle pour le profil pf, dans le repère de la personne (avant +x),
  // pieds posés au sol comme dans pose() ; écrites dans out à partir de off (même disposition qu'une ligne de la texture des os).
  let crowdBlob = new Float32Array(0), crowdTuile = new Uint8Array(0), crowdBlobs = 0;
  // T391 : promeneurs éloignés dessinés par les maillages de la foule (`crowd`), dans leur propre pose ; `slotDe` : modèle de la foule de chaque
  // corps du paquet (−1 : aucun) ; `hors` : détaillées hors de l'image, gardées pour leur ombre
  let vifs: { pret(s: number): boolean; debut(): void; ajouter(i: number, s: number, tier: number): void; fin(): void } | null = null;
  const gens = mats, slotDe: number[] = [], palier = new Uint8Array(n), hors = new Uint16Array(n);
  /** L'ombre portée de la personne i peut-elle toucher l'image ? Une sphère autour de son corps et de toute son ombre au sol. */
  const ombreEnVue = (i: number): boolean => { const h = 1.9 + lf[i], l = h * SH.k / 2;
    return OMBRE_CENTRE.on && ombrePossible(px[i], -pz[i], h, 1) && frustum.intersectsSphere(sphere.set(V3.set(px[i] + SH.dx * l, gy[i] + h / 2, pz[i] - SH.dy * l), hypot(l, h / 2) + 1)); };
  // T96 : cartes des modèles du paquet déjà posés et matériaux des corps de foule, dans l'ordre où ils arrivent
  // et l'heure de leur arrivée : posé en jeu, un modèle fait passer ses corps de foule de la couleur par sommet à la texture en
  // FONDU_FOULE_MS (un fondu de couleur sur la même forme, pas un saut) ; posé avant le départ, tout de suite
  const FONDU_FOULE_MS = 600, cartesFoule = new Map<number, { k: CartesProche; t0: number }>(); let matsFoule: THREE.Material[] = [], fonduFoule = false;
  // T371 : modèles déjà posés (rang → géométrie), et ce que crowd() fait de chacun : son niveau fin
  const modsFoule = new Map<number, Proche>(); let finFoule: (rang: number, mod: Proche) => void = () => {}, enfants: Enfants | null = null;
  const texturerFoules = () => { const t = performance.now(); fonduFoule = false;
    matsFoule.forEach((m, j) => { const c = cartesFoule.get(FOULE[j % FOULE.length].rang); if (!c) return; const k = Math.min(1, (t - c.t0) / FONDU_FOULE_MS); if (k < 1) fonduFoule = true; texturerFoule(m, c.k.c, c.k.r, k); }); };
  // Avant-bras et main : la correction au plus court laisse libre la torsion autour de l'os, et la pose de repos du modèle
  // n'est pas la nôtre (paumes tournées vers l'avant). On aligne donc aussi la paume : celle du modèle, une fois l'avant-bras
  // amené sur la pose en T des clips, prend l'orientation de la nôtre (profil 0). Des deux sens possibles de la normale, le plus proche.
  const aligner = (C0: THREE.Quaternion[], J: THREE.Vector3[], paumeDe: (ha: number, cote: number) => THREE.Vector3) => {
    const g0 = meshes[0][0].im.geometry, lot0 = [{ pos: g0.getAttribute('position').array, bi: g0.getAttribute('aBi').array, bw: g0.getAttribute('aBw').array }];
  const base = (u: THREE.Vector3, w: THREE.Vector3) => new THREE.Matrix4().makeBasis(u, w, u.clone().cross(w));
  [[B.lowerarm_l, B.hand_l], [B.lowerarm_r, B.hand_r]].forEach(([la, ha], cote) => {
    const d = ANIM.dirs[la]!, T3 = new THREE.Vector3(d[0], d[1], d[2]).normalize();
    const nRef = paume(lot0, ha, rest[0][ha]).applyQuaternion(corr[0][la]); nRef.addScaledVector(T3, -nRef.dot(T3)).normalize();
    const dc = J[ha].clone().sub(J[la]).normalize(), nc = paumeDe(ha, cote); nc.addScaledVector(dc, -nc.dot(dc)).normalize();
    const q = (nn: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(base(T3, nRef).multiply(base(dc, nn).transpose()));
    let Cq = q(nc); if (Math.abs(Cq.dot(C0[la])) < Math.SQRT1_2) Cq = q(nc.negate());
    C0[la].copy(Cq); C0[ha].copy(Cq);
    });
  };
  const bake = (R: THREE.Vector3[], C: THREE.Quaternion[], cl: Clip, f: number, out: Float32Array, off: number, cl2: Clip = cl, f2 = 0, k2 = 0, apres?: () => void) => {
    const hipH = R[B.pelvis].y;
    acc.fill(0); mix.wsum = 0; mix.add(cl, f, 1 - k2); mix.add(cl2, f2, k2);
    if (k2 > 0) for (let k = o4; k < FS; k++) acc[k] /= mix.wsum;
    for (let b = 0; b < NB; b++) { const k = b * 4; Q[b].set(acc[k], acc[k + 1], acc[k + 2], acc[k + 3]).normalize().multiply(C[b]); }
    apres?.();
    P[B.pelvis].set(R[B.pelvis].x + acc[o4] * hipH, R[B.pelvis].y + acc[o4 + 1] * hipH, R[B.pelvis].z + acc[o4 + 2] * hipH);
    for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P[b].copy(v.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); }
    let feet = 1e9; for (const ft of [B.foot_l, B.ball_l, B.foot_r, B.ball_r]) feet = Math.min(feet, P[ft].y - R[ft].y);
    const dy = feet - acc[o4 + 3] * hipH; for (let b = 0; b < NB; b++) P[b].y -= dy;
    for (let b = 0; b < NB; b++) {
      M.compose(P[b], Q[b], ONE); T.makeTranslation(-R[b].x, -R[b].y, -R[b].z); M.multiply(T);
      const m = M.elements, k = off + b * 12;
      out[k] = m[0]; out[k + 1] = m[4]; out[k + 2] = m[8]; out[k + 3] = m[12]; out[k + 4] = m[1]; out[k + 5] = m[5]; out[k + 6] = m[9]; out[k + 7] = m[13]; out[k + 8] = m[2]; out[k + 9] = m[6]; out[k + 10] = m[10]; out[k + 11] = m[14];
    }
  };

  return {
    ready: Promise.all(pending).then(() => undefined),
    profileOf: i => prof[i],
    height: i => eff[i] < PROFILE_COUNT ? META.profiles[eff[i]].height : hautProche[eff[i] - PROFILE_COUNT],
    limit() { /* le nombre d'instances est recalculé à chaque image */ },
    look(i, profile, shirt, g = GENRE_PROMENEUR, tenue) { prof[i] = ((profile % PROFILE_COUNT) + PROFILE_COUNT) % PROFILE_COUNT; genre[i] = g;
      tenRang[i] = tenue ? tenue.rang : -1; if (tenue) ten.set(tenue.t.subarray(tenue.o, tenue.o + 12), i * 12);
      eff[i] = cible(i); codeJ[i] = codeJoueur(shirt, prof[i]); c.setHex(shirt); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; },
    hide(i) { vis[i] = 0; wasFar[i] = 0; dejaVu[i] = 0; },
    ailleurs(i, oui) { if (!oui) delete absents[i]; else absents[i] ??= { Q: Q.map(q => q.clone()), P: P.map(p => p.clone()), R: rest[eff[i]], C: corr[eff[i]], M: new THREE.Matrix4() }; },
    corpsPose: i => vis[i] ? absents[i] ?? null : null,
    os(i, b, out, repos) {
      if (!vis[i] || lent[i] > LENTILLE.tenu) return false; const k = (i * NB + b) * 12, m = mats; repos.copy(rest[eff[i]][b]);
      out.set(m[k], m[k + 1], m[k + 2], m[k + 3], m[k + 4], m[k + 5], m[k + 6], m[k + 7], m[k + 8], m[k + 9], m[k + 10], m[k + 11], 0, 0, 0, 1); return true;
    },
    hand(i, out, head) {
      if (!vis[i] || lent[i] > LENTILLE.tenu) return false;   // effacé contre l'objectif (T398) : ce qu'il tient aussi
      const R = rest[eff[i]], o = i * NB * 12;
      const at = (b: number, v: THREE.Vector3) => { const k = o + b * 12, r = R[b];
        return v.set(mats[k] * r.x + mats[k + 1] * r.y + mats[k + 2] * r.z + mats[k + 3], mats[k + 4] * r.x + mats[k + 5] * r.y + mats[k + 6] * r.z + mats[k + 7], mats[k + 8] * r.x + mats[k + 9] * r.y + mats[k + 10] * r.z + mats[k + 11]); };
      at(B.hand_r, out); at(B.lowerarm_r, handTmp);
      if (head) { at(B.head, head); head.y += 0.09; }                       // la tête : au niveau des yeux
      return !!out.addScaledVector(handTmp.sub(out).normalize(), -0.085);   // poignet + 8,5 cm dans le prolongement de l'avant-bras
    },
    probe(i) { probed = i; return probeOut; },
    places(t) { for (let i = 0; i < t.length && i < n; i++) { pl[i] = t[i]; eff[i] = cible(i); } },
    silhouette: i => propre(i),
    habiller(i, h) { if (habitVoulu[i] !== h) { habitVoulu[i] = h; essayage = true; } },
    // sur le corps du paquet demandé seulement : un chapeau taillé pour lui flotterait sur le corps de secours
    habille: i => { const h = habit[i]; return h && h === habitVoulu[i] && eff[i] === parRang[h.corps] ? eff[i] : -1; },
    reposDe: i => ({ ...geo(eff[i]), R: rest[eff[i]] }),
    modelesJoueurs: () => rangJ,
    maillage(i) { const g = meshes[eff[i]][0].im.geometry, n = Math.min(g.drawRange.count, g.index!.count); return { ...geo(eff[i]), idx: g.index!.array.slice(0, n), poing: poingsU[eff[i]] }; },
    poing(i) { return [poings[i * 2], poings[i * 2 + 1]]; },
    gabarit(i) { const pf = eff[i], tenue = tenRang[i] >= 0 && pf >= PROFILE_COUNT; for (const k of couches) { const g = k.gabarit?.(pf); if (g) return { g, R: rest[pf].flatMap(v => [v.x, v.y, v.z]), ech: [tenue ? ten[i * 12 + 11] : 1, tenue ? ten[i * 12 + 10] : 1], pf }; } return null; },
    blinkAt(i, t) { nextBlink[i] = t; },
    expr(i) { return Array.from(exw.subarray(i * 4, i * 4 + 4)); },
    tris() { const o = [0, 0, 0]; for (const pm of meshes) pm.forEach((m, l) => { for (const im of [m.im, ...(m.plus ?? [])]) o[l] += m.im.count * (im.geometry.index?.count ?? 0) / 3; }); return o; },
    detaillees(max = NEAR_MAX) { nearMax = max; },
    charge: () => charge,
    alleger(on = true) { charge.on = on; },
    hiver(on) { objets.hiver(on); habitsHiver(on); HIVER_U.uHiver.value = on ? 1 : 0; },
    drawn() { let k = 0; for (const pm of meshes) for (const m of pm) k += m.im.count; return k; },
    debug(i, cycle, up) { snap[i] = 1; for (const k of couches) k.debug?.(i, cycle, up); },
    entree(i, cycle) { snap[i] = 1; if (cycle !== undefined) for (const k of couches) k.debug?.(i, cycle); },
    reprend(de, vers) {
      for (const a of etats) { const w = a.length / n; a.copyWithin(vers * w, de * w, (de + 1) * w); }
    },
    cap: i => capR[i],
    foulee(i) { for (const k of couches) if (k.foulee) return k.foulee(i); return 0; },
    crepeCachee(i) { for (const k of couches) if (k.crepeCachee) return k.crepeCachee(i); return 0; },
    pose(i, q, t) {
      horloge = t;
      const x = ctx, pf = eff[i];
      x.i = i; x.q = q; x.t = t; x.pf = pf; x.R = rest[pf]; x.C = corr[pf]; x.hipH = x.R[B.pelvis].y; x.tilt = q.tilt ?? 0;
      const tenue = tenRang[i] >= 0 && pf >= PROFILE_COUNT; x.ex = tenue ? ten[i * 12 + 11] : 1; x.ey = tenue ? ten[i * 12 + 10] : 1;
      // Temps écoulé depuis la dernière image de cette personne
      let dt = t - lastT[i]; const fresh = !(dt >= 0 && dt < 0.5) || snap[i] === 1; lastT[i] = t; snap[i] = 0; dt = fresh ? 0 : Math.min(dt, 0.1);
      x.dt = dt; x.fresh = fresh; x.dw = 0; x.fall = 0; x.legA = 0; x.large = 0; x.pas = 0; x.ecart = 0; x.ouvG = 0; x.ouvD = 0;
      { accFin[i] = q.hug || q.ax !== undefined ? 0 : fresh ? DEGAGE_S : Math.min(DEGAGE_S, accFin[i] + dt);
        const c = accFin[i] < DEGAGE_S ? 0 : 1; accK[i] = fresh ? c : accK[i] + Math.max(-PRISE_S * dt, Math.min(PRISE_S * dt, c - accK[i])); }
      for (let k = 0; k < nE; k++) etapes[k].run(x);
    },
    commit(cx, cz, cam) {
      for (let i = 0; i < n; i++) { caches[i] = absents[i] ? vis[i] : 0; if (caches[i]) vis[i] = 0; }
      suivreLumiere(scene); corpsN.fill(0); objets.debut(); vifs?.debut(); let nh = 0;
      for (const pm of meshes) for (const m of pm) { m.im.count = 0; if (m.pres) m.pres.d = Infinity; m.tenue?.debut(); m.nues = 0; if (m.meches) m.meches.on = false; }
      for (let k = 0; k < tetes.length; k++) tetes[k].debut();
      let ns = 0, nc = 0;
      if (cx !== undefined && cz !== undefined) for (let i = 0; i < n; i++) {
        const r = vis[i] ? hypot(px[i] - cx, pz[i] - cz) : 1e9, d = r - (wasNear[i] ? NEAR_KEEP : 0) - (r < LOD_DIST ? PRIO * prio[i] : 0);
        nearD[i] = d;
      }
      // Pose.loin : jamais au niveau proche, et hors du compte de NEAR_MAX
      for (let i = 0; i < n; i++) if (vis[i] && crowd[i] === 2) nearD[i] = 1e9;
      // T371 : distance du LOIN_MAX-ième d'entre eux (tri par insertion dans un tampon fixe)
      loinD.fill(1e9);
      if (cx !== undefined && cz !== undefined) for (let i = 0; i < n; i++) if (vis[i] && crowd[i] === 2) { let d = hypot(px[i] - cx, pz[i] - cz); for (let k = 0; k < LOIN_MAX; k++) if (d < loinD[k]) { const e = loinD[k]; loinD[k] = d; d = e; } }
      // file (Pose.crowd) : au-delà des CROWD_NEAR plus proches, niveau simplifié
      let ncr = 0;
      for (let i = 0; i < n; i++) if (vis[i] && crowd[i] && nearD[i] >= 0 && nearD[i] < LOD_DIST) crowdD[ncr++] = nearD[i];
      if (ncr > CROWD_NEAR) { const lc = crowdD.subarray(0, ncr).sort()[CROWD_NEAR - 1]; for (let i = 0; i < n; i++) if (vis[i] && crowd[i] && nearD[i] >= 0 && nearD[i] > lc) nearD[i] = 1e9; }
      for (let i = 0; i < n; i++) if (nearD[i] < LOD_DIST) cand[nc++] = nearD[i];
      // Hors champ : une personne simplifiée derrière la caméra n'est pas dessinée (sa tache d'ombre reste) ; les détaillées
      // restent toutes, leur ombre portée peut entrer dans l'image.
      if (cam) { cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
      // T184 : joueurs et promeneurs en vue à moins de CHARGE_D m (les gens des foules ne comptent pas : le concert ne bouge pas) ;
      // le cran suit ce nombre avec sa marge, le niveau montré suit le cran à vitesse bornée (d'un coup après un saut de l'horloge,
      // inchangé quand la même image est redessinée)
      if (cx !== undefined && cz !== undefined) { let nv = 0;
        for (let i = 0; i < n; i++) if (vis[i] && genre[i] !== GENRE_FOULE && hypot(px[i] - cx, pz[i] - cz) < CHARGE_D && (!cam || frustum.intersectsSphere(sphere.set(V3.set(px[i], 0.9 + gy[i] + lf[i], pz[i]), 1.4)))) nv++;
        const dtc = horloge - chargeT; chargeT = horloge;
        charge.n = nv; charge.cran = charge.on ? cranDe(nv, charge.cran) : 0;
        if (dtc !== 0) charge.niv = dtc > 0 && dtc < 0.5 ? suivre(charge.niv, charge.cran, dtc) : charge.cran;
        charge.places = reglage(charge.niv, allege).places; }
      // T398 : qui passe contre l'objectif, devant le joueur, s'efface (proximite.ts) ; `lent` : part effacée, −1 pour qui vient d'arriver
      { const S = sujetVise().sujet, on = !!cam && S.w > 0, dtl = horloge - lentT; lentT = horloge;
        for (let i = 0; i < n; i++) { if (!vis[i]) { lent[i] = -1; lentOui[i] = 0; continue; }
          const but = lentOui[i] = on && butLentille(cam!.position.x, cam!.position.z, S.x, S.z, px[i], pz[i], geste[i], cam!.position.y - gy[i] - lf[i] - 1.75, lentOui[i] === 1) >= 0.5 ? 1 : 0;
          if (lent[i] < 0 || dtl < 0 || dtl > 0.5) lent[i] = but; else if (dtl > 0) lent[i] = suivreLentille(lent[i], but, dtl); }
        // qui porte le vrai tissu : le joueur que suit la caméra, et le plus proche des autres
        const X = cam ? cam.position.x : cx ?? 0, Z = cam ? cam.position.z : cz ?? 0; let autre = -1, dA = HABIT.loin;
        // sans sujet connu (vue fixe, règle d'effacement au repos), le plus proche de la caméra en tient lieu
        let moi = -1, dM = S.w > 0 ? 0.3 : HABIT.loin; const mx = S.w > 0 ? S.x : X, mz = S.w > 0 ? S.z : Z;
        for (let i = 0; i < n; i++) { if (!vis[i] || genre[i] !== GENRE_JOUEUR) continue; const d = hypot(px[i] - mx, pz[i] - mz) - (S.w > 0 || !tissu[i] ? 0 : HABIT.marge); if (d < dM) { dM = d; moi = i; } } vedette = moi;
        const suivi = (i: number) => i === moi;
        for (let i = 0; i < n; i++) { if (!vis[i] || genre[i] !== GENRE_JOUEUR || suivi(i)) continue; const d = hypot(px[i] - X, pz[i] - Z) - (tissu[i] ? HABIT.marge : 0); if (d < dA) { dA = d; autre = i; } }
        for (let i = 0; i < n; i++) { if (!vis[i] || genre[i] !== GENRE_JOUEUR) { vetu[i] = -1; tissu[i] = 0; continue; }
          const but = tissu[i] = i === autre || suivi(i) ? 1 : 0, pas = dtl / HABIT.duree; vetu[i] = vetu[i] < 0 || dtl < 0 || dtl > 0.5 ? but : vetu[i] < but ? Math.min(but, vetu[i] + pas) : Math.max(but, vetu[i] - pas); } }
      // seuil = distance de la NEAR_MAX-ième personne la plus proche (petit tableau : tri direct) ; moins de corps détaillés
      // quand la place est pleine (T184) : les prioritaires passent toujours devant
      const maxi = Math.min(nearMax, allege.proches);
      const lim = nc > maxi ? cand.subarray(0, nc).sort()[maxi - 1] : LOD_DIST;
      // Paquet des personnes proches : qui attend son nouveau corps le prend caché ou hors du champ (jamais devant la caméra) ; sa
      // pose de cette image, calculée sur l'ancien squelette, n'est pas vue
      const horsChamp = (i: number) => !vis[i] || lent[i] >= 1 || (!!cam && !frustum.intersectsSphere(sphere.set(V3.set(px[i], 0.9 + gy[i] + lf[i], pz[i]), 1.6)));
      // fin ou abandon du fondu : arrivé au bout, sorti du champ, ou corps demandé différent ; le corps qui arrive prend la place sans
      // remettre ses couches à zéro (la pose continue)
      let k = 0;
      if (fondu) { const { i, e, t0 } = fondu; k = t0 < 0 ? 0 : (lastT[i] - t0) / FONDU_S;
        if (cible(i) !== e || eff[i] === e) fondu = null;
        else if (horsChamp(i)) { eff[i] = e; lastT[i] = -1e9; fondu = null; }
        else if (k >= 1 && fondu.pret) { eff[i] = e; mats.set(mats2, i * NB * 12); fondu = null; } }
      if (essayage) { essayage = false; for (let i = 0; i < n; i++) if (habit[i] !== habitVoulu[i]) { if (horsChamp(i) || !dejaVu[i]) { habit[i] = habitVoulu[i]; attente = true; } else essayage = true; } }
      if (attente) { attente = false;
        let loin = -1, dLoin = SWAP_DIST, pres = -1, ordre = 1e9;
        for (let i = 0; i < n; i++) { const e = cible(i); if (eff[i] === e) { attDep[i] = -1; continue; }
          if (toutEchanger || horsChamp(i)) { eff[i] = e; lastT[i] = -1e9; attDep[i] = -1; continue; }
          attente = true; if (!cam) continue;
          const d = hypot(px[i] - cam.position.x, pz[i] - cam.position.z);
          if (d > SWAP_DIST) { attDep[i] = -1; if (d > dLoin) { dLoin = d; loin = i; } continue; }
          if (attDep[i] < 0 || attDep[i] > lastT[i]) attDep[i] = lastT[i];
          const rang = (genre[i] === GENRE_JOUEUR ? 0 : 1000) + d;
          if ((couvert[i] || lastT[i] - attDep[i] >= ATTENTE_S) && rang < ordre) { ordre = rang; pres = i; } }
        if (loin >= 0 && performance.now() - echange >= SWAP_MS) { eff[loin] = cible(loin); lastT[loin] = -1e9; echange = performance.now(); }
        if (!fondu && pres >= 0) fondu = { i: pres, e: cible(pres), t0: -1, pret: false };
        toutEchanger = false; }
      // une instance de plus dans le maillage du profil pf (matrices src à partir de off), habillée pour la personne i
      let habille = true;
      const ajouter = (i: number, pf: number, lvl: number, src: Float32Array, off: number, trame: number) => {
        const m = meshes[pf][lvl], k = m.im.count++; corpsN[i]++; dejaVu[i] = 1;
        if (m.pres) m.pres.d = Math.min(m.pres.d, cx === undefined || cz === undefined ? 0 : hypot(px[i] - cx, pz[i] - cz));
        m.data.set(src.subarray(off, off + NB * 12), k * m.pas); m.data[k * m.pas + NB * 12] = 0; m.fondu.array[k] = trame;
        m.caps?.(src, off, m.data, k * m.pas + ROW);
        if (m.bas && genre[i] === GENRE_PROMENEUR) { const h = hautPlace(pl[i], m.joueur), b = basPlace(pl[i]), v = m.vari!, q = coiffe(i, v, m.joueur) * 4;
          const r = (pf - PROFILE_COUNT) * 3, H = HAUTS[h] < 0 ? ORIGINE_HAUT : HAUTS, hh = HAUTS[h] < 0 ? r : h, B2 = BAS[b] < 0 ? ORIGINE_BAS : BAS, bb = BAS[b] < 0 ? r : b;
          m.shirt.setXYZ(k, H[hh], H[hh + 1], H[hh + 2]); m.bas.setXYZ(k, B2[bb], B2[bb + 1], B2[bb + 2]); const t = habit[i]; if (t) { m.shirt.setXYZ(k, ...t.haut); m.bas.setXYZ(k, ...t.bas); } m.chev!.setXYZW(k, v[q], v[q + 1], v[q + 2], v[q + 3]); m.motif!.setW(k, codeDe(i)); }
        else if (m.bas && tenRang[i] >= 0) { const o = i * 12; m.motif!.setW(k, motifDe(graineTenue(ten, o))); m.shirt.setXYZ(k, ten[o], ten[o + 1], ten[o + 2]); m.bas.setXYZ(k, ten[o + 3], ten[o + 4], ten[o + 5]); tenueMonde(m.shirt, m.bas, k, ten, o); m.chev!.setXYZW(k, ten[o + 6], ten[o + 7], ten[o + 8], ten[o + 9]); }
        else { if (habit[i]) m.shirt.setXYZ(k, ...habit[i].haut); else m.shirt.setXYZ(k, !m.bas && genre[i] === GENRE_JOUEUR ? -1 - col[i * 3] : col[i * 3], col[i * 3 + 1], col[i * 3 + 2]);
          // un joueur garde la couleur de son pantalon d'aujourd'hui
          if (genre[i] === GENRE_JOUEUR) m.bas?.setXYZ(k, JEAN_PEINT[0], JEAN_PEINT[1], JEAN_PEINT[2]); else m.bas?.setXYZ(k, -1, 0, 0);
          m.chev?.setXYZW(k, -1, 0, 0, 1); m.motif?.setW(k, codeDe(i));
          // T1161 : un joueur détaillé, dans l'image et hors d'un fondu : ses mèches, et le tissu s'il est arrivé ; son corps ne se retire qu'une fois le tissu sorti
          if (m.motif && lvl === 0 && habille && trame === 0 && genre[i] === GENRE_JOUEUR && vetu[i] > 0) { if (m.meches && (!m.tete?.joueur || !m.refaits && m.tete.joueur === m.tete.passant)) m.meches.on = true; const mis = m.tenue?.poser(i, horloge, k, vetu[i], src, off, col[i * 3], col[i * 3 + 1], col[i * 3 + 2]) ?? false;
            m.motif.setW(k, codeDe(i) + 16 * Math.min(mis ? 16 : 15, Math.floor(vetu[i] * 16))); } }
        if (habille) { const sans = poserTete(i, pf, lvl, k, src, off, trame, cam, cx, cz); if (sans) m.motif!.setW(k, m.motif!.getW(k) + sans); if (sans !== SANS_TETE && !(sans && m.refaits)) m.nues++; }
        // mains qui se ferment (T313, corps du paquet au niveau proche) : après les os de la ligne, effacées avant la distance de coupure comme les expressions
        if (lvl === 0 && m.bas) { const f = cx === undefined || cz === undefined ? 1 : 1 - sstep(EX_FADE[0], EX_FADE[1], hypot(px[i] - cx, pz[i] - cz));
          m.data[k * m.pas + NB * 12 + 2] = poings[i * 2] * f; m.data[k * m.pas + NB * 12 + 3] = poings[i * 2 + 1] * f; }
        // paupières des modèles du paquet (niveau proche) : le clignement de visage.ts, effacé avant la distance de coupure
        if (m.bas) m.bas.setW(k, lvl > 0 ? 0 : exw[i * 4] * (cx === undefined || cz === undefined ? 1 : 1 - sstep(EX_FADE[0], EX_FADE[1], hypot(px[i] - cx, pz[i] - cz))));
        if (m.ex) {   // niveau proche : expressions et regard, effacés avant la distance de coupure
          const f = cx === undefined || cz === undefined ? 1 : 1 - sstep(EX_FADE[0], EX_FADE[1], hypot(px[i] - cx, pz[i] - cz));
          m.ex.setXYZW(k, exw[i * 4] * f, exw[i * 4 + 1] * f, exw[i * 4 + 2] * f, exw[i * 4 + 3] * f);
          m.data[k * m.pas + NB * 12] = -Math.sin(gaze[i]) * GAZE_U * f;
        }
      };
      for (let i = 0; i < n; i++) {
        if (!vis[i]) continue;
        const far = cx === undefined || cz === undefined ? false : !(nearD[i] < LOD_DIST && nearD[i] <= lim);
        wasNear[i] = far ? 0 : 1;
        const lvl = !far ? 0 : hypot(px[i] - cx!, pz[i] - cz!) > (crowd[i] === 2 ? Math.min(LOIN_FAR * allege.moyen - (wasFar[i] ? LOIN_KEEP : 0), loinD[LOIN_MAX - 1] + (wasFar[i] ? 0 : LOIN_RANG)) : (eff[i] >= PROFILE_COUNT ? FAR_PAQUET : FAR_DIST) * allege.tiers - (wasFar[i] ? FAR_KEEP : 0)) ? 2 : 1; wasFar[i] = lvl === 2 ? 1 : 0;
        // Tache d'ombre (T36) : qui porte une ombre dynamique (niveau proche, ombre non coupée par le garde-fou) ne garde qu'un
        // contact doux sous les pieds (T45 : disque estompé, plus large et plus sombre au centre que l'ancienne ellipse franche) ; les autres une tache allongée à l'opposé du soleil, de leur hauteur × l'allongement des ombres
        // (plus courte couchés, décalée quand ils sont en l'air sous un ballon).
        if (lvl === 0 && OMBRE_CENTRE.on) { const e = 1 / (1 + lf[i] * 0.06); M.makeRotationY(ph_[i]).scale(V3.set(0.74 * e, 1, 0.62 * e)); M.setPosition(px[i], gy[i], pz[i]); tuile.array[ns] = TACHE.PIEDS; }
        // T83 : cette tache est la silhouette couchée (tuile CORPS), qui part des chaussures ; elle raccourcit et s'élargit quand la personne se couche
        else { const len = 1.7 * SH.k * (1 - 0.72 * couche[i]) + CORPS_MARGE, o = len / 2 - CORPS_MARGE + lf[i] * SH.k;
          M.makeRotationY(OMBRE_CAP).scale(V3.set(len, 1, 0.62 + 0.5 * couche[i])); M.setPosition(px[i] + SH.dx * o, gy[i], pz[i] - SH.dy * o); tuile.array[ns] = TACHE.CORPS; }
        shadow.setMatrixAt(ns++, M);
        // T391 : une détaillée hors de l'image n'est gardée que pour l'ombre portée qu'elle peut y laisser (posée après les autres, plus bas)
        if (cam && !frustum.intersectsSphere(sphere.set(V3.set(px[i], 0.9 + gy[i] + lf[i], pz[i]), far ? 1.4 : 1.8)) || cam && cachee(cam.position.x, -cam.position.z, cam.position.y, px[i], -pz[i], gy[i] + lf[i])) { if (!far && ombreEnVue(i)) hors[nh++] = i; continue; }
        // T398 : effacé en entier contre l'objectif : ni corps, ni cheveux, ni objets ; son ombre reste
        if (lent[i] >= 1) { if (!far) hors[nh++] = i; continue; }
        let part = 0;
        if (fondu && fondu.i === i && fondu.pret && fondu.t0 >= 0) { const t = Math.min(0.999, Math.max(0.001, (lastT[i] - fondu.t0) / FONDU_S));
          ajouter(i, eff[i], lvl, mats, i * NB * 12, t); ajouter(i, fondu.e, lvl, mats2, 0, -t); }
        else {
          // T391 : un promeneur éloigné est dessiné avec les corps de la foule, dans sa propre pose (pieton-loin.ts)
          const d = hypot(px[i] - cx!, pz[i] - cz!), s = lvl === 2 && genre[i] === GENRE_PROMENEUR && eff[i] >= PROFILE_COUNT ? slotDe[eff[i]] : -1, k = s >= 0 && vifs && vifs.pret(s) ? partFoule(d) : 0; part = k;
          if (k > 0) { palier[i] = palierPieton(d, palier[i]); vifs!.ajouter(i, s, palier[i]); } else palier[i] = 0;
          if (k < 1) ajouter(i, eff[i], lvl, mats, i * NB * 12, Math.max(k, lent[i])); else { corpsN[i]++; dejaVu[i] = 1; }
        }
        if (eff[i] >= PROFILE_COUNT) { const g = graine(i), d = cam ? hypot(px[i] - cam.position.x, pz[i] - cam.position.z) : cx !== undefined && cz !== undefined ? hypot(px[i] - cx, pz[i] - cz) : 0, f = tenRang[i] >= 0;
          if (g >= 0 && !habit[i]) objets.poser(eff[i] - PROFILE_COUNT, g, mats, i * NB * 12, d, accK[i] * (1 - lent[i]), f);
          if (HIVER_U.uHiver.value) objets.coiffer(i, eff[i] - PROFILE_COUNT, codeDe(i), mats, i * NB * 12, d, (1 - lent[i]) * (1 - part)); }
      }
      objets.fin(); vifs?.fin();
      for (const pm of meshes) for (const m of pm) { m.vus = m.im.count; const q = m.pres; if (!q) continue;
        // T432 : personne à moins de DETAIL_D : liste de triangles du niveau suivant, mêmes sommets, mêmes textures (rien pour qui n'est que dans l'ombre)
        if (m.vus) { q.fin = q.d < DETAIL_D + (q.fin ? DETAIL_MARGE : -DETAIL_MARGE); m.im.geometry.setDrawRange(...q.suite[q.fin ? 0 : 1]); } }
      // personne de ce corps ne porte ses mèches : elles ne sont pas dessinées du tout
      for (const pm of meshes) for (const { meches: q } of pm) if (q) q.g.setDrawRange(0, q.on ? q.avec : q.sans);
      habille = false;
      for (let k = 0; k < nh; k++) ajouter(hors[k], eff[hors[k]], 0, mats, hors[k] * NB * 12, 0);
      // le matériau à trame seulement sur les maillages qui portent le fondu : le reste du temps, aucun rejet de pixels en plus
      for (const pm of meshes) for (const m of pm) { if (!m.paire.length) continue; let t = 0; for (let j = 0; j < m.im.count; j++) if (m.fondu.array[j] !== 0) t = 1;
        [m.im, ...(m.plus ?? [])].forEach((im, j) => { if (im.material !== m.paire[j][t]) im.material = m.paire[j][t]; });
        if (m.im.count) m.fondu.needsUpdate = true; }
      for (let i = 0; i < n; i++) if (caches[i]) vis[i] = 1;
      for (let k = 0; k < lots.length; k++) lots[k]();
      for (const pm of meshes) for (const m of pm) { if (m.im.count && m.paire.length) { envoyerLignes(m.bones, m.im.count, m.pas); m.shirt.needsUpdate = true; if (m.ex) m.ex.needsUpdate = true; if (m.bas) m.bas.needsUpdate = true; if (m.chev) m.chev.needsUpdate = true; }
        m.ombres = m.im.count; m.im.count = m.vus; if (m.plus) for (const e of m.plus) e.count = m.nues || !(m.tete || m.refaits) ? m.vus : 0; m.tenue?.fin(); }
      for (let k = 0; k < tetes.length; k++) tetes[k].fin();
      // foules : recopiées nombre par nombre (T245 : une vue du tableau par tache créait un objet par personne et par image)
      { const m = shadow.instanceMatrix.array, n0 = ns * 16; for (let k = crowdBlobs * 16 - 1; k >= 0; k--) m[n0 + k] = crowdBlob[k]; for (let k = 0; k < crowdBlobs; k++) tuile.array[ns++] = crowdTuile[k]; }
      shadow.count = ns; shadow.instanceMatrix.needsUpdate = tuile.needsUpdate = true;
    },
    code: codeDe,
    coiffe: i => eff[i] >= PROFILE_COUNT,
    modelePret(rang) { return corpsDe(rang) >= 0; },
    doublures(pref) { doubl = pref; attente = true; },
    aveugle: () => toutEchanger,
    corps: i => corpsN[i],
    voile: i => Math.max(0, lent[i]),
    enFondu() { return fondu && fondu.pret ? { i: fondu.i, k: Math.max(0, (lastT[fondu.i] - fondu.t0) / FONDU_S) } : null; },
    proches(i = -1) { let poses = 0, att = 0; for (let j = 0; j < n; j++) if (vis[j]) { if (eff[j] >= PROFILE_COUNT) poses++; if (eff[j] !== cible(j)) att++; }
      const pr = i >= 0 && genre[i] === GENRE_PROMENEUR, nul = (t: Float32Array, j: number) => t[j] < 0 ? -1 : j / 3;
      return { poses, attente: att, profil: i < 0 ? -1 : prof[i], foule: i >= 0 && tenRang[i] >= 0 ? [tenRang[i], ...ten.subarray(i * 12, i * 12 + 12)] : null, tenue: i < 0 || eff[i] < PROFILE_COUNT ? '' : `${eff[i] - PROFILE_COUNT}/${pr ? nul(HAUTS, hautPlace(pl[i], meshes[eff[i]][0].joueur)) : 'j'}/${pr ? nul(BAS, basPlace(pl[i])) : -1}/${pr ? variante(pl[i], meshes[eff[i]][0].vari!, meshes[eff[i]][0].joueur) : -1}` }; },
    modele(livre, cartes, rang, total, joueurs, variantes, tout, tenue, tete) {
      let mod = livre;
      cartesFoule.set(rang, { k: cartes, t0: tout ? -Infinity : performance.now() }); texturerFoules(); modsFoule.set(rang, mod);
      const vari = new Float32Array(variantes.length * 4), cv = new THREE.Color();
      variantes.forEach(([hex, peau], j) => { if (hex === null) vari[j * 4] = -1; else { cv.setHex(hex); vari.set([cv.r, cv.g, cv.b], j * 4); } vari[j * 4 + 3] = peau; });
      mod.poing = mesurerPoing(mod.pos, mod.bi, mod.bw, mod.listes.find(l => !l.coupe)!.idx[0], mod.joints, OS_MAINS, OS_AVANT_BRAS)?.u; poingsU.push(mod.poing ?? POING_NUL);
      const C0 = corriger(mod.joints), pf = meshes.length; objets.modele(pf - PROFILE_COUNT, mod, rang); rest.push(mod.joints); corr.push(C0); femme.push(FEMMES.has(rang)); hautProche.push(mod.hauteur);
      aligner(C0, mod.joints, ha => paume([mod], ha, mod.joints[ha])); finFoule(rang, mod); enfants?.fin(rang, mod, C0, cartes);
      const slot = slotDe[pf] = FOULE.findIndex(mo => mo.rang === rang);
      // T391 : le troisième niveau est la liste du niveau fin de la foule (mêmes sommets, mêmes textures, sans les triangles qui ne se voient pas à 7 m)
      let loin: (Uint16Array | Uint32Array)[] = mod.listes.map(l => { const f = slot >= 0 ? listeFine(mod, slot, l.coupe) : null; return f?.length ? f : l.idx[2]; });
      // T1231 : un passant à la tête sculptée garde les cheveux du corps, sauf refaits avec elle (T1233)
      const deTete = tete?.passant?.g.t.visages[tete.passant.visage], garde = deTete?.garde, refaits = (deTete?.coupe ?? -1) >= 0; if (garde) ({ mod, loin } = detacherCheveux(mod, loin, garde));
      // T398 : l'épaisseur des cheveux, au niveau proche (meches.ts)
      mod = duvet(mod, rang);
      // T1161 : les mèches des joueurs, dans le même maillage découpé
      const co = joueurs.length ? mechesHeros(mod, rang) : null; if (co) mod = { ...co.mod, racine: co.racine };
      if (loin.length < mod.listes.length) loin.push(new Uint16Array(0));
      if (garde) mod = garderCheveux(mod, garde, refaits);
      // un seul jeu de sommets pour les maillages et les trois niveaux du modèle, qui ne diffèrent que par leur liste de triangles
      const sommets = sommetsProche(mod, loin), verts = sommets.at, proche = teteEntiere(mod.uv, mod.listes[0].idx[0], mod.listes[0].idx[1]);
      const deux = new Float32Array(ROW * n * 2), osDeux = new THREE.DataTexture(deux, NB * 3 + 1, n * 2, THREE.RGBAFormat, THREE.FloatType); osDeux.needsUpdate = true;
      const niveaux = [0, 1, 2].map(lod => {
        const caps = ESSAI && !lod && rang === RANG_ESSAI, pas = caps ? ROW + TEXELS_CAPSULES * 4 : ROW;
        const data = lod ? deux.subarray((lod - 1) * ROW * n, lod * ROW * n) : new Float32Array(pas * n), bones = lod ? osDeux : new THREE.DataTexture(data, pas / 4, n, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;
        const fondu = new THREE.InstancedBufferAttribute(new Float32Array(n), 1), shirt = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), bas = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), chev = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
        const ims = mod.listes.map((l, j) => {
          const g = new THREE.BufferGeometry(); for (const [name, at] of verts) g.setAttribute(name, at);
          const n0 = l.idx[0].length, un = j ? l.idx[0] : proche.ix;
          if (lod === 0) { const t = new Uint32Array(un.length + loin[j].length); t.set(un); t.set(loin[j], un.length); g.setIndex(new THREE.BufferAttribute(t, 1)); g.setDrawRange(0, n0); }
          else g.setIndex(new THREE.BufferAttribute(lod === 1 ? l.idx[1] : loin[j], 1));
          g.setAttribute('aShirt', shirt); g.setAttribute('aBas', bas); g.setAttribute('aChev', chev); g.setAttribute('aFondu', fondu);
          const im = new THREE.InstancedMesh(g, lod ? [] : matProche(cartes, bones, true, l.coupe, scene, mod, rang), n); im.count = 0; if (lod) fiche(im); im.frustumCulled = false; im.castShadow = lod === 0; im.receiveShadow = false;
          im.name = `proche-${pf - PROFILE_COUNT}-${lod}${l.coupe ? '-coupe' : ''}`;
          if (lod === 0) im.customDepthMaterial = profondeurProche(cartes, bones, l.coupe);
          // les cheveux découpés après tout ce qui est opaque (le rejet de pixels défait l'élimination des surfaces cachées des GPU à tuiles)
          if (l.coupe) im.renderOrder = 1;
          // un modèle sans mèches découpées n'a de cheveux à part qu'au niveau proche (duvet) : rien à dessiner plus loin
          if (lod && !g.index!.count) im.visible = false;
          scene.add(im); return im;
        });
        const m: Mesh = { pas, caps: caps ? articulations(mod.joints) : undefined, nues: 0, vus: 0, ombres: 0, im: ims[0], bones, data, shirt, ex: null, plus: ims.slice(1), bas, chev, motif: shirt, vari, fondu, refaits, paire: lod ? [] : doubler(...ims), joueur: joueurs.length > 0 };
        if (lod === 0 && co) { const j = mod.listes.findIndex(l => l.coupe); m.meches = { g: ims[j].geometry, sans: co.sans, avec: mod.listes[j].idx[0].length, on: false }; }
        if (lod === 0 && tenue) m.tenue = new TenueHeros(tenue, mod.joints, bones, scene, `tenue-${pf - PROFILE_COUNT}`, TENUES_MAX, n);
        if (lod === 0 && (tete?.joueur || tete?.passant)) { m.tete = tete; for (const x of [tete.joueur, tete.passant]) if (x && !groupes.has(x.g)) { const q = new TetesSculptees(x.g.t, x.g.c, x.g.n, scene, `tete-${tetes.length}`, n + 1, x.g.rangs); groupes.set(x.g, q); tetes.push(q); } }
        if (lod === 0) m.pres = { d: 0, fin: true, suite: proche.suite };
        if (lod === 0) ims.forEach((im, j) => porterOmbre(m, im, j ? mod.listes[j].idx[0].length : proche.ix.length, loin[j].length));
        return m;
      });
      meshes.push(niveaux); lots.push(lotProche(pf - PROFILE_COUNT, mod, sommets, normalesLot(mod, loin, sommets), niveaux, coupe => matProche(cartes, osDeux, false, coupe, scene, mod, rang)));
      for (const k of couches) k.preparer?.(pf);
      nbModeles = total; parRang[rang] = pf;
      for (const p of joueurs) { remplJ[p] = pf; rangJ[p] = rang; }
      // `tout` (personne ne regarde : avant le départ, ou page sans boucle) : échange fait ici même, pour que la pose de la prochaine
      // image soit déjà calculée sur le nouveau squelette (un départ donné dans la foulée montre le nouveau corps dès sa première image)
      if (tout) for (let i = 0; i < n; i++) { const e = cible(i); if (eff[i] !== e) { eff[i] = e; lastT[i] = -1e9; } }
      attente = true; toutEchanger = tout;
    },
    crowd(cap) {
      // Une texture des os partagée : une ligne par (modèle de la foule, boucle, image) ; chaque personne lit la sienne (aRow).
      const base: number[] = []; let par = 0; for (const f of CROWD_F) { base.push(par); par += f; }
      const fixes = FOULE.length * par, rows = fixes + n, data = new Float32Array(ROW * rows), geos = geometriesFoule();
      FOULE.forEach((mo, s) => {
        const R = mo.joints.map(j => new THREE.Vector3(j[0], j[1], j[2])), C = corriger(R); aligner(C, R, (_, cote) => new THREE.Vector3().fromArray(mo.paumes[cote]));
        CROWD_LOOPS.forEach((cl, l) => { for (let f = 0; f < CROWD_F[l]; f++) bake(R, C, cl, f / CROWD_F[l] * cl.n, data, (s * par + base[l] + f) * ROW); });
        // T241 : téléphone regardé, selfie et bras qui monte, sur l'appui de la personne, avec les gestes et les poids des couches du personnage complet
        const zT = brasTel(R, geos[s][0].getAttribute('position').array, 0.01), zS = brasSelfie(R), z0 = brasTenu(R);
        TEL_F.forEach((F, l) => { for (let f = 0; f < F; f++) {
          const cl = CROWD_LOOPS[l === 1 ? 7 : 6], u = f / F, a = (f + 1) / (F + 1) * PASSAGE, leve = l === TEL_LEVE, w = leve ? sstep(0, 1, 1.8 * a) : l === TEL_SELFIE ? 1 : 0;
          const tel = l < TEL_SELFIE ? 1 : leve ? 1 - 3.5 * a : 0, tenu = l < TEL_SELFIE ? 0 : leve ? 1 - Math.exp(-6 * a) : 1;
          bake(R, C, cl, l <= TEL_SELFIE ? u * cl.n : 0, data, (s * par + base[TEL_BOUCLES + l] + f) * ROW, cl, 0, 0, () => {
            if (tenu > 0) poserTenu(Q, z0, tenu); if (w > 0) poserSelfie(Q, zS, w); if (tel > 0) poserTel(Q, zT, sstep(0, 1, tel), l < TEL_SELFIE ? coupOeil(u) : 0); });
        } });
        // T262 (attitudes.ts) : l'appui pieds écartés de chaque côté, puis par attitude et par côté la tenue et sa montée image par image
        const zCh = (b: number, l = 6) => { const k = (s * par + base[l]) * ROW + b * 12, r = mo.joints[b]; return data[k + 8] * r[0] + data[k + 9] * r[1] + data[k + 10] * r[2] + data[k + 11]; };
        const zA = gabaritAttitude(R, Math.abs(zCh(B.foot_r) - zCh(B.foot_l)) / 2);
        // T350 : un marcheur qui s'arrête se pose dans l'appui pieds écartés ; puis, après les attitudes, les segments de parole de chaque côté
        for (const [l, ph] of CROWD_POSE) for (let f = 0; f < N_POSE; f++) { const w = sstep(0, 1, (f + 1) / (N_POSE + 1)); bake(R, C, CLIPS.marche, ph * CLIPS.marche.n, data, (s * par + base[l] + f) * ROW, CROWD_LOOPS[6 + l - POSE_PAS], 0, w, () => { decollerBras(Q, zA, w); ecarterJambes(Q, zA, w); }); }
        const parle = ATT_PARLE - ATT_BOUCLES, nS = SEGMENTS.length;
        ATT_F.forEach((F, l) => { const k = l - 2, a = k >> 2, c = l < 2 ? l : l >= parle ? Math.floor((l - parle) / nS) : (k >> 1) & 1, fixe = l >= parle || l >= 2 && (k & 1) === 1, cl = CROWD_LOOPS[6 + c]; for (let f = 0; f < F; f++)
          bake(R, C, cl, fixe ? 0 : f / F * cl.n, data, (s * par + base[ATT_BOUCLES + l] + f) * ROW, cl, 0, 0, () => { decollerBras(Q, zA, 1); const g = (l - parle) % nS; if (l >= parle) poserParole(Q, zA, g >> 1, (g & 1) + (f + 0.5) / F, c, 1); else if (l >= 2) poserAttitude(Q, zA, a, c, fixe ? (f + 0.5) / F : 1); ecarterJambes(Q, zA); }); });
        for (let f = 0; f < ASSIS_F; f++) bake(R, C, CLIPS.idle, f / ASSIS_F * CLIPS.idle.n, data, (s * par + base[ASSIS] + f) * ROW, CLIPS.idle, 0, 0, () => poserAssis(Q, B));
      });
      enfants = creerEnfants(scene, geos, (s, os) => { const mo = FOULE[s], corps = corpsMotif(mo.joints[B.upperarm_l]); return crowdMat(os, mo.lum, scene, corps, mesurerMotif(mo.rang, geos[s][0], corps), false, coupeTenue(mo.rang), mo.rang); }, PLAN_FOULE,
        s => { const R = FOULE[s].joints.map(j => new THREE.Vector3(j[0], j[1], j[2])), C = corriger(R); aligner(C, R, (_, cote) => new THREE.Vector3().fromArray(FOULE[s].paumes[cote])); return C; });
      const bones = new THREE.DataTexture(data, NB * 3 + 1, rows, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true; const uVifs = new THREE.Vector2(fixes - 0.5, 1); bones.userData = { vifs: uVifs };
      // T391 : au bout de la table, une ligne par promeneur dessiné ici, seule partie renvoyée au GPU ensuite (la table d'abord, en entier)
      let envoyee = false; bones.onUpdate = () => { envoyee = true; };
      // Un maillage par niveau (premiers rangs, milieu, fond) et par modèle, chacun ses sommets (aucune texture).
      // Ordre de rendu : premiers rangs d'abord (les rangs cachés derrière sont écartés par le test de profondeur avant d'être peints).
      const mats = FOULE.map((mo, s) => { const corps = corpsMotif(mo.joints[B.upperarm_l]); const moy = mesurerMotif(mo.rang, geos[s][0], corps); return [false, true].map(c => crowdMat(bones, mo.lum, scene, corps, moy, c, coupeTenue(mo.rang), mo.rang)); });
      // profils des silhouettes : mesurés sur les corps posés dans chaque maintien à l'arrêt (l'attente, boucle 3, et les maintiens
      // de B161, boucles 6 et suivantes ; première image)
      const sil = silhouettes(cap, scene, geos, data, s => CROWD_F.flatMap((_, l) => l === 3 || l >= 6 && l < POSE_PAS ? [(s * par + base[l]) * ROW] : []), FOULE.map(mo => mo.joints[B.thigh_l][1]));
      matsFoule = [0, 1].flatMap(c => mats.map(m => m[c])); texturerFoules();
      // T371 : le niveau fin (3) naît avec les attributs du niveau 0 (rien à compiler ni à créer en jeu), remplacés à l'arrivée du modèle
      const ms = [0, 1, 2, FIN].flatMap(t => FOULE.map((_, s) => {
        const g = t === FIN ? new THREE.BufferGeometry().copy(geos[s][0]) : geos[s][t], dyn = (k: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array((cap + n) * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
        const shirt = dyn(3), bas = dyn(3), chev = dyn(4), row = dyn(2);
        g.setAttribute('aShirt', shirt); g.setAttribute('aBas', bas); g.setAttribute('aChev', chev); g.setAttribute('aRow', row);
        const im = new THREE.InstancedMesh(g, mats[s][0], cap + n); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.renderOrder = t === FIN ? -4 : t - 3;
        im.name = `foule-${s}-${t}`; fiche(im); scene.add(im);
        // ses mèches : même liste de gens, dessinées après tout ce qui est opaque
        let mec: THREE.InstancedMesh | null = null;
        if (t === FIN) { const h = new THREE.BufferGeometry().copy(geos[s][0]); h.setAttribute('aShirt', shirt); h.setAttribute('aBas', bas); h.setAttribute('aChev', chev); h.setAttribute('aRow', row);
          mec = new THREE.InstancedMesh(h, mats[s][1], cap + n); mec.instanceMatrix = im.instanceMatrix; mec.count = 0; mec.frustumCulled = false; mec.castShadow = false; mec.receiveShadow = false; mec.renderOrder = 1; mec.name = `foule-${s}-${t}-coupe`; fiche(mec); scene.add(mec); }
        return { im, shirt, bas, chev, row, k: 0, base: 0, mec, pret: false, meches: false };
      }));
      // T431 : les quatre niveaux d'un modèle dessinés en un appel (lots.ts), les plus proches d'abord ; ses mèches dans un second, après tout ce qui est opaque
      const fs = FOULE.map((_, s) => { const f = new Fiches(cap + n, 6, FIN + 1); mats[s].forEach(m => lotir(m, PLAN_FOULE, f)); return f; });
      const corpsF = (s: number) => boutABout(ORDRE_FOULE.map(t => ms[t * FOULE.length + s].im.geometry), 'aClasse', ORDRE_FOULE), mechesF = (s: number) => boutABout([ms[FIN * FOULE.length + s].mec!.geometry], 'aClasse', [FIN]);
      const lotsF = FOULE.map((_, s) => [corpsF(s), mechesF(s)].map((q, c) => { const l = new Lot(`lot-foule-${s}${c ? '-coupe' : ''}`, q.g, mats[s][c], q.debuts, q.nombres, c ? 1 : -4); scene.add(l); return l; }));
      const compter = (j: number) => { const s = j % FOULE.length, t = (j - s) / FOULE.length, m = ms[j]; lotsF[s][0].compter((t + 1) % (FIN + 1), m.im.count); if (m.mec) lotsF[s][1].compter(0, m.mec.count); };
      finFoule = (rang, mod) => FOULE.forEach((mo, s) => { if (mo.rang !== rang) return; const m = ms[FIN * FOULE.length + s]; m.meches = poserFin(mod, s, geos[s][0], m.im.geometry, m.mec!.geometry); m.pret = true;
        [corpsF(s), mechesF(s)].forEach((q, c) => { const l = lotsF[s][c]; l.geometry.dispose(); l.geometry = q.g; l.morceaux(q.debuts, q.nombres); }); });
      modsFoule.forEach((mod, rang) => finFoule(rang, mod));
      const MB = new THREE.Matrix4(), LB = 1.7 * SH.k + CORPS_MARGE, SB = new THREE.Vector3();
      crowdBlob = new Float32Array(cap * 16); crowdTuile = new Uint8Array(cap);
      const image = (loop: number, phase: number) => { const F = CROWD_F[loop]; return base[loop] + (loop >= POSE_PAS ? Math.min(F - 1, Math.floor(phase * F)) : Math.floor(phase * F) % F); };
      const pretFin = (s: number) => ms[FIN * FOULE.length + s].pret && (mats[s][0].userData.cartes as { uTex: THREE.IUniform<number> }).uTex.value === 1;
      // les personnes `de` à la dernière du maillage j, recopiées dans les fiches du lot (24 nombres chacune), et la rangée utilisée envoyée au GPU
      const envoyer = (j: number, de: number) => {
        const s = j % FOULE.length, t = (j - s) / FOULE.length, m = ms[j], f = fs[s], d = f.data, I = m.im.instanceMatrix.array, H = m.shirt.array, L = m.bas.array, C = m.chev.array, R = m.row.array;
        for (let k = de; k < m.im.count; k++) { const o = f.ou(t, k); f.matrice(o, I, k * 16);
          for (let q = 0; q < 3; q++) { d[o + 12 + q] = H[k * 3 + q]; d[o + 16 + q] = L[k * 3 + q]; } d[o + 15] = R[k * 2]; d[o + 19] = R[k * 2 + 1]; for (let q = 0; q < 4; q++) d[o + 20 + q] = C[k * 4 + q]; }
        f.envoyer(t, m.im.count); };
      let nv = 0;
      vifs = {
        pret: pretFin,
        debut() { nv = 0; for (let j = 0; j < ms.length; j++) ms[j].k = ms[j].base; },
        ajouter(i, s, tier) {
          const m = ms[tier * FOULE.length + s], k = m.k++, l = fixes + nv++, o = l * ROW, i0 = i * NB * 12, x = px[i], y = gy[i], z = pz[i];
          // ses os sont dans le monde : la ligne les garde autour de ses pieds, la matrice de l'instance les y remet (le nuanceur de la foule lit la distance dans la matrice)
          for (let q = 0; q < NB * 12; q += 4) { data[o + q] = gens[i0 + q]; data[o + q + 1] = gens[i0 + q + 1]; data[o + q + 2] = gens[i0 + q + 2]; data[o + q + 3] = gens[i0 + q + 3] - (q % 12 === 0 ? x : q % 12 === 4 ? y : z); }
          m.im.setMatrixAt(k, M.makeTranslation(x, y, z)); m.row.setXY(k, l, codeDe(i));
          const pf = eff[i], v = meshes[pf][0], h = hautPlace(pl[i], v.joueur), b = basPlace(pl[i]), g = coiffe(i, v.vari!, v.joueur) * 4, r = (pf - PROFILE_COUNT) * 3;
          const H = HAUTS[h] < 0 ? ORIGINE_HAUT : HAUTS, hh = HAUTS[h] < 0 ? r : h, B2 = BAS[b] < 0 ? ORIGINE_BAS : BAS, bb = BAS[b] < 0 ? r : b;
          m.shirt.setXYZ(k, H[hh], H[hh + 1], H[hh + 2]); m.bas.setXYZ(k, B2[bb], B2[bb + 1], B2[bb + 2]); const t = habit[i]; if (t) { m.shirt.setXYZ(k, ...t.haut); m.bas.setXYZ(k, ...t.bas); }
          m.chev.setXYZW(k, teinteLoin(s, v.vari![g]), teinteLoin(s, v.vari![g + 1]), teinteLoin(s, v.vari![g + 2]), v.vari![g + 3]);
        },
        fin() {
          for (let j = 0; j < ms.length; j++) { const m = ms[j]; if (m.im.count === m.k && m.k === m.base) continue; m.im.count = m.k; if (m.mec) m.mec.count = m.meches ? m.k : 0; compter(j); if (m.k > m.base) envoyer(j, m.base); }
          if (nv && envoyee) envoyerLignes(bones, nv, ROW, fixes);
        },
      };
      return {
        assis(slot, tier, x, y, g, h, phase, ten, o) { this.add(slot, tier, x, y, g, h, ASSIS, phase, ten, o, 0); },
        main(slot, x, y, g, h, loop, phase, ten, o, out, yeux, gauche, sens) {
          const J = FOULE[slot].joints, k0 = (slot * par + image(loop === 3 ? ten[o + 12] : loop, phase)) * ROW;
          M.makeRotationY(h).scale(V3.set(ten[o + 11], ten[o + 10], ten[o + 11])).setPosition(x, g, -y);
          const at = (b: number, p: THREE.Vector3) => { const k = k0 + b * 12, r = J[b]; return p.set(data[k] * r[0] + data[k + 1] * r[1] + data[k + 2] * r[2] + data[k + 3], data[k + 4] * r[0] + data[k + 5] * r[1] + data[k + 6] * r[2] + data[k + 7], data[k + 8] * r[0] + data[k + 9] * r[1] + data[k + 10] * r[2] + data[k + 11]).applyMatrix4(M); };
          at(gauche ? B.hand_l : B.hand_r, out); at(gauche ? B.lowerarm_l : B.lowerarm_r, handTmp); at(B.head, yeux).y += 0.09; out.addScaledVector(handTmp.sub(out).normalize(), -0.085); if (sens) sens.copy(handTmp).negate();
        },
        fin: pretFin,
        enfants,
        begin() { for (const m of ms) m.k = 0; crowdBlobs = 0; sil.begin(); if (fonduFoule) texturerFoules(); },
        loin: sil.add,
        add(slot, tier, x, y, g, h, loop, phase, ten, o, tache = tier === 0 ? 1 : 0) {
          // à l'arrêt (boucle 3), le maintien de la personne ; taille et carrure par personne
          const m = ms[tier * FOULE.length + slot], k = m.k++, l = loop === 3 ? ten[o + 12] : loop;
          M.makeRotationY(h).scale(V3.set(ten[o + 11], ten[o + 10], ten[o + 11])).setPosition(x, g, -y); m.im.setMatrixAt(k, M);
          m.row.setXY(k, slot * par + image(l, phase), motifDe(graineTenue(ten, o))); m.shirt.setXYZ(k, ten[o], ten[o + 1], ten[o + 2]); m.bas.setXYZ(k, ten[o + 3], ten[o + 4], ten[o + 5]); tenueMonde(m.shirt, m.bas, k, ten, o); if (tier === FIN) m.chev.setXYZW(k, ten[o + 6], ten[o + 7], ten[o + 8], ten[o + 9]); else m.chev.setXYZW(k, teinteLoin(slot, ten[o + 6]), teinteLoin(slot, ten[o + 7]), teinteLoin(slot, ten[o + 8]), ten[o + 9]);
          // ombre au sol, allongée à l'opposé du soleil (T36) : premiers rangs du concert, deux premiers niveaux de la foule d'ambiance (T39) (plus loin, le sol entre des gens serrés ne se voit plus)
          if (tache > 0) this.ombre(x, y, g, tache);
        },
        ombre(x, y, g, k) { const lt = LB * k, o1 = lt / 2 - CORPS_MARGE * k; MB.makeRotationY(OMBRE_CAP).scale(SB.set(lt, 1, 0.62 * (0.4 + 0.6 * k))).setPosition(x + SH.dx * o1, g, -y - SH.dy * o1); crowdTuile[crowdBlobs] = TACHE.CORPS; MB.toArray(crowdBlob, crowdBlobs++ * 16); },
        tache(x, y, g, l, w, h, tu) { MB.makeRotationY(h).scale(SB.set(l, 1, w)).setPosition(x, g, -y); crowdTuile[crowdBlobs] = tu; MB.toArray(crowdBlob, crowdBlobs++ * 16); },
        end(visible) {
          for (let j = 0; j < ms.length; j++) { const m = ms[j];
            m.im.count = m.base = visible ? m.k : 0; if (m.mec) m.mec.count = m.meches ? m.im.count : 0; compter(j); if (!m.im.count) continue;
            // envoi au GPU des seules instances utilisées
            envoyer(j, 0);
          }
          if (!visible) crowdBlobs = 0;
          sil.end(visible);
        },
        drawn() { return ms.reduce((a, m) => a + m.im.count, 0); },
        tris() { return ms.reduce((a, m) => a + m.im.count * (m.im.geometry.index?.count ?? 0) / 3, 0); },
        etat() { return { tris: ms.map(m => (m.im.geometry.index?.count ?? 0) / 3), n: ms.map(m => m.im.count), loin: sil.im.count, texture: mats.some(([m]) => m.map !== null || (m.userData.cartes as { uTex: THREE.IUniform<number> }).uTex.value > 0) }; },
      };
    },
  };
}
