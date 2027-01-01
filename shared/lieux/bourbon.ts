// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/bourbon/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 44, zone: {
  nom: "bourbon",
  version: 16,
  octetsMax: 2097152,
  fermeture: "lisses",
  porte: 1,
  proto: 16,
  x: 0,
  y: -170.3,
  nx: 0,
  ny: -1,
  aire: [[0.0, -256.65, 17.9, 86.35], [-8.0, -359.625, 83.0, 20.825], [-180.69, -407.06, 95.0, 15.0, 27.78], [-151.85, -408.92, 84.0, 6.6, 23.15], [50.0, -380.1, 10.0, 3.1], [55.3, -386.5, 4.7, 6.5], [64.55, -394.0, 10.95, 22.0], [68.9, -406.0, 6.6, 34.0], [-92.82, -358.87, 13.5, 16.0, 35.22], [-69.8, -378.04, 5.0, 4.0, 15.2], [53.3, -384.0, 6.7, 4.0]],
  carte: {"noms": [["Pont de la Concorde", 0, -260], ["Quai d'Orsay", -150, -410]]},
  remplace: ["pont-loin", "bourbon-loin", "bourbon-massifs", "esplanade-loin"],
  voile: [{"recul": 120, "noms": ["t163-peinture", "t244-traces", "ombres-mobilier", "bordure", "eau-bassin"]}, {"recul": 200, "noms": ["t64-mosaique", "t64-cabines", "t64-porte", "noel-porte-cabine", "d5-balpierre", "d5-balustres", "d5-drapeaux", "ouv-lisses", "moto-bequille"]}],
  ecran: {"haut": 17, "baies": [[2.2, 6.4]]},
  pietons: true,
} };
