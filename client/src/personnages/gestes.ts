// Gestes ponctuels (T59b, tiré de people.ts) : coups de poing et de pied, réactions à un coup, chute en arrière, plaquage debout.
// Un clip joué par-dessus l'allure, sur le haut du corps seul quand la personne se déplace (corps entier pour la chute et les coups de pied).
import * as THREE from 'three';
import { CLIPS, NB, FS, UPPER, sstep } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';
import { ACT_DUO_A, ACT_DUO_B, DUO_FREE_S, DUO_END_S } from './plaquage';

const UP = CLIPS.releve;
// Gestes : clip, vitesse de lecture, corps entier (sinon haut du corps quand la personne bouge), posé au sol par l'os le plus bas, fondu de sortie
// Chute (troisième coup de poing, plaquage) : le clip « se relever » joué à l'envers (rev) : les genoux cèdent, la personne s'assoit et roule sur le dos, sans vol plané ;
// elle finit exactement dans la pose allongée d'où part le relevé. Plaquage : l'attaquant se fend, saisit et descend sur un genou puis se relève.
// Coup de pied (T20) : genou levé, jambe qui se détend devant, puis reposée ; appui sur l'autre pied (clip écrit dans tools/anim/retarget.py).
export const ACT_JAB = 0, ACT_CROSS = 1, ACT_HIT_HEAD = 2, ACT_HIT_CHEST = 3, ACT_FALL = 4, ACT_TAKE = 5, ACT_TAKEN = 6, ACT_KICK = 7;
// Coups variés (T44, shared/coups.ts) : crochet du bras avant, uppercut et coup au corps du bras arrière, coup de pied circulaire et bas ;
// réactions assorties : tête qui part à gauche ou à droite, menton levé, buste plié, genou qui cède (clips écrits dans tools/anim/retarget.py).
export const ACT_HOOK = 10, ACT_UPPER = 11, ACT_BODY = 12, ACT_KICK_ROUND = 13, ACT_KICK_LOW = 14;
export const ACT_HIT_LEFT = 15, ACT_HIT_RIGHT = 16, ACT_HIT_CHIN = 17, ACT_HIT_BEND = 18, ACT_HIT_LEG = 19;
// Coups vers le bas sur une personne au sol, et sursaut de celle-ci : calculés (sol.ts), sans clip
export const ACT_KICK_SOL = 20, ACT_PUNCH_SOL = 21, ACT_HIT_SOL = 22, SOL_S = [0.75, 0.8, 0.4];
/** Exporté pour l'essai qui compare les coups debout à l'entrée d'avant T241 (test/temoin-gestes.ts). */
export const ACTS = [
  { clip: CLIPS.direct, rate: 1.35, full: false, out: 0.16, in: 0.07 },
  { clip: CLIPS.crochet, rate: 1.35, full: false, out: 0.16, in: 0.07 },
  { clip: CLIPS.coup_tete, rate: 0.75, full: false, out: 0.2, in: 0.07 },
  { clip: CLIPS.coup_buste, rate: 0.75, full: false, out: 0.2, in: 0.07 },
  { clip: UP, rate: 1.7, full: true, out: 0, in: 0.1, rev: true },
  { clip: CLIPS.plaquage, rate: 1.2, full: true, out: 0.25, in: 0.14, feet: true },
  { clip: UP, rate: 1.4, full: true, out: 0, in: 0.12, rev: true },
  { clip: CLIPS.coup_pied, rate: 1, full: true, out: 0.15, in: 0.06, feet: true },
  null, null,                                                                  // ACT_DUO_A, ACT_DUO_B : écrits à part (plaquage.ts)
  { clip: CLIPS.crochet_large, rate: 1.2, full: false, out: 0.16, in: 0.07 },
  { clip: CLIPS.uppercut, rate: 1.45, full: false, out: 0.16, in: 0.07 },
  { clip: CLIPS.coup_corps, rate: 1.45, full: false, out: 0.16, in: 0.07 },
  { clip: CLIPS.pied_circulaire, rate: 1.05, full: true, out: 0.15, in: 0.06, feet: true },
  { clip: CLIPS.pied_bas, rate: 1.1, full: true, out: 0.15, in: 0.06, feet: true },
  { clip: CLIPS.tete_gauche, rate: 0.75, full: false, out: 0.2, in: 0.07 },
  { clip: CLIPS.tete_droite, rate: 0.75, full: false, out: 0.2, in: 0.07 },
  { clip: CLIPS.menton, rate: 0.75, full: false, out: 0.2, in: 0.07 },
  { clip: CLIPS.plie, rate: 0.9, full: false, out: 0.22, in: 0.07 },
  { clip: CLIPS.jambe, rate: 0.9, full: false, out: 0.22, in: 0.07, legs: 0.75 },   // jambes jouées même en reculant (genou qui cède)
];
/** Durée d'un geste en secondes (à sa vitesse de lecture). */
export const actDuration = (k: number) => k === ACT_DUO_A ? DUO_END_S : k === ACT_DUO_B ? DUO_FREE_S + 0.3 : k >= ACT_KICK_SOL ? SOL_S[k - ACT_KICK_SOL] : ACTS[k]!.clip.dur / ACTS[k]!.rate;
/** Repoussé par un coup (petits pas en arrière) : tout geste à partir de ACT_HIT_HEAD, sauf les coups variés de l'attaquant (T44). */
export const reeling = (k: number) => k >= ACT_HIT_HEAD && (k < ACT_HOOK || k >= ACT_HIT_LEFT && k < ACT_KICK_SOL);

