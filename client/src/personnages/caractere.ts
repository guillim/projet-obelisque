// Gestes des personnages à caractère (T856b) : la posture peinte par leur fichier (caracteres/) pour le geste en cours, posée sur la marche.
// Chaque nombre de la posture rejoint sa consigne à vitesse bornée, donc changer de geste, en être coupé ou le reprendre ne saute jamais.
// Un câlin, un coup, une prise ou une chute l'efface, comme le téléphone (telephone.ts). Les jambes restent à la marche, sauf accroupi ou à
// genoux (T859b) : le bassin descend, les pieds se posent au sol et le bras part de l'épaule là où elle sera.
import * as THREE from 'three';
import { META } from '../humans-data';
import { B, eul, tourner } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';
import { BRAS, BUSTE, JAMBES, POSTURE_N, RECUL, TETE, type Vise } from './caracteres/allure';
import { ALLURES } from './caracteres/registre';
import { deuxOs } from './deux-os';
import { chevilleVers, JAMBES as OS_JAMBES } from './jambe-tenue';

/** Poids de l'ensemble (1/s) : venir, s'effacer devant ce qui le prend, devant un coup (main à sa place 0,2 s après). */
const VIENT = 3, COUPE = 3.5, FRAPPE = 6.5;
/** Fondu d'un geste à l'autre : part rattrapée (1/s) et plafonds, poids d'un bras (1/s), poignet (m/s), angles (rad/s), bassin en retrait (m/s). */
const TAUX = 9, V_POIDS = 3.5, V_MAIN = 1.7, V_ANGLE = 3.2, V_JAMBES = 1.9, V_RECUL = 0.6;
/** Accroupi ou à genoux, l'ensemble s'efface d'autant moins vite : le bassin a 60 cm à remonter. */
const RELEVE = 0.45;
const bloc = (q: number): number => q < BUSTE ? q - q % BRAS : q >= JAMBES ? JAMBES : -1;
const plafond = (q: number): number => q === RECUL ? V_RECUL : q >= JAMBES ? V_JAMBES : q >= BUSTE ? V_ANGLE : q % BRAS === 0 ? V_POIDS : q % BRAS <= 3 ? V_MAIN : V_ANGLE;
const CHAINE = (() => { const l: number[] = []; for (let b = B.upperarm_r; b > 0; b = META.parent[b]) l.unshift(b); return l; })();
const CHAINE_G = (() => { const l: number[] = []; for (let b = B.upperarm_l; b > 0; b = META.parent[b]) l.unshift(b); return l; })();

