// T1253 : le skieur de la Butte (calculé, le pack n'a pas de clip) : genoux qui plient, skis parallèles, mains devant avec les bâtons, carre en
// virage, quatre figures en l'air et la roulade puis le relevé de la chute. Les pieds visent un point sous la hanche (deux os, genou devant).
// Repère du corps : avant (x), haut (y), droite (z). Ne joue que sur qui porte `q.ski` (le joueur de ce téléphone).
import * as THREE from 'three';
import { B, eul, SUB, sstep } from './squelette';
import { ORDRE, parProfil, type FabriqueCouche } from './couche';

/** Figures, dans l'ordre de shared/bosses.ts : écart, croix, demi-tour des skis, saut périlleux arrière. */
const ECART = 1, CROIX = 2, DEMI_TOUR = 3, PERILLEUX = 4;
/** La chute : roulade (s) puis relevé ; hauteur du bassin (m) au plus bas. */
const ROULADE = 1.2, RELEVE = 0.8, BAS = 0.44;

export const skieur: FabriqueCouche = k => {
  const { n, rest, Q, P } = k, poids = new Float32Array(n), plie = new Float32Array(n), carre = new Float32Array(n), fig = new Uint8Array(n), faite = new Float32Array(n), chute = new Float32Array(n).fill(-1), allure = { move: 0 };
  const J = [[B.thigh_r, B.calf_r, B.foot_r, B.ball_r], [B.thigh_l, B.calf_l, B.foot_l, B.ball_l]], A = [[B.upperarm_r, B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l, B.hand_l]];
  const repos = parProfil(rest, R => ({
    j: J.map(([a, b, c]) => [R[b].clone().sub(R[a]).normalize(), R[c].clone().sub(R[b]).normalize()]), l: [R[J[0][0]].distanceTo(R[J[0][1]]), R[J[0][1]].distanceTo(R[J[0][2]])], h: J.map(([a]) => R[a].clone().sub(R[B.pelvis])),
    a: A.map(([a, b, c]) => [R[b].clone().sub(R[a]).normalize(), R[c].clone().sub(R[b]).normalize()]),
  }));
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), g = new THREE.Vector3(), p = new THREE.Vector3(), cible = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  const jambe = (R: ReturnType<typeof repos>, s: number, w: number, lacet: number) => {
    const [l1, l2] = R.l, L = l1 + l2, d = Math.max(0.25, Math.min(cible.length(), 0.995)) * L, u = c1.copy(cible).normalize(), sg = s ? -1 : 1;
    const co = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), si = Math.sqrt(1 - co * co); p.set(1, 0.12, 0.06 * sg); p.addScaledVector(u, -p.dot(u)).normalize();
    g.copy(u).multiplyScalar(co).addScaledVector(p, si); qa.setFromUnitVectors(R.j[s][0], g); Q[J[s][0]].slerp(qa, w);
    c2.copy(u).multiplyScalar(d).addScaledVector(g, -l1).normalize(); qa.setFromUnitVectors(R.j[s][1], c2); Q[J[s][1]].slerp(qa, w);
    eul(qa, 0, lacet, 0); Q[J[s][2]].slerp(qa, w); Q[J[s][3]].slerp(qa, w);
  };
  /** Hauteur des chevilles sous les hanches (longueurs de jambe). */
  const hanches = (i: number): number => 0.93 - 0.33 * plie[i];
  /** Part recroquevillée de la chute, 0 debout. */
  const boule = (t: number): number => t < 0 ? 0 : sstep(0, 0.2, t) * (1 - sstep(ROULADE, ROULADE + RELEVE, t));
  /** Amplitude d'une figure : nulle au départ et à la fin. */
  const ampleur = (i: number): number => fig[i] ? Math.sin(Math.PI * faite[i]) : 0;

  return { etat: [poids, plie, carre, fig, faite, chute], etapes: [
    { ordre: ORDRE.LISSAGE, run(c) { const { i, q } = c;
      poids[i] += ((q.ski ? 1 : 0) - poids[i]) * c.ease(10); plie[i] += ((q.skiPlie ?? 0) - plie[i]) * c.ease(14); carre[i] += ((q.skiCarre ?? 0) - carre[i]) * c.ease(9);
      fig[i] = q.skiFig ?? 0; faite[i] = q.skiFaite ?? 0; chute[i] = q.skiChute ?? -1; if (!q.ski && poids[i] < 0.01) poids[i] = 0; } },
    { ordre: ORDRE.ALLURE + 0.5, run(c) { allure.move = c.move; c.move *= 1 - poids[c.i]; } },
    { ordre: ORDRE.DEMARCHE + 0.5, run(c) { c.move = allure.move; } },
    { ordre: ORDRE.TENUE - 1, run(c) {
      const { i, pf } = c, w = poids[i]; if (w < 0.01) return;
      const R = repos(pf), f = fig[i], a = ampleur(i), b = boule(chute[i]), pl = Math.max(plie[i], b), perilleux = f === PERILLEUX ? a : 0;
      // buste penché vers l'aval, plus quand les genoux plient ; la tête regarde devant
      const pen = 0.22 + 0.42 * pl + 0.55 * b - 0.1 * (f === ECART ? a : 0);
      eul(qb, 0, -0.12 * carre[i], -pen); for (const o of SUB[B.spine_01]) Q[o].slerp(qa.copy(qb).multiply(Q[o]), w);
      eul(qb, 0, 0.1 * carre[i], pen * (0.8 - b * 1.4)); for (const o of SUB[B.neck_01]) Q[o].slerp(qa.copy(qb).multiply(Q[o]), w);
      eul(qb, 0, 0, -0.12); Q[B.pelvis].slerp(qb, w); P[B.pelvis].x += (c.R[B.pelvis].x - P[B.pelvis].x) * w; P[B.pelvis].z += (c.R[B.pelvis].z - P[B.pelvis].z) * w;
      const H = hanches(i) - 0.35 * b - 0.3 * perilleux;
      for (let s = 0; s < 2; s++) {
        const sg = s ? -1 : 1;
        // la cheville, depuis la hanche : skis serrés et parallèles ; écart : jambes grandes ouvertes ; croix : elles se croisent
        cible.set(0.06, -H, 0.02 * sg);
        if (f === ECART) { cible.z += 0.62 * a * sg; cible.y += 0.14 * a; cible.x += 0.05 * a; }
        if (f === CROIX) { cible.z -= 0.14 * a * sg; cible.x += 0.12 * a * sg; cible.y += 0.1 * a; }
        if (f === DEMI_TOUR) cible.y += 0.2 * a;
        if (b > 0) cible.x += 0.22 * b;
        p.copy(R.h[s]).applyQuaternion(Q[B.pelvis]).sub(R.h[s]).divideScalar(R.l[0] + R.l[1]); cible.sub(p);
        jambe(R, s, w, f === CROIX ? 0.62 * a * sg : -0.06 * carre[i]);
        // bras : coudes devant, mains écartées à hauteur de taille ; en l'air ils s'ouvrent ; en boule ils entourent les genoux
        g.set(0.36, -0.86, 0.36); if (f === ECART || f === CROIX) g.lerp(c1.set(0.1, 0.12, 0.98), a); if (f === DEMI_TOUR || f === PERILLEUX) g.lerp(c1.set(0.5, 0.6, 0.4), a); g.lerp(c1.set(0.7, -0.6, 0.15), b).normalize(); g.z *= sg;
        qa.setFromUnitVectors(R.a[s][0], g); Q[A[s][0]].slerp(qa, w);
        g.set(0.92, -0.1, 0.16); if (f === ECART || f === CROIX) g.lerp(c1.set(0.3, 0.05, 0.95), a); if (f === DEMI_TOUR || f === PERILLEUX) g.lerp(c1.set(0.6, 0.8, 0.1), a); g.lerp(c1.set(0.5, -0.5, -0.5), b).normalize(); g.z *= sg;
        qa.setFromUnitVectors(R.a[s][1], g); Q[A[s][1]].slerp(qa, w); Q[A[s][2]].slerp(qa, w);
      }
    } },
    // le bassin à la hauteur voulue au-dessus des spatules, puis le corps entier tourne autour de lui (saut périlleux, roulade)
    { ordre: ORDRE.APPUI + 0.5, run(c) {
      const { i, R } = c, w = poids[i] * (1 - c.gs); if (w < 0.01) return;
      const q = repos(c.pf), t = chute[i], b = boule(t), perilleux = fig[i] === PERILLEUX ? ampleur(i) : 0;
      let y = R[B.foot_r].y + (hanches(i) - 0.3 * perilleux) * (q.l[0] + q.l[1]) - q.h[0].y; y += (BAS - y) * b;
      const d = (y - P[B.pelvis].y) * w; for (const v of P) v.y += d;
      // vers l'arrière pour le périlleux, vers l'avant pour la roulade
      const angle = fig[i] === PERILLEUX ? 6.283185 * sstep(0, 1, faite[i]) : t >= 0 ? -6.283185 * sstep(0, ROULADE, t) : 0; if (!angle) return;
      qb.setFromAxisAngle(Z, angle * w); const o = P[B.pelvis];
      for (let j = 0; j < P.length; j++) { Q[j].premultiply(qb); if (j !== B.pelvis) P[j].sub(o).applyQuaternion(qb).add(o); }
    } },
    // carre : le corps se couche vers l'intérieur du virage ; demi-tour : il pivote avec les skis et revient
    { ordre: ORDRE.RACINE - 0.5, run(c) { const w = poids[c.i]; if (w < 0.01) return;
      c.pitch *= 1 - w; c.lean = c.lean * (1 - w) + 0.42 * carre[c.i] * w; if (fig[c.i] === DEMI_TOUR) c.rh += 3.14159 * ampleur(c.i) * w; } },
  ] };
};
