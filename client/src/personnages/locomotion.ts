// Allure (T59b, tiré de people.ts) : attente, marche, petite foulée et sprint mélangés selon la vitesse, cycle de pas mené par la
// distance parcourue, arrêt sur un pas complet, boucle du concert à l'arrêt ; virage et élan (le corps penche).
import * as THREE from 'three';
import { B, CLIPS, FOULEES, LOOPC, MARCHES, AX, eul, sstep, tourner } from './squelette';
import { alea, creerMaintiens } from './maintiens';
import { creerMouvement, mouvementVoulu } from './mouvement';
import { ORDRE, type FabriqueCouche } from './couche';
import { hypot } from '@shared/maths';

// Phases du cycle de pas où les deux pieds sont côte à côte (mesurées sur « marche ») : un arrêt finit là, un départ en part
const STEP_REST = [0.25, 0.75];
// T1121 : WALK reste la marche des foules (leurs corps la jouent en boucle cuite) ; les autres jouent une marche capturée (MARCHES), par une part
// `vr` qui monte en 1/VRAIE_S s quand quelqu'un sort d'une foule
const VRAIE_S = 4;
// à petite vitesse on fait de plus petits pas (part de la longueur perdue à l'arrêt) ; le pied tenu de pieds.ts absorbe l'écart avec le clip
const COURT = 0.3;
const WALK = CLIPS.marche, JOG = CLIPS.trot, RUN = CLIPS.course;
// En accélérant, on ne change pas d'allure en moins de ALLURE_T s (T77)
const ALLURE_T = 0.12;
// En ralentissant, on ne quitte pas une allure en moins de ALLURE_BAS s (T99, B160 : un arrêt net passait des jambes du sprint à celles de
// l'attente en quelques images ; les pieds, eux, sont posés par le pas de freinage de pieds.ts)
const ALLURE_BAS = 0.22;
// Dernier pas d'un arrêt (T99, B169) : la part de marche ne tombe pas en moins de MOVE_BAS s, et le cycle rejoint les pieds côte à côte à
// RATT foulée/s tant que la marche domine, 1,7 quand elle s'efface (à 1,7 d'emblée, le pied qui finissait son pas allait deux fois plus
// vite qu'en marchant)
const RATT = 0.8, MOVE_BAS = 0.45, MOVE_MVT = 0.2;
// T245 (B513) : arrivé dans une étreinte (Pose.hug), la marche s'efface plus vite, une fois le rapprochement fini (Ctx.calin de
// 0,85 à 0,95 : 0,21 à 0,33 s) : part de marche en MOVE_CALIN s, sur la vitesse vraie, cycle à RATT_ARRET ; les pieds, posés en arc par pieds.ts, trouvent leur place définitive.
const RATT_ARRET = 1.7, MOVE_CALIN = 0.2;
// Démarche propre à chacun (T77) : tirages stables par personne, pour qu'un groupe ne marche jamais au pas. Longueur du pas (± 5 %, donc la
// cadence), ampleur du balancier des bras, torsion des épaules, roulis du buste, buste plus ou moins penché, bras plus ou moins écartés
// (vers l'extérieur seulement : la main ne doit pas entrer dans la hanche).
const PAS = 0.05, BALANCIER = 0.33, TORSION = 0.05, ROULIS = 0.03, PENCHE = 0.045, ECARTE = 0.045;
const ARMS = [[B.upperarm_l, B.lowerarm_l, B.hand_l], [B.upperarm_r, B.lowerarm_r, B.hand_r]];
// Virage au pas (T1121) : par rad/s de rotation, le buste penche (PLI) et se tourne (TOURNE) vers l'intérieur au-dessus du bassin, le pied qui se
// pose s'ouvre vers le virage (OUVRE : celui de l'intérieur, puis l'autre) et les deux s'écartent de la ligne (LARGE, m) ; W_MAX, W_PIVOT (rad/s) : d'un virage à un demi-tour sur place, où rien ne s'ajoute ; VL : vitesse de changement
const PLI = 0.045, TOURNE = 0.07, OUVRE = [0.13, 0.07], LARGE = 0.02, W_MAX = 2.4, W_PIVOT = 4, VL = 5, PIED_MARCHE = 0.08;
const DOS: [number, number][] = [[B.spine_01, 0.3], [B.spine_02, 0.35], [B.spine_03, 0.35]];
// Virage en course : part de l'inclinaison prise par chaque vertèbre, bras intérieur rentré
const BEND: [number, number][] = [[B.spine_01, 0.25], [B.spine_02, 0.25], [B.spine_03, 0.2]], TUCK = 1.1;

