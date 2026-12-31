// Les skis de la Butte (jeu/neige-butte-vue.ts) : PRENDRE LES SKIS et REPOSER LES SKIS sont l'usage du bouton commun, avant les autres.
import { action } from '../actions';
import { arreterNeige, demarrerNeige } from '../neige-butte';
import { etatNeige, pasNeigeButte, poseNeige, usageSkis } from '../neige-butte-vue';
import { ajouterUsageMonter } from '../voiture';

ajouterUsageMonter(usageSkis, true);
action({ pas: pasNeigeButte, pose: poseNeige, crochets: { neige: etatNeige, neigeTombe: demarrerNeige, neigeFond: arreterNeige } });
