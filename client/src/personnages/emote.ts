// Geste du corps avec une émoticône (T119, B28) : « bonjour » lève un bras et salue de la main, « danse » joue quelques pas de la
// boucle de danse du pack. Mêmes règles pour tous : la couche ne lit que Pose.emo (rang de l'émoticône) et Pose.emoT (secondes
// depuis qu'elle est montrée), que le jeu remplit pareil pour le joueur, les autres joueurs et les promeneurs.
// Le salut est calculé (le pack n'a pas de clip de salut) et ne prend que le bras : on salue aussi en marchant ; le bras gauche
// quand la main droite tient quelque chose. La danse prend tout le corps et s'efface dès que la personne se déplace.
// Un coup, un câlin, une chute, un ballon passent par-dessus : le poids du geste suit sa consigne à vitesse bornée (PENTE),
// donc un geste coupé net redescend en 1 / PENTE s au lieu de sauter.
import * as THREE from 'three';
import { E_DANCE, E_HELLO } from '@shared/emote';
import { B, CLIPS, NB, FS, sstep } from './squelette';
import { parProfil, ORDRE, type FabriqueCouche } from './couche';
import { FIN_COUP } from './batte';

/** Durées (s) : salut, danse ; fondus d'entrée et de sortie ; vitesse maximale du poids (1/s), et celle quand un autre geste prend le
 *  corps (coup, batte, escalade, chute : effacé en 0,17 s, avant le contact d'un coup de poing à 0,2 s ou de batte à 0,24 s) ; battements de la main par seconde. */
export const SALUT_S = 2.1, DANSE_S = 3, ENTREE = 0.5, SORTIE = 0.55, PENTE = 3.5, PENTE_GESTE = 6, BATTEMENT = 2.6;
const DANSE = CLIPS.danse;
/** Bras du salut dans le repère du corps (avant, haut, côté du bras) : le coude un peu au-dessus de l'épaule, sur le côté, l'avant-bras levé. */
const SAL_U = [0.25, 0.3, 1], SAL_F = [0.3, 1, 0.12], BAT = 0.42;

