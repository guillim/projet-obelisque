// Visage (T4, T22 ; T59b, tiré de people.ts) : clignements, grimace quand on a mal, colère avant de frapper, sourire (câlin, bercé,
// ami), regard vers la personne la plus proche devant soi. Des poids envoyés au nuanceur (Noyau.exw, Noyau.gaze).
// T1323, tête sculptée : six humeurs (Noyau.mine), les yeux et les sourcils un peu avant la bouche, et sous elles le visage vivant de vivant.ts,
// qui s'efface à mesure qu'une humeur monte ; sa part de mouvements de la tête tourne le cou et la tête (étape TENUE), par-dessus regard.ts.
import * as THREE from 'three';
import { ORDRE, type FabriqueCouche } from './couche';
import { E_ANGRY, E_SAD, E_SURPRISE } from '@shared/emote';
import { ACT_KICK_SOL, ACT_PUNCH_SOL, ACT_JAB, ACT_CROSS, ACT_HIT_HEAD, ACT_HIT_CHEST, ACT_FALL, ACT_TAKE, ACT_TAKEN, ACT_KICK, ACT_HOOK, ACT_HIT_LEFT } from './gestes';
import { ACT_DUO_B } from './plaquage';
import * as G from '@shared/comportements/reaction-genres';
import { enReaction } from './reaction';
import { FIN_COUP } from './batte';
import { AX, AZ, B, sstep, tourner } from './squelette';
import { LARGE_MINE, N_HUMEURS, R_COLERE, R_DOULEUR, R_PEUR, R_SOURIRE, R_SURPRISE, R_TRISTESSE } from './tete-heros';
import { clinDe, dureeClin, pauseClin, reposer, tirage } from './vivant';

// Regard : vers la personne la plus proche à moins de GAZE_R m devant soi ; écart plafonné à GAZE_MAX rad
const GAZE_R = 4, GAZE_MAX = 0.32;   // au-delà, le bord de la pastille apparaît au coin de l’œil

// T1230 : durée du saisissement, d'un visage d'émoticône (s), et part de sourire de chacune (rang de EMOTES, shared/emote.ts)
const CHOC_S = 0.45, EMO_S = 2.6, SOURIRES = [0.6, 0.8, 1, 0.65, 0, 0, 0, 0.75, 0.9];
/** T1323 : qui tombe a peur ce temps-là (s), puis mal. */
const PEUR_S = 0.7;
/** Réactions de pose (T1231) qui montrent de la peur, et celles qui montrent de la colère. */
const PEURS = [G.REAC_SURSAUT, G.REAC_RECUL, G.REAC_PAUMES, G.REAC_FIGE, G.REAC_PROTEGE, G.REAC_EMPOIGNE_SUBIE], COLERES = [G.REAC_PROTESTE, G.REAC_CHASSE, G.REAC_EMPOIGNE];
/** Par humeur (rangs de tete-heros.ts) : vitesse de montée et de retombée des yeux et des sourcils, puis celles de la bouche, qui suit les yeux et non la consigne : elle part donc toujours après eux. */
const HAUT_M = [9, 30, 18, 13, 26, 5], HAUT_D = [2.8, 5, 2.4, 2.6, 2.2, 1.9], BAS_M = [11, 22, 13, 9, 20, 5], BAS_D = [3.2, 7, 4, 3.4, 3, 2.6];
/** Le visage vivant pendant la marche (part), et vitesses auxquelles il s'efface sous un geste et revient. */
const MARCHE = 0.6, EFFACE = 9, REVIENT = 1.6;
/** Ce qui reste du visage vivant sous une humeur entière : un selfie tenu longtemps n'est pas une photo. */
const RESTE = 0.2;
/** Part du cou dans ce que fait la tête. */
const PART_COU = 0.4;
const AY = new THREE.Vector3(0, 1, 0), BUTS = new Float32Array(N_HUMEURS);

