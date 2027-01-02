// Appui des pieds (T50 ; T59b, tiré de people.ts) : le pied posé reste à sa place dans le monde, petits pas à l'arrêt.
import * as THREE from 'three';
import { B, sstep } from './squelette';
import { ORDRE, type FabriqueCouche, type Pose } from './couche';
import { hypot } from '@shared/maths';

const STEP_T = 0.3, STEP_LIFT = 0.06, STEP_D = 0.12, STEP_Y = 0.5;   // T50 : petit pas à l'arrêt (durée s, levée m, écart m et cap rad qui le déclenchent)
// T99 (B160) : pas de freinage. Qui s'arrête net en courant (vitesse lissée encore au-dessus de V_FREIN quand la simulation est tombée
// sous V_ARRET) ne laisse plus ses pieds suivre le clip qui revient vers l'attente : le pied en l'air part de là où il est et va se
// poser à sa place en T_FREIN s, en arc, puis reste à plat ; le pied d'appui reste tenu et rejoint par un petit pas. Repartir
// (V_REPART, au-dessus de V_ARRET : pas de battement au seuil) rend aussitôt les pieds au clip.
const V_FREIN = 2.2, V_ARRET = 0.5, V_REPART = 0.7, T_FREIN = 0.3;
// T272 : écart et ouverture des pieds de l'aplomb (aplomb.ts : Ctx.ecart, ouvG, ouvD). Par pied, fE (m, vers l'extérieur) et fV (rad)
// s'ajoutent à la place et au cap « du clip » ; ils ne changent que pied en l'air (au plus V_ECART m/s et V_OUVRE rad/s, rien sous
// H_BAS de haut, tout au-dessus de H_HAUT), au départ d'un petit pas ou d'un pas de freinage (le pied se pose à sa place écartée),
// ou sur une personne nouvelle. Un pied tenu garde les siens : ni l'arrivée de l'aplomb ni son départ ne le font glisser ou pivoter.
// Posé trop serré (le pied a fini la marche avant d'avoir tout son écart), il va à sa place par un petit pas une fois la personne
// installée (`manque` : ce qui doit manquer, m ; 0 : pas encore) ; un pas court se lève moins (LEVE_D : longueur du pas levé en entier ;
// jamais sous LEVE_MIN de la levée : à 3 cm le pied quitte franchement le sol, plus bas le pas se lit comme un pied qui glisse).
const V_ECART = 0.7, V_OUVRE = 3, H_BAS = 0.015, H_HAUT = 0.05, LEVE_D = 0.1, LEVE_MIN = 0.5;

// T1471 : un mouvement capturé pose ses pieds sans glisser ; il suffit que le pied avance à 1 m/s (1,5 + SP_MVT) pour qu'il soit parti. À la
// vitesse de la marche (2,5 à 2,9 m/s), le pied lent d'un départ ou d'un dernier pas restait tenu, puis rattrapait tout en une image.
const SP_MVT = -0.5;

