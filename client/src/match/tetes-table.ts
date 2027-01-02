// T1451 : qui porte quelle tête détaillée. Une ligne par joueur : son rang dans le match, puis les fichiers qui la composent (client/public/match/tete-<nom>-v1.txt,
// écrits par tools/humans/joueur/jeu/ranger.py). Ils se complètent : deux joueurs partagent une peau ou un iris en nommant le même fichier. Un rang absent
// garde la tête de son corps.
export const TETES: Readonly<Record<number, readonly string[]>> = {
  // tête d'essai `b` : la table de T1450 dira qui porte quoi
  18: ['forme-b', 'peau-b'],
};
/** Ce que toutes partagent : maille, maillot, blanc de l'œil. */
export const COMMUN = 'commun';
/** Dans le nom des fichiers et du cache : à changer à chaque nouvelle cuisson. */
export const VERSION = 'v1';
/** Ceux qui marquent le plus souvent, le plus probable d'abord : les trois attaquants de chaque équipe (match-effectif.ts). */
export const BUTEURS = [9, 20, 10, 8, 21, 19] as const;
