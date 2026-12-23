// Réglages de conduite, de caméra et de marche : valeurs par défaut seulement (T54 : plus de panneau ni de stockage).
import { F1_SLOT, MOTO_SLOT } from '@shared/proto';
import { SCOOTER } from '@shared/glisse';
import { DEFAULT_CAR, F1_CAR, MOTO_CAR, type CarConfig } from '@shared/car';
import { DEFAULT_WALKER, type WalkerConfig } from '@shared/walker';

export interface CamConfig { dist: number; height: number; lookAhead: number; stiffness: number; fov: number; fovBoost: number }
export const DEFAULT_CAM: CamConfig = { dist: 8.6, height: 3.7, lookAhead: 5, stiffness: 4.5, fov: 60, fovBoost: 14 };
export const car: CarConfig = { ...DEFAULT_CAR };
/** Réglages de conduite de la voiture partagée i (la monoplace et la moto ont les leurs). */
export const carOf = (i: number): CarConfig => (i === F1_SLOT ? F1_CAR : i === MOTO_SLOT ? (hiver ? SCOOTER : MOTO_CAR) : car);
let hiver = false;
/** Monde de Noël : la moto devient un scooter des neiges. */
export const setHiver = (on: boolean) => { hiver = on; };
export const cam: CamConfig = { ...DEFAULT_CAM };
export interface FootConfig extends WalkerConfig { camDist: number; camHeight: number; lookSens: number; autoTurn: number }
const DEFAULT_FOOT: FootConfig = { ...DEFAULT_WALKER, camDist: 6, camHeight: 2.9, lookSens: 0.007, autoTurn: 1.1 };
export const foot: FootConfig = { ...DEFAULT_FOOT };
