// Téléphone en main (T125, B4) : la personne regarde son téléphone, à l'arrêt comme en marchant. Bras droit plié, la main devant
// la poitrine, un peu en dedans de l'épaule ; nuque et tête penchées vers l'écran, avec de temps en temps un coup d'œil devant soi.
// Calculé (le pack n'a pas de clip), le bras ne balance plus. Tout geste passe par-dessus : le poids suit sa consigne à vitesse
// bornée, donc un coup, une chute ou un câlin qui coupe le geste le fait redescendre en 1 / COUPE s au lieu de sauter.
// Le boîtier est dessiné par crepes.ts dans la main (même maillage que les crêpes et les téléphones des selfies).
import * as THREE from 'three';
import { B, SUB, eul, sstep } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';
import { brasDroit } from './deux-os';

/** Vitesse maximale du poids (1/s) : sortir et ranger le téléphone prend une demi-seconde (SORT), un geste qui le coupe l'efface plus vite
 *  (COUPE) ; vitesses (m/s) entre lesquelles le geste s'efface : on ne lit pas en courant. */
const SORT = 2, COUPE = 3.5, FRAPPE = 6.5, V_LIT = 2.4, V_COURT = 3.6;
/** Bras et avant-bras dans le repère du corps (avant, haut, côté du bras) ; nuque et tête penchées (rad) ; lacet vers la main (rad). */
const TEL_U = [0.28, -0.95, 0.1], TEL_F = [0.72, 0.62, -0.3], NUQUE = 0.2, TETE = 0.24, LACET = 0.09;
/** Coup d'œil devant soi : toutes les PERIODE s (décalées par personne), la tête se relève de COUP (part du penché) pendant environ 1 s. */
const PERIODE = 6.5, COUP = 0.7;
/** Distance (m) gardée entre l'os du poignet et l'avant du tronc, mesuré sur le maillage au repos autour de la main. */
const GARDE = 0.115;

export const telephone: FabriqueCouche = k => {
  const { n, rest, Q } = k, w = new Float32Array(n), qa = new THREE.Quaternion();
  // Par modèle, à la première lecture : les deux rotations du bras. La pose est donnée par deux directions ; sur un buste épais la main
  // arrivait contre la poitrine (poignet à 0 cm de sa surface sur le profil 7), donc l'avant du tronc est mesuré sur le maillage au
  // repos à la hauteur de la main (15 cm au-dessus et au-dessous, bras exclus), et le poignet est avancé jusqu'à GARDE devant lui (bras par deux os, coude en bas et en dehors).
  const tab: { u: THREE.Quaternion; f: THREE.Quaternion; sr: number }[] = [];
  const poseDe = (pf: number) => tab[pf] ??= (() => {
    const R = rest[pf], S = R[B.upperarm_r], E0 = R[B.lowerarm_r], H0 = R[B.hand_r], sr = Math.sign(S.z) || -1;
    const u = new THREE.Vector3(TEL_U[0], TEL_U[1], sr * TEL_U[2]).normalize(), f = new THREE.Vector3(TEL_F[0], TEL_F[1], sr * TEL_F[2]).normalize();
    const W = S.clone().addScaledVector(u, S.distanceTo(E0)).addScaledVector(f, E0.distanceTo(H0)), pos = k.geo(pf).pos; let xc = -1e9;
    for (let j = 0; j < pos.length; j += 3) if (Math.abs(pos[j + 1] - W.y) < 0.15 && Math.abs(pos[j + 2]) < Math.abs(S.z) * 0.8) xc = Math.max(xc, pos[j]);
    if (W.x >= xc + GARDE) return { u: new THREE.Quaternion().setFromUnitVectors(E0.clone().sub(S).normalize(), u), f: new THREE.Quaternion().setFromUnitVectors(H0.clone().sub(E0).normalize(), f), sr };
    W.x = xc + GARDE; return { ...brasDroit(R, W, new THREE.Vector3(0.1, -1, sr * 0.5)), sr };
  })();
  return {
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) {
        const { i, q } = c;
        // Libre de son corps et de sa main droite : ni geste, ni prise, ni escalade, ni chute, ni ballon, ni selfie, ni crêpe, ni batte, ni boucle de concert
        const pris = c.duo || q.grimpe || q.act !== undefined || (q.tilt ?? 0) > 0 || (q.hang ?? 0) > 0 || q.selfie || q.huddle || q.hold || q.batte || q.hug || q.lull || q.loop !== undefined;
        // un coup : la main est à sa place au contact (0,2 s après le début), donc le poids est à zéro en 1 / FRAPPE s
        const cible = q.tel && !pris ? 1 - sstep(V_LIT, V_COURT, q.speed) : 0, bas = q.act !== undefined ? FRAPPE : pris ? COUPE : SORT;
        w[i] = c.fresh ? cible : w[i] + Math.max(-bas * c.dt, Math.min(SORT * c.dt, cible - w[i]));
      } },
      { ordre: ORDRE.TENUE, run(c) {
        const { i, pf } = c, p = w[i] * (1 - c.calin); if (p < 0.002) return;
        const z = poseDe(pf), s = p * p * (3 - 2 * p);
        Q[B.upperarm_r].slerp(z.u, s); Q[B.lowerarm_r].slerp(z.f, s); Q[B.hand_r].slerp(z.f, s);
        // la tête : penchée vers l'écran, relevée un instant de temps en temps (bosse lisse d'une seconde dans la période)
        const u = (c.t + i * 1.37) / PERIODE, f = u - Math.floor(u), bas = s * (1 - COUP * sstep(0, 0.07, f) * (1 - sstep(0.1, 0.17, f)));
        eul(qa, 0, 0, -NUQUE * bas); for (const b of SUB[B.neck_01]) Q[b].premultiply(qa);
        eul(qa, 0, -z.sr * LACET * bas, -TETE * bas); Q[B.head].premultiply(qa);
      } },
    ],
  };
};
