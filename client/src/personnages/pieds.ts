// Appui des pieds (T50 ; T59b, tiré de people.ts) : le pied posé reste à sa place dans le monde, petits pas à l'arrêt.
import * as THREE from 'three';
import { B } from './squelette';
import { ORDRE, type FabriqueCouche, type Pose } from './couche';

const STEP_T = 0.3, STEP_LIFT = 0.06, STEP_D = 0.12, STEP_Y = 0.5;   // T50 : petit pas à l'arrêt (durée s, levée m, écart m et cap rad qui le déclenchent)

export const pieds: FabriqueCouche = k => {
  const { n, Q, P } = k;
  // T50 : appui des pieds. Pendant l'appui (cheville à sa hauteur de repos), la cheville reste à sa place dans le monde (deux os de la jambe
  // résolus analytiquement, le pied garde l'orientation du clip et son cap du moment où il s'est posé) ; hors appui l'écart avec le clip se
  // résorbe en l'air ; à l'arrêt, un écart trop grand (virage sur place, poussée) se rattrape par un petit pas, un pied après l'autre.
  // État par pied : écart affiché − clip (fO, m, dans le monde), point tenu (fL : cheville ou avant du pied, le plus bas, fPt), écart de cap (fY),
  // pas en cours (fSt, 0→1, −1 sinon ; à partir de n × 2 : pas rapide, 0,21 s, pour un grand écart, demi-tour), position du clip à l'image précédente (fW, repère du modèle, et racine fR : un pied qui file au ras du sol n'est pas un appui ;
  // la vitesse vers l'avant est prise au cap actuel, pour qu'un pivot du corps ne compte pas comme un mouvement du pied).
  const fO = new Float32Array(n * 4), fL = new Float32Array(n * 4), fY = new Float32Array(n * 2), fLH = new Float32Array(n * 2), fLk = new Uint8Array(n * 2), fSt = new Float32Array(n * 4).fill(-1), fS0 = new Float32Array(n * 6), fPt = new Uint8Array(n * 2), fW = new Float32Array(n * 8), fR = new Float32Array(n * 2);
  // T73 : debout, les deux pieds sont à plat au sol. Un maintien écrit sur le squelette du profil 0 (jambe libre pliée) laisse sinon le pied libre
  // d'un autre profil en l'air de quelques cm, donc non tenu : il glissait pendant les bascules du poids. fG : part de cette remise à plat par pied.
  const fG = new Float32Array(n * 2);
  const LEGS = [[B.thigh_l, B.calf_l, B.foot_l, B.ball_l], [B.thigh_r, B.calf_r, B.foot_r, B.ball_r]], AY = new THREE.Vector3(0, 1, 0);
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vN = new THREE.Vector3(), vT = new THREE.Vector3(), qi = new THREE.Quaternion();
  const pieds = (i: number, R: THREE.Vector3[], q: Pose, dt: number, fresh: boolean, on: boolean, standing: boolean, sp: number, lg: number) => {
    const ch = Math.cos(q.h), sh = Math.sin(q.h); let stepping = fSt[i * 2] >= 0 && fSt[i * 2] < 0.5 || fSt[i * 2 + 1] >= 0 && fSt[i * 2 + 1] < 0.5;   // l'autre pied peut partir à mi-pas
    for (let s = 0; s < 2; s++) {
      const [th, ca, ft, bl] = LEGS[s], j = i * 2 + s, k = j * 2, ax = P[ft].x, az = P[ft].z;
      const wx = q.x + ax * ch + az * sh, wz = -q.y - ax * sh + az * ch;   // cheville du clip dans le monde
      const bx = q.x + P[bl].x * ch + P[bl].z * sh, bz = -q.y - P[bl].x * sh + P[bl].z * ch, hA = P[ft].y - R[ft].y, hB = P[bl].y - R[bl].y;
      const pb = hB < hA - 0.005 ? 1 : 0, px = pb ? bx : wx, pz = pb ? bz : wz, w4 = j * 4 + pb * 2;
      const mx = (pb ? P[bl].x : ax) - fW[w4], mz = (pb ? P[bl].z : az) - fW[w4 + 1], rdx = q.x - fR[i * 2], rdy = q.y - fR[i * 2 + 1];
      const vp = dt > 0 && !fresh ? ((rdx + mx * ch + mz * sh) * ch + (rdy + mx * sh - mz * ch) * sh) / dt : 0;   // vers l'avant seulement : un pied d'appui que le clip recule est tenu
      fW[j * 4] = ax; fW[j * 4 + 1] = az; fW[j * 4 + 2] = P[bl].x; fW[j * 4 + 3] = P[bl].z;
      let ox = fO[k], oz = fO[k + 1], y = fY[j], lift = 0;
      const gT = standing && on ? 1 : 0, g = fG[j] = fresh ? gT : fG[j] + (gT - fG[j]) * (1 - Math.exp(-dt * (gT ? 8 : 20))), uF = Math.max(0, Math.min(1, (hA - 0.03) / 0.05)), dyF = -hA * g * (1 - uF * uF * (3 - 2 * uF));   // un pied levé de plus de 8 cm (pas, coup de pied) est libre
      if (fresh || ox * ox + oz * oz > 1) { ox = oz = y = 0; fLk[j] = 0; fSt[j] = -1; }   // nouvelle personne ou téléportée
      if (!on) { fLk[j] = 0; fSt[j] = -1; const d = Math.exp(-dt * 12); ox *= d; oz *= d; y *= d; }
      else if (fSt[j] >= 0) {   // petit pas : le pied quitte sa place (tenue dans le monde), rejoint le clip et se repose en 0,3 s (levé de 6 cm à mi-course)
        const u = fSt[j] = Math.min(1, fSt[j] + dt / (fSt[j + n * 2] > 0 ? STEP_T * 0.7 : STEP_T)), m = Math.max(0, Math.min(1, (u - 0.15) / 0.7)), w = 1 - m * m * (3 - 2 * m);
        ox = (fS0[j * 3] - wx) * w; oz = (fS0[j * 3 + 1] - wz) * w; y = Math.atan2(Math.sin(fS0[j * 3 + 2] - q.h), Math.cos(fS0[j * 3 + 2] - q.h)) * w; lift = STEP_LIFT * Math.sqrt(Math.sin(Math.PI * u));
        if (u >= 1) { fSt[j] = -1; fLk[j] = 1; fPt[j] = pb; fL[k] = px; fL[k + 1] = pz; fLH[j] = q.h; }
      } else if (Math.min(hA, hB) + dyF < (fLk[j] ? 0.035 : 0.02) && vp < 1.5 + sp) {   // appui : tenu (le talon se lève : l'avant du pied prend le relais, sans saut)
        if (!fLk[j]) fLH[j] = q.h + y;
        // le pied tourne de son écart de cap autour de la cheville : l'avant du pied tenu en tient compte (rp : cheville → avant du pied, tourné)
        y = Math.atan2(Math.sin(fLH[j] - q.h), Math.cos(fLH[j] - q.h)); const cy = Math.cos(y), sy = Math.sin(y), rx = px - wx, rz = pz - wz, rpx = rx * cy + rz * sy, rpz = rz * cy - rx * sy;
        if (!fLk[j] || fPt[j] !== pb) { fLk[j] = 1; fPt[j] = pb; fL[k] = wx + ox + rpx; fL[k + 1] = wz + oz + rpz; }
        ox = fL[k] - rpx - wx; oz = fL[k + 1] - rpz - wz;
        const e2 = ox * ox + oz * oz;
        if (standing ? !stepping && (e2 > STEP_D * STEP_D || Math.abs(y) > STEP_Y) : e2 > 0.09) { fLk[j] = 0; if (standing) { fS0[j * 3] = wx + ox; fS0[j * 3 + 1] = wz + oz; fS0[j * 3 + 2] = fLH[j]; fSt[j] = 0; fSt[j + n * 2] = Math.abs(y) > 1 || e2 > 0.09 ? 1 : 0; stepping = true; } }
      } else { fLk[j] = 0; const d = Math.exp(-dt * 10); ox *= d; oz *= d; y *= d; }   // en l'air : l'écart se résorbe
      fO[k] = ox; fO[k + 1] = oz; fY[j] = y;
      // T76 : chaque pied à `lg` m au moins de la ligne médiane du corps (étreinte : les pieds des deux s'intercalent), glissé avec le poids du geste
      const sg = Math.sign(R[ft].z), tz = az + ox * sh + oz * ch, dz = lg > 0 ? sg * Math.max(0, lg - sg * tz) : 0;
      if (ox * ox + oz * oz < 1e-8 && Math.abs(y) < 1e-4 && lift === 0 && dyF > -1e-4 && !dz) continue;
      // cible de la cheville (repère du modèle), puis jambe à deux os : plier le genou à la bonne distance, puis tourner la jambe depuis la hanche
      vT.set(ax + ox * ch - oz * sh, P[ft].y + lift + dyF, tz + dz);
      const H = P[th], K = P[ca], a = K.distanceTo(H), b = P[ft].distanceTo(K);
      const d = Math.max(Math.abs(a - b) + 1e-3, Math.min((a + b) * 0.999, vT.distanceTo(H)));
      vA.copy(H).sub(K); vB.copy(P[ft]).sub(K); vN.crossVectors(vA, vB);
      if (vN.lengthSq() > 1e-10) { qi.setFromAxisAngle(vN.normalize(), Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b)))) - vA.angleTo(vB)); Q[ca].premultiply(qi); }
      vA.copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca]).add(K).sub(H); qi.setFromUnitVectors(vA.normalize(), vB.copy(vT).sub(H).normalize());
      Q[th].premultiply(qi); Q[ca].premultiply(qi);
      if (y !== 0) { qi.setFromAxisAngle(AY, y); Q[ft].premultiply(qi); Q[bl].premultiply(qi); }
      P[ca].copy(R[ca]).sub(R[th]).applyQuaternion(Q[th]).add(H); P[ft].copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca]).add(P[ca]); P[bl].copy(R[bl]).sub(R[ft]).applyQuaternion(Q[ft]).add(P[ft]);
    }
    fR[i * 2] = q.x; fR[i * 2 + 1] = q.y;
  };
  return {
    etapes: [{ ordre: ORDRE.PIEDS, run(c) {
      const { i, q, R } = c;
      pieds(i, R, q, c.dt, c.fresh, c.gs === 0 && c.dw === 0 && c.legA < 0.01 && !((q.lift ?? 0) > 0.01) && c.pendu < 0.01, c.move < 0.15, c.sp, c.large);
    } }],
  };
};
