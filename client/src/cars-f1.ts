// Monoplace de course (modèle 2) : roues découvertes, ailerons avant et arrière, pontons, prise d'air, arceau de protection.
// Dessin et livrée originaux générés par code (bleu nuit, touches rouges et jaunes) : aucun logo, aucun nom, aucune reprise exacte
// d'une voiture réelle. Longueur 4,9 m, pour tenir dans les deux cercles de collision communs à toutes les voitures.
import { Buf, bakeWheels, CAR_MODELS, PAINT, TAIL, VOLET_AXE, wheelGeo, type ModelGeo, type Out, type Spec, type V3 } from './cars';
import { barre, ring4, ring8, skin, tour } from './cars-hd';
import { conducteur, type Poste } from './cars-conducteur';

const CARBONE = 0x141518, ROUGE = 0xd3202e, JAUNE = 0xf7c21a, SOMBRE = 0x08080a;
const Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1];
// section [x, hauteur du centre, demi-largeur, demi-hauteur, coin, z du centre]
type Sect = [number, number, number, number, number, number?];
const anneaux = (l: Sect[]) => l.map(([x, y, a, b, c, z = 0]) => ring8([x, y, z], Z, Y, a, b, c));

/** Poste de pilotage (T128) : assis très bas et couché, le casque sous la couronne de l'arceau, devant l'appuie-tête. */
export const POSTE_F1: Poste = { assise: [0.09, 0.33, 0], incl: 0.66, volant: [0.27, 0.62, 0], rayon: 0.11, pente: 0, casque: true, tronc: 0.36 };

