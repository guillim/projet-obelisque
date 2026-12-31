// La tête se tourne vers la personne regardée (T119, B70) : les yeux des corps du paquet ne bougent pas, et sur les autres le regard
// seul (visage.ts) ne se voit pas à la caméra de jeu. Même règle que le regard : la personne visible la plus proche à moins de RAYON m,
// dans un cône devant soi, positions de l'image précédente ; seulement pour qui était détaillé à l'image précédente.
// Le cou prend PART_COU de l'angle, la tête le reste ; l'angle rejoint sa consigne à vitesse bornée (VIT), donc changer de personne
// regardée, la perdre ou commencer un geste ne fait jamais sauter la tête. On garde la personne regardée un peu au-delà du rayon et
// du cône (GARDE_R, GARDE_COS2), et une autre ne la remplace que nettement plus proche (PREF) : pas de va-et-vient entre deux voisins.
import * as THREE from 'three';
import { B, sstep, tourner } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';
import { FIN_COUP } from './batte';
import { enReaction } from './reaction';

/** Rayons (m) pour commencer et pour garder ; cos² du demi-cône pour commencer (±75°) et garder (±85°) ; part de l'angle vers la
 *  personne que prend la tête, plafond (rad), part du cou, vitesse (rad/s) ; une autre personne remplace si son d² < PREF × celui en cours. */
export const RAYON = 4, GARDE_R = 4.6, CONE_COS2 = 0.07, GARDE_COS2 = 0.008, PART = 0.5, MAX = 0.6, PART_COU = 0.4, VIT = 2.5, PREF = 0.75;
const AY = new THREE.Vector3(0, 1, 0);

export const regard: FabriqueCouche = k => {
  const { n, vis, px, pz, wasNear, Q } = k;
  const ang = new Float32Array(n), vers = new Int16Array(n).fill(-1), qa = new THREE.Quaternion();
  return {
    etat: [ang, vers],
    etapes: [{ ordre: ORDRE.TENUE + 2, run(c) {
      const { i, q } = c; let cible = 0;
      // Libre de sa tête : ni geste, ni coup de batte (la tête reste sur ce que vise la batte), ni escalade, ni prise, ni chute, ni ballon, ni selfie, ni boucle du concert (on y regarde la scène) ; en courant on regarde devant soi
      const libre = c.duo || q.grimpe || (q.batteT ?? FIN_COUP) < FIN_COUP || q.act !== undefined || (q.tilt ?? 0) > 0 || (q.hang ?? 0) > 0 || q.selfie || q.huddle || q.tel || q.carac !== undefined || q.loop !== undefined || enReaction(q) ? 0 : (1 - c.calin) * (1 - sstep(2.2, 4, c.sp));
      if (c.fresh) { vers[i] = -1; ang[i] = 0; }
      if (wasNear[i] && libre > 0) {
        const ch = Math.cos(c.rh), sh = Math.sin(c.rh), t0 = vers[i]; let best = 1e9, gf = 0, gl = 0, qui = -1;
        for (let j = 0; j < n; j++) {
          if (j === i || !vis[j]) continue;
          const dx = px[j] - q.x - (q.porteX ?? 0), dy = -pz[j] - q.y - (q.porteY ?? 0), d2 = dx * dx + dy * dy, r = j === t0 ? GARDE_R : RAYON; if (d2 >= r * r || d2 < 0.04) continue;
          const f = dx * ch + dy * sh; if (f < 0 || f * f < (j === t0 ? GARDE_COS2 : CONE_COS2) * d2) continue;
          const e = j === t0 ? d2 * PREF : d2; if (e < best) { best = e; gf = f; gl = dy * ch - dx * sh; qui = j; }
        }
        vers[i] = qui; if (qui >= 0) cible = Math.max(-MAX, Math.min(MAX, Math.atan2(gl, gf) * PART)) * libre;
      } else vers[i] = -1;
      ang[i] += Math.max(-VIT * c.dt, Math.min(VIT * c.dt, cible - ang[i]));
      const a = ang[i]; if (Math.abs(a) < 0.002) return;
      // autour de la verticale du corps : un angle positif tourne vers la gauche (avant +x, gauche −z)
      qa.setFromAxisAngle(AY, a * PART_COU); tourner(Q, B.neck_01, qa);
      qa.setFromAxisAngle(AY, a * (1 - PART_COU)); tourner(Q, B.head, qa);
    } }],
  };
};
