// Regarder la mosaïque de pixels, premier indice du passage secret (T64e ; bouton MONTER devenu REGARDER : l'usage du bouton
// s'inscrit dans jeu/mosaique.ts).
import { etatMosaique } from '../mosaique';
import { action } from '../actions';
import { DROITE, LARGEUR, MOSAIQUE, presMosaique } from '@shared/mosaique';

action({
  crochets: {
    mosaique: etatMosaique,
    mosaiquePos: MOSAIQUE,
    mosaiqueDroite: DROITE,
    mosaiqueLargeur: LARGEUR,
    presMosaique,
  },
});
