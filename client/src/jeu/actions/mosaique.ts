// Regarder la mosaïque de pixels, premier indice du passage secret (T64e ; bouton MONTER devenu REGARDER : l'usage du bouton
// s'inscrit dans jeu/mosaique.ts).
import { etatMosaique, stepMosaique } from '../mosaique';
import { action } from '../actions';
import { DROITE, LARGEUR, MOSAIQUE, presMosaique } from '@shared/mosaique';

action({
  // à chaque pas, à pied comme au volant : la ligne et la séquence lumineuse finissent à leur heure même si l'on monte en voiture
  pas: stepMosaique,
  crochets: {
    mosaique: etatMosaique,
    mosaiquePos: MOSAIQUE,
    mosaiqueDroite: DROITE,
    mosaiqueLargeur: LARGEUR,
    presMosaique,
  },
});
