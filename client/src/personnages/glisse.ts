// Glisse du monde de Noël (calculé, le pack n'a pas de clip) : patins (poussée de côté, élan, pirouette), skis de fond (pas alternatif), assis
// sur le scooter des neiges. Les pieds visent un point sous la hanche (deux os, genou devant), les bras une direction ; le tout se fond avec
// l'allure de base au poids `w`. Repère du corps : avant (x), haut (y), droite (z).
import * as THREE from 'three';
import { B, eul, SUB, sstep } from './squelette';
import { ORDRE, parProfil, type FabriqueCouche } from './couche';

/** Pose.glisse : 1 patins, 2 skis de fond, 3 assis au guidon. */
export const G_PATINS = 1, G_SKIS = 2, G_ASSIS = 3;
/** Durée d'un cycle complet (deux poussées), en secondes. */
export const CYCLE = { 1: 1.35, 2: 1.12, 3: 1 } as const;
type D = readonly [number, number, number];
/** Lit une piste fermée de clés [instant, valeur], en douceur. */
function piste(K: readonly (readonly [number, D])[], u: number, out: THREE.Vector3): THREE.Vector3 {
  let i = 0; while (i < K.length - 1 && u >= K[i + 1][0]) i++;
  const [t0, a] = K[i], [t1, b] = i + 1 < K.length ? K[i + 1] : [1 + K[0][0], K[0][1]] as const, k = sstep(0, 1, (u - t0) / (t1 - t0)); return out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
}
// Cheville sous la hanche, en longueurs de jambe ; z vers l'extérieur. Patins : appui en glisse, poussée de côté, pied qui revient au ras de la glace
const PAS_PATIN: readonly (readonly [number, D])[] = [[0, [0.06, -0.86, -0.03]], [0.34, [0.0, -0.8, 0.05]], [0.55, [-0.22, -0.88, 0.47]], [0.66, [-0.36, -0.76, 0.42]], [0.82, [-0.3, -0.64, 0.12]]];
const PAS_SKI: readonly (readonly [number, D])[] = [[0, [0.34, -0.88, 0.02]], [0.3, [0.05, -0.85, 0.02]], [0.5, [-0.36, -0.87, 0.02]], [0.62, [-0.52, -0.74, 0.03]], [0.8, [-0.1, -0.79, 0.02]]];
const ELAN: Record<number, [D, D]> = { 1: [[0.09, -0.89, 0.05], [-0.07, -0.88, 0.07]], 2: [[0.1, -0.88, 0.04], [-0.08, -0.87, 0.04]] };
// Bras (haut, avant-bras) : devant, derrière, en élan
const BRAS: Record<number, [D, D][]> = {
  1: [[[0.62, -0.72, 0.12], [0.78, 0.18, -0.5]], [[-0.66, -0.68, 0.36], [-0.3, -0.86, 0.3]], [[0.02, -0.86, 0.5], [0.42, -0.72, 0.4]]],
  2: [[[0.72, -0.66, 0.12], [0.9, 0.3, 0.02]], [[-0.62, -0.76, 0.16], [-0.62, -0.74, 0.14]], [[0.3, -0.92, 0.2], [0.85, -0.2, 0.05]]],
  3: [[[0.62, -0.72, 0.26], [0.9, -0.2, 0.12]], [[0.62, -0.72, 0.26], [0.9, -0.2, 0.12]], [[0.62, -0.72, 0.26], [0.9, -0.2, 0.12]]],
};
export const glisse: FabriqueCouche = k => {
  const { n, rest, Q } = k, poids = new Float32Array(n), genre = new Uint8Array(n), force = new Float32Array(n), toupie = new Float32Array(n), phase = new Float32Array(n);
  const J = [[B.thigh_r, B.calf_r, B.foot_r, B.ball_r], [B.thigh_l, B.calf_l, B.foot_l, B.ball_l]], A = [[B.upperarm_r, B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l, B.hand_l]];
  const repos = parProfil(rest, R => ({ j: J.map(([a, b, c]) => [R[b].clone().sub(R[a]).normalize(), R[c].clone().sub(R[b]).normalize()]), l: [R[J[0][0]].distanceTo(R[J[0][1]]), R[J[0][1]].distanceTo(R[J[0][2]])], a: A.map(([a, b, c]) => [R[b].clone().sub(R[a]).normalize(), R[c].clone().sub(R[b]).normalize()]) }));
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), g = new THREE.Vector3(), p = new THREE.Vector3();
  const jambe = (R: ReturnType<typeof repos>, s: number, cible: THREE.Vector3, w: number, lacet: number, pointe: number) => {
    const [l1, l2] = R.l, L = l1 + l2, d = Math.min(cible.length(), 0.995) * L, u = c1.copy(cible).normalize(), sg = s ? -1 : 1;
    const co = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), si = Math.sqrt(1 - co * co); p.set(1, 0.12, 0.16 * sg); p.addScaledVector(u, -p.dot(u)).normalize();
    g.copy(u).multiplyScalar(co).addScaledVector(p, si); qa.setFromUnitVectors(R.j[s][0], g); Q[J[s][0]].slerp(qa, w);
    c2.copy(u).multiplyScalar(d).addScaledVector(g, -l1).normalize(); qa.setFromUnitVectors(R.j[s][1], c2); Q[J[s][1]].slerp(qa, w);
    eul(qa, 0, -lacet * sg, pointe); Q[J[s][2]].slerp(qa, w); Q[J[s][3]].slerp(qa, w);
  };
  return { etapes: [
    { ordre: ORDRE.LISSAGE, run(c) { const { i, q } = c, on = q.glisse && !q.hug && q.act === undefined && !(q.tilt && q.tilt > 0.05); if (q.glisse) genre[i] = q.glisse;
      poids[i] += ((on ? 1 : 0) - poids[i]) * c.ease(q.act !== undefined || q.tilt ? 20 : 9); force[i] += ((q.gPousse ?? 0) - force[i]) * c.ease(5); toupie[i] += ((q.vrille ?? 0) - toupie[i]) * c.ease(4); phase[i] = q.gPhase ?? 0; } },
    { ordre: ORDRE.TENUE - 1, run(c) {
      const { i, pf, q } = c, w = poids[i]; if (w < 0.01) return;
      const G = genre[i], R = repos(pf), f = G === G_ASSIS ? 0 : force[i], to = G === G_PATINS ? sstep(2, 7, toupie[i]) : 0, ph = phase[i], v = Math.min(1, c.sp / 9);
      // buste : penché vers l'avant avec la vitesse, il va et vient sur la jambe d'appui ; la tête regarde devant
      const pen = (G === G_ASSIS ? 0.2 : (G === G_SKIS ? 0.34 : 0.22) + 0.26 * v * (0.4 + 0.6 * f)) * (1 - to), bal = G === G_ASSIS ? 0 : Math.sin(ph * 6.28319 + 0.5) * f * (1 - to), rou = G === G_PATINS ? 0.13 * bal : 0.03 * bal, tor = (G === G_PATINS ? 0.2 : 0.14) * bal;
      eul(qb, rou + (G === G_ASSIS ? (q.assisRoulis ?? 0) * 0.5 : 0), tor, -pen); for (const o of SUB[B.spine_01]) Q[o].slerp(qa.copy(qb).multiply(Q[o]), w);
      eul(qb, -rou * 0.8, -tor * 0.8, pen * 0.85); for (const o of SUB[B.neck_01]) Q[o].slerp(qa.copy(qb).multiply(Q[o]), w);
      for (let s = 0; s < 2; s++) {
        const sg = s ? -1 : 1, u = (ph + s * 0.5) % 1;
        if (G === G_ASSIS) { p.set(0.5, -0.58, 0.2 * sg); jambe(R, s, p.clone(), w, 0.1, 0); }
        else {
          const e = ELAN[G][s]; piste(G === G_PATINS ? PAS_PATIN : PAS_SKI, u, g); g.lerp(c1.set(e[0], e[1], e[2]), 1 - f);
          if (to > 0) g.lerp(c1.set(s ? 0.2 : 0, s ? -0.72 : -0.97, s ? -0.08 : 0), to);                 // pirouette : bien droit sur une jambe, l'autre repliée
          const cible = g.clone(); cible.z *= sg;
          const pousse = G === G_PATINS ? sstep(0.3, 0.5, u) * (1 - sstep(0.7, 0.95, u)) * f * (1 - to) : 0, talon = G === G_SKIS ? sstep(0.36, 0.6, u) * (1 - sstep(0.66, 0.84, u)) * f : sstep(0.5, 0.66, u) * (1 - sstep(0.75, 0.95, u)) * f * 0.6;
          jambe(R, s, cible, w, G === G_SKIS ? 0 : 0.1 + 0.55 * pousse, -0.6 * talon);
        }
        // bras : à l'opposé de la jambe du même côté
        const av = 0.5 + 0.5 * Math.cos((u - 0.55) * 6.28319), T = BRAS[G];
        for (let o = 0; o < 2; o++) {
          const m = (j: number) => T[0][o][j] * av + T[1][o][j] * (1 - av), e = T[2][o]; g.set(m(0) + (e[0] - m(0)) * (1 - f), m(1) + (e[1] - m(1)) * (1 - f), m(2) + (e[2] - m(2)) * (1 - f)).normalize();
          if (to > 0) g.lerp(o ? c1.set(0.45, 0.35, -0.85) : c1.set(0.5, -0.8, 0.25), to).normalize();
          g.z *= sg; qa.setFromUnitVectors(R.a[s][o], g); Q[A[s][o]].slerp(qa, w); if (o) Q[A[s][2]].slerp(qa, w);
        }
      }
    } },
    // lames à plat : le corps entier ne pique ni ne se cabre (le buste s'en charge) ; il se couche seulement vers l'intérieur du virage
    { ordre: ORDRE.RACINE - 0.5, run(c) { const w = poids[c.i]; if (w < 0.01) return; c.pitch *= 1 - w; c.lean *= 1 - w * (genre[c.i] === G_PATINS ? 0.1 : 0.55); } },
  ] };
};