/** Tout sauf les roues. lv : 2 proche, 1 intermédiaire, 0 lointain (sans bras de suspension ni petits accessoires). */
function caisse(o: Out, lv: number): void {
  const T = o.trim, P = o.paint, boite = (b: Buf, x0: number, x1: number, y0: number, y1: number, z: number, w: number, col: number, mirror = false) =>
    skin(b, [ring4([x0, (y0 + y1) / 2, z], Z, Y, w, (y1 - y0) / 2), ring4([x1, (y0 + y1) / 2, z], Z, Y, w, (y1 - y0) / 2)], col, { cap0: true, cap1: true, mirror });
  T.mat(0.16, 0.35, 0);   // laque et carbone verni
  // nez (pointe jaune) et coque ; le dessus est ouvert au poste de pilotage (bande 2 : face supérieure)
  skin(T, anneaux([[2.4, 0.24, 0.07, 0.035, 0.02], [2.3, 0.255, 0.105, 0.055, 0.03], [1.95, 0.315, 0.135, 0.085, 0.04]]), JAUNE, { cap0: true });
  skin(P, anneaux([[1.95, 0.315, 0.135, 0.085, 0.04], [1.5, 0.39, 0.175, 0.125, 0.05], [1.0, 0.445, 0.225, 0.165, 0.06], [0.55, 0.455, 0.28, 0.2, 0.06], [-0.4, 0.46, 0.33, 0.22, 0.06], [-0.6, 0.46, 0.33, 0.22, 0.06]]), (i, j) => (i === 3 && j === 2 ? -1 : PAINT), { cap1: true });
  const dedans = (a: V3, b: V3, c: V3, d: V3, n: V3, m = false) => T.quad(a, b, c, d, n, n, n, n, SOMBRE, m);
  dedans([0.55, 0.32, -0.22], [0.55, 0.32, 0.22], [-0.4, 0.32, 0.27], [-0.4, 0.32, -0.27], [0, 1, 0]);
  dedans([0.55, 0.32, 0.22], [0.55, 0.655, 0.22], [-0.4, 0.68, 0.27], [-0.4, 0.32, 0.27], [0, 0, -1], true);
  dedans([-0.4, 0.32, -0.27], [-0.4, 0.68, -0.27], [-0.4, 0.68, 0.27], [-0.4, 0.32, 0.27], [1, 0, 0]);
  // capot moteur : prise d'air au-dessus de la tête, effilé jusqu'à l'aileron ; dérive
  skin(P, anneaux([[-0.5, 0.86, 0.12, 0.12, 0.05], [-0.7, 0.78, 0.17, 0.22, 0.07], [-1.1, 0.66, 0.19, 0.28, 0.08], [-1.6, 0.52, 0.13, 0.22, 0.06], [-2.1, 0.42, 0.07, 0.12, 0.03]]), PAINT, { cap1: true });
  T.quad([-0.495, 0.77, -0.09], [-0.495, 0.77, 0.09], [-0.495, 0.95, 0.09], [-0.495, 0.95, -0.09], [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0], SOMBRE, false);
  skin(T, [ring4([-1.0, 0.95, 0], Z, Y, 0.008, 0.02), ring4([-1.35, 0.86, 0], Z, Y, 0.008, 0.13), ring4([-1.8, 0.75, 0], Z, Y, 0.008, 0.16)], ROUGE, { cap1: true });
  // pontons, entrée d'air sombre, filets rouge et jaune
  skin(P, anneaux([[0.2, 0.42, 0.19, 0.15, 0.05, 0.5], [-0.3, 0.4, 0.22, 0.17, 0.06, 0.48], [-0.9, 0.34, 0.18, 0.14, 0.05, 0.38], [-1.5, 0.27, 0.1, 0.09, 0.03, 0.24]]), PAINT, { mirror: true, cap1: true });
  T.quad([0.205, 0.3, 0.34], [0.205, 0.3, 0.66], [0.205, 0.54, 0.66], [0.205, 0.54, 0.34], [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0], SOMBRE, true);
  const flanc = (y0: number, y1: number, col: number) => T.quad([0.12, y0, 0.703], [-0.32, y0 - 0.02, 0.707], [-0.32, y1 - 0.02, 0.707], [0.12, y1, 0.703], Z, Z, Z, Z, col, true);
  flanc(0.4, 0.49, ROUGE); flanc(0.36, 0.39, JAUNE);
  // plancher et diffuseur
  boite(T, 0.75, -1.95, 0.05, 0.085, 0, 0.68, CARBONE);
  // aileron avant : lame de carbone, volet rouge, dérives
  boite(T, 2.45, 2.2, 0.1, 0.125, 0, 0.9, CARBONE);
  skin(T, [ring4([2.27, 0.17, 0.52], Z, Y, 0.38, 0.012), ring4([2.08, 0.25, 0.52], Z, Y, 0.38, 0.012)], ROUGE, { cap0: true, cap1: true, mirror: true });
  boite(P, 2.48, 2.02, 0.08, 0.29, 0.905, 0.012, PAINT, true);
  boite(T, 2.3, 2.2, 0.12, 0.23, 0.08, 0.012, CARBONE, true);
  // aileron arrière : lame, volet rouge, dérives, mât, lame basse
  boite(P, -2.0, -2.24, 0.83, 0.86, 0, 0.5, PAINT);
  // le volet du DRS (T759) : marqué par `aPiece.y`, le shader de la voiture le couche autour de son bord arrière (`VOLET_SOMMET`, cars.ts)
  T.bord = () => 1; skin(T, [ring4([-2.2, 0.89, 0], Z, Y, 0.5, 0.012), ring4([VOLET_AXE[0], VOLET_AXE[1], 0], Z, Y, 0.5, 0.012)], ROUGE, { cap0: true, cap1: true }); T.bord = null;
  boite(P, -1.93, -2.42, 0.5, 1.04, 0.51, 0.012, PAINT, true);
  boite(T, -2.04, -2.16, 0.4, 0.84, 0, 0.015, CARBONE); boite(T, -2.05, -2.25, 0.5, 0.52, 0, 0.5, CARBONE);
  // feu arrière (s'allume au freinage) et boîte de vitesses
  boite(T, -2.0, -2.34, 0.22, 0.4, 0, 0.09, CARBONE); boite(o.lamps, -2.34, -2.38, 0.27, 0.38, 0, 0.06, TAIL);
  if (lv === 0) return;
  // arceau de protection : pied central, couronne autour de la tête
  const H: V3[] = [[0.47, 0.93, 0], [0.38, 0.945, 0.14], [0.1, 0.95, 0.25], [-0.3, 0.92, 0.28], [-0.52, 0.76, 0.28]];
  barre(T, [0.62, 0.65, 0], H[0], 0.02, 0.03, CARBONE);
  for (let k = 0; k < H.length - 1; k++) barre(T, H[k], H[k + 1], 0.028, 0.024, CARBONE, Y, true);
  // appuie-tête, volant, rétroviseurs
  boite(T, -0.26, -0.42, 0.55, 0.76, 0, 0.16, 0x2a2c31); boite(T, 0.3, 0.27, 0.56, 0.68, 0, 0.12, 0x24262a);
  P.piece = T.piece = 1; boite(P, 0.5, 0.42, 0.7, 0.78, 0.47, 0.07, PAINT, true); barre(T, [0.46, 0.6, 0.26], [0.46, 0.72, 0.42], 0.01, 0.01, CARBONE, Y, true); P.piece = T.piece = 0;
  // bras de suspension : deux triangles par roue
  for (const [x, zi, yb, yh] of [[1.5, 0.17, 0.3, 0.45], [-1.45, 0.14, 0.24, 0.42]]) for (const d of [-0.22, 0.2]) {
    barre(T, [x + d, yb, zi], [x, yb - 0.03, 0.7], 0.016, 0.008, CARBONE, Y, true); barre(T, [x + d, yh, zi], [x, yh + 0.02, 0.7], 0.014, 0.008, CARBONE, Y, true);
  }
  // T128 : le pilote (casque, épaules, bras au volant), replié tant que personne ne conduit ; T177 (B321) : au niveau intermédiaire
  // aussi (le poste de pilotage se vidait à 32 m), le même buste dans le tampon unique
  if (lv >= 1) conducteur(T, POSTE_F1);
  // petit saute-vent au bord du poste de pilotage
  o.glass.quad([0.62, 0.655, -0.17], [0.62, 0.655, 0.17], [0.53, 0.73, 0.15], [0.53, 0.73, -0.15], [1, 0.8, 0], [1, 0.8, 0], [1, 0.8, 0], [1, 0.8, 0], 0x66707c, false, 0.6);
}

