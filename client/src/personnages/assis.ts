// Pose assise des personnages complets (T280, B577) : cuisses devant, tibias d'aplomb, mains sur les cuisses, comme le corps de foule
// (foule-assis.ts). Poids donné à chaque image (Pose.assise), donc rien à garder ; l'appui (APPUI) pose les pieds et le bassin suit.
import * as THREE from 'three';
import { ASSISE_Z, hisse, poidsAssis, reculAssis } from '@shared/siege';
import { deuxOs } from './deux-os';
import type { Pose } from './couche';
import { B } from './squelette';
import { ORDRE, parProfil, type FabriqueCouche } from './couche';

/** S'asseoir (T352), à la part u, depuis la place debout devant un siège : (dx, dy) mène de là à lui, z est la hauteur de l'assise. Un
 *  siège haut (margelle) : on s'y hisse ; une chaise ou un banc : on plie et l'on recule (courbe du joueur, T301). */
export function poseAsseoir(q: Pose, u: number, dx: number, dy: number, z: number): Pose {
  const h = z > ASSISE_Z + 0.1 ? hisse(z, u) : null, recul = h ? h.recul : reculAssis(u);
  q.x += dx * recul; q.y += dy * recul;
  if (h) {
    q.pierre = q.tilt ? undefined : { recul: Math.hypot(dx, dy) * (1 - recul), haut: z + 0.08 - h.levee, w: h.mains };
    return enHauteur(q, h);
  }
  q.assise = q.tilt ? 0 : poidsAssis(u);
  return q;
}
/** Sur un siège haut, en s'y hissant ou en le quittant (`hisse`, `descente`), joueur ou passant : les pieds sont en l'air (`lift`, et non
 *  un sol surélevé, `floor` : l'ombre de contact reste par terre, T1023). */
function enHauteur(q: Pose, d: { levee: number; assise: number }): Pose { q.lift = (q.lift ?? 0) + d.levee; q.assise = q.tilt ? 0 : d.assise; return q; }
/** Quitter un siège haut (`descente`) : les mains poussent de part et d'autre des hanches, puis suivent le corps, bras le long de lui. */
export function quitterPierre(q: Pose, d: { levee: number; assise: number; mains: number }): Pose { q.appui = q.tilt ? 0 : d.mains; return enHauteur(q, d); }

export const assis: FabriqueCouche = k => {
  const { rest, Q, P } = k;
  const cible = new THREE.Vector3(), coude = new THREE.Vector3();
  // cuisse, tibia, pied, bout ; bras, avant-bras, main (droite puis gauche)
  const J = [[B.thigh_r, B.calf_r, B.foot_r, B.ball_r], [B.thigh_l, B.calf_l, B.foot_l, B.ball_l]], A = [[B.upperarm_r, B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l, B.hand_l]];
  const BUSTE = [B.spine_01, B.spine_02, B.spine_03, B.clavicle_r, B.clavicle_l], penche = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.2);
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
        // foire : mains sur la barre ou le volant, ou bras en l'air dans la descente
        const l = c.q.bras ?? 0, b = c.q.volant ? 1 : c.q.wagon ? 0.7 : 0, m = (x: number, y: number, z: number) => x + (y - x) * b + (z - x - (y - x) * b) * l;
        const ax = m(0.22, 0.62, 0.12), ay = m(-0.97, -0.78, 0.95), az = m(0.12, 0.05, 0.3) * sg, bx = m(0.93, 0.98, 0.1), by = m(-0.36, 0.12, 0.99), bz = m(-0.1, -0.12, 0.08) * sg;
        vers(A[s][0], R.a[s][0], ax, ay, az, w); vers(A[s][1], R.a[s][1], bx, by, bz, w);
        vers(A[s][2], R.a[s][1], bx, by, bz, w);
        // T1023 : buste d'aplomb, à peine penché en avant (le maintien de chacun mettait les épaules au-dessus de la pierre), coudes près du corps, un peu en avant de lui pour ne pas traverser le rebord, mains ouvertes à côté des hanches
        const p = w * (c.q.appui ?? 0);
        if (p > 0) { if (!s) for (const o of BUSTE) Q[o].slerp(penche, p); vers(A[s][0], R.a[s][0], -0.1, -1, 0.2 * sg, p); vers(A[s][1], R.a[s][1], 0.3, -1, 0.04 * sg, p); vers(A[s][2], R.a[s][1], 0.9, -0.5, 0, p); }
      }
    } },
    // T352 : les mains sur le dessus de la pierre, dans le monde : depuis les épaules telles qu'elles seront affichées
    { ordre: ORDRE.ETREINTE, run(c) {
      const m = c.q.pierre; if (!m || m.w <= 0) return;
      const R = rest[c.pf];
      for (let s = 0; s < 2; s++) {
        const [a, b, e] = A[s], sg = s ? -1 : 1;
        cible.set(-m.recul / c.ex, m.haut / c.ey, 0.23 * sg).sub(P[e]).multiplyScalar(m.w).add(P[e]);
        deuxOs(P, Q, R, a, b, e, cible, coude.set(-1, 0, 0.5 * sg), true);
      }
    } },
  ] };
};
