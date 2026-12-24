// Objets tenus et selfie (T26, T43 ; T59b, tiré de people.ts) : crêpe ou téléphone en main (bras droit plié devant), selfie bras
// levé, et serré contre qui tient le téléphone dans un selfie de groupe. Un câlin passe par-dessus.
import * as THREE from 'three';
import { B, AX, eul, tourner } from './squelette';
import { parProfil, ORDRE, type FabriqueCouche } from './couche';
import { ACT_HIT_CHEST, ACT_HIT_HEAD, ACT_HIT_LEFT, ACT_HIT_LEG, ACT_TAKEN } from './gestes';
import { ACT_DUO_B } from './plaquage';

/** Selfie (T43) : directions du bras et de l'avant-bras levés, dans le repère du corps (avant, haut, côté du bras). */
const SEL_U = [0.72, 0.6, 0.25], SEL_F = [0.8, 0.55, 0.1];

/** Vitesse du poids du bras levé (1/s) : 0,56 s pour le lever ou le baisser ; coupé par un geste, 0,17 s ; par une chute, 0,33 s ;
 *  par un câlin ou un geste reçu (SUBI : chocs, prise au sol), 0,25 s (T241 : rien à frapper à temps, et la main filait à 23 cm par image). */
const PENTE = 1.8, PENTE_COUP = 6, PENTE_CHUTE = 3, PENTE_SUBI = 4;
const SUBI = (a: number) => a === ACT_HIT_HEAD || a === ACT_HIT_CHEST || a === ACT_TAKEN || a === ACT_DUO_B || a >= ACT_HIT_LEFT && a <= ACT_HIT_LEG;

const arc = (R: THREE.Vector3[], a: number, b: number, x: number, y: number, z: number) => new THREE.Quaternion().setFromUnitVectors(R[b].clone().sub(R[a]).normalize(), new THREE.Vector3(x, y, z).normalize());
/** Bras droit tenant un objet (calculé, le pack n'a pas de clip) : rotations qui amènent bras et avant-bras de la pose de repos à la verticale. */
export const brasTenu = (R: THREE.Vector3[]) => ({ uR: arc(R, B.upperarm_r, B.lowerarm_r, 0, -1, 0), fR: arc(R, B.lowerarm_r, B.hand_r, 0, -1, 0) });
/** Selfie (T43, calculé) : bras droit levé devant, en haut et sur le côté, avant-bras presque tendu ; le téléphone revient vers le visage. */
export const brasSelfie = (R: THREE.Vector3[]) => { const sr = Math.sign(R[B.upperarm_r].z) || -1; return { u: arc(R, B.upperarm_r, B.lowerarm_r, SEL_U[0], SEL_U[1], sr * SEL_U[2]), f: arc(R, B.lowerarm_r, B.hand_r, SEL_F[0], SEL_F[1], sr * SEL_F[2]), sr }; };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
/** Bras droit le long du corps, coude plié, avant-bras vers l'avant, au poids w. Aussi cuit pour les corps de foule (rendu.ts, T241), comme le suivant. */
export function poserTenu(Q: THREE.Quaternion[], z0: ReturnType<typeof brasTenu>, w: number): void {
  qa.copy(Q[B.spine_03]);
  eul(qb, 0.1, 0, 0.3); qc.copy(qa).multiply(qb); Q[B.upperarm_r].slerp(qb.copy(qc).multiply(z0.uR), w);
  eul(qb, 0, 0.5, 1.3); qc.multiply(qb).multiply(z0.fR); Q[B.lowerarm_r].slerp(qc, w); Q[B.hand_r].slerp(qc, w);
}
export function poserSelfie(Q: THREE.Quaternion[], z: ReturnType<typeof brasSelfie>, w: number): void {
  Q[B.upperarm_r].slerp(z.u, w); Q[B.lowerarm_r].slerp(z.f, w); Q[B.hand_r].slerp(z.f, w);
  eul(qb, 0, -z.sr * 0.32 * w, 0.14 * w); Q[B.head].premultiply(qb);
}

export const selfie: FabriqueCouche = k => {
  const { n, rest, Q } = k;
  const holdA = new Float32Array(n), selA = new Float32Array(n), selL = new Float32Array(n), hudA = new Float32Array(n);
  const q0 = parProfil(rest, brasTenu), qSel = parProfil(rest, brasSelfie);
  return {
    etat: [holdA, selA, selL, hudA],
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) {
        const { i, q } = c;
        // Le bras se lève et redescend à vitesse bornée, nulle aux deux bouts (T129 : l'exponentielle partait à sa plus grande vitesse,
        // 5,7 cm par image à 120 Hz) ; coupé par un geste, il a lâché avant le contact d'un coup (0,2 s).
        const libre = !q.hold && !q.selfie, coup = libre && q.act !== undefined, chute = libre && !coup && (q.tilt ?? 0) > 0;
        const pente = (coup ? SUBI(q.act!) ? PENTE_SUBI : PENTE_COUP : chute ? PENTE_CHUTE : q.hug ? PENTE_SUBI : PENTE) * c.dt;
        holdA[i] += ((q.hold || q.selfie ? 1 : 0) - holdA[i]) * c.ease(coup ? 20 : 6);
        const cible = q.selfie === 2 && !q.hug ? 1 : 0;
        // pose fraîche (personne cachée, en voiture, posée de loin en loin) : pas de temps écoulé, le poids est à sa cible
        selL[i] = c.fresh ? cible : selL[i] + Math.max(-pente, Math.min(pente, cible - selL[i])); selA[i] = selL[i] * selL[i] * (3 - 2 * selL[i]);
        hudA[i] += ((q.huddle ?? 0) - hudA[i]) * c.ease(4);
      } },
      { ordre: ORDRE.TENUE, run(c) {
        const { i, pf } = c, hugA = c.calin;
        // Crêpe à la main (T26) : bras droit le long du corps, coude plié, avant-bras vers l'avant, le cornet tenu droit dans le poing
        // (calculé, en fondu sur le clip : le bras ne balance plus en marchant) ; un câlin ou le ballon passent par-dessus
        if (holdA[i] > 0.01) poserTenu(Q, q0(pf), holdA[i] * (1 - hugA));
        // Selfie (T43) : bras tendu vers le haut et le côté, tête un peu levée et tournée vers l'écran ; serré dans un selfie de groupe :
        // le haut du corps et la tête penchent vers qui tient le téléphone
        if (selA[i] > 0.01) poserSelfie(Q, qSel(pf), selA[i]);
        if (Math.abs(hudA[i]) > 0.01) {
          const sr = qSel(pf).sr, a = hudA[i] * sr * (1 - hugA);
          qb.setFromAxisAngle(AX, a * 0.12); tourner(Q, B.spine_02, qb);
          qb.setFromAxisAngle(AX, a * 0.2); tourner(Q, B.neck_01, qb);
        }
      } },
    ],
  };
};
