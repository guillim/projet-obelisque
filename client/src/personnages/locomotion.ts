// Allure (T59b, tiré de people.ts) : attente, marche, petite foulée et sprint mélangés selon la vitesse, cycle de pas mené par la
// distance parcourue, arrêt sur un pas complet, boucle du concert à l'arrêt ; virage et élan (le corps penche).
import * as THREE from 'three';
import { B, CLIPS, LOOPC, SUB, AX, eul, sstep } from './squelette';
import { creerMaintiens } from './maintiens';
import { ORDRE, type FabriqueCouche } from './couche';

// Phases du cycle de pas où les deux pieds sont côte à côte (mesurées sur « marche ») : un arrêt finit là, un départ en part
const STEP_REST = [0.25, 0.75];
const WALK = CLIPS.marche, JOG = CLIPS.trot, RUN = CLIPS.course;
// Virage en course : part de l'inclinaison prise par chaque vertèbre, bras intérieur rentré
const BEND: [number, number][] = [[B.spine_01, 0.25], [B.spine_02, 0.25], [B.spine_03, 0.2]], TUCK = 1.1;

export const locomotion: FabriqueCouche = k => {
  const { n, Q, mix } = k;
  const cyc = new Float32Array(n), spd = new Float32Array(n), lx = new Float32Array(n), ly = new Float32Array(n);
  // T3 : cap précédent, vitesse de rotation et accélération lissées (inclinaisons)
  const lh = new Float32Array(n), yawR = new Float32Array(n), acl = new Float32Array(n);
  const qb = new THREE.Quaternion();
  let dist = 0, wW = 0, wJ = 0, wR = 0;
  // Maintiens à l'arrêt (T73) : qui se tient comment et le passage d'un maintien à l'autre, dans maintiens.ts
  const maintiens = creerMaintiens(n, mix, Q);
  return {
    debug(i, cycle) { cyc[i] = cycle; },
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) {
        const { i, q, dt, fresh } = c;
        // Distance parcourue depuis la dernière image de cette personne
        dist = Math.hypot(q.x - lx[i], q.y - ly[i]); if (fresh || dist > 1.5) dist = 0;
        if ((q.x - lx[i]) * Math.cos(q.h) + (q.y - ly[i]) * Math.sin(q.h) < -0.5 * dist) dist = -dist;   // repoussé en arrière : le cycle de pas se joue à l'envers
        lx[i] = q.x; ly[i] = q.y;
        const sp0 = spd[i]; spd[i] += (q.speed - spd[i]) * c.ease(9);
        // Virage et élan : vitesse de rotation du cap et accélération, lissées (lues plus bas pour pencher le corps)
        let dh = q.h - lh[i]; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); lh[i] = q.h;
        yawR[i] += ((dt > 0 ? Math.max(-6, Math.min(6, dh / dt)) : 0) - yawR[i]) * (fresh ? 1 : c.ease(7)); acl[i] += ((dt > 0 ? (spd[i] - sp0) / dt : 0) - acl[i]) * (fresh ? 1 : c.ease(6));
        c.sp = spd[i];
      } },
      { ordre: ORDRE.ALLURE, run(c) {
        const { i, q, dt, hipH, sp } = c;
        // Marche et course : le cycle avance avec la distance parcourue (une foulée du clip = sa longueur réelle à l'échelle du profil), les pieds ne glissent donc pas
        // Trois allures : marche, petite foulée, sprint (gardé pour la vitesse de pointe), fondues deux à deux sur des plages de vitesse étroites
        const vW = WALK.speed * hipH, vJ = JOG.speed * hipH, vR = RUN.speed * hipH, u1 = sstep(1.55 * vW, 0.74 * vJ, sp), u2 = sstep(1.3 * vJ, 0.86 * vR, sp);
        wW = 1 - u1; wJ = u1 * (1 - u2); wR = u1 * u2; const stride = vW * WALK.dur * wW + vJ * JOG.dur * wJ + vR * RUN.dur * wR;
        cyc[i] = ((cyc[i] + dist / stride) % 1 + 1) % 1;
        const move = c.move = sstep(0.08, 0.5 * vW, sp);
        // Arrêt : le pas en cours se termine jusqu'aux pieds côte à côte (phases STEP_REST du cycle) au lieu de glisser vers l'attente,
        // et le départ suivant part de là, d'un vrai premier pas. Seulement en ralentissant ou à l'arrêt, sous l'allure de marche.
        if (move < 1 && q.speed < sp - 0.02 || q.speed < 0.05) { const cc = cyc[i], tg = cc <= STEP_REST[0] ? STEP_REST[0] : cc <= STEP_REST[1] ? STEP_REST[1] : STEP_REST[0] + 1; cyc[i] = (cc + Math.min(tg - cc, dt * 1.7)) % 1; }
      } },
      { ordre: ORDRE.BASE, run(c) {
        const { i, q, sol, move } = c;
        const live = (1 - sol) * (1 - c.berce), lp = q.loop !== undefined && q.loop >= 0 ? LOOPC[q.loop] : null, w0 = live * (1 - move);
        if (lp) mix.add(lp, (q.loopT ?? 0) * lp.n, w0);   // concert (T24) : la boucle remplace l'attente
        maintiens.base(c, w0, !!lp);
        mix.add(WALK, cyc[i] * WALK.n, live * move * wW);
        mix.add(JOG, cyc[i] * JOG.n, live * move * wJ);
        mix.add(RUN, cyc[i] * RUN.n, live * move * wR);
      } },
      { ordre: ORDRE.BRAS, run(c) { maintiens.bras(c); } },
      { ordre: ORDRE.VIRAGE, run(c) {
        const { i, sp, move, sol, dw } = c;
        // Virage : tout le corps penche vers l'intérieur, autour des pieds, d'autant plus qu'il va vite (tan θ = v ω / g, adouci et plafonné) ;
        // la tête compense à moitié (regard à l'horizontale) et regarde vers où l'on tourne. Élan : penché en avant en accélérant, en arrière en freinant.
        // En course (rk : part de sprint, demi-part de petite foulée) l'inclinaison se répartit : le bassin n'en porte que la moitié autour des pieds,
        // la colonne se courbe (épaules un peu plus penchées que le corps entier), la tête revient vers l'horizontale et le bras intérieur se rentre.
        const lean = c.lean = (1 - dw) * move * (1 - sol) * Math.max(-1, Math.min(1, Math.atan(0.55 * sp * yawR[i] / 9.8) / (0.07 + 0.025 * sp))) * (0.07 + 0.025 * sp);
        c.pitch = (1 - dw) * (1 - sol) * Math.max(-0.08, Math.min(0.12, 0.02 * acl[i]));
        const look = move * (1 - sol) * Math.max(-0.3, Math.min(0.3, 0.12 * yawR[i]));
        const rk = c.rk = lean !== 0 ? wR + 0.5 * wJ : 0;
        if (rk > 0.01) {
          for (const [b, f] of BEND) { qb.setFromAxisAngle(AX, -f * lean * rk); for (const kk of SUB[b]) Q[kk].premultiply(qb); }
          qb.setFromAxisAngle(AX, -TUCK * lean * rk); for (const kk of SUB[lean > 0 ? B.upperarm_l : B.upperarm_r]) Q[kk].premultiply(qb);
        }
        if (lean !== 0 || look !== 0) { eul(qb, (0.5 + 0.4 * rk) * lean, look, 0); Q[B.head].premultiply(qb); }
      } },
    ],
  };
};
