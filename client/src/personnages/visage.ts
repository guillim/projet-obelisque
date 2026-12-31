// Visage (T4, T22 ; T59b, tiré de people.ts) : clignements, grimace quand on a mal, colère avant de frapper, sourire (câlin, bercé,
// ami), regard vers la personne la plus proche devant soi. Seulement des poids envoyés au nuanceur (Noyau.exw, Noyau.gaze) : aucun os.
import { ORDRE, type Ctx, type FabriqueCouche } from './couche';
import { E_ANGRY, E_SAD, E_SURPRISE } from '@shared/emote';
import { ACT_KICK_SOL, ACT_PUNCH_SOL, ACT_JAB, ACT_CROSS, ACT_HIT_HEAD, ACT_HIT_CHEST, ACT_FALL, ACT_TAKE, ACT_TAKEN, ACT_KICK, ACT_HOOK, ACT_HIT_LEFT } from './gestes';
import { ACT_DUO_B } from './plaquage';

// Regard : vers la personne la plus proche à moins de GAZE_R m devant soi ; écart plafonné à GAZE_MAX rad
const GAZE_R = 4, GAZE_MAX = 0.32;   // au-delà, le bord de la pastille apparaît au coin de l’œil

// T1230 : durée du saisissement, d'un visage d'émoticône (s), et part de sourire de chacune (rang de EMOTES, shared/emote.ts)
const CHOC_S = 0.45, EMO_S = 2.6, SOURIRES = [0.6, 0.8, 1, 0.65, 0, 0, 0, 0.75, 0.9];

