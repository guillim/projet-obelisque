// Chute et relevé (T3, T5 ; T59b, tiré de people.ts) : renversé, la personne tombe (clip « chute », ou le relevé joué à l'envers
// pour ACT_FALL et ACT_TAKEN), reste allongée, puis se relève au rythme de la simulation ; au sol elle garde le cap de sa chute.
// T130 : projetée dans son dos (Pose.avant, décidé par shared/chute.ts) elle tombe en avant sur les mains et les genoux, reste à plat
// ventre et se relève de là (clips « chute_av » et « releve_av », écrits dans tools/anim/chute.py) ; mêmes instants, même emprise au sol.
// La simulation lui garde le dos au choc, le cap dans le sens de la projection : le corps dessiné, qui tient d'abord le cap qu'il avait,
// le rejoint à TOUR rad/s au plus (60° au plus). Un second choc reçu à terre tourne la simulation : le corps posé
// ne la rejoint plus qu'à TOUR_SOL, sans pivot visible. Aucun pivot au relevé.
// T171 (B332) : la chute sur le dos rejoint de même le cap de la simulation (choc de côté : jusqu'à 120°), le corps repose dans son emprise.
// T171 (B326) : à plat ventre le corps se relâche (ventre.ts : poitrine et tête au sol, bras étalés, coudes et mains à terre), et une
// personne sur deux tombe en miroir ; au relevé les mains reviennent où elles ont amorti pendant ATTENTE, puis le clip pousse dessus.
import { CLIPS, miroir, sstep } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';
import { ACT_FALL, ACT_HIT_SOL, ACT_TAKEN } from './gestes';
import { creerVentre, etaleVentre, miroirVentre } from './ventre';

