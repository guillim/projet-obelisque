// T1260 : la distance de la caméra à pied suit ce que fait le héros. Arrêté, elle s'approche ; en marche, sa place ordinaire ; au sprint, elle recule.
// Règle seule, sans rendu ; les distances sont dans `cadrePied` (tuning.ts). Un seul nombre `k` : −1 tout près, 0 en marche, 1 au sprint.
/** `v` : vitesse de `k` (1/s) ; `arret` : durée (s) passée immobile ; `bloque` : un mur ou une voiture a gêné, elle ne s'approche plus avant le prochain pas du héros. */
export interface Allure { k: number; v: number; arret: number; bloque: boolean }
export const creerAllure = (): Allure => ({ k: 0, v: 0, arret: 0, bloque: false });
/** `immobile`, `part` : vitesses (m/s) sous laquelle il est arrêté, au-delà de laquelle il est reparti (entre les deux, rien ne change) ; `attend` : durée d'arrêt (s) avant de s'approcher ;
 *  `approche`, `retour`, `sprint` : raideurs (1/s) des trois mouvements ; un mouvement est fait à 90 % en 3,9 / raideur secondes. */
export const ALLURE = { immobile: 0.25, part: 0.6, attend: 0.8, approche: 2.6, retour: 7, sprint: 4 } as const;

/** Une image. `vitesse` du héros (m/s) ; `sprint` : part de l'élan (0 à 1) ; `libre` : la vue à pied ordinaire (sinon retour à sa place) ; `pose` : debout au sol,
 *  sans geste en cours (sinon elle ne s'approche pas) ; `court` : un mur raccourcit le recul, ou une voiture tient la place. Ressort sans rebond, résolu exactement : même trajet à 30, 60 ou 120 images par seconde. */
export function pasAllure(a: Allure, vitesse: number, sprint: number, libre: boolean, pose: boolean, court: boolean, dt: number): number {
  if (vitesse > ALLURE.part) { a.arret = 0; a.bloque = false; } else if (!libre || !pose) a.arret = 0;
  else if (vitesse < ALLURE.immobile || a.arret >= ALLURE.attend) a.arret += dt; else a.arret = 0;
  if (court) a.bloque = true;
  const pres = a.arret >= ALLURE.attend && !a.bloque, but = !libre ? 0 : pres ? -1 : sprint;
  const w = pres ? ALLURE.approche : a.k < 0 ? ALLURE.retour : ALLURE.sprint, d = a.k - but, t = (a.v + w * d) * dt, e = Math.exp(-w * dt), avant = a.k;
  a.k = but + (d + t) * e; a.v = (a.v - w * t) * e;
  // il ne dépasse ni son but ni les bouts ; en marche, exactement la place ordinaire
  if ((avant - but) * (a.k - but) < 0 || Math.abs(a.k - but) < 1e-4 && Math.abs(a.v) < 1e-2) { a.k = but; a.v = 0; }
  return a.k;
}
/** Au volant : elle repartira de sa place ordinaire. */
export function oublierAllure(a: Allure): void { a.k = a.v = a.arret = 0; a.bloque = false; }
/** Place gardée libre autour d'une voiture (demi-longueur, demi-largeur, en m) : plus près, la caméra basse coupe sa carrosserie. */
export const AUTOUR = { l: 3, w: 1.75 } as const;
/** Le point (x, y) est-il contre la voiture `c` ? */
export function contreVoiture(x: number, y: number, c: { x: number; y: number; h: number }): boolean {
  const dx = x - c.x, dy = y - c.y; if (Math.abs(dx) > 3.5 || Math.abs(dy) > 3.5) return false;
  const co = Math.cos(c.h), si = Math.sin(c.h); return Math.abs(dx * co + dy * si) < AUTOUR.l && Math.abs(dy * co - dx * si) < AUTOUR.w;
}
