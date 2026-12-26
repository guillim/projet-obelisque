// Personnages : point d'entrée (T59b). Le code est rangé par domaines dans personnages/ : rendu.ts (cœur : maillages instanciés,
// niveaux de détail, texture des os, foule du concert), materiaux.ts, squelette.ts (os, clips, mélange), couche.ts (Pose, contrat
// des couches, ordre des étapes), registre.ts (liste des couches) et une couche de pose par fichier : locomotion, pieds, chute,
// gestes, plaquage, calin, selfie, ballon, visage ; proches.ts et paquet.ts : le paquet facultatif des personnes proches (T74).
export type { Pose } from './personnages/couche';
export { buildPeople, PROFILE_COUNT, GENRE_JOUEUR, GENRE_FOULE, type People, type CrowdMesh } from './personnages/rendu';
export { prochesAvance, prochesInscrire, prochesPartie, prochesEtat } from './personnages/paquet';
export { LOOP_SWAY, LOOP_CLAP, LOOP_ARMS, LOOP_SING } from './personnages/squelette';
export { PRISE, ACT_DUO_A, ACT_DUO_B } from './personnages/plaquage';
export {
  ACT_JAB, ACT_CROSS, ACT_HIT_HEAD, ACT_HIT_CHEST, ACT_FALL, ACT_TAKE, ACT_TAKEN, ACT_KICK,
  ACT_HOOK, ACT_UPPER, ACT_BODY, ACT_KICK_ROUND, ACT_KICK_LOW, ACT_KICK_SOL, ACT_PUNCH_SOL, ACT_HIT_SOL,
  ACT_HIT_LEFT, ACT_HIT_RIGHT, ACT_HIT_CHIN, ACT_HIT_BEND, ACT_HIT_LEG,
  actDuration, reeling,
} from './personnages/gestes';
