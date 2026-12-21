// Point d'entrée du jeu. Le code vit par domaines dans jeu/ (T59a) ; chaque module y importe d'abord
// son prédécesseur, si bien qu'ils s'évaluent dans l'ordre de l'ancien main.ts : monde, voiture, câlins,
// coups, plaquage, pnj, pas, hud, rendu, boucle, accueil, crochets.
import './jeu/crochets';
// T63 : window.__game.remise() pour le banc chaud (test/chaud.mjs)
import './jeu/remise';