export const visage: FabriqueCouche = k => {
  const { n, vis, px, pz, wasNear, exw, gaze, nextBlink, mine, Q } = k;
  // Visage (T4) : tirage propre à chacun, grimace et colère lissées, sourire (ami, T22)
  const seed = Uint32Array.from({ length: n }, (_, i) => (i * 2654435761 + 12345) >>> 0 || 1), wince = new Float32Array(n), frown = new Float32Array(n), smileA = new Float32Array(n);
  // dernier instant où la personne avait mal (la grimace tient encore un peu après la secousse de la tête)
  const hurtAt = new Float64Array(n).fill(-1e9);
  // T1230, tête sculptée : le saisissement au premier instant d'un coup
  const choc = new Float32Array(n);
  // T1323 : humeurs lissées (yeux et sourcils, puis bouche), depuis quand on tombe, regard vers quelqu'un, clé du visage vivant, sa part (visage, puis tête) et ce que la tête doit tourner
  const hautH = new Float32Array(n * N_HUMEURS), basH = new Float32Array(n * N_HUMEURS), chuteT = new Float32Array(n), vise = new Float32Array(n), cle = new Float64Array(n), part = new Float32Array(n * 2), tete = new Float32Array(n * 3), qa = new THREE.Quaternion();
  const rnd = (i: number) => { seed[i] = (seed[i] * 1664525 + 1013904223) >>> 0; return seed[i] / 4294967296; };
  const plier = (os: number, w: number, p: number): void => { qa.setFromAxisAngle(AX, tete[w + 2] * p); tourner(Q, os, qa); qa.setFromAxisAngle(AZ, tete[w + 1] * p); tourner(Q, os, qa); qa.setFromAxisAngle(AY, tete[w] * p); tourner(Q, os, qa); };
  return {
    etat: [wince, frown, smileA, hurtAt, choc, hautH, basH, chuteT, vise, cle, part, tete],
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) { const { i, q } = c; smileA[i] += ((q.smile ? 0.7 : 0) - smileA[i]) * c.ease(3); } },
      { ordre: ORDRE.VISAGE, run(c) {
        const { i, q, t, fresh, tilt } = c;
        // une personne nouvelle a son propre tirage (et n'hérite pas de celui d'une autre, reprise ailleurs)
        if (fresh || !cle[i]) cle[i] = q.cle !== undefined ? 1 + Math.abs(q.cle) : 1 + Math.floor(rnd(i) * 2147483646);
        // Visage : clignement toutes les 2 à 6 s, parfois double ou incomplet (vivant.ts)
        if (!(Math.abs(t - nextBlink[i]) < 30)) nextBlink[i] = t + 0.3 + 5 * rnd(i);
        let sort = tirage(cle[i], 60, Math.floor(nextBlink[i] * 50));
        if (t - nextBlink[i] > dureeClin(sort)) { nextBlink[i] += dureeClin(sort) + pauseClin(tirage(cle[i], 61, Math.floor(nextBlink[i] * 50))); if (nextBlink[i] < t) nextBlink[i] = t + 2 + 4 * rnd(i); sort = tirage(cle[i], 60, Math.floor(nextBlink[i] * 50)); }
        const blink = clinDe(t - nextBlink[i], sort);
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
        let gd = GAZE_R * GAZE_R, gf = 0, gl = 0; const cosH = Math.cos(q.h), sinH = Math.sin(q.h);
        if (wasNear[i]) for (let k = 0; k < n; k++) {   // seulement pour qui était détaillé à l'image précédente (le regard n'existe qu'au niveau proche)
          if (k === i || !vis[k]) continue;
          const dx = px[k] - q.x - (q.porteX ?? 0), dy = -pz[k] - q.y - (q.porteY ?? 0), d2 = dx * dx + dy * dy; if (d2 >= gd || d2 < 0.04) continue;
          const f = dx * cosH + dy * sinH; if (f * f < 0.07 * d2 || f < 0) continue;   // cône de ±75° devant soi (cos² 75° ≈ 0,07)
          gd = d2; gf = f; gl = dy * cosH - dx * sinH;
        }
        const ga = gf > 0 ? Math.max(-GAZE_MAX, Math.min(GAZE_MAX, Math.atan2(gl, gf))) : 0;
        vise[i] += (ga - vise[i]) * c.ease(10);
        const wc = wince[i], ew = i * 4;
        exw[ew] = Math.max(blink, 0.45 * c.berceA) * (1 - 0.7 * wc);   // bercé : paupières mi-closes
        exw[ew + 1] = Math.max(c.calin, c.berceA, smileA[i]) * (1 - wc);   // sourire pendant un câlin, bercé, et ami (T22)
        exw[ew + 2] = wc; exw[ew + 3] = frown[i] * (1 - wc) * (1 - c.calin);
        // T1230 : les mêmes causes, l'émoticône montrée en plus ; ensemble jamais plus d'un visage entier.
        // T1323 : un coup saisit puis fait mal ; une chute saisit, fait peur, puis mal ; qui recule, se protège ou se fige a peur
        const e = (q.emoT ?? 9) < EMO_S ? q.emo ?? -1 : -1, reac = enReaction(q) ? q.reac! : 0, rw = q.reacW ?? 1, saisi = Math.min(1, choc[i] * 1.5), su = Math.max(saisi, e === E_SURPRISE ? 1 : 0, reac === G.REAC_TREBUCHE || reac === G.REAC_HEURT ? 0.6 * rw : 0);
        const enAir = c.tombe === 1 || ak === ACT_FALL || ak === ACT_TAKEN; chuteT[i] = fresh || !enAir ? 0 : chuteT[i] + c.dt; const tombe = enAir ? 1 - sstep(PEUR_S, PEUR_S + 0.25, chuteT[i]) : 0;
        const pe = Math.max(tombe, PEURS.includes(reac) ? 0.8 * rw * (1 - hurtH) : 0) * (1 - 0.6 * saisi), mal = hurtH * (1 - tombe) * (1 - 0.75 * saisi), tr = e === E_SAD ? 1 - hurtH : 0;
        const co = Math.max(fr, e === E_ANGRY ? 1 : 0, COLERES.includes(reac) ? 0.7 * rw : 0) * (1 - hurtH) * (1 - c.calin), so = Math.max(c.calin * 0.8, c.berceA * 0.6, q.smile ? 0.45 : 0, q.selfie ? 0.9 : 0, e >= 0 ? SOURIRES[e] ?? 0 : 0) * (1 - hurtH) * (1 - co) * (1 - su);
        BUTS[R_SOURIRE] = so; BUTS[R_SURPRISE] = su; BUTS[R_PEUR] = pe; BUTS[R_COLERE] = co; BUTS[R_DOULEUR] = mal; BUTS[R_TRISTESSE] = tr;
        const trop = 1 / Math.max(1, so + su + pe + co + mal + tr), hw = i * N_HUMEURS, mw = i * LARGE_MINE; let sh = 0, sb = 0;
        for (let h = 0; h < N_HUMEURS; h++) { const but = BUTS[h] * trop; hautH[hw + h] += (but - hautH[hw + h]) * c.ease(but > hautH[hw + h] ? HAUT_M[h] : HAUT_D[h]); const suit = hautH[hw + h];
          basH[hw + h] += (suit - basH[hw + h]) * c.ease(suit > basH[hw + h] ? BAS_M[h] : BAS_D[h]); sh += hautH[hw + h]; sb += basH[hw + h]; }
        // une humeur qui monte croise celle qui retombe : la somme reste au plus d'un visage
        const kh = 1 / Math.max(1, sh), kb = 1 / Math.max(1, sb); sh *= kh; sb *= kb;
        for (let h = 0; h < N_HUMEURS; h++) { mine[mw + h] = hautH[hw + h] * kh; mine[mw + N_HUMEURS + h] = basH[hw + h] * kb; }
        // le visage vivant, sous les humeurs : il ne se calcule que pour qui est détaillé (sa part retombe à zéro tout juste)
        const marche = sstep(0.15, 1.2, q.speed), pris = ak >= 0 || enAir || tilt > 0 || hurt > 0 ? 1 : 0, pw = i * 2, tw = i * 3, bv = wasNear[i] && !pris ? 1 - (1 - MARCHE) * marche : 0; part[pw] = fresh ? 0 : part[pw] + (bv - part[pw]) * c.ease(bv < part[pw] ? EFFACE : REVIENT);
        // la tête, elle, seulement libre et à l'arrêt (mêmes cas que regard.ts) ; au téléphone, à peine
        const libre = pris || q.grimpe || (q.batteT ?? FIN_COUP) < FIN_COUP || (q.hang ?? 0) > 0 || q.selfie || q.huddle || q.carac !== undefined || q.loop !== undefined || reac ? 0 : q.tel ? 0.35 : 1, bt = wasNear[i] ? libre * (1 - c.calin) * (1 - marche) : 0;
        part[pw + 1] = fresh ? 0 : part[pw + 1] + (bt - part[pw + 1]) * c.ease(bt < part[pw + 1] ? EFFACE : REVIENT);
        if (part[pw] < 1e-3 && bv === 0) part[pw] = 0; if (part[pw + 1] < 1e-3 && bt === 0) part[pw + 1] = 0;
        const bw = mw + N_HUMEURS; gaze[i] = vise[i]; mine[bw + N_HUMEURS] = mine[bw + N_HUMEURS + 1] = mine[bw + N_HUMEURS + 2] = 0; tete[tw] = tete[tw + 1] = tete[tw + 2] = 0;
        if (part[pw] + part[pw + 1] === 0) return;
        sh *= 1 - RESTE; sb *= 1 - RESTE; const r = reposer(cle[i], t), vh = part[pw] * (1 - sh), vb = part[pw] * (1 - sb), vt = part[pw + 1] * (1 - 0.7 * sh);
        mine[mw + R_SURPRISE] += vh * r.leve; mine[mw + R_COLERE] += vh * r.fronce; mine[mw + R_PEUR] += vh * r.inquiet;
        mine[bw + R_SOURIRE] += vb * r.coin; mine[bw + R_COLERE] += vb * r.presse; mine[bw + R_SURPRISE] += vb * r.ouvre; mine[bw + R_TRISTESSE] += vb * r.moue;
        mine[bw + N_HUMEURS] = vh * r.coteH; mine[bw + N_HUMEURS + 1] = vb * r.coteB;
        // qui regarde quelqu'un s'en détourne moins
        const ail = 1 - 0.6 * Math.min(1, Math.abs(vise[i]) * 8); tete[tw] = vt * r.teteLacet; tete[tw + 1] = vt * r.teteTangage; tete[tw + 2] = vt * r.teteRoulis;
        gaze[i] = Math.max(-GAZE_MAX, Math.min(GAZE_MAX, vise[i] + vh * ail * r.lacet)); mine[bw + N_HUMEURS + 2] = vh * r.tangage;
      } },
      { ordre: ORDRE.TENUE + 3, run(c) { const w = c.i * 3; if (Math.abs(tete[w]) + Math.abs(tete[w + 1]) + Math.abs(tete[w + 2]) < 1e-5) return;
        plier(B.neck_01, w, PART_COU); plier(B.head, w, 1 - PART_COU);
      } },
    ],
  };
};
