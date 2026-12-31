// Mains dans le dos (T1252) : quelqu'un de menotté, debout, couché ou qui se relève. Les bras seuls, par deux os ; les doigts
// suivent la main. La couche ne lit que Pose.menottes (poids, 0 à 1) : n'importe quel corps peut le recevoir.
import * as THREE from 'three';
import { B, SUB } from './squelette';
import { META } from '../humans-data';
import { ORDRE, type FabriqueCouche } from './couche';
import { deuxOs } from './deux-os';

const BRAS = [[B.upperarm_r, B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l, B.hand_l]] as const;

export const menottes: FabriqueCouche = k => {
  const { Q, P } = k, cible = new THREE.Vector3(), coude = new THREE.Vector3(), d = new THREE.Vector3(), avant = new THREE.Quaternion(), delta = new THREE.Quaternion();
  return {
    etat: [],
    etapes: [{ ordre: ORDRE.MENOTTES, run(cx) {
      const w = cx.q.menottes ?? 0; if (w <= 0) return;
      const R = cx.R, H = B.spine_01;
      for (let j = 0; j < 2; j++) {
        const [a, b, e] = BRAS[j], cote = Math.sign(R[a].z) || (j ? -1 : 1);
        // les deux poignets se rejoignent au creux des reins
        cible.set(R[H].x - 0.17, R[H].y - 0.02, cote * 0.035).sub(R[H]).applyQuaternion(Q[H]).add(P[H]);
        cible.lerpVectors(P[e], cible, w);
        coude.set(-0.5, -0.2, cote).applyQuaternion(Q[H]);
        avant.copy(Q[e]);
        deuxOs(P, Q, R, a, b, e, cible, coude, true);
        delta.copy(Q[e]).multiply(avant.invert());
        const doigts = SUB[e];
        for (let n = 0; n < doigts.length; n++) {
          const o = doigts[n]; if (o === e) continue;
          const pere = META.parent[o]; Q[o].premultiply(delta); P[o].copy(d.copy(R[o]).sub(R[pere]).applyQuaternion(Q[pere])).add(P[pere]);
        }
      }
    } }],
  };
};
