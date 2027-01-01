// L'escalade de l'Arc et le saut en parachute (jeu/arc-vue.ts) : ESCALADER est l'usage du bouton commun au pied d'une face ; la suite a ses propres boutons.
import { action } from '../actions';
import { etatArc, pasVueArc, usageEscalader } from '../arc-vue';
import { ajouterUsageMonter } from '../voiture';

ajouterUsageMonter(usageEscalader, true);
action({ pas: pasVueArc, crochets: { arc: etatArc } });
