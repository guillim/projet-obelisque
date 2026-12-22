// Allure (T59b, tiré de people.ts) : attente, marche, petite foulée et sprint mélangés selon la vitesse, cycle de pas mené par la
// distance parcourue, arrêt sur un pas complet, boucle du concert à l'arrêt ; virage et élan (le corps penche).
import * as THREE from 'three';
import { B, CLIPS, FS, LOOPC, SUB, AX, eul, sstep, miroir, type Clip } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';

// Phases du cycle de pas où les deux pieds sont côte à côte (mesurées sur « marche ») : un arrêt finit là, un départ en part
const STEP_REST = [0.25, 0.75];
const IDLE_WAIT = 3.5, IDLE_FADE = 2.5, ALLURE_T = 0.12;
const WALK = CLIPS.marche, JOG = CLIPS.trot, RUN = CLIPS.course;
// Maintiens à l'arrêt (T73, clips écrits dans tools/anim/retarget.py, posture ; les miroirs sont faits ici). Dès l'arrêt : le poids sur une
// jambe, bras le long du corps (APPUI), et il change de jambe de temps en temps. Après IDLE_WAIT s : un maintien à bras (GESTES ; null : il
// reste comme il est), tiré par personne et par créneau de temps. Chaque personne a ses durées et son décalage : deux voisins ne font pas pareil.
const APPUI = [CLIPS.pose_appui, miroir(CLIPS.pose_appui)];
const GESTES: (Clip | null)[] = [null, CLIPS.pose_hanche, miroir(CLIPS.pose_hanche), CLIPS.pose_poche, miroir(CLIPS.pose_poche), CLIPS.pose_dos, CLIPS.pose_hanches,
  CLIPS.idle_bras, miroir(CLIPS.idle_bras), null, CLIPS.idle];
