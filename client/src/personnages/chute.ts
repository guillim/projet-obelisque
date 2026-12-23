// Chute et relevé (T3, T5 ; T59b, tiré de people.ts) : renversé, la personne tombe (clip « chute », ou le relevé joué à l'envers
// pour ACT_FALL et ACT_TAKEN), reste allongée, puis se relève au rythme de la simulation ; au sol elle garde le cap de sa chute.
// T130 : projetée dans son dos (Pose.avant, décidé par shared/chute.ts) elle tombe en avant sur les mains et les genoux, reste à plat
// ventre et se relève de là (clips « chute_av » et « releve_av », écrits dans tools/anim/chute.py) ; mêmes instants, même emprise au sol.
// La simulation la tourne face au choc, comme toujours : le dessin garde le cap qu'elle avait (dos au choc, la tête part dans le sens de
// la projection) jusqu'à ce qu'elle soit debout, puis elle se retourne vers le cap de la simulation à TOUR rad/s au plus. Ce cap est
// posé à l'étape CHUTE, avant pieds.ts, qui tient donc les pieds pendant ce demi-tour comme pendant tout autre.
import { CLIPS, sstep } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';
import { ACT_FALL, ACT_TAKEN } from './gestes';

const UP = CLIPS.releve, FALL = CLIPS.chute, UP_AV = CLIPS.releve_av, FALL_AV = CLIPS.chute_av;
// Le côté est lu au début de la chute et pendant COTE_T s (un joueur relayé : son côté n'est connu qu'après quelques centimètres de
// déplacement ; les deux clips partent de la même pose debout), puis gardé jusqu'à ce que la personne soit debout
const COTE_T = 0.12;
// Renversée de nouveau pendant qu'elle se relève : elle retombe par le relevé joué à l'envers depuis où elle en était, à RETOUR par
// seconde (le clip de chute repartait de sa première image, debout : les pieds sautaient de plus d'un mètre en une image)
const RETOUR = 1.8, FINI = 10, TOUR = 9;
const court = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export const chute: FabriqueCouche = k => {
  const { n, mix } = k;
  const prevTilt = new Float32Array(n), fallen = new Uint8Array(n), rise = new Float32Array(n);
  // temps depuis le début d'une chute, cap pris en tombant, temps depuis le début du relevé, chute jouée par le relevé à l'envers
  const fallT = new Float32Array(n), fallH = new Float32Array(n), upT = new Float32Array(n), viaUp = new Uint8Array(n), av = new Uint8Array(n), retour = new Float32Array(n);
  // cap gardé d'une personne tombée en avant (garde : 1 tant qu'il n'a pas rejoint celui de la simulation), cap dessiné à l'image précédente
  const garde = new Uint8Array(n), capG = new Float32Array(n), der = new Float32Array(n);
  return {
    debug(i, _cycle, up) { if (up !== undefined) { fallen[i] = 2; rise[i] = up; upT[i] = 1; } },
    etapes: [
      // état de l'image précédente, pour le visage (grimace au sol)
      { ordre: ORDRE.LECTURE, run(c) { c.tombe = fallen[c.i]; c.releve = rise[c.i]; } },
      { ordre: ORDRE.CHUTE, run(c) {
        const { i, q, dt, tilt, sp } = c;
        // Renversé : fondu vers la pose allongée pendant la chute, puis clip « se relever » joué sur sa propre horloge
        // Chute (clip « chute », projeté en arrière, sur sa propre horloge) ; relevé calé sur la simulation : l'avancement du clip suit
        // le redressement (tilt de π/2 à 0 en RISE_TIME, shared/takedown.ts), la personne est debout à l'instant où la simulation la libère (B15).
        // T5 : deux rendus sans pas de simulation entre eux (écran à 120 Hz) voient le même tilt : pendant le relevé ce n'est pas une nouvelle chute
        if (tilt > 0.05 && (tilt > prevTilt[i] + 1e-4 || fallen[i] !== 2 && tilt >= prevTilt[i] - 1e-4)) {
          if (fallen[i] === 2) { retour[i] = Math.min(1, rise[i]); fallT[i] = FINI; if (!av[i]) viaUp[i] = 1; } else if (fallen[i] !== 1) { fallT[i] = 0; retour[i] = 0; }
          fallen[i] = 1;
        }
        else if (fallen[i] === 1) { if (tilt > 0.05 && prevTilt[i] - tilt < 0.5) { fallen[i] = 2; rise[i] = 0; upT[i] = 0; } else fallen[i] = 0; }
        if (fallen[i] === 1) { fallT[i] += dt; retour[i] = Math.max(0, retour[i] - dt * RETOUR); } else if (fallen[i] === 2) upT[i] += dt;
        if (fallen[i] === 1 && fallT[i] < COTE_T) av[i] = q.avant ? 1 : 0;
        if (fallen[i] === 1 && !av[i] && (q.act === ACT_FALL || q.act === ACT_TAKEN)) viaUp[i] = 1; else if (fallen[i] === 0) viaUp[i] = 0;   // chute jouée par le relevé à l'envers
        if (fallen[i] === 2) { rise[i] = tilt > 0 ? Math.max(rise[i], 1 - tilt / (Math.PI / 2)) : rise[i] + dt * 1.5 / UP.dur; if (rise[i] >= 1) fallen[i] = 0; }
        prevTilt[i] = tilt;
        c.sol = fallen[i] === 1 ? Math.max(sstep(0, 0.1, fallT[i]), sstep(0, 1, tilt / (Math.PI / 2))) : fallen[i] === 2 ? (1 - sstep(0.82, 1, rise[i])) * (1 - sstep(1.5, 4, sp)) : 0;
        c.tombe = fallen[i]; c.avant = fallen[i] ? av[i] : 0;
        if (c.avant && !garde[i]) { garde[i] = 1; capG[i] = der[i]; }
        if (garde[i]) {
          if (!c.avant) { const d = court(c.rh - capG[i]), pas = TOUR * dt; if (Math.abs(d) <= pas) garde[i] = 0; else capG[i] += Math.sign(d) * pas; }
          if (garde[i]) c.rh = capG[i];
        }
      } },
      { ordre: ORDRE.BASE_CHUTE, run(c) {
        const { i, sol } = c, F = av[i] ? FALL_AV : FALL, U = av[i] ? UP_AV : UP;
        // T5 : sous une chute jouée par le relevé à l'envers (ACT_FALL, ACT_TAKEN, corps entier), la base passe à 0,5 s (geste à plein poids) à la pose où ce geste finit
        // (première image du relevé) : plus de saut à la fin du geste
        if (fallen[i] === 1) { if (retour[i] > 0) mix.add(U, retour[i] * (U.n - 1), sol); else if (viaUp[i] && fallT[i] > 0.5) mix.add(UP, 0, sol); else mix.add(F, Math.min(F.n - 1, fallT[i] * (av[i] ? 1 : 0.75) * (F.n - 1) / F.dur), sol); }
        else {   // T5 : le relevé part de la pose allongée de la chute en 0,25 s (les bras ne sautent plus d'une pose à l'autre)
          const kk = fallen[i] === 2 ? sstep(0, 0.25, upT[i]) : 1; mix.add(U, fallen[i] === 2 ? rise[i] * (U.n - 1) : 0, sol * kk); if (kk < 1 && !viaUp[i]) mix.add(F, F.n - 1, sol * (1 - kk)); else if (kk < 1) mix.add(UP, 0, sol * (1 - kk));
        }
      } },
      // T5 : au sol, le corps garde le cap qu'il avait en tombant (un promeneur qui repart en se relevant ne fait plus pivoter ses jambes allongées) ;
      // il rejoint le cap de la simulation à mesure qu'il se redresse
      { ordre: ORDRE.CAP, run(c) {
        const { i, sol } = c;
        if (sol === 0 || garde[i]) fallH[i] = c.rh;
        else c.rh += court(fallH[i] - c.rh) * sol;
        der[i] = c.rh;
      } },
    ],
  };
};
