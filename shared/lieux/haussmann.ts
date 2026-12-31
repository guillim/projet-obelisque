// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/haussmann/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 4, zone: {
  nom: "haussmann",
  version: 25,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 4,
  x: 0.0,
  y: 960.0,
  nx: 0.0,
  ny: 1.0,
  aire: [[82.796, 1043.449, 101.0, 14.475, 14.2], [189.846, 1070.64, 12.45, 14.575, 14.2], [-0.005, 986.502, 14.0, 29.5], [-31.065, 1046.022, 10.25, 21.25, 34.7], [-17.096, 1041.407, 6.0, 13.5, 34.7], [-58.591, 1007.234, 21.45, 14.55, 14.2], [-26.004, 1010.735, 15.5, 9.95, 14.2], [-12.873, 985.34, 8.35, 19.5, 18.06]],
  carte: {"noms": [["Boulevard Haussmann", 186, 1070]]},
  remplace: ["zone-tronchet-loin-haussmann-sol", "zone-tronchet-loin-haussmann-volumes", "zone-tronchet-loin-haussmann-mur", "zone-tronchet-loin-haussmann-mur-dos", "zone-tronchet-loin-haussmann-mur-ombre", "zone-tronchet-loin-haussmann-magasin", "zone-tronchet-loin-haussmann-magasin-soleil", "zone-tronchet-loin-haussmann-feuilles"],
  parent: "tronchet",
  sansPlace: 0,
  repli: ["repli-murs", "repli-murs-dos", "repli-arbres", "repli-eglise", "repli-sol"],
  velos: [[-17.4, 1045.07, 0.77], [-16.72, 1044.35, 0.77], [7.6, 971.4, 3.14]],
} };
