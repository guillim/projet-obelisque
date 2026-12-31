// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/paix/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 36, zone: {
  nom: "paix",
  version: 3,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 16,
  x: 465.0,
  y: 555.0,
  nx: 0.1369,
  ny: 0.9906,
  aire: [[470.601, 603.187, 11.15, 51.5, -7.87]],
  carte: {"noms": [["Rue de la Paix", 473, 618]]},
  remplace: ["vendome-loin"],
  voile: [{"recul": 120, "noms": ["t163-peinture", "t244-traces", "ombres-mobilier", "bordure", "eau-bassin", "t111-quai", "t38-seine"]}, {"recul": 200, "noms": ["t64-mosaique", "t64-cabines", "t64-porte", "noel-porte-cabine", "d5-balpierre", "d5-balustres", "d5-drapeaux", "ouv-lisses", "moto-bequille"]}],
  ecran: {"haut": 17, "baies": [[2.2, 5.0], [24, 5.0]]},
  parent: "vendome",
} };
