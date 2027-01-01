// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/courcelles/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 69, zone: {
  nom: "courcelles",
  version: 1,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 27,
  x: -1541.8,
  y: 1090.5,
  nx: -0.720188,
  ny: -0.693779,
  carte: {"noms": [["Boulevard de Courcelles", -1720, 918]]},
  voile: [{"recul": 120, "noms": ["t163-peinture", "t244-traces", "ombres-mobilier", "bordure", "eau-bassin", "t111-quai", "t38-seine"]}, {"recul": 200, "noms": ["t64-mosaique", "t64-cabines", "t64-porte", "noel-porte-cabine", "d5-balpierre", "d5-balustres", "d5-drapeaux", "ouv-lisses", "moto-bequille"]}],
  ecran: {"haut": 17, "baies": [[2.2, 5.0]]},
  parent: "monceau",
  aire: [[-1544.833, 1087.162, 7.5, 17.7, 43.93], [-1562.811, 1069.357, 20.2, 17.35, 43.93], [-1731.001, 907.82, 215.0, 17.7, 43.93]],
  remplace: ["zone-monceau-loin-courcelles-sol", "zone-monceau-loin-courcelles-volumes", "zone-monceau-loin-courcelles-mur", "zone-monceau-loin-courcelles-mur-dos", "zone-monceau-loin-courcelles-feuilles"],
  repli: ["repli-sol", "repli-volumes", "repli-mur", "repli-mur-dos"],
  velos: [[-1723.42, 928.41, 2.34], [-1721.26, 930.49, 2.34], [-1658.0, 991.3, 2.34]],
} };
