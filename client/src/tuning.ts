// Réglages de conduite, de caméra et de marche : valeurs par défaut seulement (T54 : plus de panneau ni de stockage).
import { F1_SLOT, MOTO_SLOT } from '@shared/proto';
import { SCOOTER } from '@shared/glisse';
import { DEFAULT_CAR, F1_CAR, MOTO_CAR, type CarConfig } from '@shared/car';
import { DEFAULT_WALKER, type WalkerConfig } from '@shared/walker';

export interface CamConfig { dist: number; height: number; lookAhead: number; stiffness: number; fov: number; fovBoost: number }
export const DEFAULT_CAM: CamConfig = { dist: 7.2, height: 2.95, lookAhead: 5, stiffness: 4.5, fov: 60, fovBoost: 14 };
export const car: CarConfig = { ...DEFAULT_CAR };
/** Réglages de conduite de la voiture partagée i (la monoplace et la moto ont les leurs). */
export const carOf = (i: number): CarConfig => (i === F1_SLOT ? f1 : i === MOTO_SLOT ? (hiver ? SCOOTER : MOTO_CAR) : car);
let hiver = false, f1: CarConfig = F1_CAR;
/** Grand Prix : la monoplace volet ouvert ou fermé (shared/drs.ts). */
export const reglerF1 = (c: CarConfig): void => { f1 = c; };
/** Monde de Noël : la moto devient un scooter des neiges. */
export const setHiver = (on: boolean) => { hiver = on; };
export const cam: CamConfig = { ...DEFAULT_CAM };
export interface FootConfig extends WalkerConfig { camDist: number; camHeight: number; lookSens: number; autoTurn: number }
const DEFAULT_FOOT: FootConfig = { ...DEFAULT_WALKER, camDist: 4.7, camHeight: 2.35, lookSens: 0.007, autoTurn: 1.1 };
export const foot: FootConfig = { ...DEFAULT_FOOT };

// --- Cadrage (T160) : la seule place où se règlent les distances de la caméra ordinaire, lue par jeu/rendu.ts et par les tests ---
/** Recul et hauteur (m) de la caméra derrière le joueur ou sa voiture ; objets réutilisés d'une image à l'autre. */
export interface Cadre { recul: number; haut: number }
const PIED: Cadre = { recul: 0, haut: 0 }, AUTO: Cadre = { recul: 0, haut: 0 };
/** Moto et scooter des neiges : petits, déjà cadrés de près ; ils gardent leur vue d'avant T160 (`vite` : recul de plus à fond). */
export const CAM_MOTO = { dist: 5.16, height: 2.44, vite: 0.96 };
/** Au ballon tenu : ce qui ramène la caméra à 7,2 m et 3,4 m plus la montée, quelle que soit la vue à pied (T25 : le ballon reste
 *  sous le chrono et la place se lit d'en haut). */
const CAM_BALLON = { dist: 7.2, height: 3.4 };
/** À pied : `lift` hauteur suivie (m), `bal` part du ballon tenu (0 à 1), `trott` part de l'engin lancé (0 à 1), `recul` ce que cet engin ajoute au recul (m ; 1,3 : trottinette). */
export function cadrePied(lift: number, bal: number, trott: number, recul = 1.3): Cadre {
  PIED.recul = foot.camDist + lift * 0.5 + bal * (CAM_BALLON.dist - foot.camDist) + trott * recul;
  PIED.haut = foot.camHeight + lift * 1.05 + bal * (CAM_BALLON.height - foot.camHeight) + trott * 0.3;
  return PIED;
}
/** La part de vitesse que suit le recul de la caméra : un choc ou une retombée arrête la voiture d'un coup, la caméra se rapproche sans
 *  à-coup (B1125). En route rien ne change : accélérer ou freiner à fond reste
 *  sous RYTHME (1/s), sauf au dernier pas d'un arrêt, 0,017 d'écart. */
const RYTHME = 1;
export const suivreVite = (suivie: number, vite: number, dt: number): number => suivie + Math.max(-RYTHME * dt, Math.min(RYTHME * dt, vite - suivie));
/** Au volant : `vite` part de la vitesse maximale (0 à 1). */
export function cadreAuto(vite: number, moto: boolean): Cadre {
  AUTO.recul = moto ? CAM_MOTO.dist + vite * CAM_MOTO.vite : cam.dist + vite * 1.6; AUTO.haut = moto ? CAM_MOTO.height : cam.height;
  return AUTO;
}
