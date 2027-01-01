// Debout sur une trottinette (T326, calculé : le pack n'a pas de clip) : un pied devant l'autre sur le plateau, les deux mains aux
// poignées, buste un peu penché ; le tout se fond avec la pose debout au poids Pose.trott (montée et descente). La trottinette a son
// origine à la racine du corps (trottinettes.ts) et les deux se couchent ensemble dans les virages.
import * as THREE from 'three';
import { META } from '../humans-data';
import { B, eul, SUB, tourner } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';
import { deuxOs } from './deux-os';
import { avecGuidon, epaules } from '../guidon';

/** Cotes de la trottinette, partagées avec son maillage : dessus du plateau, poignées (avant, hauteur, demi-écart). */
export const PLATEAU_Y = 0.155, GUIDON = { x: 0.475, y: 1.12, z: 0.17 } as const;
/** Chevilles (avant, écart) : le pied gauche devant, le droit derrière, tourné vers l'extérieur ; lacet de chaque pied (rad). */
export const PIEDS_TROTT = [{ x: 0.1, z: 0.045, lacet: 0.15 }, { x: -0.21, z: 0.055, lacet: 0.6 }] as const;
/** Poignet par rapport à la poignée : un peu en arrière et au-dessus, la paume sur le tube. */
export const POIGNET = { x: -0.06, y: 0.02 } as const;

export const trottinette: FabriqueCouche = k => {
  const { Q, P } = k, NB = Q.length;
  const JAMBES = [[B.thigh_l, B.calf_l, B.foot_l, B.ball_l], [B.thigh_r, B.calf_r, B.foot_r, B.ball_r]];
  const BRAS = [[B.upperarm_l, B.lowerarm_l, B.hand_l], [B.upperarm_r, B.lowerarm_r, B.hand_r]];
  const parent = (R: THREE.Vector3[], b: number, p: number) => P[b].copy(t.copy(R[b]).sub(R[p]).applyQuaternion(Q[p])).add(P[p]);
  const t = new THREE.Vector3(), cible = new THREE.Vector3(), pole = new THREE.Vector3(), qa = new THREE.Quaternion(), avant = new THREE.Vector3();
  const pieds = [new THREE.Vector3(), new THREE.Vector3()];
  return { etat: [], etapes: [
    { ordre: ORDRE.ESCALADE + 0.5, run(c) {
      const w = c.q.trott ?? 0; if (w <= 0 || c.q.trottGenre) return;   // assis sur un autre engin : selle.ts
      const R = c.R;
      for (let j = 0; j < 2; j++) pieds[j].copy(P[JAMBES[j][2]]);
      // buste penché vers le guidon, tête droite
      const vire = epaules(0, c.q.trottBraq ?? 0) * w;
      eul(qa, 0, vire, -0.17 * w); tourner(Q, B.spine_01, qa);
      eul(qa, 0, -vire * 0.6, 0.13 * w); tourner(Q, B.neck_01, qa);
      // bassin au-dessus du plateau, genoux souples
      avant.copy(P[B.pelvis]);
      P[B.pelvis].x += (R[B.pelvis].x + 0.02 - P[B.pelvis].x) * w;
      P[B.pelvis].y += (R[B.pelvis].y + PLATEAU_Y - 0.07 - P[B.pelvis].y) * w;
      P[B.pelvis].z += (R[B.pelvis].z - P[B.pelvis].z) * w;
      // toute la chaîne suit (parent avant enfant, comme à l'appui)
      for (let b = 1; b < NB; b++) parent(R, b, META.parent[b]);
      for (let j = 0; j < 2; j++) {
        const [th, ca, ft, bl] = JAMBES[j], sg = Math.sign(R[ft].z) || (j ? 1 : -1), f = PIEDS_TROTT[j];
        cible.set(f.x, R[ft].y + PLATEAU_Y, sg * f.z);
        // le pied vient sur le plateau par-dessus son bord
        cible.lerpVectors(pieds[j], cible, w); cible.y += 0.12 * Math.sin(Math.PI * w);
        pole.set(1, 0.05, sg * (0.1 + 0.25 * j));
        deuxOs(P, Q, R, th, ca, ft, cible, pole, false);
        eul(qa, 0, -sg * f.lacet, 0); Q[ft].slerp(qa, w); Q[bl].slerp(Q[ft], w); parent(R, bl, ft);
      }
      for (let a = 0; a < 2; a++) {
        const [ua, la, ha] = BRAS[a], sg = Math.sign(R[ha].z) || (a ? 1 : -1);
        cible.set(GUIDON.x + POIGNET.x, GUIDON.y + POIGNET.y, sg * GUIDON.z); avecGuidon(cible, 0, c.q.trottBraq ?? 0, 0);
        cible.lerpVectors(P[ha], cible, w);
        pole.set(-0.3, -1, sg * 0.7);
        deuxOs(P, Q, R, ua, la, ha, cible, pole, true);
        // les doigts suivent la main
        for (const d of SUB[ha]) if (d !== ha) { Q[d].copy(Q[ha]); parent(R, d, META.parent[d]); }
      }
      c.lean += ((c.q.trottRoulis ?? 0) - c.lean) * w; c.pitch += (-(c.q.trottTangage ?? 0) - c.pitch) * w;
    } },
  ] };
};
