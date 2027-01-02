// Fichier généré par `python3 tools/lieux/lieu.py` depuis tools/lieux/royale/fiche.json : ne pas modifier à la main.
import type { ZoneCat } from '../zones';

/** Murs de la rue Royale relevés par la construction : [y0, y1, |x| ouest, x est]. Le lointain de la place (decor/palais.ts, lointain.ts) et le paquet les lisent tous deux. */
export const ROYALE_MURS: [number, number, number, number][] = [[199.5, 347.5, 13.9, 14.4], [365.5, 455.5, 21.4, 21.4]];
export const lieu: { rang: number; zone: ZoneCat } = { rang: 0, zone: {
  nom: "royale",
  version: 34,
  octetsMax: 2097152,
  fermeture: "lisses",
  porte: 0,
  proto: 1,
  x: 0,
  y: 170.3,
  nx: 0,
  ny: 1,
  aire: [[0.2, 185.75, 11.4, 16.75], [0.25, 275, 14.15, 75.5], [0.25, 356.5, 26.15, 9], [0, 402.75, 21.4, 40.25]],
  murs: [{"x": -11.6, "y": 183.4, "hw": 0.91, "hh": 11.4}, {"x": 11.6, "y": 183.4, "hw": 0.91, "hh": 11.4}, {"x": 11.95, "y": 197.15, "hw": 0.55, "hh": 2.35}],
  carte: {"noms": [["Rue Royale", 0, 275]]},
  remplace: ["royale-chaussee", "royale-murs", "royale-murs-dos", "royale-murs-ombre", "lointain-royale", "t210-massifs"],
  ecran: {"haut": 17, "baies": [[2.2, 11.4], [24, 11.4], [176.7, 14.4]]},
  scooters: [[-10.55, 325.3, 0.0], [-10.6, 326.2, 0.0], [-10.5, 327.15, 0.0], [-10.6, 328.1, 0.0], [11.1, 298.4, 3.142], [11.15, 299.35, 3.142], [11.05, 300.3, 3.142]],
  pres: [{"cle": "brosch", "version": 1, "x": -21.4, "y": 390.0, "nx": 1.0, "ny": 0.0, "demi": 4.0, "metier": "table"}, {"cle": "gucielli2", "version": 1, "x": -21.4, "y": 399.5, "nx": 1.0, "ny": 0.0, "demi": 5.1, "metier": "couture"}, {"cle": "apcoton", "version": 1, "x": -21.4, "y": 409.5, "nx": 1.0, "ny": 0.0, "demi": 3.5, "metier": "vetements"}, {"cle": "diaurel", "version": 1, "x": -21.4, "y": 438.15, "nx": 1.0, "ny": 0.0, "demi": 4.75, "metier": "couture"}, {"cle": "wemperle", "version": 1, "x": 21.4, "y": 370.7, "nx": -1.0, "ny": 0.0, "demi": 4.9, "metier": "bijoux"}, {"cle": "ladorinette", "version": 1, "x": 21.4, "y": 381.0, "nx": -1.0, "ny": 0.0, "demi": 5.0, "metier": "salonthe"}, {"cle": "dentelle", "version": 1, "x": 21.4, "y": 389.1, "nx": -1.0, "ny": 0.0, "demi": 2.7, "metier": "vetements"}, {"cle": "rinelli", "version": 1, "x": 21.4, "y": 401.2, "nx": -1.0, "ny": 0.0, "demi": 3.8, "metier": "vetements"}, {"cle": "boisnoir", "version": 1, "x": 21.4, "y": 410.2, "nx": -1.0, "ny": 0.0, "demi": 4.8, "metier": "couture"}],
} };
