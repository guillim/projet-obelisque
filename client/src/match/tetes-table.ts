// T1451, T1453 : les fichiers des têtes détaillées (client/public/match/tete-<nom>-<version>.txt, écrits par tools/humans/joueur/jeu/ranger.py). Qui porte quelle
// tête n'est pas écrit ici : `TABLE` le dit, un joueur par rang. Un rang absent garde la tête de son corps.
/** Qui porte quoi : formes, cartes partagées, couleurs. */
export const TABLE = 'joueurs';
/** Ce que toutes partagent : maille, maillot, blanc de l'œil. */
export const COMMUN = 'commun';
/** Dans le nom des fichiers et du cache : à changer à chaque nouvelle cuisson. */
export const VERSION = 'v2';
/** Ceux qui marquent le plus souvent, le plus probable d'abord : les trois attaquants de chaque équipe (match-effectif.ts). */
export const BUTEURS = [9, 20, 10, 8, 21, 19] as const;
