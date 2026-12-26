// Clé de programme d'un matériau inscrit à la règle du décor tramé (devant.ts), quelle que soit la variante qu'il porte à cet instant :
// celle de l'ordinaire. Pour les copies qui ne sont jamais tramées ou qui choisissent la leur (efface.ts, neige.ts).
import type { Material } from 'three';

export const sansTrame = (m: Material): string => m.customProgramCacheKey().replace(/\|devant1/g, '|devant');
