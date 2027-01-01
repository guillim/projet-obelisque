// L'Assaut des Invalides (jeu/assaut/) a ses propres commandes et sa propre boucle ; ici, ses crochets de test.
import { action } from '../actions';
import { essaiAssaut, etatAssaut } from '../assaut/mode';
import { allerAssaut } from '../passage';

action({ crochets: { assaut: etatAssaut, assautEssai: essaiAssaut, allerAssaut } });
