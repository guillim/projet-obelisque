// Soleil de la scène (T36) : ce que le décor, les voitures, les personnes et les chantiers partagent, sans dépendre de scene.ts.

/** Direction des ombres au sol (soleil d'ouest-sud-ouest, à 30° au-dessus de l'horizon : ombres longues) et allongement
 *  (longueur d'ombre par mètre de hauteur), en coordonnées de la simulation. */
export const SH = { dx: 0.92, dy: 0.39, k: 1.7 };
/** Teinte des ombres peintes (sol, taches d'ombre) : sombre, presque neutre, à peine froide (revue : le bleu ardoise est parti). */
export const OMBRE_RGB = '36,33,42';
/** Ombre dynamique : son centre (elle suit le joueur, portée ±24 m) et si elle est dessinée (le garde-fou de fluidité la coupe).
 *  Qui n'en reçoit pas (voiture ou personne hors du niveau proche, hors de portée, ombre coupée) allonge sa tache d'ombre. */
export const OMBRE_CENTRE = { x: 0, y: 0, on: true };
