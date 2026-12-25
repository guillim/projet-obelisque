// Fichier généré par `python3 tools/lieux/lieu.py` depuis les fiches de tools/lieux/ : ne pas modifier à la main.
import type { ZoneCat } from '../zones';
import { lieu as royale } from './royale';
import { lieu as tuileries } from './tuileries';

export const LIEUX: ZoneCat[] = [
  royale,
  tuileries,
].sort((a, b) => a.rang - b.rang).map(l => l.zone);
