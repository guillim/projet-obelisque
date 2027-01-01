// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/maubeuge2/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 33, zone: {
  nom: "maubeuge2",
  version: 14,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 14,
  parent: "maubeuge1",
  sansPlace: 0,
  x: 884.3,
  y: 1919.6,
  nx: 0.475624,
  ny: 0.879648,
  aire: [[919.448, 1985.55, 7.1, 77.771, -28.07], [1025.094, 2136.05, 7.1, 110.075, -39.97], [952.486, 2055.761, 1.685, 3.0, 41.6]],
  carte: {"noms": [["Rue de Maubeuge", 999, 2106]]},
  remplace: ["zone-maubeuge1-loin-maubeuge2-sol", "zone-maubeuge1-loin-maubeuge2-volumes", "zone-maubeuge1-loin-maubeuge2-mur", "zone-maubeuge1-loin-maubeuge2-mur-dos", "zone-maubeuge1-loin-maubeuge2-feuilles"],
  repli: ["repli-sol", "repli-volumes", "repli-mur", "repli-mur-dos", "repli-feuilles"],
  velos: [[910.66, 1979.89, -0.5], [909.27, 1977.23, -0.5], [1023.51, 2140.3, 2.43], [1028.35, 2145.94, 2.43], [1029.0, 2146.7, 2.43], [1030.3, 2148.22, 2.43], [1032.25, 2151.06, 2.43]],
} };
