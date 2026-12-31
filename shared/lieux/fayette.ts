// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/fayette/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 30, zone: {
  nom: "fayette",
  version: 21,
  solidesVoisins: [{"x": 448.6, "y": 1153.6, "hw": 1.4, "hh": 1.4, "z": 3.3, "ca": 0.9694, "sa": 0.2453, "plein": true}],
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 14,
  parent: "opera",
  sansPlace: 0,
  retourA: 195,
  cedeA: 85,
  x: 411.2,
  y: 1127.5,
  nx: 0.969445,
  ny: 0.245307,
  aire: [[420.409, 1129.827, 12.5, 14.3, 14.2], [520.264, 1244.169, 10.0, 151.3, -42.55]],
  carte: {"noms": [["Rue La Fayette", 521, 1244]]},
  remplace: ["zone-opera-loin-fayette-sol", "zone-opera-loin-fayette-bordures-20", "zone-opera-loin-fayette-volumes"],
  repli: ["repli-sol", "repli-volumes", "repli-feuilles"],
  velos: [[586.72, 1317.48, 0.79]],
} };
