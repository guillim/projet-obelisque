// Les pictogrammes de l'Assaut (T1435) : des silhouettes dessinées ici, en un seul tracé chacune, à la couleur du texte.
import type { ArticleId, ObjetId } from '@shared/assaut/types';

export type Picto = ObjetId | ArticleId | 'charge' | 'feu' | 'viser' | 'saut' | 'bas' | 'recharger' | 'arme' | 'tete';

// armes : 48 × 24, le canon à droite
const LARGES: Partial<Record<Picto, string>> = {
  couteau: 'M6 10h12v5H6zM18 8h3v9h-3zM21 10h17l6 2-8 3H21z',
  pistolet: 'M12 7h25v5H28l-1 2h-5l-1 8h-7l2-10h-4z',
  pistolet_lourd: 'M8 5h34v7H30l-1 3h-6l-1 8h-9l3-11H8z',
  pm: 'M8 8h28v2h6v2h-6v2h-8l1 8h-5l-1-8h-3l-2 5h-5l2-6-7 1z',
  pompe: 'M2 10l10-2h32v3H26v1h14v3H28v1h-9v-2h-4L4 18z',
  assaut: 'M2 9h11v-2h19v2h6V7h2v2h6v3H34l-1 2h-6l4 8h-5l-5-8h-3l-1 6h-5l1-7-10 3H2z',
  carabine: 'M3 8h6v2h5V7h18v3h14v3H30v2h-4v7h-5v-7h-2l-2 6h-5l2-7H9v4H3z',
  precision: 'M1 12l11-2h2V8h3V6h-2V3h18v3h-2v2h-3v2h19v2H33v2h-6v5h-4v-5h-3l-3 6h-5l3-7-14 3z',
};
// le reste : 24 × 24
const CARREES: Partial<Record<Picto, string>> = {
  explosive: 'M9 4h6v3h-1v1a7 7 0 1 1-4 0V7H9zM15 4h3l2 6h-2l-1.6-4H15z',
  fumigene: 'M8 7h8v15H8zM10 3h4v4h-4zM14 3h3l1 5h-2l-.8-3H14z',
  aveuglante: 'M9 8h6v14H9zM10 4h4v4h-4zM2 6l5 3-1 2-5-3zM22 6l-5 3 1 2 5-3zM1 14h6v2H1zM17 14h6v2h-6z',
  armure: 'M6 2l3 1c1 2 5 2 6 0l3-1 3 6-2 2v12H5V10L3 8z',
  casque: 'M3 16a9 10 0 0 1 18 0v1h1v3H9v-3H3z',
  kit: 'M2 8h6V5h8v3h6v13H2zM10 7v1h4V7zM6 12v2h12v-2z',
  charge: 'M3 7h18v14H3zM7 10v5h10v-5zM7 17h2v2H7zM11 17h2v2h-2zM15 17h2v2h-2zM11 2h2v5h-2z',
  feu: 'M9 22h6v-3H9zM9 17h6V9c0-3-1-5-3-7-2 2-3 4-3 7z',
  viser: 'M11 1h2v4.1a7 7 0 0 1 5.9 5.9H23v2h-4.1a7 7 0 0 1-5.9 5.9V23h-2v-4.1A7 7 0 0 1 5.1 13H1v-2h4.1A7 7 0 0 1 11 5.1zM12 7a5 5 0 1 0 .1 0zm0 3.5a1.5 1.5 0 1 1-.1 0z',
  saut: 'M12 2l8 8h-5v7H9v-7H4zM5 19h14v3H5z',
  bas: 'M12 17l-8-8h5V2h6v7h5zM5 19h14v3H5z',
  recharger: 'M12 3a9 9 0 1 0 8.5 12h-3.3A6 6 0 1 1 12 6c1.700 0 3.200.7 4.200 1.800L13 11h9V2l-3.700 3.700A9 9 0 0 0 12 3z',
  arme: 'M7 3l-5 5 5 5V9.500h11v-3H7zM17 11v3.500H6v3h11V21l5-5z',
  tete: 'M12 3a8 8 0 0 0-4 15v3h8v-3a8 8 0 0 0-4-15zM8.500 10a2 2 0 1 1-.1 0zm7 0a2 2 0 1 1-.1 0z',
};

/** Le SVG d'un pictogramme, muet pour les lecteurs d'écran : le nom est sur l'élément qui le porte. */
export function picto(p: Picto): string {
  const large = LARGES[p];
  return `<svg class="as-p${large ? ' large' : ''}" viewBox="0 0 ${large ? 48 : 24} 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${large ?? CARREES[p]}"/></svg>`;
}
