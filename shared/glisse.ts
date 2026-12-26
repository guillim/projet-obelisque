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
/** Skis : vmax est l'allure au joystick seul ; le reste vient des poussées tapées au rythme (Foulee). */
export const GLISSES: Record<1 | 2, { vmax: number; g: Glisse }> = {
  1: { vmax: 10.5, g: { pousse: 6.5, frotte: 0.55, carre: 5, vire: [6, 2.3], frein: 11 } },
  2: { vmax: 6, g: { pousse: 4, frotte: 0.4, carre: 7, vire: [4.2, 1.5], frein: 8 } },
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

// --- Pas de patineur à skis : chaque tape lance une poussée ; en rythme, elle porte loin, trop tôt elle est perdue. ---
/** cote : jambe qui glisse (0 droite, 1 gauche) ; s : avancement de la foulée (0 à 1, 1 : fini, on glisse) ; attente : temps passé à glisser. */
/** `cadence` : part de la durée d'une foulée ; en montée raide les pas se font courts et rapides. */
export interface Foulee { cadence: number; cote: 0 | 1; s: number; duree: number; attente: number; suivante: boolean; auto: boolean; force: number; serie: number; q: number }
export const foulee = (): Foulee => ({ cadence: 1, cote: 0, s: 1, duree: 0.64, attente: 9, suivante: false, auto: false, force: 0, serie: 0, q: 0 });
/** Durée d'une foulée tapée, d'une foulée tranquille (s) ; début de la bonne fenêtre ; élan d'une poussée (m/s) et vitesse où elle ne porte plus. */
export const FOULEE = 0.64, TRANQUILLE = 0.92, JUSTE = 0.7, ELAN_SKI = 2.3, POINTE_SKI = 14;
const partir = (f: Foulee, auto: boolean) => { f.cote = f.cote ? 0 : 1; f.s = 0; f.duree = (auto ? TRANQUILLE : FOULEE) * f.cadence; f.auto = auto; f.attente = 0; f.suivante = false; f.force = auto ? 0.6 : 1; };
/** Une tape : rend la qualité de la poussée (1 en rythme, presque rien trop tôt ou en double). */
export function taper(f: Foulee): number {
  let q = 1;
  if (f.s < 1) { q = f.suivante ? 0 : f.auto ? (f.s < 0.4 ? 0.6 : 1) : f.s < 0.45 ? 0.12 : f.s < JUSTE ? 0.5 : 1; f.suivante = true; } else partir(f, false);
  f.serie = q === 1 ? Math.min(8, f.serie + 1) : 0; f.q = q; return q;
}
/** Vitesse où une poussée ne porte plus : elle monte à chaque poussée parfaite d'affilée (Paul, 25 déc.). */
export const pointe = (serie: number) => POINTE_SKI + 0.5 * serie;
/** Cadence dans une pente p : la foulée raccourcit jusqu'aux deux tiers dans une vraie côte (Paul, 26 déc.). */
export const cadence = (p: number) => 1 - 0.36 * Math.max(0, Math.min(1, (p - 0.08) / 0.1));
/** Ce qu'une foulée de cette cadence donne : un peu moins par poussée, plus par seconde. */
export const portee = (c: number) => 1 - 0.7 * (1 - c);
/** Vitesse gagnée par une poussée de qualité q quand on va à v ; la régularité paie. */
export const elan = (f: Foulee, q: number, v: number) => ELAN_SKI * portee(f.cadence) * q * (1 + 0.035 * f.serie) * Math.max(0, 1 - v / pointe(f.serie));
/** Avance la foulée ; gaz : joystick poussé (0 à 1), qui entretient seul un pas tranquille. */
export function stepFoulee(f: Foulee, gaz: number, dt: number): void {
  if (f.s < 1) { f.s = Math.min(1, f.s + dt / f.duree); if (f.s === 1 && f.suivante) partir(f, false); return; }
  f.attente += dt; if (f.attente > 0.7) f.serie = 0; if (gaz > 0.15 && f.attente > 0.3) partir(f, true); else if (f.attente > 0.35) f.force = 0;
}
/** Avancement du cycle complet (0 à 1), pour la pose. */
export const cycle = (f: Foulee) => ((f.cote + f.s) * 0.5) % 1;
