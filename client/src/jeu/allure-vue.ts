// T1260 : la distance de la caméra à pied suit ce que fait le héros. Arrêté, elle s'approche ; en marche, sa place ordinaire ; au sprint, elle recule.
// Règle seule, sans rendu ; les distances sont dans `cadrePied` (tuning.ts). Un seul nombre `k` : −1 tout près, 0 en marche, 1 au sprint.
import { REAC_FRAYE } from '@shared/comportements/reaction-genres';
import type { Pose } from '../people';

/** `v` : vitesse de `k` (1/s) ; `arret` : durée (s) passée immobile ; `repos` : ce qui reste (s) à attendre après un geste ; `bloque` : un mur ou une voiture a gêné,
 *  en (bx, by) : elle ne s'approche plus avant que le héros en soit parti d'un pas. */
export interface Allure { k: number; v: number; arret: number; repos: number; bloque: boolean; bx: number; by: number }
export const creerAllure = (): Allure => ({ k: 0, v: 0, arret: 0, repos: 0, bloque: false, bx: 0, by: 0 });
/** `immobile`, `part` : vitesses (m/s) sous laquelle il est arrêté, au-delà de laquelle il est reparti (entre les deux, rien ne change) ; `attend` : durée d'arrêt (s) avant de s'approcher ;
 *  `repos` : la même après un geste, plus longue qu'entre deux coups isolés (un toutes les 3 s) ; `pas` : distance (m) à faire pour quitter l'endroit gêné, à toute vitesse ;
 *  `approche`, `retour`, `sprint` : raideurs (1/s) des trois mouvements ; un mouvement est fait à 90 % en 3,9 / raideur secondes. */
export const ALLURE = { immobile: 0.25, part: 0.6, attend: 0.8, repos: 3.5, pas: 0.5, approche: 1.9, retour: 3.8, sprint: 4 } as const;

/** Bulles et cœurs : à moins de `entre` m du héros ils sortent du cadre à 1,2 m (au-delà ils y tiennent) ; une fois la caméra revenue, ils comptent jusqu'à `sort` m. */
export const BULLES = { entre: 2, sort: 2.5 } as const;
/** Mon personnage fait-il ou subit-il un geste, d'après sa pose complète ? Une crêpe en main n'en est pas un, ni les bras qui écartent les
 *  gens (T1332) : ils durent tant qu'il y a du monde. */
export const enGeste = (q: Partial<Pose>): boolean => q.act !== undefined || q.emo !== undefined || !!q.hug || !!q.lull || !!q.batte || (!!q.reac && q.reac !== REAC_FRAYE) || !!q.selfie || !!q.huddle || !!q.grimpe || !!q.elan || !!q.hang || !!q.assise || !!q.appui;

/** Une image. (x, y) et `vitesse` du héros (m, m/s) ; `sprint` : part de l'élan (0 à 1) ; `libre` : la vue à pied ordinaire (sinon retour à sa place) ; `pose` : debout au sol,
 *  sans geste, bulle ni cœur (sinon elle ne s'approche pas) ; `court` : un mur raccourcit le recul, ou une voiture tient la place. Ressort sans rebond, résolu exactement : même trajet à 30, 60 ou 120 images par seconde. */
export function pasAllure(a: Allure, x: number, y: number, vitesse: number, sprint: number, libre: boolean, pose: boolean, court: boolean, dt: number): number {
  a.repos = pose ? Math.max(0, a.repos - dt) : ALLURE.repos;
  if (vitesse > ALLURE.part || !libre || !pose) a.arret = 0;
  else if (vitesse < ALLURE.immobile || a.arret >= ALLURE.attend) a.arret += dt; else a.arret = 0;
  if (court) { a.bloque = true; a.bx = x; a.by = y; } else if (a.bloque && (x - a.bx) * (x - a.bx) + (y - a.by) * (y - a.by) > ALLURE.pas * ALLURE.pas) { a.bloque = false; a.arret = 0; }
  const pres = a.arret >= ALLURE.attend && a.repos <= 0 && !a.bloque, but = !libre ? 0 : pres ? -1 : sprint;
  // de l'arrêt droit au sprint, le chemin est double : moitié moins raide, il ne va pas plus vite à l'image qu'un départ en marche
  const w = pres ? ALLURE.approche : a.k < 0 ? ALLURE.retour / (1 + but) : ALLURE.sprint, d = a.k - but, t = (a.v + w * d) * dt, e = Math.exp(-w * dt), avant = a.k;
  a.k = but + (d + t) * e; a.v = (a.v - w * t) * e;
  // il ne dépasse ni son but ni les bouts ; en marche, exactement la place ordinaire
  if ((avant - but) * (a.k - but) < 0 || Math.abs(a.k - but) < 1e-4 && Math.abs(a.v) < 1e-2) { a.k = but; a.v = 0; }
  return a.k;
}
/** Au volant : elle repartira de sa place ordinaire. */
export function oublierAllure(a: Allure): void { a.k = a.v = a.arret = a.repos = 0; a.bloque = false; }
/** Place gardée libre autour d'une voiture (demi-longueur, demi-largeur, en m) : plus près, la caméra basse coupe sa carrosserie. */
export const AUTOUR = { l: 3, w: 1.75 } as const;
/** Le point (x, y) est-il contre la voiture `c` ? */
export function contreVoiture(x: number, y: number, c: { x: number; y: number; h: number }): boolean {
  const dx = x - c.x, dy = y - c.y; if (Math.abs(dx) > 3.5 || Math.abs(dy) > 3.5) return false;
  const co = Math.cos(c.h), si = Math.sin(c.h); return Math.abs(dx * co + dy * si) < AUTOUR.l && Math.abs(dy * co - dx * si) < AUTOUR.w;
}
