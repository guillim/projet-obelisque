// Nuit du passage secret (T64a) : la même place, de nuit. Première version, juste assez pour que l'aller-retour se voie : ciel
// et brume sombres, exposition baissée. Rien que des valeurs d'uniformes : aucun programme recompilé au changement de monde
// (T34). La vraie lumière de nuit (étoiles, lumières du festival, lasers) est T64b.
import * as THREE from 'three';

const NUIT = { expo: 0.2, ciel: new THREE.Color(0.16, 0.2, 0.42), brume: new THREE.Color(0x1b2440) };
let jour: { expo: number; ciel: THREE.Color; brume: THREE.Color } | null = null;
let voute: THREE.MeshBasicMaterial | null = null;
let base = 1;

/** Exposition du monde courant (jour ou nuit), avant les fondus du passage. */
export const expoBase = () => base;

/** Passe la place de jour (false) ou de nuit (true). */
export function basculerNuit(scene: THREE.Scene, renderer: THREE.WebGLRenderer, nuit: boolean): void {
  voute ??= ((scene.getObjectByName('ciel') as THREE.Mesh | undefined)?.material as THREE.MeshBasicMaterial | undefined) ?? null;
  const fog = scene.fog as THREE.Fog | null;
  jour ??= { expo: renderer.toneMappingExposure, ciel: voute ? voute.color.clone() : new THREE.Color(1, 1, 1), brume: fog ? fog.color.clone() : new THREE.Color() };
  const v = nuit ? NUIT : jour;
  base = nuit ? jour.expo * NUIT.expo : jour.expo;
  renderer.toneMappingExposure = base;
  voute?.color.copy(v.ciel); fog?.color.copy(v.brume);
}
