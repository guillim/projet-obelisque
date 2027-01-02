// D'où vient la partie (T1435) : la caméra, le dessin, les sons et l'affichage ne connaissent que cette surface. Ici, la
// partie est jouée sur le téléphone ; en ligne (T1436), une autre source la remplacera sans rien toucher au reste.
import { Partie } from '@shared/assaut/partie';
import { commandeVide, type Commande, type EtatPartie, type Evenement, type Niveau } from '@shared/assaut/types';

export interface SourcePartie {
  readonly etat: EtatPartie;
  /** Liste réutilisée, vidée au pas suivant. */
  readonly evenements: readonly Evenement[];
  /** Id de mon soldat. */
  readonly moi: number;
  pas(cmd: Commande): void;
}

export const PAR_EQUIPE = 4;

export function partieLocale(niveau: Niveau, graine: number): SourcePartie {
  const partie = new Partie({ graine, niveau, parEquipe: PAR_EQUIPE, humains: [0] });
  const commandes = new Map<number, Commande>([[0, commandeVide()]]);
  return {
    get etat() { return partie.etat; },
    get evenements() { return partie.evenements; },
    moi: 0,
    pas(cmd) { commandes.set(0, cmd); partie.pas(commandes); },
  };
}
