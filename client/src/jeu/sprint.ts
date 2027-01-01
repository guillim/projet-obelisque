// Mes allures à pied (règle : shared/sprint.ts) : la vitesse permise à mon personnage selon le stick, et la part du sprint pour la
// caméra (rendu.ts).
import { elanNeuf, pasElan } from '@shared/sprint';
import type { WalkerConfig } from '@shared/walker';
import { DT, walker } from './monde';
import { marcheBousculee } from './bousculade';

const elan = elanNeuf(), cfg: WalkerConfig = { speed: 0, accel: 0 };
/** Réglages de marche de ce pas ; `base` tel quel sur la glace ou quand autre chose me conduit. */
export function courir(base: WalkerConfig, mx: number, my: number, libre: boolean): WalkerConfig {
  if (!libre || base.glisse) { elan.k = elan.t = elan.bas = 0; marcheBousculee(cfg, mx, my, false); return base; }
  cfg.speed = pasElan(elan, mx, my, walker.vx, walker.vy, base.speed, DT); cfg.accel = base.accel; cfg.glisse = base.glisse; cfg.freine = base.freine;
  marcheBousculee(cfg, mx, my, true);
  return cfg;
}
/** 0 à 1 : part du sprint. */
export const partSprint = (): number => elan.k;