export const emote: FabriqueCouche = k => {
  const { n, rest, Q, mix } = k, { acc } = mix;
  const wS = new Float32Array(n), wD = new Float32Array(n), tS = new Float32Array(n), tD = new Float32Array(n), gauche = new Uint8Array(n);
  const ab = new Float32Array(FS), qa = new THREE.Quaternion(), v = new THREE.Vector3();
  const dirs = parProfil(rest, R => {
    const d = (a: number, b: number) => R[b].clone().sub(R[a]).normalize();
    return { u: [d(B.upperarm_r, B.lowerarm_r), d(B.upperarm_l, B.lowerarm_l)], f: [d(B.lowerarm_r, B.hand_r), d(B.lowerarm_l, B.hand_l)], sr: Math.sign(R[B.upperarm_r].z) || -1 };
  });
  // Une image de la boucle de danse, interpolée avec retour de la dernière image à la première (Melange.sample ne boucle pas)
  const boucle = (u: number) => {
    const f = (u - Math.floor(u)) * DANSE.n, i0 = Math.floor(f) % DANSE.n, i1 = (i0 + 1) % DANSE.n, fr = f - Math.floor(f), d = DANSE.data, o0 = i0 * FS, o1 = i1 * FS;
    for (let kk = 0; kk < NB * 4; kk += 4) {
      const sg = d[o0 + kk] * d[o1 + kk] + d[o0 + kk + 1] * d[o1 + kk + 1] + d[o0 + kk + 2] * d[o1 + kk + 2] + d[o0 + kk + 3] * d[o1 + kk + 3] < 0 ? -1 : 1;
      for (let c = 0; c < 4; c++) ab[kk + c] = d[o0 + kk + c] + (d[o1 + kk + c] * sg - d[o0 + kk + c]) * fr;
    }
    for (let kk = NB * 4; kk < FS; kk++) ab[kk] = d[o0 + kk] + (d[o1 + kk] - d[o0 + kk]) * fr;
  };
  // Poids voulu à l'instant t du geste ; relancé avant sa fin (même émoticône une seconde plus tard), il repart du poids en cours au lieu de retomber
  const enveloppe = (t: number, dur: number, w: number) => t < 0 || t >= dur ? 0 : t < ENTREE ? Math.max(sstep(0, ENTREE, t), w) : 1 - sstep(dur - SORTIE, dur, t);
  const suit = (w: Float32Array, i: number, cible: number, c: { dt: number; fresh: boolean }, pente: number) => {
    w[i] = c.fresh ? cible : w[i] + Math.max(-pente * c.dt, Math.min(pente * c.dt, cible - w[i]));
  };
  return {
    etat: [wS, wD, tS, tD, gauche],
    etapes: [
      { ordre: ORDRE.GESTE, run(c) {
        const { i, q } = c, t = q.emoT ?? -1;
        // Libre de son corps : ni geste, ni coup de batte, ni escalade, ni prise, ni chute, ni ballon ; le câlin efface le geste à mesure qu'il se ferme
        const libre = c.duo || q.grimpe || (q.batteT ?? FIN_COUP) < FIN_COUP || q.act !== undefined || (q.tilt ?? 0) > 0 || (q.hang ?? 0) > 0 || q.selfie === 2 ? 0 : 1 - c.calin;
        const pente = libre === 0 ? PENTE_GESTE : PENTE;
        suit(wS, i, q.emo === E_HELLO ? enveloppe(t, SALUT_S, wS[i]) * libre : 0, c, pente);
        suit(wD, i, q.emo === E_DANCE ? enveloppe(t, DANSE_S, wD[i]) * libre * (1 - sstep(0.1, 0.5, c.move)) : 0, c, pente);
        // le bras se choisit avant de se lever, jamais en l'air ; horloge propre au salut : coupé net, la main finit son battement en redescendant
        if (wS[i] < 0.002) { gauche[i] = q.hold || q.selfie || q.batte || q.tel ? 1 : 0; tS[i] = 0; } else tS[i] += c.dt;
        if (wD[i] < 0.002) { tD[i] = 0; return; }
        tD[i] += c.dt; boucle(tD[i] / DANSE.dur);
        // Les jambes restent à la pose des pieds (pieds.ts) : le bassin, le buste et les bras dansent sur des pieds tenus au sol.
        // Données au geste (Ctx.legA), elles suivaient le clip et les pieds glissaient de 21 à 36 cm en 3,3 s (revue T119).
        const w = wD[i];
        for (let b = 0; b < NB; b++) Q[b].slerp(qa.set(ab[b * 4], ab[b * 4 + 1], ab[b * 4 + 2], ab[b * 4 + 3]).normalize(), w);
        for (let kk = NB * 4; kk < FS; kk++) acc[kk] += (ab[kk] - acc[kk]) * w;
      } },
      { ordre: ORDRE.TENUE + 1, run(c) {
        const { i, pf } = c, w = wS[i]; if (w < 0.002) return;
        const z = dirs(pf), g = gauche[i], s = g ? -z.sr : z.sr, up = g ? B.upperarm_l : B.upperarm_r, fo = g ? B.lowerarm_l : B.lowerarm_r, ha = g ? B.hand_l : B.hand_r;
        // l'avant-bras bat de part et d'autre de la verticale autour de l'axe avant-arrière ; le battement naît et meurt avec le geste
        const a = Math.sin(tS[i] * BATTEMENT * 2 * Math.PI) * BAT * w;
        Q[up].slerp(qa.setFromUnitVectors(z.u[g], v.set(SAL_U[0], SAL_U[1], s * SAL_U[2]).normalize()), w);
        qa.setFromUnitVectors(z.f[g], v.set(SAL_F[0], SAL_F[1] * Math.cos(a), s * (SAL_F[2] + Math.sin(a))).normalize());
        Q[fo].slerp(qa, w); Q[ha].slerp(qa, w);
      } },
    ],
  };
};
