// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/peletier/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 31, zone: {
  nom: "peletier",
  version: 16,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 14,
  parent: "fayette",
  sansPlace: 0,
  x: 622.574,
  y: 1355.63,
  nx: 0.676251,
  ny: 0.736672,
  aire: [[689.374, 1428.697, 9.4, 102.0, -42.55], [750.336, 1547.878, 7.0, 51.35, 9.86], [619.471, 1363.777, 5.005, 2.0, 44.69], [631.445, 1354.064, 2.0, 6.015, -38.11], [759.255, 1496.9, 4.0, 6.5, -42.55]],
  carte: {"noms": [["Rue Le Peletier", 748, 1560], ["Rue La Fayette", 668, 1405]]},
  remplace: ["zone-fayette-loin-peletier-sol", "zone-fayette-loin-peletier-volumes", "zone-fayette-loin-peletier-feuilles"],
  repli: ["repli-sol", "repli-volumes"],
  retourA: 170,
  cedeA: 120,
  velos: [[686.16, 1414.95, -0.72], [684.18, 1412.7, -0.72]],
} };
