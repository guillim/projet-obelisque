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

const vD = new THREE.Vector3(), vN = new THREE.Vector3(), vM = new THREE.Vector3(), vE = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
/** Membre à deux os (a, b, bout e) de la pose en cours vers une cible : le milieu (genou, coude) du côté de `pole` ; `suit` : le bout
 *  tourne avec le membre (main), sinon il garde son assiette (pied). Q : rotations depuis le repos, P : positions (modifiées). */
export function deuxOs(P: THREE.Vector3[], Q: THREE.Quaternion[], R: THREE.Vector3[], a: number, b: number, e: number, cible: THREE.Vector3, pole: THREE.Vector3, suit: boolean): void {
  const A = P[a], la = R[b].distanceTo(R[a]), lb = R[e].distanceTo(R[b]);
  vD.copy(cible).sub(A); const d0 = vD.length() || 1e-6, d = Math.max(Math.abs(la - lb) + 1e-3, Math.min((la + lb) * 0.999, d0)); vD.multiplyScalar(1 / d0);
  const ca = (la * la + d * d - lb * lb) / (2 * la * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
  vN.copy(pole).addScaledVector(vD, -pole.dot(vD)); if (vN.lengthSq() < 1e-8) vN.set(0, 0, 1); vN.normalize();
  vM.copy(A).addScaledVector(vD, la * ca).addScaledVector(vN, la * sa); vE.copy(A).addScaledVector(vD, d);
  v1.copy(R[b]).sub(R[a]).applyQuaternion(Q[a]).normalize(); qa.setFromUnitVectors(v1, v2.copy(vM).sub(A).normalize()); Q[a].premultiply(qa); Q[b].premultiply(qa);
  v1.copy(R[e]).sub(R[b]).applyQuaternion(Q[b]).normalize(); qb.setFromUnitVectors(v1, v2.copy(vE).sub(vM).normalize()); Q[b].premultiply(qb);
  if (suit) Q[e].premultiply(qa).premultiply(qb);
  P[b].copy(vM); P[e].copy(vE);
}
