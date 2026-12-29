// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/champs/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 7, zone: {
  nom: "champs",
  version: 14,
  octetsMax: 2097152,
  fermeture: "lisses",
  porte: 2,
  proto: 7,
  x: -106.0,
  y: -3.3,
  nx: -1.0,
  ny: 0.0,
  aire: [[-110.5, -3.3, 7.5, 11.0], [-356.0, -28.5, 244.0, 147.5], [-542.82, -198.86, 30.45, 6.3, -68.642]],
  carte: {"noms": [["Champs-Élysées", -300, -3], ["Petit Palais", -442, -110], ["Grand Palais", -575, -75]], "jardin": false, "dessin": [["pelouse", -300, 60, 80, 45], ["pelouse", -245, -60, 95, 38], ["pelouse", -430, 65, 35, 42], ["bati", -442.5, -138, 35, 38, 21.5], ["bati", -578, -140, 18, 40, 21.4], ["bati", -347, 111, 32, 8], ["bati", -253, 113, 31, 8], ["bati", -505, 61, 12, 8], ["bati", -333, -88, 17, 16]]},
  remplace: ["champs-loin", "champs-massifs", "champs-chaussee", "rondpoint-loin", "rondpoint-massifs", "rondpoint-chaussee"],
  voile: [{"recul": 120, "noms": ["t163-peinture", "t244-traces", "ombres-mobilier", "bordure", "eau-bassin"]}, {"recul": 200, "noms": ["t64-mosaique", "t64-cabines", "t64-porte", "noel-porte-cabine", "d5-balpierre", "d5-balustres", "d5-drapeaux", "ouv-lisses", "moto-bequille"]}],
  coiffes: [{"sur": "zone-table", "demi": 1.2, "z": 2.55}],
  velos: [[-504.84, -154.37, 4.44], [-507.73, -153.57, 4.44], [-416.5, -42.6, 3.14], [-522.7, -15.22, 4.71], [-523.7, -15.21, 4.71], [-525.7, -15.18, 4.71]],
} };
