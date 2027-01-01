// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/augustin/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 6, zone: {
  nom: "augustin",
  version: 23,
  solidesVoisins: [{"x": -439.81, "y": 840.21, "hw": 0.33, "hh": 0.33, "z": 0.76, "ca": 0.7742, "sa": -0.633}, {"x": -77.11, "y": 994.66, "hw": 0.07, "hh": 0.07, "z": 1.0, "ca": 0.9694, "sa": 0.2453}],
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 6,
  x: -78.838,
  y: 1001.44,
  nx: -0.969445,
  ny: -0.245307,
  aire: [[-108.731, 994.237, 33.25, 14.65, 14.2], [-164.661, 979.852, 27.5, 14.525, 14.2], [-228.577, 963.395, 41.5, 14.55, 14.2], [-306.065, 943.504, 41.5, 14.475, 14.2], [-373.908, 926.26, 31.5, 14.5, 14.2], [-435.91, 910.39, 35.5, 14.525, 14.2], [-478.918, 897.934, 12.25, 13.0, 14.2], [-526.547, 887.43, 41.0, 14.5, 14.2], [-267.693, 897.847, 39.1, 38.5, 14.2], [-312.886, 926.434, 1.9, 3.3, 14.2], [-475.094, 855.568, 40.0, 12.275, -41.7], [-484.108, 848.594, 33.5, 12.275, -39.0], [-501.939, 873.748, 18.5, 7.0, 14.2], [-516.838, 910.208, 11.0, 9.0, 14.2], [-531.257, 906.043, 13.0, 8.5, 14.2], [-587.012, 929.163, 55.7, 19.45, -38.93], [-625.974, 969.569, 3.4, 10.7, -38.93], [-623.003, 938.035, 51.0, 15.925, -25.5], [-542.699, 919.384, 12.5, 14.9, 42.2], [-562.285, 935.842, 14.05, 14.25, 42.2], [-576.35, 956.493, 12.5, 14.0, 42.2], [-588.351, 959.119, 11.95, 41.5, 37.7], [-515.502, 915.61, 9.25, 9.6, 33.1]],
  carte: {"noms": [["Place Saint-Augustin", -605, 990]]},
  remplace: ["zone-haussmann-loin-augustin-sol", "zone-haussmann-loin-augustin-volumes", "zone-haussmann-loin-augustin-mur", "zone-haussmann-loin-augustin-mur-dos"],
  rendus: [{"maille": "augustin-murs", "voisin": "havre", "boite": [-110, 1121, -92, 1156]}, {"maille": "augustin-murs-dos", "voisin": "havre", "boite": [-110, 1121, -92, 1156]}],
  parent: "haussmann",
  sansPlace: 0,
  repli: ["repli-sol", "repli-volumes", "repli-mur", "repli-mur-dos", "repli-magasin", "repli-magasin-soleil", "repli-feuilles"],
  carrefour: ["haussmann", "pepiniere", "mathurins"],
  velos: [[-302.43, 935.53, 4.96], [-305.35, 934.83, 4.96], [-247.4, 951.2, 3.21]],
  annexes: [{"voisin": "malesherbes", "version": 9}, {"voisin": "pepiniere", "version": 5, "portee": 30}, {"voisin": "pepiniere", "porte": "arcade", "version": 4, "portee": 60}, {"voisin": "pepiniere", "porte": "rome", "version": 4, "portee": 60}, {"voisin": "mathurins", "version": 4, "portee": 90}],
} };
