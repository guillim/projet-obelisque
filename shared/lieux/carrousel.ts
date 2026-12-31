// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/carrousel/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 8, zone: {
  nom: "carrousel",
  version: 7,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 8,
  pietons: true,
  parent: "tuileries",
  sansPlace: 180,
  x: 590,
  y: 0,
  nx: 1,
  ny: 0,
  aire: [[591.5, 0, 4.5, 13.5], [689.2, 13.75, 96.2, 143.75], [786.5, 0, 4.5, 14.1], [861.8, 9.1, 74.2, 121.1], [966.5, 16.1, 33.5, 114.1]],
  carte: {"noms": [["Jardin du Carrousel", 880, 20]], "jardin": true, "dessin": [["eau", 665.6, 0, 20], ["eau", 738, 64, 12], ["eau", 738, -68, 12], ["pelouse", 868, 64, 42, 56], ["pelouse", 868, -60, 42, 50], ["allee", 790, 0, 170, 12]], "reperes": [["arc", "Arc du Carrousel", 960, 1]]},
  remplace: ["louvre-loin", "louvre-massifs", "tuileries-massifs", "zone-tuileries-loin-carrousel-sol", "zone-tuileries-loin-carrousel-pierre", "zone-tuileries-loin-carrousel-feuillage"],
  voile: [{"recul": 120, "noms": ["t163-peinture", "t244-traces", "ombres-mobilier", "bordure", "eau-bassin", "t111-quai", "royale-chaussee", "t38-seine"]}, {"recul": 200, "noms": ["t64-mosaique", "t64-cabines", "t64-porte", "noel-porte-cabine", "d5-balpierre", "d5-balustres", "d5-drapeaux", "ouv-lisses", "moto-bequille"]}],
  repli: ["repli-obelisque", "repli-feuillage", "repli-arbres"],
  horizon: ["lointain-ville", "tuileries-loin", "tuileries-massifs"],
} };
