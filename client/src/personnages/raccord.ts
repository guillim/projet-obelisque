// Raccord (T77, B168) : un geste retiré ou remplacé avant sa fin (coup coupé par un choc, une voiture, un départ) faisait sauter le corps
// en une image : mains à 0,9 m, pied d'un coup de pied à 1,3 m. À chaque changement de geste, l'écart entre la pose affichée à l'image
// précédente et la nouvelle pose est gardé, puis résorbé en DUREE s (fondu par inertie). Vaut pour tout geste (`act`) et toute boucle (`loop`),
// présents ou à venir ; un changement sans saut donne un écart nul. Rien n'est calculé hors de ces instants, sauf la copie de la pose.
import * as THREE from 'three';
import { B, NB } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';

const DUREE = 0.24;

export const raccord: FabriqueCouche = k => {
  const { n, Q, P } = k, N4 = NB * 4;
  // la clé compte le rang du mouvement capturé (`mvt`) par 4096 : au-delà de sept clips elle déborde de 16 bits, et le raccord repartirait à chaque image ;
  // 2^20 : sa marche à lui (`marche`, T1495)
  // par personne : pose affichée à l'image précédente (rotations, bassin), écart en cours, temps restant, geste et instant du geste précédents
  const prev = new Float32Array(n * N4), ecart = new Float32Array(n * N4), pp = new Float32Array(n * 3), pe = new Float32Array(n * 3);
  const reste = new Float32Array(n), cle = new Float32Array(n).fill(-1), at = new Float32Array(n);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  return {
    etat: [prev, ecart, pp, pe, reste, cle, at],
    etapes: [{ ordre: ORDRE.RACCORD, run(c) {
      const { i, q } = c, o = i * N4, pel = P[B.pelvis], a = q.act !== undefined && q.act >= 0 ? q.act : -1, t = q.actT ?? 0, key = a + 64 * ((q.loop ?? -1) + 1) + 4096 * ((q.mvt?.rang ?? -1) + 1) + (q.marche ? 1048576 : 0);
      if (c.fresh) reste[i] = 0;
      else if (key !== cle[i] || a >= 0 && t < at[i] - 0.05) {
        for (let b = 0; b < NB; b++) {
          const e = o + b * 4; qa.copy(Q[b]).invert(); qb.set(prev[e], prev[e + 1], prev[e + 2], prev[e + 3]).multiply(qa);
          const s = qb.w < 0 ? -1 : 1; ecart[e] = qb.x * s; ecart[e + 1] = qb.y * s; ecart[e + 2] = qb.z * s; ecart[e + 3] = qb.w * s;
        }
        pe[i * 3] = pp[i * 3] - pel.x; pe[i * 3 + 1] = pp[i * 3 + 1] - pel.y; pe[i * 3 + 2] = pp[i * 3 + 2] - pel.z; reste[i] = DUREE;
      }
      cle[i] = key; at[i] = t;
      if (reste[i] > 0) {
        const u = reste[i] = Math.max(0, reste[i] - c.dt), x = u / DUREE, w = x * x * (3 - 2 * x);
        if (w > 0) {
          for (let b = 0; b < NB; b++) { const e = o + b * 4; qa.set(ecart[e] * w, ecart[e + 1] * w, ecart[e + 2] * w, 1 - w + ecart[e + 3] * w).normalize(); Q[b].premultiply(qa); }
          pel.x += pe[i * 3] * w; pel.y += pe[i * 3 + 1] * w; pel.z += pe[i * 3 + 2] * w;
        }
      }
      for (let b = 0; b < NB; b++) { const e = o + b * 4, r = Q[b]; prev[e] = r.x; prev[e + 1] = r.y; prev[e + 2] = r.z; prev[e + 3] = r.w; }
      pp[i * 3] = pel.x; pp[i * 3 + 1] = pel.y; pp[i * 3 + 2] = pel.z;
    } }],
  };
};
