// Où est la tasse du serveur, d'après sa conduite (shared/comportements/caracteres/serveur.ts) : une règle sans état, lue à chaque image.
import type { Caractere } from '@shared/comportements/caracteres/etat';
import { FINI } from '@shared/comportements/caracteres/serveur';
import { G } from '@shared/comportements/caracteres/textes';

/** Le geste CAFE (s) : la main prend la tasse, la pose, la lâche. */
export const EN_CAFE = { prend: 0.55, pose: 1.35, lache: 1.5 } as const;
/** Sur la table : posée par le geste, elle y reste tant qu'il est apaisé après ses trois 👋. */
export function placeTasse(c: Pick<Caractere, 'e' | 'n' | 'geste' | 'tg'>): 'plateau' | 'main' | 'table' {
  if (c.geste === G.CAFE) return c.tg >= EN_CAFE.pose ? 'table' : c.tg > EN_CAFE.prend - 0.12 ? 'main' : 'plateau';
  return c.e === FINI && c.n >= 3 ? 'table' : 'plateau';
}
