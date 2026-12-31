// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/vendome/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 18, zone: {
  nom: "vendome",
  version: 12,
  solidesVoisins: [{"x": 411.61, "y": 242.17, "hw": 0.5, "hh": 2.25, "z": 5.3, "ca": 0.9906, "sa": -0.1369}],
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 10,
  x: 422.0,
  y: 242.0,
  nx: 0.1369,
  ny: 0.9906,
  aire: [[432.888, 319.237, 11.04, 81.0, -7.57], [452.265, 464.966, 47.05, 68.96, -7.87], [452.292, 464.977, 62.175, 53.975, -7.63], [493.399, 403.01, 10.8, 8.0, 37.13], [508.206, 513.564, 8.0, 10.8, 37.13], [411.227, 526.888, 10.8, 8.0, 37.13], [396.411, 416.417, 8.0, 10.8, 37.13], [463.127, 542.449, 10.85, 12.75, -7.87]],
  carte: {"noms": [["Place Vendôme", 452, 478]]},
  remplace: ["vendome-loin", "rivoli-loin", "zone-rivoli-loin-vendome-mur", "zone-rivoli-loin-vendome-colonne", "zone-rivoli-loin-vendome-volumes", "zone-rivoli-loin-vendome-sol"],
  voile: [{"recul": 120, "noms": ["t163-peinture", "t244-traces", "ombres-mobilier", "bordure", "eau-bassin", "t111-quai", "t38-seine"]}, {"recul": 200, "noms": ["t64-mosaique", "t64-cabines", "t64-porte", "noel-porte-cabine", "d5-balpierre", "d5-balustres", "d5-drapeaux", "ouv-lisses", "moto-bequille"]}],
  parent: "rivoli",
  sansPlace: 0,
  repli: ["repli-rue", "repli-ajoure", "repli-volumes", "repli-sol", "repli-arbres"],
} };
