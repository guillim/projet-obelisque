// Réglages de conduite, de caméra et de marche : valeurs par défaut seulement (T54 : plus de panneau ni de stockage).
import { F1_SLOT, MOTO_SLOT } from '@shared/proto';
import { SCOOTER } from '@shared/glisse';
import { DEFAULT_CAR, F1_CAR, MOTO_CAR, type CarConfig } from '@shared/car';
import { DEFAULT_WALKER, type WalkerConfig } from '@shared/walker';

export interface CamConfig { dist: number; height: number; vise: number; lookAhead: number; stiffness: number; fov: number; fovBoost: number }
export const DEFAULT_CAM: CamConfig = { dist: 6.3, height: 2.6, vise: 0.6, lookAhead: 5, stiffness: 4.5, fov: 60, fovBoost: 14 };
export const car: CarConfig = { ...DEFAULT_CAR };
/** Réglages de conduite de la voiture partagée i (la monoplace et la moto ont les leurs). */
export const carOf = (i: number): CarConfig => (i === F1_SLOT ? f1 : i === MOTO_SLOT ? (hiver ? SCOOTER : MOTO_CAR) : car);
let hiver = false, f1: CarConfig = F1_CAR;
/** Grand Prix : la monoplace volet ouvert ou fermé (shared/drs.ts). */
export const reglerF1 = (c: CarConfig): void => { f1 = c; };
/** Monde de Noël : la moto devient un scooter des neiges. */
export const setHiver = (on: boolean) => { hiver = on; };
export const cam: CamConfig = { ...DEFAULT_CAM };
export interface FootConfig extends WalkerConfig { camDist: number; camHeight: number; camCote: number; camVise: number; lookSens: number; lookSensV: number; lookHaut: number; lookBas: number; autoTurn: number }
/** `camDist`, `camHeight`, `camCote` : recul, hauteur et décalage à l'épaule (m) de la caméra à pied, `camVise` : hauteur visée 2 m devant lui (T1120 : corps entier, 52 % de la hauteur d'écran) ; `lookSens`, `lookSensV` : rad par pixel de pouce, de côté
 *  et de haut en bas ; `lookHaut`, `lookBas` : ce que le regard se lève et se baisse au plus (rad), depuis son inclinaison ordinaire (10,5° vers le bas). */
const DEFAULT_FOOT: FootConfig = { ...DEFAULT_WALKER, camDist: 2.6, camHeight: 1.92, camCote: 0.3, camVise: 1.07, lookSens: 0.007, lookSensV: 0.005, lookHaut: 0.82, lookBas: 0.34, autoTurn: 1.1 };
export const foot: FootConfig = { ...DEFAULT_FOOT };

// --- Cadrage (T160) : la seule place où se règlent les distances de la caméra ordinaire, lue par jeu/rendu.ts et par les tests ---
/** Recul, hauteur, décalage vers la droite et hauteur du point visé (m) de la caméra derrière le joueur ou sa voiture ; objets réutilisés d'une image à l'autre. */
export interface Cadre { recul: number; haut: number; cote: number; vise: number }
const PIED: Cadre = { recul: 0, haut: 0, cote: 0, vise: 0 }, AUTO: Cadre = { recul: 0, haut: 0, cote: 0, vise: 0 };
/** Vue large, centrée : celle d'avant T1120, gardée sur un engin, dans la neige, au cube et au passage. */
export const CAM_LARGE = { dist: 4.7, height: 2.35, vise: 1.5 };
/** T1260 : à l'arrêt, le héros plus grand et plus décalé (on voit à qui il fait face) ; au sprint, un peu de recul. Même inclinaison qu'en marche (10,5° vers le bas) : le regard au pouce
 *  a la même course partout. T1280 : 1,2 m à l'arrêt, le héros coupé au-dessus du genou, sa tête et un bonnet entiers. Quand elles servent : jeu/allure-vue.ts. */
export const CAM_PRES = { dist: 1.2, height: 1.62, cote: 0.6, vise: 1.029 }, CAM_SPRINT = { dist: 3, height: 2, cote: 0.3, vise: 1.076 };
/** Moto et scooter des neiges : petits, déjà cadrés de près ; ils gardent leur vue d'avant T160 (`vite` : recul de plus à fond). */
export const CAM_MOTO = { dist: 5.16, height: 2.44, vise: 1.1, vite: 0.96 };
/** Au ballon tenu : ce qui ramène la caméra à 7,2 m et 3,4 m plus la montée, quelle que soit la vue à pied (T25 : le ballon reste
 *  sous le chrono et la place se lit d'en haut). */
const CAM_BALLON = { dist: 7.2, height: 3.4 };
/** Recul (m) de la vue à l'épaule selon l'allure, avant ce qu'ajoutent la vue large ou le ballon. */
export const reculPied = (allure: number): number => foot.camDist + Math.abs(allure) * ((allure < 0 ? CAM_PRES : CAM_SPRINT).dist - foot.camDist);
/** À pied : `lift` hauteur suivie (m), `bal` part du ballon tenu (0 à 1), `trott` part de l'engin lancé (0 à 1), `recul` ce que cet engin ajoute au recul (m ; 1,3 : trottinette),
 *  `large` part de la vue large (0 : à l'épaule), `allure` −1 à l'arrêt, 0 en marche, 1 au sprint (T1260). */
export function cadrePied(lift: number, bal: number, trott: number, recul = 1.3, large = trott, allure = 0): Cadre {
  const v = allure < 0 ? CAM_PRES : CAM_SPRINT, a = Math.abs(allure), d0 = reculPied(allure), h0 = foot.camHeight + a * (v.height - foot.camHeight), v0 = foot.camVise + a * (v.vise - foot.camVise);
  const dist = d0 + large * (CAM_LARGE.dist - d0), haut = h0 + large * (CAM_LARGE.height - h0);
  PIED.recul = dist + lift * 0.5 + bal * (CAM_BALLON.dist - dist) + trott * recul;
  PIED.haut = haut + lift * 1.05 + bal * (CAM_BALLON.height - haut) + trott * 0.3;
  PIED.cote = (foot.camCote + a * (v.cote - foot.camCote)) * (1 - large) * (1 - bal);
  PIED.vise = v0 + Math.max(large, bal) * (CAM_LARGE.vise - v0);
  return PIED;
}
/** La part de vitesse que suit le recul de la caméra : un choc ou une retombée arrête la voiture d'un coup, la caméra se rapproche sans
 *  à-coup (B1125). En route rien ne change : accélérer ou freiner à fond reste
 *  sous RYTHME (1/s), sauf au dernier pas d'un arrêt, 0,017 d'écart. */
const RYTHME = 1;
export const suivreVite = (suivie: number, vite: number, dt: number): number => suivie + Math.max(-RYTHME * dt, Math.min(RYTHME * dt, vite - suivie));
/** Au volant : `vite` part de la vitesse maximale (0 à 1). */
export function cadreAuto(vite: number, moto: boolean): Cadre {
  AUTO.recul = moto ? CAM_MOTO.dist + vite * CAM_MOTO.vite : cam.dist + vite * 1.6; AUTO.haut = moto ? CAM_MOTO.height : cam.height; AUTO.vise = moto ? CAM_MOTO.vise : cam.vise;
  return AUTO;
}
