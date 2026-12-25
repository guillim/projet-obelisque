// Promeneurs qui ont un but (T51, T43) : point d'entrée historique. Les buts vivent dans shared/comportements/ (un fichier par but,
// inscrits dans registre.ts) ; ce fichier garde les noms exportés d'avant T59c.
export { K_NONE, makeGoals, P_GO, P_WAIT, P_WALK, type Goals, type Mover } from './comportements/etat';
export { K_CROSS, PEDX, type Cross } from './comportements/traverser';
export { K_LOOK } from './comportements/regarder';
export { K_SELFIE } from './comportements/selfie';
export { auPublic, K_CONCERT, versLeConcert } from './comportements/concert-public';
export { drop, K_RETREAT } from './comportements/trottoir';
export { stepGoals } from './comportements/registre';
