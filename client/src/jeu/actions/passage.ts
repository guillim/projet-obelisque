// Passage secret (T64a) et sa nuit (T64b) : entrer dans la cabine marquée d'arc-en-ciel (bouton MONTER devenu ENTRER, puis
// RETOUR À PARIS ; l'usage du bouton s'inscrit dans jeu/passage.ts, la séquence conduit mon corps depuis pas.ts).
import { camera, renderer, scene } from '../monde';
import { etatPassage } from '../passage';
import { auVolant } from '../voiture';
import { action } from '../actions';
import { basculerNuit, etatNuit, NUIT, preparerNuit } from '../../decor/nuit';
import { prechauffer } from '../../prechauffe';
import { LASERS, rayon } from '@shared/nuit';
import { TONS } from '../../soleil';
import { CABINES, devantPorte, SECRETE } from '@shared/passage';

action({
  crochets: {
    passage: etatPassage,
    cabines: CABINES,
    secrete: SECRETE,
    devantPorte,
    // force le mode voiture, quelle que soit la cause : le passage ne doit pas y survivre
    auVolant,
    // nuit du passage : ce qui est construit, réglages, lasers
    nuit: etatNuit,
    reglagesNuit: NUIT,
    reglagesTons: TONS,
    lasers: LASERS,
    rayon,
    basculerNuit: (n: boolean) => basculerNuit(scene, renderer, n),
    preparerNuit: (budget = 12) => preparerNuit(budget),
    // le préchauffage du jeu (T34), que le mode test saute : pour compter ce qu'un passage ajoute vraiment en jeu
    prechauffer: () => prechauffer(renderer, scene, camera),
  },
});
