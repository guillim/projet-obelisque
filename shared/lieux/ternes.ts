// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/ternes/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 70, zone: {
  nom: "ternes",
  version: 2,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 28,
  x: -1885.7,
  y: 758.51,
  nx: -0.720188,
  ny: -0.693779,
  carte: {"noms": [["Boulevard de Courcelles", -1985, 664], ["Place des Ternes", -2126, 528]]},
  voile: [{"recul": 120, "noms": ["t163-peinture", "t244-traces", "ombres-mobilier", "bordure", "eau-bassin", "t111-quai", "t38-seine"]}, {"recul": 200, "noms": ["t64-mosaique", "t64-cabines", "t64-porte", "noel-porte-cabine", "d5-balpierre", "d5-balustres", "d5-drapeaux", "ouv-lisses", "moto-bequille"]}],
  ecran: {"haut": 17, "baies": [[2.2, 5.0]]},
  parent: "courcelles",
  remplace: ["zone-courcelles-loin-ternes-sol", "zone-courcelles-loin-ternes-volumes", "zone-courcelles-loin-ternes-mur", "zone-courcelles-loin-ternes-mur-dos", "zone-courcelles-loin-ternes-feuilles"],
  aire: [[-1889.045, 755.496, 7.5, 17.75, 43.93], [-1956.447, 690.982, 88.2, 17.45, 43.93], [-2056.618, 594.831, 52.65, 17.2, 43.93], [-2098.868, 542.564, 16.4, 31.0], [-2103.026, 499.069, 12.25, 14.5], [-2126.217, 530.076, 13.55, 54.5], [-2143.264, 534.079, 4.5, 43.5], [-2152.267, 534.084, 5.5, 37.5], [-2161.767, 530.584, 5.0, 30.0], [-2170.073, 525.082, 4.3, 19.5]],
  repli: ["repli-sol", "repli-volumes", "repli-mur", "repli-mur-dos"],
  velos: [[-2160.31, 559.31, 2.48], [-2058.92, 575.21, 2.34], [-2056.75, 577.28, 2.34]],
} };