const PARLE = [CLIPS.idle_parle, miroir(CLIPS.idle_parle)];
/** Maintiens que `Pose.maintien` impose par son rang (tests, mises en scène). */
const MAINTIENS: Clip[] = [...APPUI, ...GESTES.filter((g): g is Clip => !!g), ...PARLE];
// Durée des créneaux (s) et part du créneau prise par le fondu depuis le maintien précédent : appui (bascule du poids), geste
const T_APPUI = 9, D_APPUI = 8, F_APPUI = 0.15, T_GESTE = 17, D_GESTE = 11, F_GESTE = 0.09, QUITTE = 0.35, PRISE_PAROLE = 0.7, LACHE = 0.55;
// Os des bras : au départ, les bras quittent leur maintien en LACHE s, plus lentement que les jambes ne partent (étape BRAS)
const BRAS = [B.clavicle_l, B.upperarm_l, B.lowerarm_l, B.hand_l, B.clavicle_r, B.upperarm_r, B.lowerarm_r, B.hand_r];
// Tirage stable par personne et par créneau, dans [0, 1[
const alea = (i: number, k: number) => { let h = Math.imul(i * 2 + 1, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
const geste = (i: number, k: number) => GESTES[Math.floor(alea(i, k) * GESTES.length)];
// Démarche propre à chacun (T77) : tirages stables par personne, pour qu'un groupe ne marche jamais au pas. Longueur du pas (± 5 %, donc la
// cadence), ampleur du balancier des bras, torsion des épaules, roulis du buste, buste plus ou moins penché, bras plus ou moins écartés (vers l'extérieur seulement : la main ne doit pas entrer dans la hanche).
const PAS = 0.05, BALANCIER = 0.33, TORSION = 0.05, ROULIS = 0.03, PENCHE = 0.045, ECARTE = 0.045;
const ARMS = [[B.upperarm_l, B.lowerarm_l, B.hand_l], [B.upperarm_r, B.lowerarm_r, B.hand_r]];
// Virage en course : part de l'inclinaison prise par chaque vertèbre, bras intérieur rentré
const BEND: [number, number][] = [[B.spine_01, 0.25], [B.spine_02, 0.25], [B.spine_03, 0.2]], TUCK = 1.1;

export const locomotion: FabriqueCouche = k => {
  const { n, Q, mix } = k;
  // dem : par personne, 6 tirages dans [−1, 1] (pas, balancier, torsion, roulis, penché, écart des bras) ; libre : la foulée part d'une phase tirée, sauf si un test l'a fixée
  const dem = Float32Array.from({ length: n * 6 }, (_, j) => alea(j / 6 | 0, 31 + j % 6) * 2 - 1), libre = new Uint8Array(n).fill(1);
  const cyc = new Float32Array(n), spd = new Float32Array(n), lx = new Float32Array(n), ly = new Float32Array(n);
  // T3 : cap précédent, vitesse de rotation et accélération lissées (inclinaisons)
  const lh = new Float32Array(n), yawR = new Float32Array(n), acl = new Float32Array(n);
  // Temps passé immobile : les attentes à gestes (bras croisés, parler) ne viennent qu'après quelques secondes debout, en fondu lent
  const a1 = new Float32Array(n), a2 = new Float32Array(n);
  const still = new Float32Array(n), gw = new Float32Array(n), pw = new Float32Array(n), ga = new Float32Array(n);
  const qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), ID = new THREE.Quaternion();
  let dist = 0, wW = 0, wJ = 0, wR = 0;
  // maintien à bras de cette pose (BASE), relu par BRAS : clips du créneau précédent et du créneau en cours, fondu, part dans le mélange, instant
  let m0: Clip | null = null, m1: Clip | null = null, mf = 0, ms = 0;
  // dernier maintien à bras de chaque personne, tenu pendant qu'elle le lâche
  const h0: (Clip | null)[] = new Array(n).fill(null), h1: (Clip | null)[] = new Array(n).fill(null), hf = new Float32Array(n);
  // un os d'un clip en boucle à l'image f (interpolé, raccord de boucle compris)
  const os = (out: THREE.Quaternion, cl: Clip, f: number, b: number) => {
    const i0 = ((Math.floor(f) % cl.n) + cl.n) % cl.n, fr = f - Math.floor(f), d = cl.data, a = i0 * FS + b * 4, e = ((i0 + 1) % cl.n) * FS + b * 4;
    return out.set(d[a] + (d[e] - d[a]) * fr, d[a + 1] + (d[e + 1] - d[a + 1]) * fr, d[a + 2] + (d[e + 2] - d[a + 2]) * fr, d[a + 3] + (d[e + 3] - d[a + 3]) * fr).normalize();
  };
  return {
    debug(i, cycle) { cyc[i] = cycle; libre[i] = 0; },
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) {
        const { i, q, dt, fresh } = c;
        // Distance parcourue depuis la dernière image de cette personne
        dist = Math.hypot(q.x - lx[i], q.y - ly[i]); if (fresh || dist > 1.5) dist = 0;
        if ((q.x - lx[i]) * Math.cos(q.h) + (q.y - ly[i]) * Math.sin(q.h) < -0.5 * dist) dist = -dist;   // repoussé en arrière : le cycle de pas se joue à l'envers
        lx[i] = q.x; ly[i] = q.y;
        if (fresh) { if (libre[i]) cyc[i] = alea(i, 3); libre[i] = 1; }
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
        const vW = WALK.speed * hipH, vJ = JOG.speed * hipH, vR = RUN.speed * hipH, lim = c.fresh ? 9 : dt / ALLURE_T;
        // en accélérant, on ne change pas d'allure en moins de ALLURE_T s : un départ au sprint passait des bras de la marche à ceux de la course en trois images
        const u1 = a1[i] = Math.min(sstep(1.55 * vW, 0.74 * vJ, sp), a1[i] + lim), u2 = a2[i] = Math.min(sstep(1.3 * vJ, 0.86 * vR, sp), a2[i] + lim);
        wW = 1 - u1; wJ = u1 * (1 - u2); wR = u1 * u2; const stride = vW * WALK.dur * wW + vJ * JOG.dur * wJ + vR * RUN.dur * wR;
        cyc[i] = ((cyc[i] + dist / (stride * (1 + PAS * dem[i * 6] * wW))) % 1 + 1) % 1;
        const move = c.move = sstep(0.08, 0.5 * vW, sp);
        // Arrêt : le pas en cours se termine jusqu'aux pieds côte à côte (phases STEP_REST du cycle) au lieu de glisser vers l'attente,
        // et le départ suivant part de là, d'un vrai premier pas. Seulement en ralentissant ou à l'arrêt, sous l'allure de marche.
        if (move < 1 && q.speed < sp - 0.02 || q.speed < 0.05) { const cc = cyc[i], tg = cc <= STEP_REST[0] ? STEP_REST[0] : cc <= STEP_REST[1] ? STEP_REST[1] : STEP_REST[0] + 1; cyc[i] = (cc + Math.min(tg - cc, dt * 1.7)) % 1; }
      } },
      { ordre: ORDRE.BASE, run(c) {
        const { i, q, t, fresh, dt, sol, move } = c;
        const live = (1 - sol) * (1 - c.berce), lp = q.loop !== undefined && q.loop >= 0 ? LOOPC[q.loop] : null, w0 = live * (1 - move);
        // Une personne qui apparaît est censée attendre depuis longtemps ; sinon le maintien à bras attend IDLE_WAIT s d'arrêt complet, vient en
        // IDLE_FADE s et repart en QUITTE s au premier pas (gw : sans à-coup, T73 ; avant, les bras croisés tombaient en une image au départ)
        still[i] = fresh ? (q.speed < 0.05 ? IDLE_WAIT + IDLE_FADE : 0) : move > 0.02 || sol > 0 ? 0 : still[i] + dt;
        gw[i] = fresh ? (still[i] > 0 ? 1 : 0) : Math.max(0, Math.min(1, gw[i] + (still[i] > IDLE_WAIT ? dt / IDLE_FADE : -dt / QUITTE)));
        pw[i] = fresh ? (q.parle ? 1 : 0) : Math.max(0, Math.min(1, pw[i] + (q.parle ? dt / PRISE_PAROLE : -dt / PRISE_PAROLE)));
        m0 = m1 = null; ms = 0;
        if (lp) mix.add(lp, (q.loopT ?? 0) * lp.n, w0);   // concert (T24) : la boucle remplace l'attente
        else if (w0 >= 0.002) {
          const it = t * (0.85 + (i % 5) * 0.06) + i * 1.37, add = (cl: Clip, w: number) => mix.add(cl, it / cl.dur * cl.n, w);
          const pp = sstep(0, 1, pw[i]), w1 = w0 * (1 - pp);
          if (pp > 0) add(PARLE[i & 1], w0 * pp);   // il prend la parole : les mains bougent, par-dessus son maintien
          if (q.maintien !== undefined) add(MAINTIENS[q.maintien % MAINTIENS.length], w1);
          else {
            const vw = sstep(0, 1, gw[i]), ua = t / (T_APPUI + i * 5 % D_APPUI) + i * 0.37, ka = Math.floor(ua), fa = sstep(0, F_APPUI, ua - ka);
            const ug = t / (T_GESTE + i * 3 % D_GESTE) + i * 0.61, kg = Math.floor(ug), fg = sstep(0, F_GESTE, ug - kg);
            const g0 = geste(i, kg - 1), g1 = geste(i, kg), wr = 1 - vw * ((g0 ? 1 - fg : 0) + (g1 ? fg : 0));
            add(APPUI[(i + ka + 1) & 1], w1 * wr * (1 - fa)); add(APPUI[(i + ka) & 1], w1 * wr * fa);
            if (g0) add(g0, w1 * vw * (1 - fg));
            if (g1) add(g1, w1 * vw * fg);
            m0 = g0; m1 = g1; mf = fg; ms = w1 * vw;
          }
        }
        mix.add(WALK, cyc[i] * WALK.n, live * move * wW);
        mix.add(JOG, cyc[i] * JOG.n, live * move * wJ);
        mix.add(RUN, cyc[i] * RUN.n, live * move * wR);
      } },
      { ordre: ORDRE.BRAS, run(c) {
        // Les bras gardent le maintien un instant au premier pas (bras croisés, main sur la hanche) et le lâchent en LACHE s : mêlés à la marche
        // avec le reste du corps, ils retombaient en un dixième de seconde. ga : part des bras, qui monte avec le mélange et ne redescend que lentement.
        const { i, t } = c, vif = (1 - c.sol) * (1 - c.berce), cible = ms * ((m0 ? 1 - mf : 0) + (m1 ? mf : 0)) * vif;
        if (cible > 0.001) { h0[i] = m0; h1[i] = m1; hf[i] = mf; }
        ga[i] = c.fresh || cible >= ga[i] ? cible : Math.max(cible, ga[i] - c.dt / LACHE);
        const w = (ga[i] - cible) / Math.max(1e-3, 1 - cible) * vif, a0 = h0[i], a1 = h1[i];
        if (w < 0.004 || !(a0 ?? a1)) return;
        const it = t * (0.85 + (i % 5) * 0.06) + i * 1.37;
        for (const b of BRAS) {
          if (a0) os(qb, a0, it / a0.dur * a0.n, b);
          if (a1) { os(qc, a1, it / a1.dur * a1.n, b); if (a0) qb.slerp(qc, hf[i]); else qb.copy(qc); }
          Q[b].slerp(qb, w);
        }
      } },
      { ordre: ORDRE.DEMARCHE, run(c) {
        // Démarche de la personne, par-dessus le clip commun : en marche surtout (w), presque rien au sprint. Avant les gestes, qui passent par-dessus.
        const { i } = c, w = c.move * (1 - c.sol) * (1 - c.berce) * (wW + 0.5 * wJ + 0.25 * wR); if (w < 0.01) return;
        const d = i * 6, ph = 2 * Math.PI * cyc[i], co = Math.cos(ph - 0.2);
        eul(qb, ROULIS * dem[d + 3] * w * Math.sin(ph + 0.3), TORSION * dem[d + 2] * w * co, -PENCHE * dem[d + 4] * w);
        for (const kk of SUB[B.spine_01]) Q[kk].premultiply(qb);
        Q[B.head].premultiply(qc.copy(qb).invert()); Q[B.neck_01].premultiply(qc.slerp(ID, 0.5));
        for (let s = 0; s < 2; s++) { const sg = s ? 1 : -1; eul(qb, -sg * ECARTE * (0.5 + 0.5 * dem[d + 5]) * w, 0, sg * BALANCIER * 0.3 * dem[d + 1] * w * co); for (const kk of ARMS[s]) Q[kk].premultiply(qb); }
      } },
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
