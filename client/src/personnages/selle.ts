// Assis ou en appui sur un engin du parc (shared/montures.ts ; calculé, le pack n'a pas de clip) : bassin sur la selle, buste
// penché, mains au guidon ou au volant, pieds sur les pédales qui tournent ou sur les repose-pieds. Même poids et même roulis que
// la trottinette (Pose.trott). L'engin a son origine à la racine du corps ; ses cotes, partagées avec son maillage, sont ici.
import * as THREE from 'three';
import { hypot } from '@shared/maths';
import { META } from '../humans-data';
import { B, eul, SUB, tourner } from './squelette';
import { ORDRE, type Ctx, type FabriqueCouche } from './couche';
import { deuxOs } from './deux-os';
import { avecGuidon, epaules } from '../guidon';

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

/** T866b, vélo à l'arrêt : bassin descendu devant la selle, à califourchon sur le cadre bas, l'engin couché vers le pied gauche posé à terre. */
export const PIED_A_TERRE = { bassin: [-0.02, 0.92] as const, x: -0.04, z: -0.27, couche: 0.12, buste: 0.3 };
/** T866b, vélo poussé : son origine devant et à droite de qui le tient, un peu couché vers lui. */
export const A_COTE = { x: 0.02, z: 0.52, couche: 0.05 };

