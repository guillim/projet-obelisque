// Point d'entrée du jeu. Le code vit par domaines dans jeu/ (T59a, T59e) : les imports y descendent de couche en couche
// (etat, monde, registre des actions, domaines, actions, pas, rendu et interface, boucle, accueil, crochets ; vérifié par
// test/jeu-domaines.test.ts), si bien que monde s'évalue en premier et que les objets Three.js naissent dans le même ordre.
// B219 : hasard fixe sur les pages de test, avant tout module qui tire au sort
import './graine';
// T1440 : lit le stockage avant que la partie n'y écrive
import './jeu/debut-memoire';
import './jeu/crochets';
// T63 : window.__game.remise() pour le banc chaud (test/chaud.mjs)
import './jeu/remise';
// T60 : banc de mesure guidé (« ?bench »)
import './jeu/banc';
// T1493 : copie d'essai de la matière (ESSAI_MATIERE=1), absente de la page normale
import './cuit-essai-page';
