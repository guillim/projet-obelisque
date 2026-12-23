// Câlin à la vraie distance, face à face (T33b, repris de T16/B20 de la branche du 17 déc. et réécrit pour tous les corps).
// Une seule règle pour tout le monde (joueur, autre joueur, promeneur, ami), qu'il câline ou qu'il soit câliné : au départ du geste,
// chaque corps que CE téléphone déplace fixe son but (hugGoal) d'après les deux positions, marche vers lui pendant HUG_STEP_S (hugStep) et se
// tourne vers l'autre en HUG_TURN_S au plus (hugTurn). Les deux se rejoignent à HUG_DIST entre les centres ; celui qui câline fait la plus
// grande part du chemin. Le but est figé : chaque téléphone voit l'autre avec ~130 ms de retard, un partage recalculé à chaque pas ferait
// avancer les deux de trop. Un obstacle (décor, voiture, bord de la carte) arrête le corps : il ne traverse rien, le couple reste plus loin.
import * as det from './maths';
import type { CarState } from './car';
import { HUG_MS } from './proto';
import { stepWalker, type WalkerConfig, type WalkerState } from './walker';

export const HUG_DIST = 0.45;          // m : distance entre les centres à la fin du rapprochement
export const HUG_STEP_S = 0.3;         // s : durée du rapprochement
export const HUG_TURN_S = 0.25;        // s : un demi-tour complet au plus
export const HUG_LEAD_SHARE = 0.7;     // part du chemin faite par celui qui câline (l'autre fait le reste)
export const HUG_STEP_V = 5;           // m/s : vitesse plafonnée (petite foulée)
export const HUG_GESTURE_S = 0.9;      // s : durée du geste (bras, stick du joueur gelé)
const HUG_CFG: WalkerConfig = { speed: 5, accel: 1e4 };   // la vitesse est posée d'un coup, stepWalker garde décor, voitures et bords

// Câliné, quel que soit le corps : engourdi HUG_MS sur place.
export function lullBody(b: { lull: number; st: { vx: number; vy: number } }): void { b.lull = HUG_MS / 1000; b.st.vx = b.st.vy = 0; }
export interface HugGoal { x: number; y: number }

export function hugGoal(s: { x: number; y: number }, tx: number, ty: number, lead: boolean): HugGoal {
  const dx = tx - s.x, dy = ty - s.y, d = det.hypot(dx, dy); if (d < 1e-3) return { x: s.x, y: s.y };
  const k = Math.max(0, d - HUG_DIST) * (lead ? HUG_LEAD_SHARE : 1 - HUG_LEAD_SHARE) / d;
  return { x: s.x + dx * k, y: s.y + dy * k };
}

// Un pas de simulation : pendant les HUG_STEP_S premières secondes (age : secondes depuis le début du geste), marche vers le but ; ensuite immobile.
// Retourne la vitesse (m/s), pour l'allure du personnage (les pieds avancent au lieu de glisser).
export function hugStep(s: WalkerState, g: HugGoal, age: number, dt: number, cars: readonly CarState[]): number {
  const dx = g.x - s.x, dy = g.y - s.y, d = det.hypot(dx, dy);
  let v = 0;
  if (age < HUG_STEP_S && d > 1e-4) v = Math.min(HUG_STEP_V, d / Math.max(dt, HUG_STEP_S - age));
  if (v <= 0) { s.vx = s.vy = 0; return 0; }
  HUG_CFG.speed = v; const h = s.h;
  stepWalker(s, dx / d, dy / d, HUG_CFG, cars, dt); s.h = h;
  return det.hypot(s.vx, s.vy);
}

// Tourne le cap vers (tx, ty), au plus un demi-tour en HUG_TURN_S.
export function hugTurn(s: { x: number; y: number; h: number }, tx: number, ty: number, dt: number): void {
  if (det.hypot(tx - s.x, ty - s.y) < 0.05) return;
  const d = det.atan2(det.sin(det.atan2(ty - s.y, tx - s.x) - s.h), det.cos(det.atan2(ty - s.y, tx - s.x) - s.h)), m = Math.PI / HUG_TURN_S * dt;
  s.h += Math.max(-m, Math.min(m, d));
}
