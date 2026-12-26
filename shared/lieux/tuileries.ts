// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/tuileries/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 2, zone: {
  nom: "tuileries",
  version: 19,
  octetsMax: 2097152,
  coiffes: [{"sur": "zone-table", "demi": 1.2, "z": 2.55}],
  fermeture: "grille",
  porte: -1,
  proto: 2,
  pietons: true,
  x: 106.3,
  y: 0,
  nx: 1,
  ny: 0,
  aire: [[106.65, 0, 3.35, 2.9], [124.1, 0, 15.9, 14.5], [198.5, 0, 61.5, 90.6], [423.5, -8.5, 166.5, 121.5], [423.5, 123.75, 166.5, 13.75], [430.5, 146, 159.5, 11.5]],
  carte: {"noms": [["Jardin des Tuileries", 480, -8]], "jardin": true, "dessin": [["pelouse", 324, 37, 18, 12], ["pelouse", 324, -40, 18, 15], ["pelouse", 386.5, 37.5, 9.5, 12.5], ["pelouse", 386.5, -40, 9.5, 14], ["pelouse", 456.5, 38, 25.5, 12], ["pelouse", 456.5, -39.5, 25.5, 14.5], ["pelouse", 534.5, -98, 19.5, 13], ["allee", 346, 0, 239, 13.5], ["eau", 245, 0, 31]], "reperes": [["roue", "Fête foraine", 367, 146]]},
  remplace: ["tuileries-loin", "tuileries-massifs"],
  voile: [{"recul": 120, "noms": ["t163-peinture", "t244-traces", "ombres-mobilier", "bordure", "eau-bassin", "t111-quai", "royale-chaussee", "t38-seine"]}, {"recul": 200, "noms": ["t64-mosaique", "t64-cabines", "t64-porte", "noel-porte-cabine", "d5-balpierre", "d5-balustres", "d5-drapeaux", "ouv-lisses", "moto-bequille"]}],
} };
