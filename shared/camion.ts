// Camion à crêpes (T26) : emprise, parois, plancher, place du vendeur et comptoir. Déterministe, sans rendu, sans import : world.ts
// en reprend l'emprise (STATICS) et la zone du vendeur (PED_ZONES). La file d'attente est un comportement des promeneurs :
// shared/comportements/file-crepes.ts (T59c) ; crepes.ts réunit les deux sous ses noms d'avant.

// Emprise : camion garé le long de y, cabine au sud, passe-plat (comptoir) côté ouest, face au terre-plein. Entre la bande de
// promenade qui longe le terre-plein (x ≤ 48) et l'ancien fossé (x ≥ 56) ; loin du tour (y = 0), des pièces, des voitures
// garées et des emprises de chantier (D-6). Laisse libres les grands espaces nord-est et sud-est (concert, T24).
// floor : plancher de la caisse (m au-dessus du sol) ; door0..door1 : porte arrière (fond nord), côté comptoir.
export const TRUCK = { x: 52.5, y: -40, x0: 51.35, x1: 53.65, y0: -43.0, y1: -37.0, cab: -41.2, wall: 0.4, counter: 0.25, floor: 0.45, door0: 51.6, door1: 52.6 };
// Boîtes de collision (alignées sur les axes) : cabine pleine, paroi arrière, paroi du comptoir, fond nord percé d'une porte.
// L'intérieur reste creux : le vendeur s'y tient, tout le monde peut l'atteindre par-dessus le comptoir (mêmes gestes pour tous) ;
// la porte arrière (1 m) laisse revenir à pied un vendeur sorti. Le joueur peut entrer ; un promeneur à pied s'arrête au seuil (peds.ts).
// [x, y, demi-largeur, demi-hauteur]
const T = TRUCK, W = T.wall / 2;
export const TRUCK_BOXES: [number, number, number, number][] = [
  [T.x, (T.y0 + T.cab) / 2, (T.x1 - T.x0) / 2, (T.cab - T.y0) / 2],
  [T.x1 - W, (T.cab + T.y1) / 2, W, (T.y1 - T.cab) / 2],
  [T.x0 + T.counter / 2, (T.cab + T.y1) / 2, T.counter / 2, (T.y1 - T.cab) / 2],
  [(T.door1 + T.x1) / 2, T.y1 - W, (T.x1 - T.door1) / 2, W],
];
// Dans la caisse (entre les parois, derrière la cabine)
export const inTruck = (x: number, y: number) => x > T.x0 + T.counter && x < T.x1 - T.wall && y > T.cab && y < T.y1;
const CORPS = 0.42;   // m : rayon d'un corps (WALKER_R ; ce fichier n'importe rien)
/** Dans la caisse ou sur le seuil : le point à rejoindre pour en sortir par la porte arrière. D'abord le long de la paroi du fond, la
 *  seule place pour passer à côté du vendeur (0,53 m entre les centres), puis dehors, dans l'axe de la porte. false : pas dedans.
 *  attend (T202) : le vendeur revient à son poste ; qui est dans la caisse reste à ce point de la paroi du fond jusqu'à ce qu'il y soit
 *  (face à face à la porte, aucun des deux ne passait). */
export function sortieCamion(x: number, y: number, out: { x: number; y: number }, attend = false): boolean {
  if (!inTruck(x, y) && !(x > T.door0 && x < T.door1 && y >= T.y1 && y < T.y1 + 0.5)) return false;
  const fond = T.y1 - T.wall - CORPS;
  if (attend && inTruck(x, y)) { out.x = T.x1 - T.wall - CORPS; out.y = Math.min(y, fond); }
  else if (y < T.y1 - 1) { out.x = T.x1 - T.wall - CORPS; out.y = fond; } else { out.x = (T.door0 + T.door1) / 2; out.y = T.y1 + 0.7; }
  return true;
}
// Hauteur du plancher sous (x, y), pour le rendu de quiconque y monte (vendeur, joueur, promeneur poussé) : le plancher dans la
// caisse, un marchepied en pente douce devant la porte arrière, le sol ailleurs.
const STEP_L = 0.6;
export function truckFloor(x: number, y: number): number {
  if (x > T.x0 && x < T.x1 && y > T.cab && y < T.y1) return T.floor;
  if (x > T.door0 - 0.1 && x < T.door1 + 0.1 && y >= T.y1 && y < T.y1 + STEP_L) return T.floor * (1 - (y - T.y1) / STEP_L);
  return 0;
}
// Où le vendeur se tient et va et vient (zone de promenade à part, voir PED_ZONES) : contre le comptoir, à portée de coup de poing
// (1,4 m) de quelqu'un qui s'y accoude (paroi du comptoir de 25 cm, corps de 42 cm de rayon : de 1,12 à 1,37 m).
export const VENDOR_AREA: [number, number, number, number] = [T.x0 + T.counter + 0.45, T.x0 + T.counter + 0.7, T.cab + 0.5, T.y1 - T.wall - 0.5];
// Promeneur qui tient le camion : un promeneur seul (ni meneur ni suiveur, voir makePeds), parmi les douze toujours affichés.
export const VENDOR = 8;
export const COUNTER = { x: T.x0 - 0.75, y: -39.3 };   // devant le passe-plat : première place de la file
