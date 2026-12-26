// Fichier généré par `python3 tools/lieux/lieu.py` depuis les fiches de tools/lieux/ : ne pas modifier à la main.
import type { ZoneCat } from '../zones';
import { lieu as augustin } from './augustin';
import { lieu as carree } from './carree';
import { lieu as carrousel } from './carrousel';
import { lieu as haussmann } from './haussmann';
import { lieu as havre } from './havre';
import { lieu as royale } from './royale';
import { lieu as tronchet } from './tronchet';
import { lieu as tuileries } from './tuileries';

export const LIEUX: ZoneCat[] = [
  haussmann,
  havre,
  royale,
  tronchet,
  tuileries,
].sort((a, b) => a.rang - b.rang).map(l => l.zone);

export const HORS_JEU: ZoneCat[] = [
  augustin,
  carree,
  carrousel,
].sort((a, b) => a.rang - b.rang).map(l => l.zone);
