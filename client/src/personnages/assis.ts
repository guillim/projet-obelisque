// Pose assise des personnages complets (T280, B577) : cuisses devant, tibias d'aplomb, mains sur les cuisses, comme le corps de foule
// (foule-assis.ts). Poids donné à chaque image (Pose.assise), donc rien à garder ; l'appui (APPUI) pose les pieds et le bassin suit.
import * as THREE from 'three';
import { B } from './squelette';
import { ORDRE, parProfil, type FabriqueCouche } from './couche';

export const assis: FabriqueCouche = k => {
  const { rest, Q } = k;
  // cuisse, tibia, pied, bout ; bras, avant-bras, main (droite puis gauche)
  const J = [[B.thigh_r, B.calf_r, B.foot_r, B.ball_r], [B.thigh_l, B.calf_l, B.foot_l, B.ball_l]], A = [[B.upperarm_r, B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l, B.hand_l]];
  const repos = parProfil(rest, R => ({ j: J.map(([a, b, c]) => [R[b].clone().sub(R[a]).normalize(), R[c].clone().sub(R[b]).normalize()]), a: A.map(([a, b, c]) => [R[b].clone().sub(R[a]).normalize(), R[c].clone().sub(R[b]).normalize()]) }));
  const qa = new THREE.Quaternion(), v = new THREE.Vector3(), plat = new THREE.Quaternion();
  const vers = (os: number, de: THREE.Vector3, x: number, y: number, z: number, w: number) => { qa.setFromUnitVectors(de, v.set(x, y, z).normalize()); Q[os].slerp(qa, w); };
  return { etat: [], etapes: [
    { ordre: ORDRE.TENUE + 1, run(c) {
      const w = c.q.assise ?? 0; if (w <= 0) return;
      const R = repos(c.pf);
      c.move *= 1 - w;
      for (let s = 0; s < 2; s++) {
        const sg = s ? -1 : 1;
        vers(J[s][0], R.j[s][0], 1, -0.05, 0.1 * sg, w); vers(J[s][1], R.j[s][1], 0.03, -1, 0, w);
        Q[J[s][2]].slerp(plat, w); Q[J[s][3]].slerp(plat, w);
        vers(A[s][0], R.a[s][0], 0.22, -0.97, 0.12 * sg, w); vers(A[s][1], R.a[s][1], 0.93, -0.36, -0.1 * sg, w);
        vers(A[s][2], R.a[s][1], 0.93, -0.36, -0.1 * sg, w);
        // T341 : les bras descendent le long du corps et poussent sur l'assise qu'on quitte
        const m = w * (c.q.appui ?? 0);
        if (m > 0) { vers(A[s][0], R.a[s][0], -0.4, -0.9, 0.2 * sg, m); vers(A[s][1], R.a[s][1], 0.02, -1, 0, m); vers(A[s][2], R.a[s][1], 0.3, -0.95, 0, m); }
      }
    } },
  ] };
};
