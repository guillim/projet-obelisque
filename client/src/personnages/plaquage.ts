// Plaquage au sol à deux (T28 ; T59b, tiré de people.ts) : clips écrits dans tools/anim/prise.py, corps entier, joués autour d'une
// racine fixe donnée par le jeu (Pose.ax, ay, ah) pour que mains, hanches et appuis des deux corps tombent juste. L'auteur change de
// racine à la pose de contrôle (clip « prise_a2 »).
import * as THREE from 'three';
import { ANIM } from '../anim-data';
import { B, CLIPS, NB, FS, AZ, sstep, type Clip } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';

export const ACT_DUO_A = 8, ACT_DUO_B = 9;
export const PRISE = ANIM.prise;
const DUO_A = CLIPS.prise_a, DUO_A2 = CLIPS.prise_a2, DUO_B = CLIPS.prise_b;
export const DUO_FREE_S = PRISE.libre / PRISE.fps, DUO_END_S = PRISE.fin / PRISE.fps;

export const plaquage: FabriqueCouche = k => {
  const { Q, mix } = k, { acc, ab } = mix;
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  return {
    etat: [],
    etapes: [{ ordre: ORDRE.PRISE, run(c) {
      const { q, t } = c;
      const duo = c.duo = (q.act === ACT_DUO_A || q.act === ACT_DUO_B) && q.ax !== undefined && (q.actT ?? -1) >= 0;
      if (!duo) return;
      // plaquage au sol : corps entier, image du clip, poids et part « allongée » de l'appui au sol
      const at = q.actT!, f = at * PRISE.fps, o4 = NB * 4; let fc: Clip, ff: number, flay: number, dw: number;
      if (q.act === ACT_DUO_B) { fc = DUO_B; ff = f; dw = sstep(0, 0.12, at) * (1 - sstep(DUO_FREE_S, DUO_FREE_S + 0.3, at)); flay = sstep(0.35, 0.7, at); }
      else { const two = f >= PRISE.ctrl; fc = two ? DUO_A2 : DUO_A; ff = two ? f - PRISE.ctrl : f; dw = sstep(0, 0.12, at) * (1 - sstep(DUO_END_S - 0.25, DUO_END_S, at)) * (q.aw ?? 1); flay = sstep(0.5, 0.8, at) * (1 - sstep(DUO_END_S - 1.3, DUO_END_S - 0.7, at)); }
      c.dw = dw;
      if (dw > 0.002) {
        mix.sample(fc, ff);
        for (let b = 0; b < NB; b++) Q[b].slerp(qa.set(ab[b * 4], ab[b * 4 + 1], ab[b * 4 + 2], ab[b * 4 + 3]).normalize(), dw);
        for (let kk = o4; kk < FS; kk++) acc[kk] += (ab[kk] - acc[kk]) * dw;
        // souffle et effort : un léger va-et-vient du buste (plus rapide chez la personne tenue)
        if (flay > 0.5) { qb.setFromAxisAngle(AZ, (q.act === ACT_DUO_A ? 0.02 * Math.sin(t * 2.6) : 0.014 * Math.sin(t * 4.4 + 1)) * dw * flay); for (let b = B.spine_02; b <= B.hand_r; b++) Q[b].premultiply(qb); }
        c.fall = flay * dw;
      }
    } }],
  };
};
