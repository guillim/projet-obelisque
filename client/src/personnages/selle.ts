// Assis ou en appui sur un engin du parc (shared/montures.ts ; calculé, le pack n'a pas de clip) : bassin sur la selle, buste
// penché, mains au guidon ou au volant, pieds sur les pédales qui tournent ou sur les repose-pieds. Même poids et même roulis que
// la trottinette (Pose.trott). L'engin a son origine à la racine du corps ; ses cotes, partagées avec son maillage, sont ici.
import * as THREE from 'three';
import { META } from '../humans-data';
import { B, eul, SUB, tourner } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';
import { deuxOs } from './deux-os';

/** Avant x, hauteur y, z à droite (m). bassin : os du bassin ; buste : penché (rad) ; mains : poignées, demi-écart z ; pieds : milieu du
 *  pédalier (rayon > 0) ou repose-pieds, demi-écart z ; cote : décalage du conducteur ; genou, coude : ouverture vers l'extérieur. */
export interface Selle { bassin: [number, number]; buste: number; mains: [number, number, number]; pieds: [number, number, number]; rayon: number; cote: number; genou: number; coude: number }
export const SELLES: readonly (Selle | null)[] = [null,
  { bassin: [-0.2, 1.0], buste: 0.52, mains: [0.37, 1.07, 0.27], pieds: [0.02, 0.3, 0.11], rayon: 0.16, cote: 0, genou: 0.05, coude: 0.5 },
  { bassin: [-0.42, 0.78], buste: 0.08, mains: [0.1, 1.12, 0.17], pieds: [0.24, 0.32, 0.1], rayon: 0.12, cote: -0.33, genou: 0.08, coude: 0.5 },
  { bassin: [-0.2, 1.06], buste: 0.5, mains: [0.36, 1.17, 0.37], pieds: [-0.02, 0.42, 0.2], rayon: 0, cote: 0, genou: 0.25, coude: 1.6 },
  { bassin: [-0.24, 0.98], buste: 0.46, mains: [0.31, 1.12, 0.35], pieds: [0.14, 0.4, 0.31], rayon: 0, cote: 0, genou: 0.35, coude: 1.2 },
  { bassin: [-0.32, 0.92], buste: 0.06, mains: [0.31, 1.05, 0.3], pieds: [0.24, 0.35, 0.11], rayon: 0, cote: 0, genou: 0.12, coude: 0.7 },
  { bassin: [-0.3, 0.97], buste: 0.42, mains: [0.4, 1.06, 0.31], pieds: [-0.02, 0.36, 0.2], rayon: 0, cote: 0, genou: 0.2, coude: 1.1 },
];

export const selle: FabriqueCouche = k => {
  const { Q, P } = k, NB = Q.length;
  const JAMBES = [[B.thigh_l, B.calf_l, B.foot_l, B.ball_l], [B.thigh_r, B.calf_r, B.foot_r, B.ball_r]];
  const BRAS = [[B.upperarm_l, B.lowerarm_l, B.hand_l], [B.upperarm_r, B.lowerarm_r, B.hand_r]];
  const t = new THREE.Vector3(), cible = new THREE.Vector3(), pole = new THREE.Vector3(), qa = new THREE.Quaternion();
  const parent = (R: THREE.Vector3[], b: number, p: number) => P[b].copy(t.copy(R[b]).sub(R[p]).applyQuaternion(Q[p])).add(P[p]);
  const pieds = [new THREE.Vector3(), new THREE.Vector3()];
  return { etat: [], etapes: [
    { ordre: ORDRE.ESCALADE + 0.5, run(c) {
      const w = c.q.trott ?? 0, s = SELLES[c.q.trottGenre ?? 0]; if (w <= 0 || !s) return;
      const R = c.R, ph = c.q.trottPhase ?? 0;
      for (let j = 0; j < 2; j++) pieds[j].copy(P[JAMBES[j][2]]);
      eul(qa, 0, 0, -s.buste * w); tourner(Q, B.spine_01, qa);
      eul(qa, 0, 0, s.buste * 0.8 * w); tourner(Q, B.neck_01, qa);
      const p = P[B.pelvis]; p.x += (s.bassin[0] - p.x) * w; p.y += (s.bassin[1] - p.y) * w; p.z += (s.cote - p.z) * w;
      for (let b = 1; b < NB; b++) parent(R, b, META.parent[b]);
      for (let j = 0; j < 2; j++) {
        const [th, ca, ft, bl] = JAMBES[j], sg = Math.sign(R[ft].z) || (j ? 1 : -1), a = ph + j * Math.PI;
        // la cheville est au-dessus de la pédale, un peu en arrière de la plante
        cible.set(s.pieds[0] - 0.1 + s.rayon * Math.sin(a), s.pieds[1] + R[ft].y + s.rayon * Math.cos(a), s.cote + sg * s.pieds[2]);
        cible.lerpVectors(pieds[j], cible, w); cible.y += 0.18 * Math.sin(Math.PI * w);
        pole.set(1, 0.35, sg * s.genou);
        deuxOs(P, Q, R, th, ca, ft, cible, pole, false); Q[bl].slerp(Q[ft], w); parent(R, bl, ft);
      }
      for (let j = 0; j < 2; j++) {
        const [ua, la, ha] = BRAS[j], sg = Math.sign(R[ha].z) || (j ? 1 : -1);
        cible.set(s.mains[0] - 0.07, s.mains[1] + 0.02, s.cote + sg * s.mains[2]);
        cible.lerpVectors(P[ha], cible, w);
        pole.set(-0.3, -0.6, sg * s.coude);
        deuxOs(P, Q, R, ua, la, ha, cible, pole, true);
        for (const d of SUB[ha]) if (d !== ha) { Q[d].copy(Q[ha]); parent(R, d, META.parent[d]); }
      }
      c.lean += ((c.q.trottRoulis ?? 0) - c.lean) * w; c.pitch *= 1 - w;
    } },
  ] };
};
