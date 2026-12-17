// Protocole réseau (JSON). Chaque client fait autorité sur son propre joueur ; le serveur relaie et vérifie le bon sens.
//
// Client → serveur
//   { t:'hello', name, color }
//   { t:'st', m, x, y, h, steer, cs?:[[i,x,y,h]...] }   m : 0 à pied, 1 en voiture ; cs : voitures libres que je viens de pousser
//   { t:'claim', i, re? }  { t:'release', i, x, y, h }  { t:'lap', time }  { t:'hug', to }  { t:'punch', to, dx, dy }   (la force du coup est décidée par le serveur d'après la vitesse du frappeur)
//   { t:'take', to, dx, dy }   prise (balayage) : la cible est mise au sol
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
//   { t:'punch', from, to, dx, dy, k }   coup de poing validé : `to` recule (k = 0) ou est renversé (k = 1) dans la direction (dx, dy)
//   { t:'take', from, to, dx, dy }   prise validée : `from` glisse en balayage et `to` tombe sur le dos dans la direction (dx, dy) ; les deux se relèvent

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
// Rapprochement (B20) : au départ du geste, les deux se rejoignent en HUG_STEP_S à HUG_DIST entre les centres ; celui qui câline fait la plus
// grande part du chemin (HUG_LEAD_SHARE), l'autre un pas au plus ; vitesse plafonnée à HUG_STEP_V (petite foulée). Le serveur tolère un
// câlin jusqu'à HUG_RANGE + 0,9 m (gigue des instantanés).
export const HUG_DIST = 0.45;
export const HUG_STEP_S = 0.3;
export const HUG_LEAD_SHARE = 0.7;
export const HUG_STEP_V = 5;
// Coup de poing : portée courte, un coup par seconde ; la cible recule pendant STAGGER_S puis reprend la main (personne n'est blessé),
// et ne peut pas être frappée de nouveau avant PUNCH_IMMUNE_S (pas d'enchaînement sans fin). Le coup renverse seulement si le frappeur
// sprinte (≥ PUNCH_RUN_SPEED) depuis au moins PUNCH_RUN_HOLD_MS : le renversement est l'exception, pas le coup par défaut.
export const PUNCH_RANGE = 1.7;
export const PUNCH_CD_MS = 1000;
export const STAGGER_S = 0.9;
export const PUNCH_IMMUNE_S = 2.5;
export const PUNCH_RUN_SPEED = 5.4;   // seuil du sprint (allure « course » de l'animation)
export const PUNCH_RUN_HOLD_MS = 400;
// Prise (T14) : balayage sportif de très près, dans un cône étroit devant soi ; la cible tombe sur le dos pour TAKEDOWN_DOWN_S (plus court
// que les 5 s du câlin, plus physique), celui qui balaie glisse au sol et se relève après TAKEDOWN_SELF_S ; la cible est ensuite immunisée
// TAKEDOWN_IMMUNE_S contre coups et prises. Une prise sur quelqu'un qui recule d'un coup passe (enchaînement) ; au sol ou immunisé, non.
export const TAKEDOWN_RANGE = 1.3;
export const TAKEDOWN_CONE_DEG = 50;
export const TAKEDOWN_CD_MS = 3000;
export const TAKEDOWN_DOWN_S = 3;
export const TAKEDOWN_SELF_S = 1.2;
export const TAKEDOWN_IMMUNE_S = 4;

// Comportements des promeneurs (T21). Groupes : tailles des groupes formés parmi les premiers promeneurs (13 des 40 marchent à deux ou trois) ;
// GROUP_GAP : écart latéral entre voisins (m) ; GROUP_TALK_S : durée d'une pause où le groupe discute (min, max).
export const PED_GROUPS = [3, 2, 3, 2, 3];
export const GROUP_GAP = 0.8;
export const GROUP_TALK_S: [number, number] = [4, 9];
// Bancs : entre SEATS_MIN et SEATS_MAX personnes assises à la fois ; chacune reste de SIT_MIN_S à SIT_MAX_S secondes.
// SIT_IN_S / SIT_OUT_S : durée des clips s'asseoir / se relever ; SIT_STEP : avance du bassin entre debout et assis dans ces clips (m) ;
// SIT_GAP : demi-écart des deux places d'un banc le long de l'assise (m) ; SIT_CLEAR : distance au banc à partir de laquelle on marche sans collision (m).
export const SEATS_MIN = 4, SEATS_MAX = 6;
export const SIT_MIN_S = 20, SIT_MAX_S = 60;
export const SIT_IN_S = 1.3, SIT_OUT_S = 1.0333, SIT_STEP = 0.26, SIT_GAP = 0.45, SIT_CLEAR = 1.0;
// Téléphone : part des promeneurs seuls qui tiennent un téléphone à l'oreille quand ils s'arrêtent.
export const PHONE_SHARE = 1 / 3;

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
