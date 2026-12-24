// Hauteur de la tôle dessinée d'une voiture (capot, toit, vitres) au point (u, v) de son repère, au rayon sur les maillages de buildModel.
import * as THREE from 'three';
import { buildModel } from '../src/cars';

const pris: THREE.Mesh[][] = [], rayon = new THREE.Raycaster(), bas = new THREE.Vector3(0, -1, 0);
export function hauteurTole(modele: number, u: number, v: number): number {
  const ms = pris[modele] ??= (() => { const g = buildModel(modele); return [g.paint, g.glass].map(q => { const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.updateMatrixWorld(); return m; }); })();
  // l'axe même tombe sur une arête du maillage
  rayon.set(new THREE.Vector3(u, 5, Math.abs(v) < 0.005 ? 0.005 : v), bas);
  return rayon.intersectObjects(ms)[0]?.point.y ?? NaN;
}
