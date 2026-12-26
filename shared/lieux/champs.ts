// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/champs/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 7, zone: {
  nom: "champs",
  version: 1,
  octetsMax: 2097152,
  fermeture: "lisses",
  porte: 2,
  proto: 2,
  x: -106.0,
  y: -3.3,
  nx: -1.0,
  ny: 0.0,
  aire: [[-110.5, -3.3, 7.5, 11.0], [-356.0, -28.5, 244.0, 147.5]],
  carte: {"noms": [["Avenue des Champs-Élysées", -330, -3]], "jardin": false},
  remplace: ["champs-loin", "champs-massifs", "champs-chaussee"],
  voile: [{"recul": 120, "noms": ["t163-peinture", "t244-traces", "ombres-mobilier", "bordure", "eau-bassin"]}, {"recul": 200, "noms": ["t64-mosaique", "t64-cabines", "t64-porte", "noel-porte-cabine", "d5-balpierre", "d5-balustres", "d5-drapeaux", "ouv-lisses", "moto-bequille"]}],
  coiffes: [{"sur": "zone-table", "demi": 1.2, "z": 2.55}],
} };
