// Le joueur de gong de la grande tente (jeu/tente.ts, shared/gong.ts) : assis au sol sur un coussin, un genou levé, l'autre jambe repliée à
// plat ; le bras droit tient la mailloche et frappe, par deux os (deux-os.ts), en suivant `Pose.gong` : 0 au repos (main basse, devant
// soi), 1 bras armé (en arrière et levé), −1 au contact (bras lancé vers le gong). Les poses sont des rotations constantes par modèle,
// calculées une fois ; l'image ne fait que les mélanger. Vient après la pose assise (assis.ts), qu'elle complète.
import * as THREE from 'three';
import { B } from './squelette';
import { parProfil, ORDRE, type FabriqueCouche } from './couche';
import { brasDroit } from './deux-os';

/** Poignet par rapport à l'épaule droite (avant, haut, côté du bras ; m) : repos, armé, contact ; côté vers lequel pointe le coude. */
const REPOS = [0.3, -0.33, 0.05], ARME = [0.02, 0.02, 0.16], CONTACT = [0.5, -0.12, -0.02], COUDE = [-0.2, -1, 0.6];

export const gong: FabriqueCouche = k => {
  const { rest, Q } = k, qa = new THREE.Quaternion(), v = new THREE.Vector3();
  const poses = parProfil(rest, R => {
    const S = R[B.upperarm_r], sr = Math.sign(S.z) || -1, coude = new THREE.Vector3(COUDE[0], COUDE[1], sr * COUDE[2]);
    const bras = (d: number[]) => brasDroit(R, new THREE.Vector3(S.x + d[0], S.y + d[1], S.z + sr * d[2]), coude);
    const dir = (a: number, b: number) => R[b].clone().sub(R[a]).normalize();
    return { repos: bras(REPOS), arme: bras(ARME), contact: bras(CONTACT), sr,
      jambes: [[dir(B.thigh_r, B.calf_r), dir(B.calf_r, B.foot_r)], [dir(B.thigh_l, B.calf_l), dir(B.calf_l, B.foot_l)]] };
  });
  const u = new THREE.Quaternion(), f = new THREE.Quaternion();
  const vers = (os: number, de: THREE.Vector3, x: number, y: number, z: number) => { qa.setFromUnitVectors(de, v.set(x, y, z).normalize()); Q[os].copy(qa); };
  return { etat: [], etapes: [
    { ordre: ORDRE.TENUE + 2, run(c) {
      const g = c.q.gong; if (g === undefined) return;
      const z = poses(c.pf), sg = z.sr;
      // jambes : la droite, genou levé (cuisse vers l'avant et le haut, tibia qui redescend) ; la gauche repliée à plat, pied sous l'autre genou
      vers(B.thigh_r, z.jambes[0][0], 0.75, 0.62, 0.08 * sg); vers(B.calf_r, z.jambes[0][1], 0.25, -0.97, 0.02 * sg);
      vers(B.thigh_l, z.jambes[1][0], 0.9, 0.05, -0.35 * sg); vers(B.calf_l, z.jambes[1][1], -0.35, -0.05, 0.94 * sg);
      // bras droit : repos → armé (g > 0) ou repos → contact (g < 0)
      const cible = g >= 0 ? z.arme : z.contact, w = Math.abs(g), e = w * w * (3 - 2 * w);
      u.copy(z.repos.u).slerp(cible.u, e); f.copy(z.repos.f).slerp(cible.f, e);
      Q[B.upperarm_r].copy(u); Q[B.lowerarm_r].copy(f); Q[B.hand_r].copy(f);
    } },
  ] };
};
