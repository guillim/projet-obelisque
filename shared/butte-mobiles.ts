// T1245 : ce qui bouge sur la butte Montmartre, tiré de la seule heure commune (secondes) : la même position chez tous les joueurs. Ni état, ni
// hasard, ni objet créé. Dessin : tools/lieux/commun/{funiculaire,manege}.py ; pose : client/src/zones/butte-mobiles.ts.

/** Funiculaire (s) : arrêt en gare, trajet, et la part du trajet passée à lancer puis à freiner. */
export const ARRET = 25, TRAJET = 45, RAMPE = 6, CYCLE_FUNICULAIRE = 2 * (ARRET + TRAJET);
/** Durée d'un tour de manège (s). */
export const TOUR_MANEGE = 24;

const reste = (t: number, n: number): number => ((t % n) + n) % n;

/** Part du trajet faite `t` s après le départ, de 0 à 1 : lancer et freinage à accélération constante, allure égale entre les deux. */
export function avanceTrajet(t: number): number {
  const v = 1 / (TRAJET - RAMPE);
  if (t <= 0) return 0;
  if (t >= TRAJET) return 1;
  if (t < RAMPE) return v * t * t / (2 * RAMPE);
  if (t > TRAJET - RAMPE) { const r = TRAJET - t; return 1 - v * r * r / (2 * RAMPE); }
  return v * (t - RAMPE / 2);
}

/** Place de la première cabine sur la voie, 0 en bas et 1 en haut ; l'autre est à 1 moins cette part : elles se croisent au milieu. */
export function placeCabine(tSec: number): number {
  const t = reste(tSec, CYCLE_FUNICULAIRE), demi = ARRET + TRAJET;
  return t < demi ? avanceTrajet(t - ARRET) : 1 - avanceTrajet(t - demi - ARRET);
}

/** Angle du manège (radians, de 0 à un tour), dans le sens des aiguilles d'une montre vu de dessus. */
export const angleManege = (tSec: number): number => -2 * Math.PI * reste(tSec, TOUR_MANEGE) / TOUR_MANEGE;
