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
  annexes: [{"voisin": "etoile", "version": 1, "portee": 400}],
  pres: [{"cle": "wadonard", "version": 1, "x": -2143.7, "y": 210.5, "nx": 1.0, "ny": 0.0, "demi": 4.5, "metier": "mcdonard"}, {"cle": "waburger", "version": 1, "x": -2143.48, "y": 171.3, "nx": 0.999981, "ny": 0.006172, "demi": 2.9, "metier": "kinq"}, {"cle": "wamonde", "version": 1, "x": -2144.259, "y": 325.625, "nx": 0.999996, "ny": 0.002847, "demi": 6.375, "metier": "maison"}, {"cle": "wahotel", "version": 1, "x": -2144.421, "y": 382.5, "nx": 0.999996, "ny": 0.002844, "demi": 4.5, "metier": "hotel"}, {"cle": "wascarpa", "version": 1, "x": -2144.503, "y": 411.25, "nx": 0.999996, "ny": 0.002836, "demi": 2.75, "metier": "chaussures"}, {"cle": "wachaussures", "version": 1, "x": -2144.527, "y": 419.8, "nx": 0.999996, "ny": 0.002839, "demi": 2.8, "metier": "chaussures"}, {"cle": "waplace", "version": 1, "x": -2144.599, "y": 445.0, "nx": 0.999996, "ny": 0.00285, "demi": 6.0, "metier": "restaurant"}, {"cle": "waacuitis", "version": 1, "x": -2144.653, "y": 464.1, "nx": 0.999996, "ny": 0.002846, "demi": 3.9, "metier": "opticien"}, {"cle": "waregards", "version": 1, "x": -2108.138, "y": 281.5, "nx": -0.999994, "ny": -0.003462, "demi": 4.0, "metier": "opticien"}, {"cle": "wacesar", "version": 1, "x": -2108.058, "y": 258.35, "nx": -0.999994, "ny": -0.003455, "demi": 3.85, "metier": "restaurant"}, {"cle": "wacoif", "version": 1, "x": -2108.035, "y": 251.7, "nx": -0.999994, "ny": -0.00346, "demi": 2.5, "metier": "coiffeur"}, {"cle": "wacivette", "version": 1, "x": -2107.97, "y": 233.0, "nx": -0.999994, "ny": -0.00345, "demi": 2.0, "metier": "bazar"}, {"cle": "wavin", "version": 1, "x": -2107.949, "y": 227.0, "nx": -0.999994, "ny": -0.00346, "demi": 2.5, "metier": "cave"}, {"cle": "waleila", "version": 1, "x": -2107.926, "y": 220.275, "nx": -0.999994, "ny": -0.003449, "demi": 1.725, "metier": "restaurant"}, {"cle": "watel", "version": 1, "x": -2108.688, "y": 445.75, "nx": -0.999992, "ny": -0.003909, "demi": 2.75, "metier": "telephones"}, {"cle": "wajld", "version": 1, "x": -2108.612, "y": 426.4, "nx": -0.999992, "ny": -0.003926, "demi": 3.4, "metier": "coiffeur"}, {"cle": "wavalise", "version": 1, "x": -2108.544, "y": 409.0, "nx": -0.999992, "ny": -0.003917, "demi": 3.0, "metier": "maroquinerie"}, {"cle": "waliterie", "version": 1, "x": -2108.515, "y": 401.75, "nx": -0.999992, "ny": -0.003927, "demi": 2.75, "metier": "maison"}, {"cle": "waparadis", "version": 1, "x": -2108.399, "y": 372.0, "nx": -0.999992, "ny": -0.003922, "demi": 4.5, "metier": "restaurant"}, {"cle": "wastarbocks", "version": 1, "x": -2144.0, "y": 280.5, "nx": 1.0, "ny": 0.0, "demi": 3.0, "metier": "cafe"}, {"cle": "waheure", "version": 1, "x": -2143.7, "y": 223.5, "nx": 1.0, "ny": 0.0, "demi": 2.5, "metier": "bijoux"}],
} };
