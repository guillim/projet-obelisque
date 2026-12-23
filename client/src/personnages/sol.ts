// Coups vers le bas sur une personne au sol, et sursaut de celle-ci (calculés, le pack n'a pas de clip). Pied : genou levé haut, puis
// la jambe s'abat devant ; poing : un genou à terre, buste penché, le bras descend. Le contact tombe à KICK_IMPACT s.
import * as THREE from 'three';
import { KICK_IMPACT } from '@shared/kick';
import { B, eul, SUB, sstep } from './squelette';
import { ORDRE, parProfil, type FabriqueCouche } from './couche';
import { ACT_HIT_SOL, ACT_KICK_SOL, ACT_PUNCH_SOL, SOL_S } from './gestes';

type D = [number, number, number];   // (avant, haut, droite)
// Une clé : [instant, buste penché (rad), pied droit (rad, pointe vers le bas), cuisse et tibia droits, gauches, bras et avant-bras droits, gauches]
type Cle = [number, number, number, D, D, D, D, D, D, D, D];
const T = KICK_IMPACT, BAS: D = [0, -1, 0.03];
const PIED: Cle[] = [
  [0, 0, 0, BAS, BAS, BAS, BAS, [0, -0.95, 0.25], [0.25, -0.95, 0.1], [0, -0.95, -0.25], [0.25, -0.95, -0.1]],
  [T * 0.6, -0.08, 0.25, [0.88, 0.32, 0.1], [-0.25, -0.95, 0], [0.12, -0.99, 0], [-0.14, -0.99, 0], [-0.35, -0.6, 0.7], [0.45, 0.1, 0.6], [0.3, -0.6, -0.7], [0.6, 0.2, -0.4]],
  [T, 0.34, 0.02, [0.86, -0.5, 0.02], [0.4, -0.9, 0], [0.26, -0.96, 0], [-0.3, -0.95, 0], [-0.6, -0.6, 0.5], [-0.1, -0.8, 0.45], [0.35, -0.55, -0.75], [0.6, 0.05, -0.5]],
  [T + 0.12, 0.36, 0.02, [0.84, -0.54, 0.02], [0.4, -0.9, 0], [0.28, -0.96, 0], [-0.32, -0.95, 0], [-0.55, -0.65, 0.5], [-0.1, -0.85, 0.4], [0.3, -0.6, -0.7], [0.55, 0, -0.5]],
];
const POING: Cle[] = [
  PIED[0],
  [T * 0.6, 0.5, 1.15, [-0.05, -1, 0.05], [-0.9, -0.42, 0], [0.88, -0.45, -0.12], [-0.12, -0.99, 0], [-0.7, 0.1, 0.55], [0.55, 0.75, 0.05], [0.45, -0.8, -0.3], [0.7, 0.35, 0.2]],
  [T, 1.12, 1.35, [-0.34, -0.94, 0.05], [-0.99, -0.06, 0], [0.97, -0.14, -0.14], [-0.2, -0.98, 0], [0.42, -0.9, -0.05], [0.4, -0.91, -0.08], [0.2, -0.85, -0.45], [0.65, 0.1, -0.1]],
  [T + 0.1, 1.12, 1.35, [-0.34, -0.94, 0.05], [-0.99, -0.06, 0], [0.97, -0.14, -0.14], [-0.2, -0.98, 0], [0.38, -0.92, -0.05], [0.42, -0.9, -0.08], [0.2, -0.85, -0.45], [0.65, 0.1, -0.1]],
];
const lu = Array.from({ length: 8 }, () => new THREE.Vector3());

export const sol: FabriqueCouche = k => {
  const { rest, Q } = k, qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const os = [[B.thigh_r, B.calf_r], [B.calf_r, B.foot_r], [B.thigh_l, B.calf_l], [B.calf_l, B.foot_l], [B.upperarm_r, B.lowerarm_r], [B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l], [B.lowerarm_l, B.hand_l]];
  const repos = parProfil(rest, R => os.map(([a, b]) => R[b].clone().sub(R[a]).normalize()));
  const penche = (b: number, a: number) => { eul(qb, 0, 0, -a); for (const o of SUB[b]) Q[o].premultiply(qb); };
  const vers = (b: number, a: number, w: number) => Q[b].slerp(eul(qa, 0, 0, -a), w);
  return {
    etapes: [{ ordre: ORDRE.TENUE, run(c) {
      const { q, pf } = c, t = q.actT ?? -1; if (q.act === undefined || q.act < ACT_KICK_SOL || q.act > ACT_HIT_SOL || t < 0) return;
      const fin = SOL_S[q.act - ACT_KICK_SOL]; if (t >= fin) return;
      if (q.act === ACT_HIT_SOL) { penche(B.spine_02, (c.avant ? -0.3 : 0.3) * c.sol * Math.sin(Math.PI * t / fin) * (1 - t / fin)); return; }   // allongé : le buste se soulève (à plat ventre, T130 : le dos se creuse)
      const K = q.act === ACT_PUNCH_SOL ? POING : PIED, w = sstep(0, 0.08, t) * (1 - sstep(T + 0.14, fin, t)) * (1 - c.sol); if (w < 0.002) return;
      let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
      const a = K[i], b = K[i + 1], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), m = i === 1 ? u * u : sstep(0, 1, u);   // le coup accélère jusqu'au contact
      for (let d = 0; d < 8; d++) { const p = a[d + 3] as D, r = b[d + 3] as D; lu[d].set(p[0] + (r[0] - p[0]) * m, p[1] + (r[1] - p[1]) * m, p[2] + (r[2] - p[2]) * m).normalize(); }
      const buste = (a[1] + (b[1] - a[1]) * m) * w; penche(B.pelvis, buste * 0.45); penche(B.spine_02, buste * 0.55); penche(B.neck_01, -0.25 * buste);   // il regarde sa cible
      for (let j = 0; j < 8; j++) { qa.setFromUnitVectors(repos(pf)[j], lu[j]); Q[os[j][0]].slerp(qa, w); if (j === 5) Q[B.hand_r].slerp(qa, w); if (j === 7) Q[B.hand_l].slerp(qa, w); }
      const pied = a[2] + (b[2] - a[2]) * m; vers(B.foot_r, pied, w); vers(B.ball_r, q.act === ACT_PUNCH_SOL ? 0 : pied, w); vers(B.foot_l, 0, w); vers(B.ball_l, 0, w);
      c.legA = Math.max(c.legA, w);   // les jambes sont au geste : pas de rattrapage des appuis
    } }],
  };
};
