// Bras droit vers un point, par deux os (T125) : pour les poses calculées dont la main doit arriver quelque part sur chaque corps
// (bouchée et service de crepe.ts, téléphone de telephone.ts sur les profils au buste épais). Tout est dans le repère du modèle
// au repos : le résultat est une paire de rotations constantes par modèle, calculée une fois.
import * as THREE from 'three';
import { B } from './squelette';

/** Rotations (depuis le repos) du bras et de l'avant-bras droits qui amènent le poignet sur `cible` ; le coude se place sur le cercle
 *  des solutions, du côté de `coude`. Une cible hors de portée est ramenée sur la droite épaule-cible, bras presque tendu. */
export function brasDroit(R: THREE.Vector3[], cible: THREE.Vector3, coude: THREE.Vector3): { u: THREE.Quaternion; f: THREE.Quaternion } {
  const S = R[B.upperarm_r], E0 = R[B.lowerarm_r], H0 = R[B.hand_r], l1 = S.distanceTo(E0), l2 = E0.distanceTo(H0);
  const dir = cible.clone().sub(S), len = Math.min(l1 + l2 - 0.012, Math.max(Math.abs(l1 - l2) + 0.012, dir.length()));
  dir.normalize();
  const a = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const p = coude.clone().addScaledVector(dir, -coude.dot(dir)).normalize();
  const E = S.clone().addScaledVector(dir, a).addScaledVector(p, h), T = S.clone().addScaledVector(dir, len);
  return { u: new THREE.Quaternion().setFromUnitVectors(E0.clone().sub(S).normalize(), E.clone().sub(S).normalize()),
    f: new THREE.Quaternion().setFromUnitVectors(H0.clone().sub(E0).normalize(), T.sub(E).normalize()) };
}
