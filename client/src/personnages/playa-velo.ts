// La tenue playa (nuit du festival) : à vélo, nu, casquette argentée et lunettes de soleil (docs/lieux/playa-velo-spec.md). La règle
// ne lit que le monde (FESTIVAL.on, propre à chaque téléphone) et l'engin de la pose (trottGenre, trott) : elle vaut pour moi comme pour
// un autre joueur que je vois à vélo, sans message réseau. Aucun nouveau corps : les vêtements des corps du paquet sont repeints en peau
// dans le nuanceur (proches.ts), casquette et lunettes sont des accessoires (accessoires.ts). Le poids de la personne passe dans son code
// de motif, sans attribut de plus : MOTIF_JOUEUR (7) et l'hiver le jour, `CODE + PART × poids` à vélo la nuit (l'hiver n'est jamais actif
// la nuit, donc sa partie décimale n'y sert pas). Corps lisse, sans aucun détail anatomique, adultes seulement, ton comique.
import { G_VELO } from '@shared/montures';
import type { Pose } from './couche';

/** Code de motif de la tenue playa : CODE + PART × poids (poids de 0 à 1). Tout lecteur de `>= 7.0` y voit encore un joueur. */
export const PLAYA = { code: 8, part: 0.98, /** vêtements rentrés le long de la normale (m) : ourlets, col et poignets ne font plus de bourrelet */ rentre: 0.006 } as const;

/** Poids de la tenue playa (0 à 1) d'un joueur dans la pose q : la nuit du festival, sur un vélo, en suivant le poids de l'engin (il
 *  monte et descend avec lui) ; nul au sol, pendant un câlin ou une prise (on n'est plus sur le vélo). */
export function poidsPlaya(festival: boolean, q: Pose): number {
  if (!festival || q.trottGenre !== G_VELO || !(q.trott! > 0)) return 0;
  if ((q.tilt ?? 0) > 0.05 || q.hug || q.ax !== undefined) return 0;
  return Math.min(1, q.trott!);
}
/** Code de motif d'un joueur de poids playa w ; `base` : son code de tous les jours. */
export const codePlaya = (base: number, w: number): number => w > 0.001 ? PLAYA.code + PLAYA.part * Math.min(1, w) : base;