export const visage: FabriqueCouche = k => {
  const { n, vis, px, pz, wasNear, exw, gaze, nextBlink, mine } = k;
  // Visage (T4) : tirage propre à chacun, grimace et colère lissées, sourire (ami, T22)
  const seed = Uint32Array.from({ length: n }, (_, i) => (i * 2654435761 + 12345) >>> 0 || 1), wince = new Float32Array(n), frown = new Float32Array(n), smileA = new Float32Array(n);
  // dernier instant où la personne avait mal (la grimace tient encore un peu après la secousse de la tête)
  const hurtAt = new Float64Array(n).fill(-1e9);
  // T1230, tête sculptée : le saisissement au premier instant d'un coup, puis ses quatre humeurs lissées dans `mine`
  const choc = new Float32Array(n);
  const rnd = (i: number) => { seed[i] = (seed[i] * 1664525 + 1013904223) >>> 0; return seed[i] / 4294967296; };
  const humeur = (k: number, but: number, c: Ctx, monte: number, baisse: number): void => { mine[k] += (but - mine[k]) * c.ease(but > mine[k] ? monte : baisse); };
  return {
    etat: [wince, frown, smileA, hurtAt, choc],
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) { const { i, q } = c; smileA[i] += ((q.smile ? 0.7 : 0) - smileA[i]) * c.ease(3); } },
      { ordre: ORDRE.VISAGE, run(c) {
        const { i, q, t, fresh, tilt } = c;
        // Visage : clignement toutes les 2 à 6 s (tirage propre à chacun), 120 ms (50 pour fermer, 70 pour rouvrir)
        if (!(Math.abs(t - nextBlink[i]) < 30)) nextBlink[i] = t + 0.3 + 5 * rnd(i);
        let bt = t - nextBlink[i];
        if (bt > 0.12) { nextBlink[i] += 2 + 4 * rnd(i); if (nextBlink[i] < t) nextBlink[i] = t + 2 + 4 * rnd(i); bt = t - nextBlink[i]; }
        const blink = bt >= 0 && bt <= 0.12 ? Math.sin(Math.PI * (bt < 0.05 ? bt / 0.1 : 0.5 + (bt - 0.05) / 0.14)) : 0;
        // Grimace : reçoit un coup, tombe ou est au sol (vite à l'arrivée, lentement au départ) ; colère : sur le point de riposter
        const ak = q.act ?? -1, hurt = (ak === ACT_DUO_B && (q.actT ?? 0) >= 0.25 && (q.actT ?? 0) < 0.75) || ak === ACT_HIT_HEAD || ak === ACT_HIT_CHEST || ak === ACT_FALL || ak === ACT_TAKEN || (ak >= ACT_HIT_LEFT && ak !== ACT_KICK_SOL && ak !== ACT_PUNCH_SOL) || c.tombe === 1 || tilt > 0.05 ? 1 : c.tombe === 2 ? 0.5 * (1 - c.releve) : 0;
        // la grimace tient 0,45 s de plus à plein après la fin du coup : la tête projetée revient de face pendant qu'elle se lit encore (revue T4)
        if (fresh) hurtAt[i] = -1e9;   // nouvelle personne dans cet emplacement (ou téléportée) : pas de reste de grimace
        if (hurt >= 1) hurtAt[i] = t; const hurtH = Math.max(hurt, t - hurtAt[i] < 0.45 ? 1 : 0);
        choc[i] = fresh ? 0 : hurtH > 0.9 && wince[i] < 0.15 ? 1 : Math.max(0, choc[i] - c.dt / CHOC_S);
        wince[i] += (hurtH - wince[i]) * (hurtH > wince[i] ? c.ease(25) : c.ease(2.2));
        // Colère : quiconque arme un coup de poing, un coup de pied ou un plaquage (joueur, joueur distant, promeneur : même geste, même visage),
        // ou un promeneur qui vient riposter (q.angry) ; vite à l'armé, lentement après
        const atk = ak === ACT_JAB || ak === ACT_CROSS || ak === ACT_KICK || ak === ACT_TAKE || (ak >= ACT_HOOK && ak < ACT_HIT_LEFT), fr = q.angry || atk ? 1 : 0;   // T44 : coups variés (10–14) ; leurs réactions (15–19) grimacent
        frown[i] += (fr - frown[i]) * c.ease(fr > frown[i] ? (atk ? 16 : 5) : 3);
        // Regard : vers la personne visible la plus proche à moins de GAZE_R m, dans un cône devant soi (positions de l'image précédente)
        let gd = GAZE_R * GAZE_R, gf = 0, gl = 0; const ch = Math.cos(q.h), sh = Math.sin(q.h);
        if (wasNear[i]) for (let k = 0; k < n; k++) {   // seulement pour qui était détaillé à l'image précédente (le regard n'existe qu'au niveau proche)
          if (k === i || !vis[k]) continue;
          const dx = px[k] - q.x - (q.porteX ?? 0), dy = -pz[k] - q.y - (q.porteY ?? 0), d2 = dx * dx + dy * dy; if (d2 >= gd || d2 < 0.04) continue;
          const f = dx * ch + dy * sh; if (f * f < 0.07 * d2 || f < 0) continue;   // cône de ±75° devant soi (cos² 75° ≈ 0,07)
          gd = d2; gf = f; gl = dy * ch - dx * sh;
        }
        const ga = gf > 0 ? Math.max(-GAZE_MAX, Math.min(GAZE_MAX, Math.atan2(gl, gf))) : 0;
        gaze[i] += (ga - gaze[i]) * c.ease(10);
        const wc = wince[i], ew = i * 4;
        exw[ew] = Math.max(blink, 0.45 * c.berceA) * (1 - 0.7 * wc);   // bercé : paupières mi-closes
        exw[ew + 1] = Math.max(c.calin, c.berceA, smileA[i]) * (1 - wc);   // sourire pendant un câlin, bercé, et ami (T22)
        exw[ew + 2] = wc; exw[ew + 3] = frown[i] * (1 - wc) * (1 - c.calin);
        // T1230 : les mêmes causes, l'émoticône montrée en plus ; ensemble jamais plus d'un visage entier
        const e = (q.emoT ?? 9) < EMO_S ? q.emo ?? -1 : -1, tombe = c.tombe === 1 ? 1 : 0;
        const pe = Math.max(0.75 * hurtH, tombe, e === E_SAD ? 0.45 : 0) * (1 - 0.6 * Math.min(1, choc[i] * 1.5)), su = Math.max(Math.min(1, choc[i] * 1.5), e === E_SURPRISE ? 1 : 0);
        const co = Math.max(fr, e === E_ANGRY ? 1 : 0) * (1 - hurtH) * (1 - c.calin), so = Math.max(c.calin * 0.8, c.berceA * 0.6, q.smile ? 0.45 : 0, q.selfie ? 0.9 : 0, e >= 0 ? SOURIRES[e] ?? 0 : 0) * (1 - hurtH) * (1 - co) * (1 - su);
        const trop = 1 / Math.max(1, so + su + pe + co); humeur(ew, so * trop, c, 9, 3); humeur(ew + 1, su * trop, c, 26, 6); humeur(ew + 2, pe * trop, c, 16, 2.6); humeur(ew + 3, co * trop, c, 16, 3);
      } },
    ],
  };
};