const UP = CLIPS.releve, FALL = CLIPS.chute, UP_AV = [CLIPS.releve_av, miroir(CLIPS.releve_av)], FALL_AV = [CLIPS.chute_av, miroir(CLIPS.chute_av)];
// Relâchement à plat ventre : commence POSE s après le début de la chute (la poitrine est posée), monte à MOU par seconde et se défait
// à RAMASSE par seconde (les mains reviennent où elles ont amorti) ; le relevé depuis le ventre attend ATTENTE (part du relevé), puis
// rattrape son retard pendant la poussée des bras, avant RATTRAPE : les pas de la fin gardent leur allure d'avant
const POSE = 0.74, MOU = 2.2, RAMASSE = 5.2, ATTENTE = 0.06, RATTRAPE = 0.33;
const apres = (r: number) => Math.max(0, r - ATTENTE * (1 - sstep(ATTENTE, RATTRAPE, r)));
// Image du clip de relevé à l'avancement `r`, depuis le ventre (`ventre`) ou le dos (fonction du module : écrite dans l'étape, c'était
// deux objets créés par personne et par image tant que V8 ne les avait pas éliminés, T1430)
const image = (r: number, ventre: number, n: number) => (ventre ? apres(r) : r) * (n - 1);
// Le côté est lu au début de la chute et pendant COTE_T s (un joueur relayé : son côté peut être faux le temps d'un intervalle
// d'instantanés, shared/chute.ts ; les deux clips partent de la même pose debout), puis gardé jusqu'à ce que la personne soit debout
const COTE_T = 0.15;
// Renversée de nouveau pendant qu'elle se relève : elle retombe par le relevé joué à l'envers depuis où elle en était, à RETOUR par
// seconde (le clip de chute repartait de sa première image, debout : les pieds sautaient de plus d'un mètre en une image)
// A_TERRE : inclinaison (rad) d'un corps entièrement couché
const A_TERRE = Math.PI / 2 - 0.02;
const RETOUR = 1.8, FINI = 10, TOUR = 10;
// Une fois posé (après POSE), un second choc ne fait plus pivoter le corps à plat (tête à 9 cm par image à 120 Hz) : il ne rejoint
// le nouveau cap qu'à TOUR_SOL rad/s (moins d'un centimètre par image), et finit ainsi dans son emprise
const TOUR_SOL = 1;
const court = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export const chute: FabriqueCouche = k => {
  const { n, mix } = k;
  const prevTilt = new Float32Array(n), fallen = new Uint8Array(n), rise = new Float32Array(n);
  // temps depuis le début d'une chute, cap pris en tombant, temps depuis le début du relevé, chute jouée par le relevé à l'envers
  const fallT = new Float32Array(n), fallH = new Float32Array(n), upT = new Float32Array(n), viaUp = new Uint8Array(n), av = new Uint8Array(n), retour = new Float32Array(n);
  // cap dessiné à l'image précédente : une chute en avant en repart
  const der = new Float32Array(n);
  // relevé imposé par un test (debug), que la première image ne remet pas debout
  const impose = new Uint8Array(n);
  // en miroir, étalement des bras, part relâchée ; angles du buste et du cou tenus pendant un coup reçu au sol
  const mir = new Uint8Array(n), etale = new Uint8Array(n), mou = new Float32Array(n), tenu = new Float32Array(n * 2), ventre = creerVentre(k);
  return {
    etat: [prevTilt, fallen, rise, fallT, fallH, upT, viaUp, av, retour, der, impose, mir, etale, mou, tenu],
    preparer: ventre.preparer,
    debug(i, _cycle, up) { impose[i] = up !== undefined ? 1 : 0; if (up !== undefined) { fallen[i] = 2; rise[i] = up; upT[i] = 1; } },
    etapes: [
      // état de l'image précédente, pour le visage (grimace au sol)
      { ordre: ORDRE.LECTURE, run(c) { c.tombe = fallen[c.i]; c.releve = rise[c.i]; } },
      { ordre: ORDRE.CHUTE, run(c) {
        const { i, q, dt, tilt, sp } = c;
        // Renversé : fondu vers la pose allongée pendant la chute, puis clip « se relever » joué sur sa propre horloge
        // Chute (clip « chute », projeté en arrière, sur sa propre horloge) ; relevé calé sur la simulation : l'avancement du clip suit
        // le redressement (tilt de π/2 à 0 en RISE_TIME, shared/takedown.ts), la personne est debout à l'instant où la simulation la libère (B15).
        // T5 : deux rendus sans pas de simulation entre eux (écran à 120 Hz) voient le même tilt : pendant le relevé ce n'est pas une nouvelle chute
        // T220 (B403) : posée pour la première fois déjà à terre, elle y est (elle rejouait toute la chute depuis la pose debout) ; inclinée,
        // elle est à cet endroit de son relevé (si elle tombait, l'image suivante la fait redescendre de là)
        if (c.fresh && tilt >= A_TERRE) { fallen[i] = 1; fallT[i] = FINI; retour[i] = 0; av[i] = q.avant ? 1 : 0; const cle = q.cle ?? i; mir[i] = miroirVentre(cle) ? 1 : 0; etale[i] = etaleVentre(cle); }
        else if (c.fresh && tilt > 0.05) { fallen[i] = 2; rise[i] = upT[i] = 1 - tilt / (Math.PI / 2); viaUp[i] = 0; av[i] = q.avant ? 1 : 0; const cle = q.cle ?? i; mir[i] = miroirVentre(cle) ? 1 : 0; etale[i] = etaleVentre(cle); }
        // vue pour la première fois debout : rien ne reste du relevé de la dernière fois qu'elle a été dessinée
        else if (c.fresh && !impose[i]) fallen[i] = 0;
        else if (tilt > 0.05 && (tilt > prevTilt[i] + 1e-4 || fallen[i] !== 2 && tilt >= prevTilt[i] - 1e-4)) {
          if (fallen[i] === 2) { retour[i] = av[i] ? apres(Math.min(1, rise[i])) : Math.min(1, rise[i]); fallT[i] = FINI; if (!av[i]) viaUp[i] = 1; fallH[i] = der[i]; } else if (fallen[i] !== 1) { fallT[i] = 0; retour[i] = 0; const cle = q.cle ?? i; mir[i] = miroirVentre(cle) ? 1 : 0; etale[i] = etaleVentre(cle); }
          fallen[i] = 1;
        }
        else if (fallen[i] === 1) { if (tilt > 0.05 && prevTilt[i] - tilt < 0.5) { fallen[i] = 2; rise[i] = 0; upT[i] = 0; } else fallen[i] = 0; }
        if (fallen[i] === 1) { fallT[i] += dt; retour[i] = Math.max(0, retour[i] - dt * RETOUR); } else if (fallen[i] === 2) upT[i] += dt;
        if (fallen[i] === 1 && fallT[i] < COTE_T) { const a0 = av[i]; av[i] = q.avant ? 1 : 0; if (av[i] && !a0) fallH[i] = der[i]; }
        if (fallen[i] === 1 && !av[i] && (q.act === ACT_FALL || q.act === ACT_TAKEN)) viaUp[i] = 1; else if (fallen[i] === 0) viaUp[i] = 0;   // chute jouée par le relevé à l'envers
        if (fallen[i] === 2) { rise[i] = tilt > 0 ? Math.max(rise[i], 1 - tilt / (Math.PI / 2)) : rise[i] + dt * 1.5 / UP.dur; if (rise[i] >= 1) fallen[i] = 0; }
        prevTilt[i] = tilt; impose[i] = 0;
        c.sol = fallen[i] === 1 ? Math.max(sstep(0, 0.1, fallT[i]), sstep(0, 1, tilt / (Math.PI / 2))) : fallen[i] === 2 ? (1 - sstep(0.82, 1, rise[i])) * (1 - sstep(1.5, 4, sp)) : 0;
        c.tombe = fallen[i]; c.avant = fallen[i] ? av[i] : 0;
      } },
      { ordre: ORDRE.BASE_CHUTE, run(c) {
        const { i, sol } = c, F = av[i] ? FALL_AV[mir[i]] : FALL, U = av[i] ? UP_AV[mir[i]] : UP;
        // T5 : sous une chute jouée par le relevé à l'envers (ACT_FALL, ACT_TAKEN, corps entier), la base passe à 0,5 s (geste à plein poids) à la pose où ce geste finit
        // (première image du relevé) : plus de saut à la fin du geste
        if (fallen[i] === 1) { if (retour[i] > 0) mix.add(U, retour[i] * (U.n - 1), sol); else if (viaUp[i] && fallT[i] > 0.5) mix.add(UP, 0, sol); else mix.add(F, Math.min(F.n - 1, fallT[i] * (av[i] ? 1 : 0.75) * (F.n - 1) / F.dur), sol); }
        else {   // T5 : le relevé part de la pose allongée de la chute en 0,25 s (les bras ne sautent plus d'une pose à l'autre)
          const kk = fallen[i] === 2 ? sstep(0, 0.25, upT[i]) : 1; mix.add(U, fallen[i] === 2 ? image(rise[i], av[i], U.n) : 0, sol * kk); if (kk < 1 && !viaUp[i]) mix.add(F, F.n - 1, sol * (1 - kk)); else if (kk < 1) mix.add(UP, 0, sol * (1 - kk));
        }
      } },
      // T171 : à plat ventre, posé, le corps se relâche ; après l'appui du cœur, qui a posé les os
      { ordre: ORDRE.APPUI + 1, run(c) {
        const { i } = c, but = av[i] && fallen[i] === 1 && retour[i] === 0 && fallT[i] > POSE ? 1 : 0;
        mou[i] = c.fresh ? but : but > mou[i] ? Math.min(1, mou[i] + c.dt * MOU) : Math.max(0, mou[i] - c.dt * RAMASSE);
        if (mou[i] > 0 && c.sol > 0) ventre.relache(c, sstep(0, 1, mou[i]) * Math.min(1, c.sol), mir[i] === 1, etale[i], tenu, c.q.act === ACT_HIT_SOL);
      } },
      // T5 : au sol, le corps garde le cap qu'il avait en tombant (un promeneur qui repart en se relevant ne fait plus pivoter ses jambes allongées) ;
      // il rejoint le cap de la simulation à mesure qu'il se redresse
      { ordre: ORDRE.CAP, run(c) {
        const { i, sol } = c;
        // T171 (B332) : sur le dos aussi. Un choc de côté tourne la simulation face au choc ; le corps dessiné gardait le cap d'avant et
        // reposait à 70 à 84 cm de son emprise simulée. Il le rejoint en tombant, à TOUR rad/s au plus ; au relevé il garde ce cap (T5).
        if (sol === 0 || c.fresh) fallH[i] = c.rh;
        else {
          if (av[i] || fallen[i] === 1) { const pas = (fallT[i] < POSE ? TOUR : TOUR_SOL) * c.dt; fallH[i] += Math.max(-pas, Math.min(pas, court(c.rh - fallH[i]))); }
          c.rh += court(fallH[i] - c.rh) * (fallen[i] === 1 ? 1 : sol);
        }
        der[i] = c.rh;
      } },
    ],
  };
};
