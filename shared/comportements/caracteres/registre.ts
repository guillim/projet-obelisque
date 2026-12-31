// Registre des conduites (T856a), dans l'ordre de postes.ts. Chaque personnage a son fichier : on y écrit sa conduite, rien à changer ici.
import type { Conduite } from './etat';
import { conduiteAgent } from './agent';
import { conduiteBanc } from './banc';
import { conduiteBouliste } from './boulistes';
import { conduiteBouquiniste } from './bouquiniste';
import { conduiteChaisiere } from './chaisiere';
import { conduiteCycliste } from './cycliste';
import { conduiteGardienne } from './gardienne';
import { conduiteInfluenceur } from './influenceur';
import { conduitePigeons } from './pigeons';
import { conduiteServeur } from './serveur';
import { conduiteTaxi } from './taxi';
import { conduiteTouriste } from './touriste';
import { conduiteVoiturier } from './voiturier';

export const CONDUITES: readonly Conduite[] = [conduiteServeur, conduiteTouriste, conduiteTaxi, conduiteBouliste, conduiteBouliste, conduiteVoiturier,
  conduiteGardienne, conduiteCycliste, conduiteBanc, conduiteBouquiniste, conduiteAgent, conduiteInfluenceur, conduiteChaisiere, conduitePigeons];