export const selle: FabriqueCouche = k => {
  const { Q, P } = k, NB = Q.length;
  const JAMBES = [[B.thigh_l, B.calf_l, B.foot_l, B.ball_l], [B.thigh_r, B.calf_r, B.foot_r, B.ball_r]];
  const BRAS = [[B.upperarm_l, B.lowerarm_l, B.hand_l], [B.upperarm_r, B.lowerarm_r, B.hand_r]];
  const t = new THREE.Vector3(), cible = new THREE.Vector3(), garde = [0, 1, 2].map(() => new THREE.Quaternion()), pole = new THREE.Vector3(), qa = new THREE.Quaternion();
  const parent = (R: THREE.Vector3[], b: number, p: number) => P[b].copy(t.copy(R[b]).sub(R[p]).applyQuaternion(Q[p])).add(P[p]);
  const pieds = [new THREE.Vector3(), new THREE.Vector3()];
  /** Un bras (0 gauche, 1 droit) mène sa main vers `ou`, à la part `w` du chemin ; `e` : part du coude calculé, à 0 le bras garde le geste. */
  const tenir = (R: THREE.Vector3[], j: number, ou: THREE.Vector3, coude: number, w: number, e: number): void => {
    if (e < 0.001) return;
    const [ua, la, ha] = BRAS[j], sg = Math.sign(R[ha].z) || (j ? 1 : -1);
    for (let q = 0; q < 3; q++) garde[q].copy(Q[BRAS[j][q]]);
    pole.set(-0.3, -0.6, sg * coude);
    deuxOs(P, Q, R, ua, la, ha, cible.lerpVectors(P[ha], ou, w), pole, true);
    if (e < 1) { for (let q = 0; q < 3; q++) Q[BRAS[j][q]].copy(garde[q].slerp(Q[BRAS[j][q]], e)); parent(R, la, ua); parent(R, ha, la); }
    for (const d of SUB[ha]) if (d !== ha) { Q[d].copy(Q[ha]); parent(R, d, META.parent[d]); }
  };
  /** Poignée que tient la main du côté `sg` (1 : droite), le guidon braqué de `a`. */
  const poignee = (s: Selle, genre: number, a: number, sg: number): THREE.Vector3 => {
    t.set(s.mains[0] - 0.07, s.mains[1] + 0.02, s.cote + sg * s.mains[2]); avecGuidon(t, genre, a, s.cote); return t;
  };
  /** Ce que le buste doit se pencher de plus (rad, 0,5 au plus) pour que les deux mains atteignent leurs poignées. */
  const manque = (R: THREE.Vector3[], s: Selle, genre: number, a: number): number => {
    const o = P[B.spine_01]; let d = 0;
    for (let j = 0; j < 2; j++) {
      const [ua, la, ha] = BRAS[j], g = poignee(s, genre, a, Math.sign(R[ha].z) || (j ? 1 : -1)), L = 0.985 * (R[ua].distanceTo(R[la]) + R[la].distanceTo(R[ha]));
      const x = P[ua].x - o.x, y = P[ua].y - o.y, z = P[ua].z - g.z, r = hypot(x, y);
      // l'épaule tourne autour du bas du dos ; quatre pas suffisent
      for (let n = 0; n < 4; n++) { const c = Math.cos(d), q = Math.sin(d); d += Math.max(0, hypot(hypot(o.x + x * c + y * q - g.x, o.y - x * q + y * c - g.y), z) - L) / r; }
    }
    return Math.min(0.5, d);
  };
  const enSelle = (c: Ctx, s: Selle, w: number): void => {
    const R = c.R, ph = c.q.trottPhase ?? 0, pied = c.q.trottPied ?? 0, A = PIED_A_TERRE, buste = s.buste * (1 - pied + pied * A.buste), bx = s.bassin[0] + (A.bassin[0] - s.bassin[0]) * pied, by = s.bassin[1] + (A.bassin[1] - s.bassin[1]) * pied;
    for (let j = 0; j < 2; j++) pieds[j].copy(P[JAMBES[j][2]]);
    // les épaules tournent avec le guidon : le bras de l'extérieur atteint sa poignée
    const vire = epaules(c.q.trottGenre!, c.q.trottBraq ?? 0) * w;
    eul(qa, 0, vire, -buste * w); tourner(Q, B.spine_01, qa);
    eul(qa, 0, -vire * 0.6, buste * 0.8 * w); tourner(Q, B.neck_01, qa);
    const p = P[B.pelvis]; p.x += (bx - p.x) * w; p.y += (by - p.y) * w; p.z += (s.cote - p.z) * w;
    for (let b = 1; b < NB; b++) parent(R, b, META.parent[b]);
    const d = manque(R, s, c.q.trottGenre!, c.q.trottBraq ?? 0) * w;
    if (d > 1e-4) {
      eul(qa, 0, 0, -d); tourner(Q, B.spine_01, qa); eul(qa, 0, 0, d * 0.8); tourner(Q, B.neck_01, qa);
      for (let b = 1; b < NB; b++) parent(R, b, META.parent[b]);
    }
    for (let j = 0; j < 2; j++) {
      const [th, ca, ft, bl] = JAMBES[j], sg = Math.sign(R[ft].z) || (j ? 1 : -1), a = ph + j * Math.PI;
      // la cheville est au-dessus de la pédale, un peu en arrière de la plante
      cible.set(s.pieds[0] - 0.1 + s.rayon * Math.sin(a), s.pieds[1] + R[ft].y + s.rayon * Math.cos(a), s.cote + sg * s.pieds[2]);
      // le pied gauche à terre, au sol du monde : l'engin est couché, son repère aussi
      if (j === 0 && pied > 0) cible.lerp(t.set(A.x, R[ft].y - A.z * A.couche, A.z), pied);
      cible.lerpVectors(pieds[j], cible, w); cible.y += 0.18 * Math.sin(Math.PI * w);
      pole.set(1, 0.35, sg * s.genou);
      deuxOs(P, Q, R, th, ca, ft, cible, pole, false); Q[bl].slerp(Q[ft], w); parent(R, bl, ft);
    }
    for (let j = 0; j < 2; j++) {
      const sg = Math.sign(R[BRAS[j][2]].z) || (j ? 1 : -1), l = 1 - (j ? c.lacheD : c.lacheG);
      tenir(R, j, poignee(s, c.q.trottGenre!, c.q.trottBraq ?? 0, sg), s.coude, w * l, Math.min(1, l * 4));
    }
    c.lean += ((c.q.trottRoulis ?? 0) - c.lean) * w; c.pitch += (-(c.q.trottTangage ?? 0) - c.pitch) * w;
  };
  return { etat: [], etapes: [
    { ordre: ORDRE.ESCALADE + 0.5, run(c) {
      const w = c.q.trott ?? 0, s = SELLES[c.q.trottGenre ?? 0], a0 = c.q.trottCote ?? 0; if ((w <= 0 && a0 <= 0) || !s) return;
      if (w > 0) enSelle(c, s, w);
      if (a0 > 0) {
        // la main droite sur la poignée proche du vélo qu'il pousse, quoi que fasse le geste
        const y = s.mains[1] + 0.02; tenir(c.R, 1, cible.set(A_COTE.x + s.mains[0] - 0.07, y, A_COTE.z - s.mains[2] - y * A_COTE.couche), s.coude, a0, Math.min(1, a0 * 4));
      }
    } },
  ] };
};
