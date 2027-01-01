// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/vignon/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 29, zone: {
  nom: "vignon",
  version: 21,
  solidesVoisins: [{"x": 12.6, "y": 874, "hw": 0.3, "hh": 0.9, "z": 0.9}, {"x": 13.83, "y": 881.08, "hw": 0.2, "hh": 0.2, "z": 0.6, "ca": 0.9588, "sa": 0.2841}],
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 13,
  parent: "tronchet",
  x: 13.5,
  y: 951.3,
  nx: 1.0,
  ny: 0.0,
  aire: [[49.197, 778.649, 5.575, 118.5, 16.2], [17.31, 897.991, 2.8, 14.0, 16.2], [14.802, 880.101, 4.2, 11.9], [14.304, 895.004, 3.7, 10.0], [13.306, 906.002, 2.7, 6.0], [99.704, 816.545, 4.6, 155.0, 12.1], [37.488, 959.904, 29.55, 4.325, 19.5], [97.348, 667.624, 35.95, 4.87, -0.2]],
  remplace: ["zone-haussmann-repli-murs", "zone-havre-repli-mur"],
  sansPlace: 0,
  carte: {"noms": [["Rue Vignon", 42, 806]]},
  voile: [{"recul": 120, "noms": ["t163-peinture", "t244-traces", "ombres-mobilier", "bordure", "eau-bassin", "t111-quai", "t38-seine"]}, {"recul": 200, "noms": ["t64-mosaique", "t64-cabines", "t64-porte", "noel-porte-cabine", "d5-balpierre", "d5-balustres", "d5-drapeaux", "ouv-lisses", "moto-bequille"]}],
  liens: [{"avec": "tronchet", "nom": "vignon", "x": 13.5, "y": 887.8, "nx": 1.0, "ny": 0.0}, {"avec": "madeleine", "x": 64.5, "y": 667.4, "nx": 1.0, "ny": 0.0}],
  velos: [[105.9, 799.0, 3.35], [71.2, 961.69, 3.35], [70.78, 963.64, 3.35], [38.64, 963.04, 1.92]],
  annexes: [{"voisin": "tronchet", "version": 1}, {"voisin": "tronchet", "porte": "vignon", "version": 2}, {"voisin": "madeleine", "version": 3}],
  pres: [{"cle": "marmite", "version": 2, "x": 36.413, "y": 843.098, "nx": -0.960054, "ny": -0.279815, "demi": 3.0, "metier": "restaurant"}],
} };
