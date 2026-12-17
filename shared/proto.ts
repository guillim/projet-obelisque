// Protocole réseau (JSON). Chaque client fait autorité sur son propre joueur ; le serveur relaie et vérifie le bon sens.
//
// Client → serveur
//   { t:'hello', name, color }
//   { t:'st', m, x, y, h, steer, cs?:[[i,x,y,h]...] }   m : 0 à pied, 1 en voiture ; cs : voitures libres que je viens de pousser
//   { t:'claim', i, re? }  { t:'release', i, x, y, h }  { t:'lap', time }  { t:'hug', to }   (to : -1 = un promeneur, simulé sur chaque téléphone : seul le geste est relayé)  { t:'punch', to, k }   to : joueur visé, -1 si le coup part dans le vide ou vise un promeneur ; k : 0 droit, 1 gauche
//   { t:'take', to }   plaquage : to comme pour 'punch'
//   { t:'kick', to }   coup de pied : to comme pour 'punch'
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
//   { t:'kick', from, to }   coup de pied validé (to = -1 : dans le vide), mêmes règles et protection que 'punch'
//   { t:'punch', from, to, k }   coup de poing validé (to = -1 : dans le vide) : tout le monde joue le geste, `to` titube de lui-même
//   { t:'take', from, to }   plaquage validé (to = -1 : dans le vide) : tout le monde joue le geste, `to` tombe de lui-même et se relève

