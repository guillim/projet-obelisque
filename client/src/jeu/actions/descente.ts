// La descente à ski de la Butte (jeu/descente-vue.ts) : CHAUSSER est l'usage du bouton commun au portillon ; la suite a ses propres boutons.
import { action } from '../actions';
import { etatDescente, pasDescente, poseDescente, usageChausser } from '../descente-vue';
import { ajouterUsageMonter } from '../voiture';

ajouterUsageMonter(usageChausser, true);
action({ pas: pasDescente, pose: poseDescente, crochets: { descente: etatDescente } });
