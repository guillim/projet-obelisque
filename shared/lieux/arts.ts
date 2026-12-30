// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/arts/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 60, zone: {
  nom: "arts",
  version: 10,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 18,
  x: 1110.5,
  y: -145.7,
  nx: 0.994,
  ny: 0.11,
  aire: [[1183.984, -136.189, 79.5, 17.0, 6.4], [1295.949, -122.963, 39.0, 12.6, 10.6], [1279.802, -112.775, 29.8, 3.94, 6.22], [1372.252, -110.754, 40.25, 4.0, 19.4], [1342.007, -113.562, 14.0, 6.75, 10.5], [1364.44, -108.388, 15.0, 3.75, 9.5], [1378.897, -101.335, 50.5, 4.05, 6.4], [1436.044, -94.15, 16.0, 3.8, 14.5], [1461.918, -85.592, 13.0, 3.1, 14.5], [1451.94, -89.374, 4.5, 3.0, 10.5], [1447.068, -79.547, 25.5, 12.05, 14.4], [1485.978, -67.25, 19.0, 14.25, 14.4], [1426.195, -175.996, 5.0, 81.0, 7.3], [1315.471, -107.985, 7.295, 2.0, 6.3], [1375.241, -98.29, 53.5, 10.0, 16.28]],
  carte: {"noms": [["Quai François-Mitterrand", 1230, -132], ["Passerelle des Arts", 1427, -180]]},
  remplace: ["zone-galerie-loin-arts", "zone-galerie-loin-arts-dos", "zone-galerie-loin-arts-volumes"],
  voile: [{"recul": 120, "noms": ["t163-peinture", "t244-traces", "ombres-mobilier", "bordure", "eau-bassin", "t111-quai", "t38-seine"]}, {"recul": 200, "noms": ["t64-mosaique", "t64-cabines", "t64-porte", "noel-porte-cabine", "d5-balpierre", "d5-balustres", "d5-drapeaux", "ouv-lisses", "moto-bequille"]}],
  parent: "galerie",
  repli: ["repli-murs", "repli-dos", "repli-sol", "repli-bordure-00", "repli-quais", "repli-seine", "repli-volumes"],
  velos: [[1219.11, -148.14, 1.71], [1222.09, -147.73, 1.71]],
} };