export const MAX_PLAYERS = 12;
export const SEND_HZ = 15;
export const INTERP_MS = 130;
export const MIN_LAP_S = 9;
export const HUG_MS = 5000;
export const AI_CARS = 12;
// Pièces d'or à ramasser (défi solo chronométré)
// Sur l'anneau entre les deux files, dans les ouvertures nord et sud, dans deux anciens fossés, sur le terre-plein, sur la voie extérieure.
export const COINS: [number, number][] = [[38, 0], [38, 55], [0, 98], [-38, 55], [-38, 0], [-38, -55], [0, -98], [38, -55], [70, 50], [-70, -50], [0, 30], [0, -30], [97, -60], [-97, 60]];
export const HUG_RANGE = 2.3;
// Coup de poing : non violent à l'image (personne n'est blessé, la cible titube et se remet).
export const PUNCH_RANGE = 1.3;      // distance maximale de la cible au départ du geste (m)
export const PUNCH_REACH = 0.8;      // distance à laquelle la main touche le corps : l'auteur fait un pas jusque-là pendant l'armé
export const PUNCH_HIT_MS = 170;     // du départ du geste au contact
export const PUNCH_LOCK_MS = 350;    // l'auteur ne se déplace pas pendant ce temps
export const PUNCH_CD_MS = 900;      // délai entre deux coups (le serveur en exige 700)
export const STUN_S = 0.6;           // durée pendant laquelle la cible titube, sans contrôle
export const PUNCH_SAFE_MS = 4000;   // après un coup reçu, un joueur ne peut plus être touché pendant ce temps (pas de harcèlement)
// Coup de pied de face (T19) : le clip « pied » est écrit par code (tools/anim/retarget.py) ; ces trois valeurs en sont tirées
export const KICK_HIT_MS = 350;      // du départ du geste au contact (la jambe est tendue, la semelle au plus loin)
export const KICK_REACH = 1.25;      // distance entre les deux personnes à laquelle la semelle touche le ventre de la cible (m)
export const KICK_RANGE = 1.75;      // distance maximale de la cible au départ du geste (= celle où le bouton disparaît) : l'auteur se cale à KICK_REACH dans les 100 ms (la jambe d'appui est plantée, le clip ne glisse pas)
export const KICK_MIN_GAP = 1.0;     // le coup de pied n'est joué que si le recalage peut amener l'auteur à cette distance au moins de la cible (sinon il traverserait le corps) ...
export const KICK_MAX_GAP = 1.6;     // ... et au plus à celle-ci ; au contact, la cible n'est touchée que de KICK_MIN_GAP - 0,1 à KICK_MAX_GAP, et dans un cône de KICK_CONE autour du regard
export const KICK_CONE = 0.44;       // demi-angle du cône de contact (rad, environ 25°)
export const KICK_PUNCH_GAP_MS = 1000;  // délai imposé après un coup de pied avant tout autre coup (poing), identique côté client et côté serveur
export const KICK_EASE_MS = 100;     // durée du recalage de l'auteur à KICK_REACH (avance ou recul), puis il ne bouge plus
export const KICK_CD_MS = 1200;      // délai entre deux coups de pied (le serveur en exige 1000)
export const KICK_PUSH = 3.3;        // vitesse de recul donnée à la cible : environ 0,9 m avant de s'arrêter (v² / 2a, a = 6)
export const KICK_STUN_S = 0.85;     // durée pendant laquelle la cible recule et titube, sans contrôle (sans tomber)
export const KICK_LEN_MS = 750;      // durée du geste : le pied est reposé à 700 ms
// Plaquage : une poussée à deux mains qui couche la cible sur le dos ; elle se relève d'elle-même. Non violent à l'image, comme le coup de poing.
export const TAKE_RANGE = 1.5;       // distance maximale de la cible au départ du geste (m)
export const TAKE_REACH = 0.8;       // distance à laquelle les mains touchent le buste
export const TAKE_HIT_MS = 300;      // du départ du geste au contact
export const TAKE_LOCK_MS = 900;     // l'auteur ne se déplace pas pendant ce temps
export const TAKE_CD_MS = 6000;      // délai entre deux plaquages réussis (le serveur en exige 5500)
export const TAKE_MISS_CD_MS = 1500; // délai après un geste dans le vide (le serveur en exige 1200)
export const TAKE_DOWN_S = 3;        // durée au sol de la cible, avant de se relever
export const CHOKE_WAIT_S = 2;       // prise au sol (T18) : temps laissé à l'auteur, une fois au sol, pour enchaîner sur l'étranglement
export const CHOKE_S = 3;            // durée de l'étranglement : la personne tenue tape trois fois au sol pendant la dernière seconde (images « taps » du clip), elle est lâchée à la troisième frappe
// Prise au sol à deux, en ligne (T18) : le serveur ne connaît pas les clips ; ces durées en sont tirées (ANIM.prise : sol 12, ctrl 21, serre 26, tape 71, fin 103 à 15 images/s) et un test vitest les compare
export const DUO_PRESS_MIN_MS = 600;     // l'étranglement demandé plus tôt est ignoré (le bouton est offert à 800 ms, marge réseau)
export const DUO_PRESS_MAX_MS = 3700;    // fenêtre de 3400 ms (pose de contrôle 1400 ms + CHOKE_WAIT_S) plus la marge réseau
export const DUO_END_MS = 5267;          // sans étranglement : fin de la séquence après le départ (attente de 3400 ms sur la pose de contrôle, puis relâchement et relevé jusqu'à l'image 103)
export const DUO_END_PRESS_MS = 5467;    // avec étranglement : fin après la pression (serrage 333 ms, CHOKE_S, puis 32 images de relâchement et de relevé)
export const DUO_GRACE_MS = 600;         // le serveur libère les deux un peu après la fin théorique (horloges des téléphones décalées de quelques dizaines de ms)
export const DUO_MAX_MS = 11000;         // borne absolue : au-delà, le serveur libère les deux même si tous les messages se sont perdus
export const DUO_SAFE_AFTER_MS = 5000;   // protection (plaquage, poing, pied) de la personne tenue, comptée à partir de la fin de la séquence
export const TAKE_SAFE_MS = 8000;    // après un plaquage reçu, un joueur ne peut plus être ni plaqué ni frappé pendant ce temps

// [x, y, cap, couleur]
// Garées le long du terre-plein (quatre) et le long des anciens fossés (deux), à l'écart des files.
export const CAR_SPAWNS: [number, number, number, number][] = [
  [19.5, -40, Math.PI / 2, 0xd8583f],
  [-19.5, 34, -Math.PI / 2, 0x3f78c9],
  [19.5, 30, Math.PI / 2, 0xf0d9a0],
  [-19.5, -46, -Math.PI / 2, 0x5aa469],
  [51.2, 58, Math.PI / 2, 0x8e6fc9],
  [-51.2, -34, -Math.PI / 2, 0x3fb3a6],
];

export const PLAYER_COLORS = [0xe9b548, 0xd8583f, 0x3f78c9, 0x5aa469, 0x8e6fc9, 0x3fb3a6, 0xe07fa5, 0xf2f2f2];

// Point d'apparition à pied : à côté d'une voiture, décalé selon l'identifiant.
export function spawnPoint(id: number): [number, number, number] {
  const [x, y] = CAR_SPAWNS[id % CAR_SPAWNS.length];
  const side = x >= 0 ? 1 : -1;
  return [x + side * (2.7 + (Math.floor(id / CAR_SPAWNS.length) % 3) * 0.9), y - 1.2, side > 0 ? Math.PI : 0];
}
