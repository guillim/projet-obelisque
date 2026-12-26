// Patinoire de Noël : MONTER dans le traîneau posé est l'usage du bouton commun ; à bord, DESCENDRE et VUE sont les boutons des manèges (actions/foire.ts).
import { action } from '../actions';
import { ajouterUsageMonter } from '../voiture';
import { etatPatinoire } from '../patinoire';
import { appelerTraineau, descendreTraineau, etatTraineau, monterTraineau, pasTraineau, poseTraineau, quitterTraineau, usageTraineau, vueTraineau_ } from '../traineau';

for (const [id, fait] of [['descendre', descendreTraineau], ['vueManege', () => { if (etatTraineau().abord) vueTraineau_(); }]] as const) document.getElementById(id)?.addEventListener('pointerdown', fait);
ajouterUsageMonter(usageTraineau);
action({ pas: pasTraineau, pose: poseTraineau, crochets: { patinoire: etatPatinoire, traineau: etatTraineau, monterTraineau, quitterTraineau, appelerTraineau } });
