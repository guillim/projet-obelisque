// Le jeu du pigeon (jeu/pigeon-vue.ts) a ses propres commandes et son pas est mené par le passage (jeu/passage.ts) ; ici, son état pour les tests.
import { action } from '../actions';
import { etatPigeon } from '../pigeon-vue';

action({ crochets: { pigeon: etatPigeon } });
