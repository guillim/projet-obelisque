// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/maubeuge4/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 35, zone: {
  nom: "maubeuge4",
  version: 14,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 14,
  parent: "maubeuge3",
  sansPlace: 0,
  x: 1355.4,
  y: 2558.6,
  nx: 0.3632,
  ny: 0.9317,
  aire: [[1380.707, 2621.719, 7.85, 71.0, -21.3], [1389.116, 2814.251, 7.6, 133.25, 6.3]],
  carte: {"noms": [["Rue de Maubeuge", 1390, 2803]]},
  remplace: ["zone-maubeuge3-loin-maubeuge4-sol", "zone-maubeuge3-loin-maubeuge4-volumes", "zone-maubeuge3-loin-maubeuge4-mur", "zone-maubeuge3-loin-maubeuge4-mur-dos"],
  repli: ["repli-sol", "repli-volumes", "repli-mur", "repli-mur-dos", "repli-feuilles"],
  velos: [[1396.9, 2760.69, 0.1], [1397.19, 2757.7, 0.1], [1398.2, 2747.8, 0.1]],
} };