export const caractere: FabriqueCouche = k => {
  const { n, rest, Q, P } = k, CH = [new THREE.Vector3(), new THREE.Vector3()], w = new Float32Array(n), post = new Float32Array(n * POSTURE_N), voulu = new Float32Array(POSTURE_N);
  const qa = new THREE.Quaternion(), qu = new THREE.Quaternion(), qf = new THREE.Quaternion(), S = new THREE.Vector3(), v = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3(), E = new THREE.Vector3(), T = new THREE.Vector3(), L = new THREE.Vector3(), base = new THREE.Vector3(), vise: Vise = { x: 0, y: 0, z: 0, cas: 0 };
  const doux = (x: number): number => x * x * (3 - 2 * x);
  /** Hauteur de la cheville qui pose au sol le plus bas du pied (talon, avant, bout), tourné comme il est. */
  const cheville = (R: THREE.Vector3[], f: number, o: number): number => {
    const h = R[f].y; let bas = v.set(-0.05, -h, 0).applyQuaternion(Q[f]).y;
    v.copy(R[o]).sub(R[f]); v.y = -h; bas = Math.min(bas, N.copy(v).applyQuaternion(Q[f]).y);
    return -Math.min(bas, N.y + E.set(0.07, 0, 0).applyQuaternion(Q[o]).y);
  };
  /** Le bras, de l'épaule là où le buste penché l'a mise jusqu'au poignet voulu, au poids p. */
  const brasVers = (R: THREE.Vector3[], o: number, i0: number, p: number, ech: number): void => {
    const droit = o === 0, a = droit ? B.upperarm_r : B.upperarm_l, b = droit ? B.lowerarm_r : B.lowerarm_l, h = droit ? B.hand_r : B.hand_l, ch = droit ? CHAINE : CHAINE_G;
    const s = Math.sign(R[a].z) || (droit ? 1 : -1), coude = post[i0 + o + 4];
    S.copy(base); for (let q = 0, par = 0; q < ch.length; q++) { v.copy(R[ch[q]]).sub(R[par]).applyQuaternion(Q[par]); S.add(v); par = ch[q]; }
    const l1 = R[a].distanceTo(R[b]), l2 = R[b].distanceTo(R[h]);
    D.set(post[i0 + o + 1], post[i0 + o + 2], post[i0 + o + 3] * s).multiplyScalar(ech).sub(S);
    const d = Math.max(Math.abs(l1 - l2) + 0.03, Math.min(l1 + l2 - 0.012, D.length())); D.normalize();
    const c = (l1 * l1 - l2 * l2 + d * d) / (2 * d), t = Math.sqrt(Math.max(0, l1 * l1 - c * c));
    N.set(-0.55, -1, s * (0.35 + 0.9 * coude)); N.addScaledVector(D, -N.dot(D)).normalize();
    E.copy(S).addScaledVector(D, c).addScaledVector(N, t); T.copy(S).addScaledVector(D, d);
    qu.setFromUnitVectors(v.copy(R[b]).sub(R[a]).normalize(), E.sub(S).normalize());
    E.multiplyScalar(l1).add(S); L.copy(T).sub(E).normalize();
    qf.setFromUnitVectors(v.copy(R[h]).sub(R[b]).normalize(), L);
    Q[a].slerp(qu, p); Q[b].slerp(qf, p);
    // la main : dans le prolongement, puis vrillée autour de l'avant-bras et pliée au poignet
    qa.setFromAxisAngle(L, post[i0 + o + 5] * s); qf.premultiply(qa);
    N.set(0, 0, 1).applyQuaternion(qf); qa.setFromAxisAngle(N, post[i0 + o + 6]); qf.premultiply(qa);
    Q[h].slerp(qf, p);
  };
  return {
    etat: [w, post],
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) {
        const { i, q } = c, A = q.carac === undefined ? undefined : ALLURES[q.carac];
        const pris = c.duo || q.grimpe || q.act !== undefined || (q.tilt ?? 0) > 0 || (q.hang ?? 0) > 0 || q.selfie || q.huddle || q.hold || q.batte || q.hug || q.lull || q.loop !== undefined;
        const cible = A && !pris ? 1 : 0, bas = (q.act !== undefined ? FRAPPE : COUPE) * (1 - RELEVE * post[i * POSTURE_N + JAMBES]);
        w[i] = c.fresh ? cible : w[i] + Math.max(-bas * c.dt, Math.min(VIENT * c.dt, cible - w[i]));
        if (!A) return;
        const o = i * POSTURE_N, r = c.fresh || w[i] === 0 ? 1 : 1 - Math.exp(-TAUX * c.dt);
        vise.x = q.viseX ?? 0; vise.y = q.viseY ?? 0; vise.z = q.viseZ ?? 0; vise.cas = q.viseCas ?? 0;
        voulu.fill(0); (A.gestes[q.geste ?? 0] ?? A.gestes[0])?.(voulu, q.gesteT ?? 0, c.t, vise);
        for (let z = 0; z < POSTURE_N; z++) {
          const m = bloc(z);
          // un bras que le geste ne tient pas garde sa place pendant qu'il s'efface ; celui qui revient part de la place voulue
          if (m >= 0 && z > m && voulu[m] === 0) continue;
          const saute = r === 1 || (m >= 0 && z > m && post[o + m] < 0.02), pas = plafond(z) * c.dt, e = (voulu[z] - post[o + z]) * (saute ? 1 : r);
          post[o + z] += saute ? e : Math.max(-pas, Math.min(pas, e));
        }
      } },
      { ordre: ORDRE.TENUE, run(c) {
        const { i } = c, p0 = w[i] * (1 - c.calin); c.lacheG = c.lacheD = 0; if (p0 < 0.002) return;
        const p = p0 * p0 * (3 - 2 * p0), o = i * POSTURE_N, j = p * doux(post[o + JAMBES]);
        if (j > 0.002) {
          eul(qa, 0, 0, -post[o + JAMBES + 3] * j); tourner(Q, 0, qa); qa.invert(); tourner(Q, B.thigh_r, qa); tourner(Q, B.thigh_l, qa);
        }
        for (let q = 0; q < 3; q++) { eul(qa, post[o + BUSTE + 2] * p / 3, post[o + BUSTE + 1] * p / 3, -post[o + BUSTE] * p / 3); tourner(Q, q === 0 ? B.spine_01 : q === 1 ? B.spine_02 : B.spine_03, qa); }
        eul(qa, post[o + TETE + 2] * p * 0.4, post[o + TETE + 1] * p * 0.4, -post[o + TETE] * p * 0.4); tourner(Q, B.neck_01, qa);
        eul(qa, post[o + TETE + 2] * p * 0.6, post[o + TETE + 1] * p * 0.6, -post[o + TETE] * p * 0.6); tourner(Q, B.head, qa);
      } },
      // les bras après la pose assise (assis.ts, TENUE + 1), qui les range sur les cuisses : celui que le geste tient l'emporte, l'autre y reste
      { ordre: ORDRE.TENUE + 1.5, run(c) {
        const { i, pf } = c, p0 = w[i] * (1 - c.calin); if (p0 < 0.002) return;
        const p = p0 * p0 * (3 - 2 * p0), o = i * POSTURE_N, R = rest[pf], ech = R[B.head].y / 1.6, j = p * doux(post[o + JAMBES]);
        base.copy(R[0]); if (j > 0.002) { base.x += (post[o + JAMBES + 1] * ech - base.x) * j; base.y += (post[o + JAMBES + 2] * ech - base.y) * j; }
        for (const b of [0, BRAS]) { const u = post[o + b], l = p * u * u * (3 - 2 * u); if (u <= 0.002) continue; brasVers(R, b, o, l, ech); if (b) c.lacheG = l; else c.lacheD = l; }
      } },
      // le bassin recule, les chevilles restent (pieds.ts les tient ensuite comme celles de la marche) ; il descend de ce qui manque aux jambes
      { ordre: ORDRE.APLOMB + 0.6, run(c) {
        const { i, R } = c, m = post[i * POSTURE_N + RECUL] * w[i] * (1 - c.calin) * (1 - c.move) * R[B.head].y / 1.6; if (m < 0.002) return;
        let bas = 0;
        for (let j = 0; j < 2; j++) {
          const [th, ca, ft] = OS_JAMBES[j], l = (P[ca].distanceTo(P[th]) + P[ft].distanceTo(P[ca])) * 0.995, f = CH[j].copy(P[ft]), x = f.x - P[th].x + m, z = f.z - P[th].z;
          bas = Math.max(bas, P[th].y - f.y - Math.sqrt(Math.max(1e-4, l * l - x * x - z * z)));
        }
        for (let b = 0; b < P.length; b++) { P[b].x -= m; P[b].y -= bas; }
        for (let j = 0; j < 2; j++) chevilleVers(R, P, Q, OS_JAMBES[j], CH[j]);
      } },
      // après les pieds et le cap : le corps entier est reposé sur le bassin descendu, puis chaque jambe rejoint sa cheville
      { ordre: ORDRE.ETREINTE + 0.5, run(c) {
        const { i, pf } = c, p0 = w[i] * (1 - c.calin), o = i * POSTURE_N + JAMBES, j = doux(p0) * doux(post[o]); if (j < 0.002) return;
        const R = rest[pf], ech = R[B.head].y / 1.6;
        for (const g of [0, 1]) CH[g].copy(P[g ? B.foot_l : B.foot_r]);
        P[0].x += (post[o + 1] * ech - P[0].x) * j; P[0].y += (post[o + 2] * ech - P[0].y) * j; P[0].z -= P[0].z * j;
        for (let b = 1; b < P.length; b++) { const a = META.parent[b]; P[b].copy(R[b]).sub(R[a]).applyQuaternion(Q[a]).add(P[a]); }
        for (const g of [0, 1]) {
          const f = g ? B.foot_l : B.foot_r, bo = g ? B.ball_l : B.ball_r, s = g ? -1 : 1, leve = post[o + 5 + 2 * g];
          eul(qa, 0, -s * 0.2, -leve); Q[f].slerp(qa, j); eul(qa, 0, -s * 0.2, -Math.max(0, leve - 1)); Q[bo].slerp(qa, j);
          T.set(post[o + 4 + 2 * g] * ech, 0, R[f].z + s * post[o + 8] * ech); T.lerpVectors(CH[g], T, j); T.y = Math.max(cheville(R, f, bo), CH[g].y * (1 - j));
          D.set(1, 0.1, s * post[o + 9]);
          deuxOs(P, Q, R, g ? B.thigh_l : B.thigh_r, g ? B.calf_l : B.calf_r, f, S.copy(T), D, false);
          P[bo].copy(R[bo]).sub(R[f]).applyQuaternion(Q[f]).add(P[f]);
        }
      } },
    ],
  };
};