// Coup de pied lancé pendant un sprint ou un demi-tour en course (T241, B308) : les bras quittaient la foulée pour le clip en 0,06 s (15 à
// 18 cm par image) ; buste et bras y entrent en BRAS_S s, jambes et bassin comme toujours, le contact (0,3 s) ne bouge pas. `course` : plus
// grande vitesse récente (m/s), oubliée à OUBLI m/s² parce qu'un demi-tour passe par zéro ; sous V_BRAS[0] l'entrée est celle d'avant.
const BRAS_S = 0.18, OUBLI = 9, V_BRAS = [2, 3.5];

export const gestes: FabriqueCouche = k => {
  const { n, Q, mix } = k, { acc, ab } = mix, course = new Float32Array(n), entree = new Float64Array(n), dernier = new Float32Array(n).fill(9);
  const qa = new THREE.Quaternion();   // entree en double précision : comparée à A.in, qu'un Float32Array arrondissait au-dessus (0,07 et 0,14 : tous les coups prenaient l'entrée lente)
  return {
    etat: [course, entree, dernier],
    etapes: [{ ordre: ORDRE.GESTE, run(c) {
      course[c.i] = c.fresh ? c.sp : Math.max(c.sp, course[c.i] - OUBLI * c.dt);
      // Geste par-dessus : fondu d'entrée et de sortie selon le geste ; jambes et bassin seulement à l'arrêt (ou geste du corps entier)
      const { q } = c, A = !c.duo && q.act !== undefined && q.act >= 0 && q.act < ACTS.length ? ACTS[q.act] : null;
      if (!A) dernier[c.i] = 9;
      if (!A || c.avant && q.act === ACT_FALL) return;   // chute en avant (T130) : jouée par la base de chute.ts, pas par le relevé à l'envers
      const at = q.actT ?? 0, len = A.clip.dur / A.rate, o4 = NB * 4;
      if (at < dernier[c.i] || c.fresh) entree[c.i] = A.full && 'feet' in A && q.act !== ACT_TAKE ? A.in + (BRAS_S - A.in) * sstep(V_BRAS[0], V_BRAS[1], course[c.i]) : A.in;
      dernier[c.i] = at;
      if (at >= 0 && at < len) {
        const haut = entree[c.i] > A.in ? sstep(0, 1, at / entree[c.i]) * (A.out ? Math.min(1, (len - at) / A.out) : 1) : -1;
        const aw = Math.min(1, at / A.in) * (A.out ? Math.min(1, (len - at) / A.out) : 1); const u = at * A.rate / A.clip.dur; mix.sample(A.clip, ('rev' in A ? 1 - u : u) * (A.clip.n - 1));
        const lw = aw * (A.full ? 1 : Math.max(1 - c.move, A.legs ?? 0)); c.legA = lw;
        for (let b = 0; b < NB; b++) { const w = UPPER[b] ? (haut < 0 ? aw : haut) : lw; if (w > 0.002) Q[b].slerp(qa.set(ab[b * 4], ab[b * 4 + 1], ab[b * 4 + 2], ab[b * 4 + 3]).normalize(), w); }
        for (let kk = o4; kk < FS; kk++) acc[kk] += (ab[kk] - acc[kk]) * lw;
        if (A.full && !('feet' in A)) c.fall = aw;                                   // chute : posé au sol par l'os le plus bas ; plaquage : appui sur les pieds, comme le clip
      }
    } }],
  };
};
