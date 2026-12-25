// Mon sprint (règle : shared/sprint.ts) : la vitesse permise à mon personnage, et sa part pour la caméra (rendu.ts). Le bouton
// SPRINT (actions/sprint.ts) le demande : il tient tant que le stick est poussé, un second appui l'arrête.
import { hypot } from '@shared/maths';
import { elanNeuf, pasElan, SPRINT } from '@shared/sprint';
import type { WalkerConfig } from '@shared/walker';
import { DT, walker } from './monde';

const elan = elanNeuf(), cfg: WalkerConfig = { speed: 0, accel: 0 };
/** Stick relâché plus longtemps (s) : la demande tombe. Appui avant de pousser le stick : elle attend autant. */
const OUBLI = 1;
let voulu = false, lache = 0;
export function demanderSprint(): void { voulu = !voulu; lache = 0; }
export const sprintVoulu = (): boolean => voulu;
/** Réglages de marche de ce pas ; `base` tel quel sur la glace ou quand autre chose me conduit. */
export function courir(base: WalkerConfig, mx: number, my: number, libre: boolean): WalkerConfig {
  if (!libre || base.glisse) { elan.k = elan.t = 0; voulu = false; return base; }
  if (voulu) { lache = hypot(mx, my) < SPRINT.bouton ? lache + DT : 0; if (lache > OUBLI) voulu = false; }
  cfg.speed = pasElan(elan, mx, my, walker.vx, walker.vy, base.speed, DT, voulu); cfg.accel = base.accel; cfg.glisse = base.glisse; cfg.freine = base.freine;
  return cfg;
}
/** 0 à 1 : part du sprint. */
export const partSprint = (): number => elan.k;