/** Roue à pneu lisse, liseré jaune, voile de jante plein à cinq repères (la rotation se voit). */
function roue(s: Spec): Buf {
  const b = new Buf(), R = s.wr, h = s.tw / 2, rim = R * 0.68, seg = 20;
  b.mat(0.4, 0.5); tour(b, [[rim, h - 0.03, 0x1d1f23], [0.05, h - 0.055, 0x3a3d43], [0, h - 0.055, -1]], seg, () => [0.15, 1], (k, i, col) => (k === 0 && i % 4 === 0 ? 0x8d929a : col));
  tour(b, [[0, -h + 0.03, SOMBRE], [rim, -h + 0.02, -1]], 10, () => [0, -1]);
  b.mat(0.8, 0); tour(b, [[rim, -h + 0.02, 0x161617], [R - 0.03, -h, 0x161617], [R, -h + 0.03, 0x1a1a1c], [R, h - 0.03, 0x161617], [R - 0.03, h, JAUNE], [R - 0.055, h + 0.002, 0x161617], [rim, h - 0.03, -1]], seg, (r, z) => [r - (rim + R) / 2, z * 1.5]);
  return b;
}

export function buildF1(): ModelGeo {
  const s: Spec = { ...CAR_MODELS[1], xF: 2.48, xR: -2.42, axF: 1.5, axR: -1.45, wr: 0.34, tw: 0.32, wz: 0.77, hw: [[2.48, 0.85], [-2.42, 0.85]] };
  const o: Out = { paint: new Buf(), glass: new Buf(true), trim: new Buf(), lamps: new Buf(), simple: new Buf(), hd: null };
  caisse(o, 2);
  const seul = (lv: 0 | 1) => { const b = new Buf(); caisse({ paint: b, glass: b, trim: b, lamps: b, simple: b, hd: null }, lv); bakeWheels(b, wheelGeo(s, 0, lv), s); return b.build(); };
  return { trimHD: o.trim.build(true), wheelHD: roue(s).build(true), paint: o.paint.build(), glass: o.glass.build(), trim: o.trim.build(), lamps: o.lamps.build(), wheel: roue(s).build(true), mid: seul(1), far: seul(0), spec: s };
}
