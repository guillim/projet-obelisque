// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/pepiniere/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 27, zone: {
  nom: "pepiniere",
  version: 19,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 13,
  x: -508.1,
  y: 920.3,
  nx: 0.8377,
  ny: 0.5461,
  aire: [[-477.358, 942.203, 42.7, 9.6, 34.7], [-397.141, 993.66, 55.5, 9.8, 31.4], [-328.285, 1035.443, 27.0, 9.6, 31.7], [-293.702, 1056.555, 16.5, 9.0, 33.1], [-269.012, 1074.44, 16.95, 10.5, 33.1], [-187.553, 1045.893, 83.0, 9.5, -21.3], [-113.515, 1011.791, 8.5, 6.9, 33.1], [-110.102, 1006.519, 7.8, 3.4, 14.2], [-208.627, 1019.788, 5.0, 41.75, 29.1]],
  carte: {"noms": [["Rue de la Pépinière", -358, 1025], ["Rue de Rome", -127, 1024]]},
  remplace: [],
  voile: [{"recul": 120, "noms": ["t163-peinture", "t244-traces", "ombres-mobilier", "bordure", "eau-bassin", "t111-quai", "t38-seine"]}, {"recul": 200, "noms": ["t64-mosaique", "t64-cabines", "t64-porte", "noel-porte-cabine", "d5-balpierre", "d5-balustres", "d5-drapeaux", "ouv-lisses", "moto-bequille"]}],
  ecran: {"haut": 17, "baies": [[2.2, 5.0], [24, 5.0]]},
  parent: "augustin",
  liens: [{"avec": "havre", "x": -260.6, "y": 1082.15, "nx": -0.8225, "ny": -0.5688}, {"avec": "augustin", "nom": "arcade", "x": -193.02, "y": 987.48, "nx": -0.2453, "ny": 0.9694}, {"avec": "augustin", "nom": "rome", "x": -112.43, "y": 1008.41, "nx": -0.2453, "ny": 0.9694}],
  carrefour: ["augustin", "havre"],
  velos: [[-285.26, 1075.15, 0.72], [-283.28, 1072.9, 0.72]],
  annexes: [{"voisin": "havre", "version": 9}, {"voisin": "augustin", "version": 6}, {"voisin": "augustin", "porte": "arcade", "version": 3}, {"voisin": "augustin", "porte": "rome", "version": 4}],
} };
