// T1400 : bouchon de la partie D (T1399) : les sons du match, encore muets. Modèle : audio-pigeon.ts (`sonCommun`, `coupures`). Ils passent par
// `ctx.destination`, jamais par les fonctions de audio.ts : la ville y est coupée tant qu'on joue (`couperVille`).
import type { Match } from '@shared/match-types';

/** Après chaque pas : les événements du pas (`m.ev` est vidé au suivant). */
export function sonsDuPas(_m: Match): void {}
