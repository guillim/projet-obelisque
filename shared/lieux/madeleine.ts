// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/madeleine/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 1, zone: {
  nom: "madeleine",
  version: 11,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 1,
  x: 0,
  y: 443,
  nx: 0,
  ny: 1,
  parent: "royale",
  carrefour: ["royale", "tronchet", "malesherbes", "vignon"],
  sansPlace: 231,
  aire: [[0, 449, 21.4, 9], [-0.15, 558.5, 64.65, 103.5], [51.6, 663.77, 12.9, 8.47], [63.3, 667.75, 1.8, 4.85]],
  carte: {"noms": [["Place de la Madeleine", 0, 558]], "dessin": [["bati", 0, 561.7, 21.84, 51.5]]},
  remplace: ["royale-chaussee", "royale-murs", "royale-murs-dos", "royale-murs-ombre", "lointain-royale", "t210-massifs", "zone-royale-loin-madeleine-sol", "zone-royale-loin-madeleine-bordure", "zone-royale-loin-madeleine-peinture", "zone-royale-loin-madeleine-mur", "zone-royale-loin-madeleine-mur-dos", "zone-royale-loin-madeleine-mur-b", "zone-royale-loin-madeleine-mur-dos-b", "zone-royale-loin-madeleine-mur-ombre-b", "zone-royale-loin-madeleine-eglise", "zone-royale-loin-madeleine-eglise-dos", "zone-royale-loin-madeleine-feuilles", "zone-royale-loin-madeleine-volumes", "zone-malesherbes-loin-madeleine-sol", "zone-malesherbes-loin-madeleine-volumes", "zone-malesherbes-loin-madeleine-mur", "zone-malesherbes-loin-madeleine-mur-dos", "zone-malesherbes-loin-madeleine-eglise", "zone-malesherbes-loin-madeleine-eglise-dos", "zone-malesherbes-loin-madeleine-feuilles"],
  repli: ["repli-royale-sol", "repli-royale-peinture", "repli-royale-mur", "repli-royale-mur-dos", "repli-royale-mur-dos-b", "repli-royale-feuilles", "repli-royale-volumes"],
  ecran: {"haut": 17, "baies": [[-270.5, 11.4], [-248.7, 11.4], [-96, 14.4], [11.5, 21.4]]},
  velos: [[-40.3, 627.3, 0.0], [-40.5, 629.3, 0.0], [-40.35, 631.3, 0.0]],
  scooters: [[-40.6, 633.4, 0.0], [-40.6, 634.25, 0.0], [-40.6, 635.1, 0.0]],
  annexes: [{"voisin": "malesherbes", "version": 7}, {"voisin": "vignon", "version": 3}],
} };
