// Une ligne par personnage à caractère : son numéro (shared/comportements/caracteres/postes.ts) et son allure, un fichier de ce dossier.
// Qui n'a pas de ligne garde la tenue du promeneur qui le joue ; sa bulle marche quand même.
import { AGENT, BANC, BOUQUINISTE, CHAISIERE, CYCLISTE, GARDIENNE, INFLUENCEUR, PIGEONS, POINTEUR, SERVEUR, TAXI, TIREUR, TOURISTE, VOITURIER } from '@shared/comportements/caracteres/postes';
import { agent } from './agent';
import type { Allure } from './allure';
import { pointeur, tireur } from './boulistes';
import { bouquiniste } from './bouquiniste';
import { chaisiere } from './chaisiere';
import { cycliste } from './cycliste';
import { dameBanc } from './dame-banc';
import { gardienne } from './gardienne';
import { influenceur } from './influenceur';
import { pigeons } from './pigeons';
import { serveur } from './serveur';
import { taxi } from './taxi';
import { touriste } from './touriste';
import { voiturier } from './voiturier';

export const ALLURES: Readonly<Record<number, Allure>> = {
  [SERVEUR]: serveur,
  [TOURISTE]: touriste,
  [TIREUR]: tireur,
  [POINTEUR]: pointeur,
  [TAXI]: taxi,
  [VOITURIER]: voiturier,
  [BANC]: dameBanc,
  [BOUQUINISTE]: bouquiniste,
  [GARDIENNE]: gardienne,
  [CHAISIERE]: chaisiere,
  [CYCLISTE]: cycliste,
  [AGENT]: agent,
  [INFLUENCEUR]: influenceur,
  [PIGEONS]: pigeons,
};
