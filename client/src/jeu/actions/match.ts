// Le match (jeu/match-vue.ts) se joue sans bouton : ici, son état pour les tests.
import { action } from '../actions';
import { leMatch } from '../match-etat';
import { etatTetes } from '../../match/tetes';

/** État du match, pour les tests ; null à Paris. */
action({ crochets: { match: leMatch, tetes: etatTetes } });
