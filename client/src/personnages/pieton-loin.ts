// T391 : un promeneur éloigné coûtait plus qu'un spectateur au même endroit : il gardait jusqu'au bout de la place le troisième niveau de son corps du
// paquet (1 350 à 3 290 triangles, et ses mèches dans un appel à part), pour 35 pixels de haut à 30 m
// et moins au-delà. Il passe désormais dans les corps de la foule de son modèle (≈ 750 triangles, puis ≈ 300 et ≈ 110 ; mêmes textures, mêmes teintes, mêmes
// motifs, un seul appel avec la foule), dans sa propre pose de l'image : ses os sont une ligne de plus dans la table de la foule (rendu.ts).
// Le passage est un fondu en trame, fonction de la distance seule : le corps de foule est dessous, entier, le corps du paquet s'efface
// par-dessus ; rien ne saute, dans un sens comme dans l'autre. Sans le paquet, ou pour un modèle sans corps de foule (h2), rien ne change.

/** Fondu : de `de` à `a` (m). Paliers : jusqu'où ≈ 750 puis ≈ 300 triangles ; `garde` : marge (m) pour en changer. */
export const PIETON_LOIN = { de: 28, a: 32, paliers: [38, 54], garde: 0.75 };
/** Le corps de foule assombrit et bleuit le bas du vêtement au loin (LOIN_CLASSE, materiaux.ts) : mesuré sur les mêmes promeneurs dans leurs deux
 *  corps, à 24 m, × 0,74 / 0,84 / 1,05 le jour et × 0,51 / 0,60 / 0,66 la nuit (médianes, linéaire). Leur teinte est donc relevée d'autant, au plus juste pour le jour. */
export const BAS_LOIN = [1.4, 1.22, 1.02] as const;
/** Part du corps de foule à la distance d de la caméra : 0 le corps du paquet seul, 1 le corps de foule seul. */
export const partFoule = (d: number): number => Math.min(1, Math.max(0, (d - PIETON_LOIN.de) / (PIETON_LOIN.a - PIETON_LOIN.de)));
/** Niveau de corps de foule (0, 1, 2) à la distance d, sachant celui de l'image d'avant. */
export function palierPieton(d: number, avant: number): number {
  let n = 0; for (let k = 0; k < 2; k++) if (d > PIETON_LOIN.paliers[k] + (avant > k ? -PIETON_LOIN.garde : PIETON_LOIN.garde)) n = k + 1;
  return n;
}
