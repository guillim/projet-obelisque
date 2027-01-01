// Les courses de lévriers de l'esplanade (jeu/levriers-vue.ts) : PARIER est l'usage du bouton commun devant le guichet ; la suite se passe
// à l'écran des paris, qui a ses propres boutons.
import { action } from '../actions';
import { etatLevriers } from '../levriers';
import { etatGuichet, usageParier } from '../levriers-vue';
import { ajouterUsageMonter } from '../voiture';

ajouterUsageMonter(usageParier);
action({ crochets: { levriers: () => ({ ...etatLevriers(), guichet: etatGuichet() }) } });
