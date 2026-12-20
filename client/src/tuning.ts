// Réglages de conduite, de caméra et de marche : valeurs par défaut seulement (T54 : plus de panneau ni de stockage).
import { DEFAULT_CAR, type CarConfig } from '@shared/car';
import { DEFAULT_WALKER, type WalkerConfig } from '@shared/walker';

export interface CamConfig { dist: number; height: number; lookAhead: number; stiffness: number; fov: number; fovBoost: number }
export const DEFAULT_CAM: CamConfig = { dist: 8.6, height: 3.7, lookAhead: 5, stiffness: 4.5, fov: 60, fovBoost: 14 };
export const car: CarConfig = { ...DEFAULT_CAR };
export const cam: CamConfig = { ...DEFAULT_CAM };
export interface FootConfig extends WalkerConfig { camDist: number; camHeight: number; lookSens: number; autoTurn: number }
const DEFAULT_FOOT: FootConfig = { ...DEFAULT_WALKER, camDist: 6, camHeight: 2.9, lookSens: 0.007, autoTurn: 1.1 };
export const foot: FootConfig = { ...DEFAULT_FOOT };
