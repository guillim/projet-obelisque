/** T1283 : ce qu'un lieu montre selon la hauteur de la caméra (docs/lieux/moteur.md). Un lieu est dessiné pour le piéton ; du haut d'un
 *  monument où l'on grimpe, on voit ses toits, le derrière de ses façades et la ville au loin. Ces pièces ne coûtent rien au sol :
 *  elles ne sont dessinées qu'au-dessus d'un seuil, où rien ne peut encore les faire voir apparaître (cachées par les façades, ou à
 *  plat). Fonctions pures, sans rien allouer : appelées à chaque image, pour les seules pièces qui portent `haut`. */
export interface Haut {
  /** Dessinée quand la caméra est au-dessus de cette hauteur (m), avec `MARGE` au retour. */
  dessus?: number;
  /** Hauteur de la pièce, de rien à la première borne à tout à la seconde (m de caméra) ; bornes à l'envers : elle se couche en montant. */
  leve?: [number, number];
  /** Boîte [x0, y0, x1, y1, z0, z1] du jeu d'où la pièce ne se voit pas (les murs d'un monument, de sa terrasse). */
  hors?: [number, number, number, number, number, number];
  /** [indices gardés, hauteur] : au-dessus, la fin des indices (petites pièces lointaines) n'est plus dessinée. */
  fin?: [number, number];
  /** [indices gardés, hauteur] : au-dessous, la fin des indices (le dessus des saillies) n'est pas dessinée. Jamais avec `fin`. */
  suite?: [number, number];
  /** [k, x, y, z] : un repère du lointain, rapproché de l'œil (x, y, z) dans le rapport `k`, qui se déplace avec la caméra comme s'il était à sa vraie place. */
  suit?: [number, number, number, number];
}
/** Retour d'un seuil de hauteur, et d'un bord de `hors` (m). */
export const MARGE = 1, MARGE_BORD = 0.15;

export const auDessus = (z: number, seuil: number, avant: boolean): boolean => z >= seuil || avant && z >= seuil - MARGE;

/** Part de la hauteur de la pièce, en pente douce aux deux bouts. */
export function leveeDe(b: readonly [number, number], z: number): number {
  const t = Math.min(1, Math.max(0, (z - b[0]) / (b[1] - b[0]))); return t * t * (3 - 2 * t);
}
export function dansBoite(b: readonly number[], x: number, y: number, z: number, avant: boolean): boolean {
  const m = avant ? MARGE_BORD : 0; return x > b[0] - m && x < b[2] + m && y > b[1] - m && y < b[3] + m && z > b[4] - m && z < b[5] + m;
}
/** État d'une pièce d'une image à l'autre : `haut` au-dessus du seuil, `dedans` la boîte, `peu` sans la fin de ses indices. */
export interface EtatHaut { haut: boolean; dedans: boolean; peu: boolean }
export const etatHaut = (): EtatHaut => ({ haut: false, dedans: false, peu: false });

/** Règle la pièce pour une caméra en (x, y, z) du jeu ; écrit sa matrice (colonne par colonne, y vers le haut) dans `m` et rend si elle se dessine. */
export function reglerHaut(h: Haut, e: EtatHaut, m: number[], x: number, y: number, z: number): boolean {
  let vu = true;
  if (h.dessus !== undefined) vu = e.haut = auDessus(z, h.dessus, e.haut);
  if (h.hors) { e.dedans = dansBoite(h.hors, x, y, z, e.dedans); vu &&= !e.dedans; }
  if (h.fin) e.peu = auDessus(z, h.fin[1], e.peu);
  if (h.suite) e.peu = !auDessus(z, h.suite[1], !e.peu);
  const s = h.leve ? leveeDe(h.leve, z) : 1; m[5] = s; vu &&= s > 0;
  if (h.suit) { const [k, ex, ey, ez] = h.suit; m[12] = (1 - k) * (x - ex); m[13] = (1 - k) * (z - s * ez); m[14] = -(1 - k) * (y - ey); }
  return vu;
}
