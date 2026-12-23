// Câlin et bercement (T5, T22 ; T59b, tiré de people.ts) : les deux se penchent l'un vers l'autre, bras autour du dos de l'autre posés
// par cinématique inverse ; bercé (après le câlin), la personne somnole (boucle « torpeur »).
import * as THREE from 'three';
import { B, CLIPS, SUB, AX, AZ, eul, sstep } from './squelette';
import { parProfil, ORDRE, type FabriqueCouche } from './couche';

const LULL = CLIPS.torpeur;

export const calin: FabriqueCouche = k => {
  const { n, rest, Q, mix } = k;
  const hugA = new Float32Array(n), lullA = new Float32Array(n), hugR = new Uint8Array(n).fill(2), hugW = new Float32Array(n);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
  // Câlin (T5) : bras posés par cinématique inverse à deux os dans le repère du buste (épaule → poignet visé, coude vers l'extérieur).
  // Par os : axe et creux du coude au repos (devant), paume (vers le corps) ; iF ramène ce repère de repos à l'identité.
  const hugK = parProfil(rest, R => {
    const arm = (u: number, l: number, h: number) => { const a0 = R[l].clone().sub(R[u]), f0 = R[h].clone().sub(R[l]), Lu = a0.length(), Lf = f0.length(), sz = Math.sign(R[u].z) || 1; a0.normalize(); f0.normalize();
      const n0 = new THREE.Vector3(1, 0, 0).addScaledVector(a0, -a0.x).normalize();
      return { Lu, Lf, sz, f0, p0: new THREE.Vector3(0, 0, -sz), iF: new THREE.Matrix4().makeBasis(a0, n0, a0.clone().cross(n0)).transpose() }; };
    return { l: arm(B.upperarm_l, B.lowerarm_l, B.hand_l), r: arm(B.upperarm_r, B.lowerarm_r, B.hand_r) };
  });
  // Poignet visé par rapport à l'épaule (devant, haut, vers l'axe du corps, m, pour un bras de HUG_REACH m, à l'échelle du bras) et direction du coude (haut, dehors) : celui qui câline passe
  // les bras par-dessus les épaules de l'autre, l'autre sous les siens, autour du dos ; mêmes valeurs pour tous les profils. Poids du geste : hugA adouci
  // (smoothstep) et limité à HUG_RATE par seconde, pour qu'aucun coude ni poignet ne saute à l'entrée ou à la sortie (revue T5).
  const HUG_UP = [B.spine_01, B.spine_02, B.spine_03, B.neck_01, B.head, B.clavicle_l, B.clavicle_r], HUG_HI = [0.37, -0.03, 0.11, 0.35], HUG_LO = [0.33, -0.23, 0.1, -0.6], HUG_REACH = 0.53, HUG_RATE = 3, HUG_LEAN = 0.13, HUG_HEAD = [0.26, 0.4], HUG_SIDE = 0.07;
  const hI = new THREE.Quaternion(), hT = new THREE.Vector3(), hE = new THREE.Vector3(), hP = new THREE.Vector3(), hU = new THREE.Vector3(), hF = new THREE.Vector3(), hN = new THREE.Vector3(), hM = new THREE.Matrix4(), hQ = new THREE.Quaternion(), hS = new THREE.Quaternion();
  return {
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) {
        const { i, q, dt } = c;
        hugA[i] += ((q.hug ? 1 : 0) - hugA[i]) * c.ease(9); hugW[i] += Math.max(-HUG_RATE * dt, Math.min(HUG_RATE * dt, sstep(0, 1, hugA[i]) - hugW[i])); lullA[i] += ((q.lull ? 1 : 0) - lullA[i]) * c.ease(4);
        c.calin = hugA[i]; c.berceA = lullA[i]; c.berce = 0.3 * lullA[i] * (1 - hugA[i]);
      } },
      { ordre: ORDRE.BASE_BERCE, run(c) { mix.add(LULL, (c.t + c.i) / LULL.dur * LULL.n, (1 - c.sol) * c.berce); } },
      { ordre: ORDRE.CALIN, run(c) {
        const { i, q, pf, R, C } = c;
        // Câlin (T5) : les deux se penchent l'un vers l'autre, la tête passée chacun de son côté gauche ; bras autour du dos de l'autre (cinématique inverse)
        if (hugW[i] > 0.005) {
          if (hugR[i] === 2) hugR[i] = q.hugLo ? 1 : 0;   // rôle (bras hauts ou bas) gardé du début du geste jusqu'à ce que les bras soient retombés
          const H = hugK(pf), w = hugW[i], tg = hugR[i] ? HUG_LO : HUG_HI, hl = H.l.sz, sw = Math.min(1, w * 4);
          for (const k of HUG_UP) Q[k].slerp(C[k], 0.85 * w);   // buste redressé face à l'autre (ni torsion ni voûte du clip d'attente)
          qb.setFromAxisAngle(AZ, -HUG_LEAN * w); qc.setFromAxisAngle(AX, hl * HUG_SIDE * w); qb.multiply(qc); for (const k of SUB[B.spine_02]) Q[k].premultiply(qb); qa.copy(qb);   // repère du buste : celui du corps, penché
          eul(qb, hl * HUG_HEAD[0] * w, -hl * HUG_HEAD[1] * w, 0); for (const k of SUB[B.neck_01]) Q[k].premultiply(qb);
          for (const A of [H.l, H.r]) {
            const L = A === H.l, up = L ? B.upperarm_l : B.upperarm_r, lo = L ? B.lowerarm_l : B.lowerarm_r, ha = L ? B.hand_l : B.hand_r;
            // Le poignet va en ligne droite de sa place dans le clip à sa place dans le câlin (et le coude de sa direction du clip à la sienne) :
            // au début et à la fin du geste, aucun os ne prend le long chemin d'une rotation (revue T5)
            hE.copy(R[lo]).sub(R[up]).applyQuaternion(Q[up]); hT.copy(R[ha]).sub(R[lo]).applyQuaternion(Q[lo]).add(hE); hI.copy(qa).invert(); hE.applyQuaternion(hI).normalize(); hT.applyQuaternion(hI);
            hP.set(tg[0], tg[1], -A.sz * tg[2]).multiplyScalar((A.Lu + A.Lf) / HUG_REACH); hT.lerp(hP, w); const d = Math.max(Math.abs(A.Lu - A.Lf) + 0.01, Math.min((A.Lu + A.Lf) * 0.995, hT.length())); hT.normalize();
            hN.set(0, tg[3], A.sz).normalize().multiplyScalar(w).addScaledVector(hE, 1 - w); hP.copy(hN).addScaledVector(hT, -hN.dot(hT));
            if (hP.lengthSq() < 1e-8) hP.set(0, tg[3], A.sz).addScaledVector(hT, -(tg[3] * hT.y + A.sz * hT.z)); hP.normalize();
            const ca = (A.Lu * A.Lu - A.Lf * A.Lf + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, A.Lu * A.Lu - ca * ca));
            hE.copy(hT).multiplyScalar(ca).addScaledVector(hP, hh); hU.copy(hE).divideScalar(A.Lu); hF.copy(hT).multiplyScalar(d).sub(hE).divideScalar(A.Lf);
            hN.copy(hF).addScaledVector(hU, -hF.dot(hU)).normalize(); hE.crossVectors(hU, hN);
            hQ.setFromRotationMatrix(hM.makeBasis(hU, hN, hE).multiply(A.iF));                                   // bras : axe et creux du coude
            hP.copy(A.f0).applyQuaternion(hQ); hS.setFromUnitVectors(hP, hF).multiply(hQ);                         // avant-bras : charnière du coude
            hP.copy(A.p0).applyQuaternion(hS); hE.set(-1, 0, 0).addScaledVector(hF, hF.x).normalize();              // paume tournée vers le dos de l'autre (vers soi)
            const tw = Math.atan2(hT.crossVectors(hP, hE).dot(hF), hP.dot(hE));
            Q[up].slerp(qb.copy(qa).multiply(hQ), sw);                                                         // positions : celles du calcul ; seule la torsion des os se fond
            Q[lo].slerp(qb.copy(qa).multiply(qc.setFromAxisAngle(hF, tw * 0.5 * w)).multiply(hS), sw);
            Q[ha].slerp(qb.copy(qa).multiply(qc.setFromAxisAngle(hF, tw * w)).multiply(hS), sw);
          }
        } else hugR[i] = 2;
      } },
    ],
  };
};
