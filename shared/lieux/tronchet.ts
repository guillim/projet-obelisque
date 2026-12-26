// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/tronchet/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 3, zone: {
  nom: "tronchet",
  version: 6,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 3,
  x: 0.0,
  y: 662.0,
  nx: 0.0,
  ny: 1.0,
  aire: [[-0.025, 665.5, 13.475, 6.5], [1.25, 678.8, 12.55, 9.8], [0.0, 822.8, 14.0, 137.2], [7.05, 835.0, 7.05, 32.0]],
  carte: {"noms": [["Rue Tronchet", 0, 810]]},
  remplace: ["zone-royale-loin-tronchet-murs", "zone-royale-loin-tronchet-murs-dos", "zone-royale-loin-tronchet-murs-b", "zone-royale-loin-tronchet-murs-dos-b", "zone-royale-loin-tronchet-sol", "zone-royale-loin-tronchet-arbres", "zone-royale-loin-tronchet-fond"],
  parent: "royale",
  sansPlace: 0,
  repli: ["repli-eglise", "repli-eglise-dos", "repli-arbres", "repli-mobilier", "repli-sol", "repli-murs", "repli-murs-dos", "repli-murs-b", "repli-murs-dos-b"],
} };
