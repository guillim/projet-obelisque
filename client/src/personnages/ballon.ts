// Pendu au ballon cœur (T25 ; T59b, tiré de people.ts) : bras tendus au-dessus de la tête, les mains se rejoignent sur la ficelle.
import * as THREE from 'three';
import { B } from './squelette';
import { parProfil, ORDRE, type FabriqueCouche } from './couche';

export const ballon: FabriqueCouche = k => {
  const { n, rest, Q } = k;
  const hangA = new Float32Array(n);
  // Pendu au ballon (T25, calculé) : bras tendus au-dessus de la tête, les mains se rejoignent sur la ficelle (légèrement devant)
  const qUp = parProfil(rest, R => {
    const arc = (a: number, b: number, x: number, y: number, z: number) => new THREE.Quaternion().setFromUnitVectors(R[b].clone().sub(R[a]).normalize(), new THREE.Vector3(x, y, z).normalize());
    const sl = Math.sign(R[B.upperarm_l].z) || 1, sr = Math.sign(R[B.upperarm_r].z) || -1;
    return { uL: arc(B.upperarm_l, B.lowerarm_l, 0.06, 1, -sl * 0.26), fL: arc(B.lowerarm_l, B.hand_l, 0.08, 1, -sl * 0.08), uR: arc(B.upperarm_r, B.lowerarm_r, 0.06, 1, -sr * 0.26), fR: arc(B.lowerarm_r, B.hand_r, 0.08, 1, -sr * 0.12) };
  });
  return {
    etat: [hangA],
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) { const { i, q } = c; hangA[i] += ((q.hang ?? 0) - hangA[i]) * c.ease(5); c.pendu = hangA[i]; } },
      { ordre: ORDRE.BALLON, run(c) {
        const { i, pf } = c;
        if (hangA[i] > 0.01) {
          const z0 = qUp(pf), w = hangA[i];
          Q[B.upperarm_l].slerp(z0.uL, w); Q[B.lowerarm_l].slerp(z0.fL, w); Q[B.hand_l].slerp(z0.fL, w);
          Q[B.upperarm_r].slerp(z0.uR, w); Q[B.lowerarm_r].slerp(z0.fR, w); Q[B.hand_r].slerp(z0.fR, w);
        }
      } },
    ],
  };
};
