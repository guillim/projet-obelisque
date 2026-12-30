// L'allure d'un personnage à caractère (T856b) : ce qu'un fichier de ce dossier décrit pour lui, et rien d'autre. Sa tenue suit le
// personnage et non le promeneur qui le joue ; ses gestes sont peints dans une posture que personnages/caractere.ts fond d'un geste à
// l'autre ; ses objets sont des morceaux d'un maillage commun à tous (objets.ts). Recette : docs/domaines/personnages.md.
import type * as THREE from 'three';
import type { Caractere, Caracteres } from '@shared/comportements/caracteres/etat';
import type { Ped } from '@shared/peds';

/** Tenue portée tant qu'il joue ce personnage. */
export interface Habit {
  /** Corps du paquet (0 à 7 : h1, f1, h2, h3, f2, h4, h5 en short, f3 en jupe), et profil de secours quand le paquet manque. */ corps: number; profil: number;
  /** Cheveux et peau : rang dans les `variantes` de ce corps (FOULE, foule.ts), sinon ils changeraient avec le promeneur. */ coiffure: number;
  /** Teintes moyennes du haut et du bas, en RVB linéaire. */ haut: readonly [number, number, number]; bas: readonly [number, number, number];
  /** Code de motif du haut (motifs.ts) : 0 uni ; 4,7 sur un gris moyen : torse presque noir, manches blanches. */ motif: number;
}

/** Une posture : des nombres, fondus un à un vers ceux du geste. Par bras (droit à 0, gauche à BRAS) : poids, poignet devant, hauteur et
 *  écart (m, pour un corps de 1,75 m, écart positif de son côté), coude (-1 rentré, 1 en dehors), vrille et flexion de la main (rad). */
export const BRAS = 7, BUSTE = 14, TETE = 17, RECUL = 20, JAMBES = 21, POSTURE_N = 31;
export type Posture = Float32Array;
function bras(p: Posture, o: number, x: number, y: number, z: number, coude: number, vrille: number, flex: number): void {
  p[o] = 1; p[o + 1] = x; p[o + 2] = y; p[o + 3] = z; p[o + 4] = coude; p[o + 5] = vrille; p[o + 6] = flex;
}
export const droite = (p: Posture, x: number, y: number, z: number, coude = 0, vrille = 0, flex = 0): void => bras(p, 0, x, y, z, coude, vrille, flex);
export const gauche = (p: Posture, x: number, y: number, z: number, coude = 0, vrille = 0, flex = 0): void => bras(p, BRAS, x, y, z, coude, vrille, flex);
/** Buste : penché en avant, tourné vers sa gauche, incliné vers sa droite (rad). Les jambes restent à la marche ; le bassin : `recul`. */
export function buste(p: Posture, avant: number, tourne = 0, cote = 0): void { p[BUSTE] = avant; p[BUSTE + 1] = tourne; p[BUSTE + 2] = cote; }
/** Tête, en plus du buste : baissée (négatif : menton levé), tournée vers sa gauche, inclinée vers sa droite (rad). */
export function tete(p: Posture, bas: number, tourne = 0, cote = 0): void { p[TETE] = bas; p[TETE + 1] = tourne; p[TETE + 2] = cote; }

/** Bassin en retrait (m), pieds sur place : s'adosser, s'incliner. Les genoux et la hauteur suivent. */
export function recul(p: Posture, m: number): void { p[RECUL] = m; }
/** Accroupi ou à genoux : bassin devant les pieds de repos et hauteur (m, corps de 1,75 m), bassin basculé en avant (rad, le buste s'y
 *  ajoute) ; puis chaque cheville : devant (m) et talon levé (rad) ; écart des pieds en plus et ouverture des genoux. Le pied se pose tout
 *  seul au sol, le genou suit. Sans cet appel les jambes restent à la marche. */
export function jambes(p: Posture, x: number, y: number, bascule: number, droit: readonly [number, number], gauche: readonly [number, number], ecart = 0, genoux = 0.25): void {
  p[JAMBES] = 1; p[JAMBES + 1] = x; p[JAMBES + 2] = y; p[JAMBES + 3] = bascule; p[JAMBES + 4] = droit[0]; p[JAMBES + 5] = droit[1]; p[JAMBES + 6] = gauche[0]; p[JAMBES + 7] = gauche[1]; p[JAMBES + 8] = ecart; p[JAMBES + 9] = genoux;
}
/** Ce que le geste vise, dans le repère du corps (m, devant, hauteur au-dessus du sol, à sa droite), et `cas` : un nombre au choix du
 *  personnage (phase de la partie, en marche...). Tout à zéro sans `Allure.vise`. */
