// Glisse du monde de Noël (Paul, 23 déc.) : patins à glace, skis de fond, semelles sur la glace. Le corps avance dans l'axe de ses lames et
// tourne en carrant ; lâché, il glisse ; poussé à l'opposé, il freine de côté. Mêmes règles pour moi et pour les patineurs de la place.
import * as det from './maths';
import type { CarConfig } from './car';
import { MOTO_CAR } from './car';

/** Ce qu'on a aux pieds. */
export const A_PIED = 0, PATINS = 1, SKIS = 2;
export type Equip = 0 | 1 | 2;
export interface Glisse {
  pousse: number;            // m/s² au départ, nulle à la vitesse de pointe
  frotte: number;            // m/s² perdus en glissant
  carre: number;             // 1/s : la vitesse de travers s'éteint, l'essentiel repart dans l'axe
  vire: [number, number];    // rad/s : à l'arrêt, à la vitesse de pointe
  frein: number;             // m/s² : arrêt de côté
}
export const GLISSES: Record<1 | 2, { vmax: number; g: Glisse }> = {
  1: { vmax: 10.5, g: { pousse: 6.5, frotte: 0.55, carre: 5, vire: [6, 2.3], frein: 11 } },
  2: { vmax: 11.5, g: { pousse: 5, frotte: 0.4, carre: 7, vire: [4.2, 1.5], frein: 8 } },
};
/** À pied sur la glace : on démarre et on s'arrête mal. */
export const SEMELLES = { speed: 4.6, accel: 5.5 };

interface Corps { x: number; y: number; h: number; vx: number; vy: number }
export const cap = (a: number) => det.atan2(det.sin(a), det.cos(a));
/** Un pas de glisse vers (mx, my), sans les collisions. Rend la force du freinage de côté (0 à 1), pour la gerbe et le bruit. */
export function avancerGlisse(s: Corps, mx: number, my: number, vmax: number, g: Glisse, dt: number): number {
  const m = Math.min(1, det.hypot(mx, my)), v = det.hypot(s.vx, s.vy);
  let freine = 0, gaz = 0;
  if (m > 0.08) {
    const d = cap(det.atan2(my, mx) - s.h), a = Math.abs(d);
    if (a > 2.1 && v > 1.2) freine = m;                                      // vers l'arrière : on s'arrête d'abord
    else { const w = g.vire[0] + (g.vire[1] - g.vire[0]) * Math.min(1, v / (vmax || 1)); s.h += Math.max(-w * dt, Math.min(w * dt, d)); gaz = m * Math.max(0, det.cos(d)); }
  }
  const c = det.cos(s.h), n = det.sin(s.h); let vf = s.vx * c + s.vy * n, vl = -s.vx * n + s.vy * c;
  // les lames mordent : la vitesse de travers s'éteint et rend la plus grande part de son élan vers l'avant
  const l1 = vl * Math.max(0, 1 - g.carre * dt), rend = (vl * vl - l1 * l1) * 0.8; vf = (vf < 0 ? -1 : 1) * Math.sqrt(vf * vf + rend); vl = l1;
  if (vf < vmax * Math.max(m, 0.35)) vf += g.pousse * gaz * Math.max(0, 1 - Math.max(0, vf) / (vmax || 1)) * dt;
  const perte = (g.frotte + 0.006 * vf * vf + g.frein * freine) * dt; vf = Math.abs(vf) <= perte && gaz === 0 ? 0 : vf - (vf < 0 ? -1 : 1) * Math.min(Math.abs(vf), perte);
  s.vx = vf * c - vl * n; s.vy = vf * n + vl * c; s.x += s.vx * dt; s.y += s.vy * dt;
  return freine > 0 && v > 1.5 ? freine * Math.min(1, v / 6) : Math.min(1, Math.max(0, Math.abs(vl) - 1.6) / 4);
}

/** Le scooter des neiges, à la place de la moto : moins rapide qu'elle, il pousse fort et flotte dans les virages. */
export const SCOOTER: CarConfig = { ...MOTO_CAR, maxSpeed: 25, accel: 13, brake: 15, grip: MOTO_CAR.grip * 0.5 };
