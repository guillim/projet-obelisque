// `LUM`, seul dans son fichier (T743) : le moteur des lieux la lit sans entraîner les matières des gens, ni par elles le décor.
import * as THREE from 'three';

// Lumière de la scène suivie par les matériaux qui la calculent eux-mêmes (foules, liseré des modèles du paquet) : valeurs
// partagées, relues à chaque image (le passage secret change les lumières sans recompiler). env : lumière d'ambiance du ciel
// rapportée à celle du jour de T36 (0,6 : `ENV_AMB` et les gains de la foule y ont été réglés ; T91 l'a baissée à 0,5, la foule suit).
export const LUM = { uSky: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uEnv: { value: 1 }, uCielBord: { value: new THREE.Vector4(0.5, 0.6, 0.8, 0.5) },
  /** T1090 (`gens-dores.ts`) : 1 de jour, 0 la nuit et à Noël. */
  uJour: { value: 0 } };