export interface Vise { x: number; y: number; z: number; cas: number }
/** Un geste : la posture voulue à l'âge `tg` (s) ; `p` arrive à zéro (bras à la marche). `t` : horloge (s), pour ce qui se répète. */
export type Geste = (p: Posture, tg: number, t: number) => void;
/** Le même, pour qui a besoin de savoir où est ce qu'il vise. */
export type GesteVise = (p: Posture, tg: number, t: number, v: Vise) => void;

/** Où sont les os du promeneur qui le joue, à l'image en cours. */
export interface Corps {
  /** Matrice de l'os (du corps au repos vers le monde) ; elle est relue à chaque appel, ne pas la garder. */ os(b: number): THREE.Matrix4;
  /** Place d'un os dans le monde. */ place(b: number, out: THREE.Vector3): THREE.Vector3;
  /** Creux de la main et direction de l'avant-bras (unitaire) : `droite` ou gauche. */ main(droite: boolean, creux: THREE.Vector3, dir: THREE.Vector3): void;
}
/** Un objet : une place dans le maillage commun, à poser à chaque image (sinon il n'est pas dessiné). */
export interface Objet { poser(m: THREE.Matrix4): void }
export interface Atelier {
  /** Ajoute un objet rigide (géométrie à couleurs de sommets, `colored` de decor/outils.ts), autour de son origine. */ objet(g: THREE.BufferGeometry): Objet;
  /** Ajoute un vêtement : une grille recousue sur chaque nouveau corps, déformée par les os donnés, `large` × `haut` sommets. */
  vetement(v: Vetement): void;
}
/** Vêtement : `coudre` range la place (repère du corps au repos, avant +x, sa gauche -z) et les poids des os de chaque sommet. */
export interface Vetement { large: number; haut: number; couleur: (i: number, j: number) => number; os: readonly number[]; coudre(m: Mesures, i: number, j: number, out: THREE.Vector3, poids: number[]): void }
/** Mesures d'un corps au repos : à la hauteur y, avant, arrière et demi-largeur du tronc et des jambes (bras exclus). */
export interface Mesures { R: readonly THREE.Vector3[]; tranche(y: number): { avant: number; arriere: number; cote: number } }

/** Ce que reçoit aussi qui pose les objets : tous les personnages, et le volume (0 à 1) d'un bruit fait là où il est. */
export interface Autour { s: Caracteres; volume: number }
export interface Allure {
  habit: Habit;
  /** Les gestes qu'il fait, par numéro (`G`, textes.ts) ; un geste absent laisse la posture de repos. */ gestes: Readonly<Record<number, GesteVise>>;
  /** Appelé une fois au chargement : crée ses objets, rend ce qui les pose à chaque image où on le voit. */
  objets?(a: Atelier): (c: Caractere, k: Corps, p: Ped, dt: number, e: Autour) => void;
  /** Ce qu'il a fait au sol (le mouillé de la gardienne) : un maillage à lui, créé une fois au chargement ; rend ce qui le tient à jour à chaque
   *  image, avec lui ou sans lui (`la` : faux dans un autre monde). */
  sol?(scene: THREE.Scene): (c: Caractere, s: Caracteres, la: boolean, camera: THREE.Vector3, dt: number) => void;
  /** Ce qui reste en place sans lui (le lumineux sur son toit) : posé même quand il est hors du champ ou de l'autre côté du mur. */ fixes?(a: Atelier): (c: Caractere, dt: number) => void;
  /** Range dans `out` le point du monde visé (x, y de la simulation, z au-dessus du sol) et rend le `cas` donné au geste. */
  vise?(c: Caractere, p: Ped, s: Caracteres, out: { x: number; y: number; z: number }): number;
  /** À combien de mètres de la caméra on ne l'entend plus (14 sinon). */ portee?: number;
  /** Son bruit : appelé quand le geste commence, avec le volume (0 à 1, distance comprise). */ son?(geste: number, volume: number): void;
}
/** Jambe d'appui (Pose.maintien) de tous les personnages à l'arrêt : la même quel que soit le promeneur, sinon le bassin recule d'une
 *  dizaine de centimètres chez un sur deux et la main n'atteint plus la table. */
export const APPUI = 1;
