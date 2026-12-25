// Décisions des personnages non joueurs (promeneurs) : mêmes gestes que le joueur (câlin, coup de poing, coup de pied, plaquage),
// mêmes règles et mêmes effets (voir punch.ts, kick.ts, takedown.ts). Ici seulement : qui fait quoi, à qui et quand. Déterministe (tirages
// pseudo-aléatoires propres à chaque esprit), sans rendu ; le jeu exécute les gestes avec les fonctions communes.
//
// Comportement : surtout en réaction.
//  - frappé (poing ou pied) : rend parfois le coup (1 ou 2 coups de poing, ou un coup de pied), sinon s'enfuit, ou ne fait rien ;
//  - plaqué ou mis au sol : une fois relevé, se venge parfois (coup de poing, coup de pied ou plaquage), sinon s'éloigne en marchant ;
//  - câliné : rend souvent le câlin quand sa léthargie se termine ;
//  - en groupe (2 ou 3 qui marchent ensemble) : si l'un est frappé ou plaqué, les autres peuvent riposter avec lui (3 au plus) ;
//  - rarement, de lui-même : câline un voisin (ou le joueur). Jamais d'attaque sans provocation (choix du propriétaire, 17 déc.).
// Limites pour que le jeu reste agréable : au moins NPC_CD s entre deux initiatives d'un même personnage ; jamais deux inconnus à la fois
// sur la même cible (un groupe provoqué : trois au plus) ; il s'approche à portée avant d'agir et abandonne si la cible s'éloigne ou tarde.
// Point d'entrée historique (T59c) : le code vit dans shared/comportements/ (esprit, riposte, riposte-groupe, spontane).
export * from './comportements/esprit';
export * from './comportements/riposte';
export * from './comportements/riposte-groupe';
export * from './comportements/spontane';
export * from './comportements/public-spontane';
// T314 : caractères et mémoire des personnes (shared/comportements/caractere.ts, memoire.ts).
export * from './comportements/caractere';
export * from './comportements/memoire';
export * from './comportements/bagarre';
