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
export const COINS: [number, number][] = [[60, 0], [48, 62], [0, 88], [-48, 62], [-60, 0], [-48, -62], [0, -88], [48, -62], [120, 40], [-120, -40], [0, 30], [0, -30], [104, -70], [-104, 70]];
export const HUG_RANGE = 2.3;

// [x, y, cap, couleur]
export const CAR_SPAWNS: [number, number, number, number][] = [
  [41, -40, Math.PI / 2, 0xd8583f],
  [-41, 34, -Math.PI / 2, 0x3f78c9],
  [41, 30, Math.PI / 2, 0xf0d9a0],
  [-41, -46, -Math.PI / 2, 0x5aa469],
  [92, 58, Math.PI / 2, 0x8e6fc9],
  [-92, -30, -Math.PI / 2, 0x3fb3a6],
];

export const PLAYER_COLORS = [0xe9b548, 0xd8583f, 0x3f78c9, 0x5aa469, 0x8e6fc9, 0x3fb3a6, 0xe07fa5, 0xf2f2f2];

// Point d'apparition à pied : à côté d'une voiture, décalé selon l'identifiant.
export function spawnPoint(id: number): [number, number, number] {
  const [x, y] = CAR_SPAWNS[id % CAR_SPAWNS.length];
  const side = x >= 0 ? 1 : -1;
  return [x + side * (2.7 + (Math.floor(id / CAR_SPAWNS.length) % 3) * 0.9), y - 1.2, side > 0 ? Math.PI : 0];
}