export const locomotion: FabriqueCouche = k => {
  const { n, Q, mix, femme } = k;
  // dem : par personne, 6 tirages dans [−1, 1] (pas, balancier, torsion, roulis, penché, écart des bras) ; libre : la foulée part d'une phase tirée, sauf si un test l'a fixée
  const dem = Float32Array.from({ length: n * 6 }, (_, j) => alea(j / 6 | 0, 31 + j % 6) * 2 - 1), libre = new Uint8Array(n).fill(1);
  // T304 : deux places qui se suivent (les membres d'un groupe de promeneurs) n'ont pas la même longueur de pas (suite du nombre d'or,
  // 4 à 6 % d'écart). T303 : décalée de 0,58 d'un bloc de neuf au suivant (les groupes de peds.ts s'y répètent), sans quoi les hanches plus
  // hautes des femmes du paquet (3 %) annulaient l'écart d'un couple (0,8 %)
  for (let i = 0; i < n; i++) dem[i * 6] = ((i * 0.618034 + 0.3 + Math.floor(i / 9) * 0.58) % 1) * 2 - 1;
  const a1 = new Float32Array(n), a2 = new Float32Array(n), mv = new Float32Array(n);
  // lx, ly en double précision (T124, B310) : en simple, la position arrondie différait de la vraie de quelques micromètres, une « distance »
  // qui, à l'arrêt, poussait la foulée juste au-delà des pieds côte à côte ; elle repartait alors vers le repos suivant, sans fin, et le
  // départ suivant commençait à une phase quelconque
  const cyc = new Float32Array(n), tour = new Uint8Array(n), vr = new Float32Array(n), vl = new Float32Array(n), spd = new Float32Array(n), lx = new Float64Array(n), ly = new Float64Array(n);
  // T3 : cap précédent, vitesse de rotation et accélération lissées (inclinaisons)
  const lh = new Float32Array(n), yawR = new Float32Array(n), acl = new Float32Array(n);
  const qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), ID = new THREE.Quaternion();
  let dist = 0, wW = 0, wJ = 0, wR = 0, vir = 0;
  // Maintiens à l'arrêt (T73) : qui se tient comment et le passage d'un maintien à l'autre, dans maintiens.ts
  const maintiens = creerMaintiens(n, mix, Q);
  // T1472 (essai `?mouvement`) : clips capturés de départ, d'arrêt, de virage et d'attente ; null sans le drapeau
  const mvt = mouvementVoulu() ? creerMouvement(n, femme, k.P) : null;
  return {
    etat: [dem, libre, a1, a2, mv, cyc, tour, vr, vl, spd, lx, ly, lh, yawR, acl, ...maintiens.etat, ...(mvt ? mvt.etat : [])],
    debug(i, cycle) { cyc[i] = cycle; libre[i] = 0; },
    foulee: i => cyc[i],
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) {
        const { i, q, dt, fresh } = c;
        // Distance parcourue depuis la dernière image de cette personne
        dist = hypot(q.x - lx[i], q.y - ly[i]); if (fresh || dist > 1.5) dist = 0;
        if ((q.x - lx[i]) * Math.cos(q.h) + (q.y - ly[i]) * Math.sin(q.h) < -0.5 * dist) dist = -dist;   // repoussé en arrière : le cycle de pas se joue à l'envers
        lx[i] = q.x; ly[i] = q.y;
        // venu d'un corps de foule (people.entree : foulée donnée), il part de la marche de ce corps ; la marche capturée monte ensuite
        if (fresh) { if (libre[i]) cyc[i] = alea(i, 3); vr[i] = libre[i] && q.propre === undefined ? 1 : 0; tour[i] = 0; libre[i] = 1; }
        if (mvt) dist += mvt.avance(c, cyc[i]);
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
        // dans un câlin, l'ancienne marche : ses pas d'approche posent les pieds où l'étreinte les attend
        const vrai = q.propre === undefined && !q.hug ? 1 : 0, W = MARCHES[femme[c.pf] ? 1 : 0], np = vr[i] = Math.max(vr[i] - dt * VRAIE_S, Math.min(vr[i] + dt * VRAIE_S, vrai));
        const vW = (WALK.speed + (W.speed - WALK.speed) * np) * hipH, dW = WALK.dur + (W.dur - WALK.dur) * np, vJ = JOG.speed * hipH, vR = RUN.speed * hipH, lim = c.fresh ? 9 : dt / ALLURE_T, bas = c.fresh ? 9 : dt / ALLURE_BAS;
        // en accélérant, on ne change pas d'allure en moins de ALLURE_T s : un départ au sprint passait des bras de la marche à ceux de la course en trois images
        const u1 = a1[i] = Math.max(a1[i] - bas, Math.min(sstep(1.55 * vW, 0.74 * vJ, sp), a1[i] + lim)), u2 = a2[i] = Math.max(a2[i] - bas, Math.min(sstep(1.3 * vJ, 0.86 * vR, sp), a2[i] + lim));
        wW = 1 - u1; wJ = u1 * (1 - u2); wR = u1 * u2; // T220 (B300) : à l'échelle du corps dessiné dans le sens de la marche (ex) ; sans tirage pour quelqu'un des foules (son corps de foule n'en a pas)
        const stride = (vW * dW * wW * (1 - COURT * np * Math.max(0, 1 - sp / vW)) + vJ * JOG.dur * wJ + vR * RUN.dur * wR) * c.ex * (sp > vR * 1.1 ? Math.pow(sp / (vR * 1.1), 0.55) : 1);   // au sprint, la foulée s'allonge autant que la cadence monte
        const av = cyc[i] + dist / (stride * (1 + (q.propre === undefined ? PAS * dem[i * 6] * wW : 0))), tr = Math.floor(av);
        cyc[i] = av - tr; if (tr) tour[i] = ((tour[i] + tr) % FOULEES + FOULEES) % FOULEES;
        if (mvt && mvt.pas(i)) {
          // le clip mène les pas : le cycle le suit, pour reprendre où il finit
          cyc[i] = mvt.phase(i, c.pf); c.move = mv[i] = mvt.pose(i, c.pf) ? Math.max(0, mv[i] - dt / MOVE_BAS) : Math.min(1, mv[i] + dt / MOVE_MVT); return;
        }
        const k = q.hug ? sstep(0.85, 0.95, c.calin) : 0, move = c.move = mv[i] = Math.max(c.fresh ? 0 : mv[i] - dt / (MOVE_BAS + (MOVE_CALIN - MOVE_BAS) * k), sstep(0.08, 0.5 * vW, sp - Math.max(0, sp - q.speed) * k));
        // Arrêt : le pas en cours se termine jusqu'aux pieds côte à côte (phases STEP_REST du cycle) au lieu de glisser vers l'attente,
        // et le départ suivant part de là, d'un vrai premier pas. Seulement en ralentissant ou à l'arrêt, sous l'allure de marche.
        if (move < 1 && q.speed < sp - 0.02 || q.speed < 0.05) { const cc = cyc[i], tg = cc <= STEP_REST[0] ? STEP_REST[0] : cc <= STEP_REST[1] ? STEP_REST[1] : STEP_REST[0] + 1; const f = cc + Math.min(tg - cc, dt * (RATT + (RATT_ARRET - RATT) * Math.max(k, 1 - move))); cyc[i] = f % 1; if (f >= 1) tour[i] = (tour[i] + 1) % FOULEES; }
      } },
      { ordre: ORDRE.BASE, run(c) {
        const { i, q, sol, move } = c;
        const live = (1 - sol) * (1 - c.berce), lp = q.loop !== undefined && q.loop >= 0 ? LOOPC[q.loop] : null, pm = mvt ? mvt.part[i] : 0, w0 = live * (1 - move) * (1 - pm), wm = live * move * (1 - pm);
        if (mvt && pm > 0) mix.add(mvt.clipDe(i, c.pf), mvt.im[i], live * pm);
        if (lp) mix.add(lp, (q.loopT ?? 0) * lp.n, w0);   // concert (T24) : la boucle remplace l'attente
        maintiens.base(c, w0, !!lp);
        const W = MARCHES[femme[c.pf] ? 1 : 0], np = vr[i];
        mix.add(WALK, cyc[i] * WALK.n, wm * wW * (1 - np));
        mix.add(W, (tour[i] + cyc[i]) * W.n / FOULEES, wm * wW * np);
        mix.add(JOG, cyc[i] * JOG.n, wm * wJ);
        mix.add(RUN, cyc[i] * RUN.n, wm * wR);
      } },
      { ordre: ORDRE.BRAS, run(c) { maintiens.bras(c); } },
      { ordre: ORDRE.DEMARCHE, run(c) {
        // Démarche de la personne, par-dessus le clip commun : en marche surtout (w), presque rien au sprint. Avant les gestes, qui passent par-dessus.
        const { i } = c, w = c.move * (1 - c.sol) * (1 - c.berce) * (wW + 0.5 * wJ + 0.25 * wR) * (c.q.propre ?? 1); if (w < 0.01) return;
        const d = i * 6, ph = 2 * Math.PI * cyc[i], co = Math.cos(ph - 0.2);
        eul(qb, ROULIS * dem[d + 3] * w * Math.sin(ph + 0.3), TORSION * dem[d + 2] * w * co, -PENCHE * dem[d + 4] * w);
        tourner(Q, B.spine_01, qb);
        Q[B.head].premultiply(qc.copy(qb).invert()); Q[B.neck_01].premultiply(qc.slerp(ID, 0.5));
        for (let s = 0; s < 2; s++) { const sg = s ? 1 : -1; eul(qb, -sg * ECARTE * (0.5 + 0.5 * dem[d + 5]) * w, 0, sg * BALANCIER * 0.3 * dem[d + 1] * w * co); for (let k = 0; k < 3; k++) Q[ARMS[s][k]].premultiply(qb); }
      } },
      { ordre: ORDRE.VIRAGE, run(c) {
        const { i, dt, sp, move, sol, dw } = c;
        // Virage : tout le corps penche vers l'intérieur, autour des pieds, d'autant plus qu'il va vite (tan θ = v ω / g, adouci et plafonné) ;
        // la tête compense à moitié (regard à l'horizontale) et regarde vers où l'on tourne. Élan : penché en avant en accélérant, en arrière en freinant.
        // En course (rk : part de sprint, demi-part de petite foulée) l'inclinaison se répartit : le bassin n'en porte que la moitié autour des pieds,
        // la colonne se courbe (épaules un peu plus penchées que le corps entier), la tête revient vers l'horizontale et le bras intérieur se rentre.
        const lean = c.lean = (1 - dw) * move * (1 - sol) * Math.max(-1, Math.min(1, Math.atan(0.55 * sp * yawR[i] / 9.8) / (0.07 + 0.025 * sp))) * (0.07 + 0.025 * sp);
        c.pitch = (1 - dw) * (1 - sol) * Math.max(-0.08, Math.min(0.12, 0.02 * acl[i]));
        const look = move * (1 - sol) * Math.max(-0.3, Math.min(0.3, 0.12 * yawR[i]));
        const rk = c.rk = lean !== 0 ? wR + 0.5 * wJ : 0;
        if (rk > 0.01) {
          for (let k = 0; k < BEND.length; k++) { qb.setFromAxisAngle(AX, -BEND[k][1] * lean * rk); tourner(Q, BEND[k][0], qb); }
          qb.setFromAxisAngle(AX, -TUCK * lean * rk); tourner(Q, lean > 0 ? B.upperarm_l : B.upperarm_r, qb);
        }
        // un demi-tour sur place n'est pas un virage : au-delà de W_PIVOT rien ; et la part ne change jamais de plus de VL par seconde
        const but = yawR[i] * (1 - sstep(W_MAX, W_PIVOT, Math.abs(yawR[i]))); vl[i] = c.fresh ? 0 : vl[i] + Math.max(-dt * VL, Math.min(dt * VL, but - vl[i]));
        const w = vir = (1 - dw) * move * (1 - sol) * (1 - c.berce) * wW * vr[i] * vl[i];
        if (Math.abs(w) > 0.01) for (let k = 0; k < DOS.length; k++) { eul(qb, -PLI * w * DOS[k][1], TOURNE * w * DOS[k][1], 0); tourner(Q, DOS[k][0], qb); }
        if (lean !== 0 || look !== 0) { eul(qb, (0.5 + 0.4 * rk) * lean, look, 0); Q[B.head].premultiply(qb); }
      } },
      // après l'aplomb (qui demande l'écart et l'ouverture des pieds de qui se tient debout), avant les pieds
      { ordre: ORDRE.APLOMB + 0.5, run(c) {
        if (Math.abs(vir) < 0.01) return;
        c.ouvG += OUVRE[vir > 0 ? 0 : 1] * vir; c.ouvD += OUVRE[vir > 0 ? 1 : 0] * vir;
        c.ecart = Math.max(c.ecart, PIED_MARCHE + LARGE * Math.abs(vir));
      } },
      ...(mvt ? [mvt.decale] : []),
    ],
  };
};
