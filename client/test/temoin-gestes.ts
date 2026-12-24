// La couche des gestes telle qu'elle était avant T241 (B308) : même entrée pour tout le corps, quelle que soit la course. Témoin de
// t241-pied.test.ts : sans course, les coups, chocs et plaquages doivent donner la même pose au bit près ; après un demi-tour, les mêmes jambes.
import * as THREE from 'three';
import { NB, FS, UPPER } from '../src/personnages/squelette';
import { ORDRE, type FabriqueCouche } from '../src/personnages/couche';
import type * as Gestes from '../src/personnages/gestes';

export const temoin = ({ ACTS, ACT_FALL }: typeof Gestes): FabriqueCouche => k => {
  const { Q, mix } = k, { acc, ab } = mix, qa = new THREE.Quaternion();
  return { etat: [], etapes: [{ ordre: ORDRE.GESTE, run(c) {
    const { q } = c, A = !c.duo && q.act !== undefined && q.act >= 0 && q.act < ACTS.length ? ACTS[q.act] : null;
    if (!A || c.avant && q.act === ACT_FALL) return;
    const at = q.actT ?? 0, len = A.clip.dur / A.rate, o4 = NB * 4; if (at < 0 || at >= len) return;
    const aw = Math.min(1, at / A.in) * (A.out ? Math.min(1, (len - at) / A.out) : 1), u = at * A.rate / A.clip.dur; mix.sample(A.clip, ('rev' in A ? 1 - u : u) * (A.clip.n - 1));
    const lw = aw * (A.full ? 1 : Math.max(1 - c.move, A.legs ?? 0)); c.legA = lw;
    for (let b = 0; b < NB; b++) { const w = UPPER[b] ? aw : lw; if (w > 0.002) Q[b].slerp(qa.set(ab[b * 4], ab[b * 4 + 1], ab[b * 4 + 2], ab[b * 4 + 3]).normalize(), w); }
    for (let kk = o4; kk < FS; kk++) acc[kk] += (ab[kk] - acc[kk]) * lw;
    if (A.full && !('feet' in A)) c.fall = aw;
  } }] };
};
