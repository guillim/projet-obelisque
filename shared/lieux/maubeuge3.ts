// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/maubeuge3/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 34, zone: {
  nom: "maubeuge3",
  version: 17,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 14,
  parent: "maubeuge2",
  sansPlace: 0,
  x: 1095.8,
  y: 2220.4,
  nx: 0.642788,
  ny: 0.766044,
  aire: [[1211.18, 2357.905, 7.1, 182.5, -40.0], [1331.2, 2508.788, 7.955, 15.63, -40.0], [1345.99, 2532.673, 7.85, 27.608, -21.3], [1333.62, 2496.744, 2.55, 12.559, -40.0], [1316.84, 2493.605, 4.0, 8.396, -17.15]],
  carte: {"noms": [["Rue de Maubeuge", 1208, 2355]]},
  remplace: ["zone-maubeuge2-loin-maubeuge3-sol", "zone-maubeuge2-loin-maubeuge3-volumes", "zone-maubeuge2-loin-maubeuge3-mur", "zone-maubeuge2-loin-maubeuge3-mur-dos", "zone-maubeuge2-loin-maubeuge3-feuilles"],
  repli: ["repli-sol", "repli-volumes", "repli-mur", "repli-mur-dos", "repli-feuilles"],
  velos: [[1100.56, 2232.22, 2.44], [1102.48, 2234.53, 2.44], [1152.0, 2293.6, 2.35]],
} };
