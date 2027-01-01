// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/wagram/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 71, zone: {
  nom: "wagram",
  version: 4,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 29,
  x: -2126.2,
  y: 476.0,
  nx: 0,
  ny: -1,
  carte: {"noms": [["Avenue de Wagram", -2126, 300]]},
  voile: [{"recul": 120, "noms": ["t163-peinture", "t244-traces", "ombres-mobilier", "bordure", "eau-bassin", "t111-quai", "t38-seine"]}, {"recul": 200, "noms": ["t64-mosaique", "t64-cabines", "t64-porte", "noel-porte-cabine", "d5-balpierre", "d5-balustres", "d5-drapeaux", "ouv-lisses", "moto-bequille"]}],
  ecran: {"haut": 17, "baies": [[2.2, 5.0]]},
  parent: "ternes",
  remplace: ["arc-loin", "zone-ternes-loin-wagram-sol", "zone-ternes-loin-wagram-volumes", "zone-ternes-loin-wagram-mur", "zone-ternes-loin-wagram-mur-dos", "zone-ternes-loin-wagram-feuilles"],
  aire: [[-2126.4, 471.5, 17.4, 7.5], [-2126.4, 391.7, 17.4, 74.7], [-2125.95, 255.8, 17.15, 63.8], [-2124.5, 180.0, 15.7, 15.0], [-2125.95, 162.0, 17.15, 6.0], [-2124.7, 146.25, 11.0, 12.75]],
  liens: [{"avec": "etoile", "x": -2124.7, "y": 137.0, "nx": 0.0, "ny": 1.0}],
  repli: ["repli-sol", "repli-volumes", "repli-mur", "repli-mur-dos"],
  annexes: [{"voisin": "etoile", "version": 2, "portee": 400}],
  pres: [{"cle": "wadonard", "version": 1, "x": -2143.7, "y": 210.5, "nx": 1.0, "ny": 0.0, "demi": 4.5, "metier": "mcdonard"}, {"cle": "waburger", "version": 1, "x": -2143.48, "y": 171.3, "nx": 0.999981, "ny": 0.006172, "demi": 2.9, "metier": "kinq"}],
} };
