// Registre des conduites (T856a), dans l'ordre de postes.ts. Chaque personnage a son fichier : on y écrit sa conduite, rien à changer ici.
import type { Conduite } from './etat';
import { conduiteBouliste } from './boulistes';
import { conduiteServeur } from './serveur';
import { conduiteTaxi } from './taxi';
import { conduiteTouriste } from './touriste';
import { conduiteVoiturier } from './voiturier';

export const CONDUITES: readonly Conduite[] = [conduiteServeur, conduiteTouriste, conduiteTaxi, conduiteBouliste, conduiteBouliste, conduiteVoiturier];
