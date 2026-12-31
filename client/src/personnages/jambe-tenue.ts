// Une jambe dont la cheville reste où elle est quand le bassin bouge : partagé par le freinage (freinage.ts) et par qui s'adosse ou
// s'incline (caractere.ts). Le pied garde son assiette.
import * as THREE from 'three';
import { B } from './squelette';

/** Cuisse, mollet, pied, avant-pied : gauche puis droite. */
export const JAMBES = [[B.thigh_l, B.calf_l, B.foot_l, B.ball_l], [B.thigh_r, B.calf_r, B.foot_r, B.ball_r]] as const;
const q1 = new THREE.Quaternion(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), vN = new THREE.Vector3(), vT = new THREE.Vector3();

/** Amène la cheville en `cible` (repère du corps), la hanche P[G[0]] étant déjà à sa nouvelle place. */
export function chevilleVers(R: readonly THREE.Vector3[], P: THREE.Vector3[], Q: THREE.Quaternion[], G: readonly number[], cible: THREE.Vector3): void {
  const th = G[0], ca = G[1], ft = G[2], bl = G[3], H = P[th], K = P[ca];
  // le genou plie dans son plan du moment (comme pieds.ts), puis la jambe tourne depuis la hanche ; le pied garde son assiette
  const la = K.distanceTo(H), lb = P[ft].distanceTo(K), d = Math.max(Math.abs(la - lb) + 1e-3, Math.min((la + lb) * 0.999, cible.distanceTo(H)));
  vA.copy(H).sub(K); vB.copy(P[ft]).sub(K); vN.crossVectors(vA, vB);
  const qf = Q[ft], qx = qf.x, qy = qf.y, qz = qf.z, qw = qf.w;
  if (vN.lengthSq() > 1e-10) { q1.setFromAxisAngle(vN.normalize(), Math.acos(Math.max(-1, Math.min(1, (la * la + lb * lb - d * d) / (2 * la * lb)))) - vA.angleTo(vB)); Q[ca].premultiply(q1); }
  vA.copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca]).add(K).sub(H); q1.setFromUnitVectors(vA.normalize(), vT.copy(cible).sub(H).normalize());
  Q[th].premultiply(q1); Q[ca].premultiply(q1); qf.set(qx, qy, qz, qw);
  P[ca].copy(vA.copy(R[ca]).sub(R[th]).applyQuaternion(Q[th])).add(H); P[ft].copy(vA.copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca])).add(P[ca]); P[bl].copy(vA.copy(R[bl]).sub(R[ft]).applyQuaternion(Q[ft])).add(P[ft]);
}
