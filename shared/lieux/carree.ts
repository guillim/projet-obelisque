// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/carree/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

export const lieu: { rang: number; zone: ZoneCat } = { rang: 10, zone: {
  nom: "carree",
  version: 7,
  octetsMax: 2097152,
  fermeture: "barriere",
  porte: -2,
  proto: 8,
  pietons: true,
  x: 1320.06,
  y: 36.03,
  nx: 0.99305,
  ny: 0.11771,
  aire: [[1398.26, 45.3, 60.55, 60.55, 6.76], [1330.981, 37.325, 14.0, 1.7, 6.76], [1460.375, 52.663, 4.6, 2.1, 6.76], [1390.897, 107.415, 2.1, 4.6, 6.76], [1405.623, -16.815, 2.1, 4.6, 6.76], [1336.641, 37.996, 4.4, 7.4, 6.76], [1459.879, 52.604, 4.4, 7.4, 6.76], [1390.956, 106.919, 7.4, 4.4, 6.76], [1405.564, -16.319, 7.4, 4.4, 6.76]],
  carte: {"noms": [["Cour Carrée", 1398, 75]], "dessin": [["eau", 1398.2, 44.5, 9.1]]},
  remplace: ["zone-louvre-louvre-horloge", "zone-louvre-louvre-horloge-dos", "zone-louvre-loin-carree-carree", "zone-louvre-loin-carree-sol"],
  parent: "louvre",
  carrefour: ["louvre", "colonnade"],
  sansPlace: 0,
  repli: ["repli-palais-dos", "repli-volumes", "repli-verre", "repli-chassis", "repli-ossature", "repli-eau", "repli-repli-ajoure", "repli-repli-arc-dos", "repli-palais", "repli-palais-ombre", "repli-arbres", "repli-sol"],
} };
