// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/amsterdam/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 24, zone: {
  nom: "amsterdam",
  version: 16,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 12,
  x: -127.0,
  y: 1228.0,
  nx: -0.41126,
  ny: 0.91152,
  aire: [[-211.978, 1416.205, 5.6, 209.5, 24.3], [-179.907, 1385.151, 13.55, 31.0, 24.3]],
  carte: {"noms": [["Rue d'Amsterdam", -200, 1392]]},
  remplace: ["zone-havre-loin-amsterdam-sol", "zone-havre-loin-amsterdam-volumes", "zone-havre-loin-amsterdam-fin", "zone-havre-loin-amsterdam-mur", "zone-havre-loin-amsterdam-mur-dos"],
  parent: "havre",
  sansPlace: 0,
  repli: ["repli-sol", "repli-volumes", "repli-mur", "repli-mur-dos"],
  pres: [{"cle": "singes", "version": 1, "x": -277.249, "y": 1575.344, "nx": -0.911403, "ny": -0.411515, "demi": 4.0, "metier": "boulangerie"}],
} };