export const pieds: FabriqueCouche = k => {
  const { n, Q, P } = k;
  // T50 : appui des pieds. Pendant l'appui (cheville à sa hauteur de repos), la cheville reste à sa place dans le monde (deux os de la jambe
  // résolus analytiquement, le pied garde l'orientation du clip et son cap du moment où il s'est posé) ; hors appui l'écart avec le clip se
  // résorbe en l'air ; à l'arrêt, un écart trop grand (virage sur place, poussée) se rattrape par un petit pas, un pied après l'autre.
  // État par pied : écart affiché − clip (fO, m, dans le monde), point tenu (fL : cheville ou avant du pied, le plus bas, fPt), écart de cap (fY),
  // pas en cours (fSt, 0→1, −1 sinon ; à partir de n × 2 : sa durée en s, 0,21 pour un grand écart ou un demi-tour), position du clip à l'image précédente (fW, repère du modèle, et racine fR : un pied qui file au ras du sol n'est pas un appui ;
  // la vitesse vers l'avant est prise au cap actuel, pour qu'un pivot du corps ne compte pas comme un mouvement du pied).
  const fO = new Float32Array(n * 4), fL = new Float32Array(n * 4), fY = new Float32Array(n * 2), fLH = new Float32Array(n * 2), fLk = new Uint8Array(n * 2), fSt = new Float32Array(n * 4).fill(-1), fS0 = new Float32Array(n * 6), fPt = new Uint8Array(n * 2), fW = new Float32Array(n * 8), fR = new Float32Array(n * 2);
  // T73 : debout, les deux pieds sont à plat au sol. Un maintien écrit sur le squelette du profil 0 (jambe libre pliée) laisse sinon le pied libre
  // d'un autre profil en l'air de quelques cm, donc non tenu : il glissait pendant les bascules du poids. fG : part de cette remise à plat par pied.
  const fG = new Float32Array(n * 2), fE = new Float32Array(n * 2), fV = new Float32Array(n * 2), fSl = new Float32Array(n * 2).fill(1);
  // T99 : fr, la personne freine ; fA, par pied, part « posé de force » (hauteur du clip effacée, pied remis à plat), gardée jusqu'à la fin du freinage
  const fr = new Uint8Array(n), fA = new Float32Array(n * 2), vP = new THREE.Vector3(), qp = new THREE.Quaternion(), ID = new THREE.Quaternion();
  const LEGS = [[B.thigh_l, B.calf_l, B.foot_l, B.ball_l], [B.thigh_r, B.calf_r, B.foot_r, B.ball_r]], AY = new THREE.Vector3(0, 1, 0);
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vN = new THREE.Vector3(), vT = new THREE.Vector3(), qi = new THREE.Quaternion();
  const pieds = (i: number, R: THREE.Vector3[], q: Pose, h: number, dt: number, fresh: boolean, on: boolean, standing: boolean, sp: number, lg: number, frein: boolean, ex: number, delie: number, manque: number, ec: number, ouG: number, ouD: number) => {
    const ch = Math.cos(h), sh = Math.sin(h); let stepping = fSt[i * 2] >= 0 && fSt[i * 2] < 0.5 || fSt[i * 2 + 1] >= 0 && fSt[i * 2 + 1] < 0.5;   // l'autre pied peut partir à mi-pas
    for (let s = 0; s < 2; s++) {
      const G = LEGS[s], th = G[0], ca = G[1], ft = G[2], bl = G[3], j = i * 2 + s, k = j * 2, sg = Math.sign(R[ft].z), hA = P[ft].y - R[ft].y, hB = P[bl].y - R[bl].y;
      const gT = standing && on ? 1 : 0, g = fG[j] = fresh ? gT : fG[j] + (gT - fG[j]) * (1 - Math.exp(-dt * (gT ? 8 : 20))), uF = Math.max(0, Math.min(1, (hA - 0.03) / 0.05)), plat = g * (1 - uF * uF * (3 - 2 * uF));   // un pied levé de plus de 8 cm (pas, coup de pied) est libre
      if (!frein || !on || fresh) fA[j] = fresh ? 0 : fA[j] * Math.exp(-dt * 12);
      let dyF = -hA * Math.max(plat, fA[j]);
      // T272 : écart voulu de ce pied (dV, ce qui manque à la cheville du clip pour être à `ec` de la ligne médiane) et ouverture voulue (oV)
      const dV = Math.max(0, ec - sg * P[ft].z * ex), oV = s ? ouD : ouG;
      if (fresh) { fE[j] = dV; fV[j] = oV; }
      else if (!on) { if (fE[j] > ec) fE[j] = ec; if (ec <= 0) fV[j] *= Math.exp(-dt * 12); }
      else if (fSt[j] < 0 && !fLk[j]) { const u = dt * sstep(H_BAS, H_HAUT, Math.min(hA, hB) + dyF); fE[j] += Math.max(-u * V_ECART, Math.min(u * V_ECART, dV - fE[j])); fV[j] += Math.max(-u * V_OUVRE, Math.min(u * V_OUVRE, oV - fV[j])); }
      const yv = fV[j], ax = P[ft].x * ex, az = P[ft].z * ex + sg * fE[j], blx = P[bl].x * ex, blz = P[bl].z * ex + sg * fE[j];   // T220 (B300) : en mètres du monde (corps dessiné à l'échelle ex)
      const wx = q.x + ax * ch + az * sh, wz = -q.y - ax * sh + az * ch;   // cheville du clip dans le monde
      const bx = q.x + blx * ch + blz * sh, bz = -q.y - blx * sh + blz * ch;
      // T411 : posé de force, le pied est dessiné à plat : c'est sa cheville qui tient (l'avant du pied du clip, talon encore levé, reculait de 10 cm en se posant)
      const pb = hB < hA - 0.005 && fA[j] < 0.5 ? 1 : 0, px = pb ? bx : wx, pz = pb ? bz : wz, w4 = j * 4 + pb * 2;
      const mx = (pb ? blx : ax) - fW[w4], mz = (pb ? blz : az) - fW[w4 + 1], rdx = q.x - fR[i * 2], rdy = q.y - fR[i * 2 + 1];
      const vp = dt > 0 && !fresh ? ((rdx + mx * ch + mz * sh) * ch + (rdy + mx * sh - mz * ch) * sh) / dt : 0;   // vers l'avant seulement : un pied d'appui que le clip recule est tenu
      fW[j * 4] = ax; fW[j * 4 + 1] = az; fW[j * 4 + 2] = blx; fW[j * 4 + 3] = blz;
      let ox = fO[k], oz = fO[k + 1], y = fY[j], lift = 0;
      if (fresh || ox * ox + oz * oz > 1) { ox = oz = y = 0; fLk[j] = 0; fSt[j] = -1; }   // nouvelle personne ou téléportée
      if (!on) { fLk[j] = 0; fSt[j] = -1; const d = Math.exp(-dt * 12); ox *= d; oz *= d; y *= d; }
      else if (fSt[j] >= 0) {   // petit pas : le pied quitte sa place (tenue dans le monde), rejoint le clip et se repose en 0,3 s (levé de 6 cm à mi-course)
        const u = fSt[j] = Math.min(1, fSt[j] + dt / fSt[j + n * 2]), m = Math.max(0, Math.min(1, (u - 0.15) / 0.7)), w = 1 - m * m * (3 - 2 * m);
        ox = (fS0[j * 3] - wx) * w; oz = (fS0[j * 3 + 1] - wz) * w; y = Math.atan2(Math.sin(fS0[j * 3 + 2] - h), Math.cos(fS0[j * 3 + 2] - h)) * w; lift = STEP_LIFT * fSl[j] * Math.sqrt(Math.sin(Math.PI * u));
        if (frein) { fA[j] = Math.max(fA[j], 1 - w); dyF = -hA * Math.max(plat, fA[j]); }
        if (u >= 1) { const cv = Math.cos(yv), sv = Math.sin(yv), rx = px - wx, rz = pz - wz; fSt[j] = -1; fLk[j] = 1; fPt[j] = pb; fL[k] = wx + rx * cv + rz * sv; fL[k + 1] = wz + rz * cv - rx * sv; fLH[j] = h; }
      } else if (Math.min(hA, hB) + dyF < (fLk[j] ? 0.035 : 0.02) && vp < 1.5 + sp) {   // appui : tenu (le talon se lève : l'avant du pied prend le relais, sans saut)
        if (!fLk[j]) fLH[j] = h + y;
        // le pied tourne de son écart de cap autour de la cheville : l'avant du pied tenu en tient compte (rp : cheville → avant du pied, tourné)
        y = Math.atan2(Math.sin(fLH[j] - h), Math.cos(fLH[j] - h)); const cy = Math.cos(y + yv), sy = Math.sin(y + yv), rx = px - wx, rz = pz - wz, rpx = rx * cy + rz * sy, rpz = rz * cy - rx * sy;
        if (!fLk[j] || fPt[j] !== pb) { fLk[j] = 1; fPt[j] = pb; fL[k] = wx + ox + rpx; fL[k + 1] = wz + oz + rpz; }
        ox = fL[k] - rpx - wx; oz = fL[k + 1] - rpz - wz;
        // T220 (B390) : près de rendre sa place à un corps de foule, qui joue le clip sans tenir ses pieds, le point tenu rejoint le clip peu à
        // peu (le pied s'en écarte de 5 à 13 cm) ; qui s'arrête pendant ce temps garde le pied là où il est
        if (delie > 0) { const r = Math.exp(-dt * delie); ox *= r; oz *= r; fL[k] = wx + ox + rpx; fL[k + 1] = wz + oz + rpz; }
        // T272 : debout et installé, le pied dessiné à plus de `manque` en deçà de son écart y va d'un seul pas (mesuré sur le pied, pas sur
        // le clip : un maintien qui déplace un peu la cheville du clip ne fait partir personne) ; de même le pied resté plus écarté que
        // voulu (étreinte reçue debout) revient d'un pas
        // T303 : un pied tenu lâche à 30 cm du clip ; à 40 cm pour qui vient de s'arrêter (la marche s'efface encore) : sinon les deux pieds
        // lâchaient à la même image et filaient ensemble, 5 cm par image ; une fois debout, un petit pas les ramène l'un après l'autre
        const e2 = ox * ox + oz * oz, pd = Math.max(0, ec - sg * (az + ox * sh + oz * ch)), trop = fE[j] - dV, court = manque > 0 && (pd > manque || trop > manque);
        if (standing ? !stepping && (e2 > STEP_D * STEP_D || Math.abs(y) > STEP_Y || court) : e2 > (sp < 0.3 ? 0.16 : 0.09)) { fLk[j] = 0; if (standing) { fS0[j * 3] = wx + ox; fS0[j * 3 + 1] = wz + oz; fS0[j * 3 + 2] = fLH[j] + fV[j] - oV; fE[j] = dV; fV[j] = oV; fSl[j] = Math.max(LEVE_MIN, Math.min(1, Math.max(Math.sqrt(e2) + Math.max(pd, trop), Math.abs(y) / STEP_Y * LEVE_D) / LEVE_D)); fSt[j] = 0; fSt[j + n * 2] = frein ? T_FREIN : Math.abs(y) > 1 || e2 > 0.09 ? STEP_T * 0.7 : STEP_T; stepping = true; } }
      } else if (frein) { fLk[j] = 0; fS0[j * 3] = wx + ox; fS0[j * 3 + 1] = wz + oz; fS0[j * 3 + 2] = h + y + fV[j] - oV; fE[j] = dV; fV[j] = oV; fSl[j] = 1; fSt[j] = 0; fSt[j + n * 2] = T_FREIN; stepping = true; }   // freinage : le pied en l'air part se poser
      else { fLk[j] = 0; const d = Math.exp(-dt * 10); ox *= d; oz *= d; y *= d; }   // en l'air : l'écart se résorbe
      fO[k] = ox; fO[k + 1] = oz; fY[j] = y;
      // T76 : chaque pied à `lg` m au moins de la ligne médiane du corps (étreinte : les pieds des deux s'intercalent), glissé avec le poids du geste
      const tz = az + ox * sh + oz * ch, dz = lg > 0 ? sg * Math.max(0, lg - sg * tz) : 0, yt = y + yv;
      if (ox * ox + oz * oz < 1e-8 && Math.abs(yt) < 1e-4 && lift === 0 && Math.abs(dyF) < 1e-4 && !dz && fA[j] < 0.01 && az === P[ft].z * ex) continue;
      // cible de la cheville (repère du modèle), puis jambe à deux os : plier le genou à la bonne distance, puis tourner la jambe depuis la hanche
      vT.set((ax + ox * ch - oz * sh) / ex, P[ft].y + lift + dyF, (tz + dz) / ex);
      const H = P[th], K = P[ca], a = K.distanceTo(H), b = P[ft].distanceTo(K);
      const d = Math.max(Math.abs(a - b) + 1e-3, Math.min((a + b) * 0.999, vT.distanceTo(H)));
      vA.copy(H).sub(K); vB.copy(P[ft]).sub(K); vN.crossVectors(vA, vB);
      if (vN.lengthSq() > 1e-10) { qi.setFromAxisAngle(vN.normalize(), Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b)))) - vA.angleTo(vB)); Q[ca].premultiply(qi); }
      vA.copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca]).add(K).sub(H); qi.setFromUnitVectors(vA.normalize(), vB.copy(vT).sub(H).normalize());
      Q[th].premultiply(qi); Q[ca].premultiply(qi);
      if (yt !== 0) { qi.setFromAxisAngle(AY, yt); Q[ft].premultiply(qi); Q[bl].premultiply(qi); }
      if (fA[j] >= 0.01) {   // posé de force : le pied reprend l'inclinaison du repos (à plat), dans sa direction du moment
        vA.copy(R[bl]).sub(R[ft]).applyQuaternion(Q[ft]); const L = vA.length(), ry = R[bl].y - R[ft].y, hz = hypot(vA.x, vA.z), kh = Math.sqrt(Math.max(0, L * L - ry * ry));
        if (hz > 0.02) vP.set(vA.x / hz * kh, ry, vA.z / hz * kh); else vP.set(kh, ry, 0);
        qi.setFromUnitVectors(vA.normalize(), vP.normalize()); qp.copy(ID).slerp(qi, fA[j]); Q[ft].premultiply(qp); Q[bl].premultiply(qp);
      }
      P[ca].copy(R[ca]).sub(R[th]).applyQuaternion(Q[th]).add(H); P[ft].copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca]).add(P[ca]); P[bl].copy(R[bl]).sub(R[ft]).applyQuaternion(Q[ft]).add(P[ft]);
    }
    fR[i * 2] = q.x; fR[i * 2 + 1] = q.y;
  };
  return {
    etat: [fO, fL, fY, fLH, fLk, fSt.subarray(0, n * 2), fSt.subarray(n * 2), fS0, fPt, fW, fR, fG, fr, fA, fE, fV, fSl],
    etapes: [{ ordre: ORDRE.PIEDS, run(c) {
      const { i, q, R } = c;
      const on = c.gs === 0 && c.dw === 0 && c.legA < 0.01 && !((q.lift ?? 0) > 0.01) && c.pendu < 0.01;
      // T245 (B513) : arrivé dans une étreinte (0,3 s : Ctx.calin), il pose aussi ses pieds tout de suite ; ils suivaient le clip et le dernier pas finissait à 1,2 s
      // freinage : commence quand la simulation est presque arrêtée et le corps encore en pleine course, finit debout, les deux pieds posés, ou dès qu'on repart
      if (c.fresh || !on || q.speed > V_REPART) fr[i] = 0;
      else if (q.speed < V_ARRET && (c.sp > V_FREIN || q.hug && c.calin > 0.93 && c.move > 0.15)) fr[i] = 1;
      else if (c.move < 0.15 && fSt[i * 2] < 0 && fSt[i * 2 + 1] < 0) fr[i] = 0;
      pieds(i, R, q, c.rh, c.dt, c.fresh, on, c.move < 0.15 || fr[i] === 1, q.mvt ? SP_MVT : c.sp, c.large, fr[i] === 1, c.ex, q.speed > V_ARRET ? q.delie ?? 0 : 0, c.pas, c.ecart, c.ouvG, c.ouvD);
    } }],
  };
};
