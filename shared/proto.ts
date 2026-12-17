// Protocole réseau (JSON). Chaque client fait autorité sur son propre joueur ; le serveur relaie et vérifie le bon sens.
//
// Client → serveur
//   { t:'hello', name, color }
//   { t:'st', m, x, y, h, steer, cs?:[[i,x,y,h]...] }   m : 0 à pied, 1 en voiture ; cs : voitures libres que je viens de pousser
//   { t:'claim', i, re? }  { t:'release', i, x, y, h }  { t:'lap', time }  { t:'hug', to }
// Serveur → client
//   { t:'welcome', id, room }
//   { t:'roster', l:[[id,name,color]...] }
//   { t:'s', p:[[id,m,x,y,h,car,steer]...], c:[[x,y,h,owner]...], a:[s...] }   instantané (a : abscisse de chaque voiture automatique sur sa voie), SEND_HZ fois par seconde
//   { t:'claimed', i, ok }
//   { t:'board', l:[[name,time]...] }
//   { t:'tag', it }   jeu du chat : identifiant du chat (-1 s'il n'y a pas assez de joueurs)
//   { t:'prop', i, dx, dy }   mobilier renversé (aussi envoyé par le client qui le renverse)
//   { t:'hit', vx, vy }   je viens d'être percuté par une voiture
//   { t:'hug', from, to }   câlin validé : `to` est en léthargie pendant HUG_MS

export const MAX_PLAYERS = 12;
export const SEND_HZ = 15;
export const INTERP_MS = 130;
export const MIN_LAP_S = 9;
export const HUG_MS = 5000;
export const AI_CARS = 12;
// Pièces d'or à ramasser (défi solo chronométré)
// Sur l'esplanade est, entre les files de la chaussée ouest, dans les accès nord et sud, dans deux anciens fossés, sur le
// terre-plein, sur le pourtour.
export const COINS: [number, number][] = [[38, 0], [38, 55], [8, 98], [-38, 55], [-38, 0], [-38, -55], [0, -98], [38, -55], [70, 50], [-70, -50], [0, 30], [0, -30], [97, -60], [-93, 60]];
export const HUG_RANGE = 2.3;

// [x, y, cap, couleur]
// Garées côté ouest, le seul côté encore ouvert aux voitures : le long du terre-plein (quatre) et le long des anciens fossés
// ouest (deux), à l'écart des files.
export const CAR_SPAWNS: [number, number, number, number][] = [
  [-19.5, -40, -Math.PI / 2, 0xd8583f],
  [-19.5, 34, -Math.PI / 2, 0x3f78c9],
  [-19.5, 8, -Math.PI / 2, 0xf0d9a0],
  [-19.5, -16, -Math.PI / 2, 0x5aa469],
  [-51.2, 58, -Math.PI / 2, 0x8e6fc9],
  [-51.2, -34, -Math.PI / 2, 0x3fb3a6],
];

export const PLAYER_COLORS = [0xe9b548, 0xd8583f, 0x3f78c9, 0x5aa469, 0x8e6fc9, 0x3fb3a6, 0xe07fa5, 0xf2f2f2];

// Point d'apparition à pied : à côté d'une voiture, du côté du trottoir (à l'est, loin des files), décalé selon l'identifiant.
export function spawnPoint(id: number): [number, number, number] {
  const [x, y] = CAR_SPAWNS[id % CAR_SPAWNS.length];
  return [x + 2.4 + (Math.floor(id / CAR_SPAWNS.length) % 3) * 0.3, y - 1.2, Math.PI];
}
