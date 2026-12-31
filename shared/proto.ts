// Protocole réseau (JSON ; l'instantané aussi en binaire, shared/instantane.ts). Chaque client fait autorité sur son propre joueur ; le serveur relaie et vérifie le bon sens.
//
// Client → serveur
//   { t:'hello', v, name, color, c?, r? }   v : PROTO ; c 1 : la page lit les instantanés binaires (T162) ; r 1 : et les trames où les joueurs lointains manquent (T180) ; premier message, sans lui le serveur ferme au bout de 10 s
//   { t:'st', m, x, y, h, steer, vx?, vy?, cs?:[[i,x,y,h]...] }   m : 0 à pied, 1 en voiture ; vx, vy : vitesse de ma voiture (m/s), qui dose les chocs chez les autres ; cs : voitures libres que je viens de pousser
//      à pied près de l'Arc de triomphe : fy jusqu'à H_ARC, et ar? l'étape (shared/arc.ts, ETAPE_ARC ; T1281) ; dans 's' elle revient à la place de cp
//   { t:'claim', i, re? }  { t:'claimAi', k }   prendre la voiture automatique k, arrêtée à portée (T21)  { t:'release', i, x, y, h }  { t:'lap', time }  { t:'hug', to }
//   { t:'punch', to, c }   coup de poing (to : joueur visé, -1 dans le vide ; c : variante du geste, shared/coups.ts : 0 direct, 1 bras arrière, 2 crochet, 3 uppercut, 4 au corps, 5 vers une personne au sol)
//   { t:'kick', to, c }   coup de pied (to : joueur visé, -1 dans le vide ; c : variante, 0 de face, 1 circulaire, 2 bas)
//   { t:'grimpe', mv, d, h, z, x, y, dx, dy }   mon geste d'escalade commence (shared/escalade.ts, `Grimpe`) ; mv 0 : il est fini ou interrompu ; relayé avec `from`
//   { t:'bal', i }   je viens d'attraper le ballon cœur du poteau i (T25) ; dans 'st' : fy hauteur au ballon, bh 1 s'il le tient
//   { t:'emote', e }   émoticône (T23) : e rang de l'émoji (shared/emote.ts), au plus un par seconde ; jamais de texte libre
//   { t:'rixe', i, j, s, x, y, u, v }   mon promeneur i (en x, y) et j (en u, v ; promeneur, ou 1000 + rang d'un passant de la foule) commencent une bagarre de graine s (T401)
//   { t:'npc', i, k, c, r, x, y, h }   le promeneur i vient d'agir sur moi (k 1 coup de poing, 2 plaquage, 3 câlin, 4 coup de pied ; r 1 titube, 2 tombe), depuis la pose (x, y, h)
//                                      k 5 (T22) : le promeneur i devient mon ami (c 0), ou cesse de l'être (c 1) ; il me suit, des cœurs au-dessus de la tête
//   { t:'guard', i, to, k, c, x, y, h }   T22 : mon ami (promeneur i) me défend contre le joueur `to` (k 1 coup de poing, 2 plaquage, 4 coup de pied), depuis la pose (x, y, h)
//   { t:'obst', i, g, lx, ly, v }   ma voiture i a heurté un obstacle : g 1 fixe, 2 mobilier couché ; (lx, ly) côté touché dans son repère (avant, gauche) ; v vitesse (shared/dommages.ts)
//   { t:'batte', i, h }   je lève la batte sur la voiture i (h : de haut en bas) : le geste seul
//   { t:'coup', i, x, y }   la batte porte, BATTE_IMPACT plus tard, au point (x, y) de la carrosserie de i (son repère)
//   { t:'boom', a, b, x, y, v, c }   ma voiture (ou une libre que je pousse) vient d'en heurter une autre : explosion (a, b : rangs dans la flotte, partagées puis automatiques puis garées ; v : vitesse du choc ; c : [lx, ly] côté touché de a puis de b)
// Serveur → client
//   { t:'welcome', v, id, room, z? }      z : ZONES_PROTO, d'un serveur qui connaît les zones (T190)
//   { t:'non', why, v }   refus ou renvoi, le serveur ferme ensuite : why 'version' (PROTO différent, v : celui du serveur), 'complet',
//                         'muet' (aucun message depuis 60 s : la page revenue se reconnecte), 'absent' (pas bougé depuis 10 min : solo)
//   { t:'bye' }   le serveur s'arrête (SIGTERM) : la page continue seule et se reconnecte
//   { t:'roster', l:[[id,name,color]...] }
//   { t:'bal', from, i }   relais : le ballon du poteau i a été pris
//   { t:'s', p:[[id,m,x,y,h,car,steer,tl,z,fy,bh,vx?,vy?]...] (vx, vy : au volant seulement), c:[[x,y,h,owner]...], a:[s...] }   instantané (a : abscisse de chaque voiture automatique sur sa voie), SEND_HZ fois par seconde
//   { t:'claimed', i, ok, k? }   k : réponse à claimAi, i est alors la place de réserve attribuée
//   (dans 's' : c[j][4] = k * 1000 + gen pour une place de réserve, la voiture automatique d'origine et sa teinte ; a[k] = -1 si partie ; g : teintes)
//   { t:'board', l:[[name,time]...] }
//   { t:'rec', l:[[épreuve,pseudo,secondes]...] }   records absolus (shared/records.ts), à l'arrivée et à chaque changement ; même message du client : ceux qu'il connaît
//   { t:'tag', it }   jeu du chat : identifiant du chat (-1 s'il n'y a pas assez de joueurs)
//   { t:'prop', i, dx, dy }   mobilier renversé (aussi envoyé par le client qui le renverse)
//   { t:'hit', vx, vy }   je viens d'être percuté par une voiture
//   { t:'hug', from, to, x, y, x2, y2 }   câlin validé : `to` est en léthargie pendant HUG_MS ; positions des deux connues du serveur (T76 : place commune)
//   { t:'punch', from, to, c, k, dx, dy }   coup validé : k 1 la cible titube, 2 elle tombe (troisième coup en 3 s), 3 coup vers le bas sur une personne au sol, 0 coup dans le vide ;
//                                           (dx, dy) direction de la poussée ; la cible s'applique elle-même le recul
//   { t:'kick', from, to, c, k, dx, dy }   coup de pied validé : k 1 la cible recule de 1,8 m en titubant, 2 elle tombe (elle titubait déjà, ou troisième coup en 3 s), 0 dans le vide
//   { t:'batte', id, i, h }   relais : le joueur id donne un coup de batte à la voiture i (h : de haut en bas) ; les dégâts suivent (deg)
//   { t:'boom', a, b, x, y, v, e }   relais aux autres joueurs : choc en (x, y) à la vitesse v, qui le dose ; e : voitures devenues des épaves (bit 0 : a, bit 1 : b), d'où l'explosion ; chacun s'applique le souffle s'il est à pied tout près
//   { t:'deg', l:[[i,n,m]...], tout? }   dégâts des voitures, tenus par le serveur : n chocs encaissés par la voiture i (IMPACTS_HS : épave, conducteur éjecté ; 0 : neuve), m ce qui est cassé (shared/dommages.ts) ; tout : état complet, à l'arrivée
//   { t:'emote', from, e }   émoticône d'un autre joueur, à afficher au-dessus de sa tête EMOTE_MS
//   { t:'rixe', from, i, j, s, x, y, u, v }   relais : la même bagarre avec leurs promeneurs i et j
//   { t:'npc', from, i, k, c, r, x, y, h }   relais aux autres joueurs : leur promeneur i rejoint la pose et joue le geste sur `from`
//   { t:'guard', from, i, to, k, c, r, dx, dy, x, y, h }   T22, validé et envoyé à tous : le promeneur i (ami de `from`) frappe ou plaque `to` ;
//                                           r 1 titube, 2 tombe ; (dx, dy) direction de la poussée ; `to` s'applique lui-même l'effet
import * as det from './maths';

// T180 : une seule salle, une seule place. Au-delà : « complet », et le jeu en solo.
export const MAX_PLAYERS = 48;
// T156 : numéro du protocole, envoyé dans `hello` et `welcome`. À augmenter dès qu'une page et un serveur d'âges différents ne se
// comprendraient plus (docs/domaines/reseau.md) : la page déjà ouverte se voit alors demander de se recharger.
export const PROTO = 1;
// T190 : un serveur qui admet les positions dans les zones du catalogue (shared/zones.ts) le dit dans `welcome` (champ `z`). PROTO
// ne bouge pas : le serveur en ligne n'est redéployé qu'à la main, une page plus récente que lui doit toujours pouvoir se connecter.
// Sans ce champ (serveur d'avant T190), la page en ligne garde toutes les sorties fermées et ne charge aucune zone.
// 7 (T490) : les Champs-Élysées ; 8 (T499) : les lieux du Louvre, au-delà de 1 500 m ; 9 (T625) : le tour de l'Opéra Garnier ;
// 10 (T692) : place Vendôme ; 11 (T695) : positions et gestes jusqu'à 2 500 m (`BORNE_M`), lieux des Champs-Élysées à l'Étoile. Un serveur
// déployé avant eux disait déjà 10 en s'arrêtant à 2 000 m ; 12 (T667) : la rue d'Amsterdam et la place de Clichy ; 13 (T684) : les rues de liaison et le carrefour
// 14 (T650) : rues La Fayette et de Maubeuge, positions et gestes jusqu'à 3 500 m
// 15 : le tour de l'Opéra ouvert aux voitures ; un serveur d'avant ramènerait la voiture sur la place pour les autres joueurs
// 16 (T788) : le pont de la Concorde et le quai (`bourbon`), et le demi-tour de la circulation sur le pont (traffic.ts) ; un serveur d'avant garde le lieu fermé
// 17 (T789) : l'esplanade des Invalides (`esplanade`), ouverte après `bourbon` : un serveur de niveau 16 ne connaît pas son aire
// 18 (T822) : `arts`, le quai du Louvre jusqu'au pont des Arts ; (T823) `colonnade`, la place du Louvre : un serveur de niveau 17 les garde fermés
// 19 (T789) : les Invalides (`invalides`), ouverts au bout de l'esplanade : un serveur de niveau 18 ne connaît pas leur aire
// 20 (T924) : `capucines`, le début des Grands Boulevards
// 21 (T824, T825, T826) : `pontneuf`, `orfevres` et `notredame`, le Pont Neuf, la place Dauphine, le quai des Orfèvres et Notre-Dame : un serveur de niveau 20 les garde fermés
// 22 (T941) : `montmartre`, le boulevard Montmartre : un serveur de niveau 21 le garde fermé
// 23 (T880) : le boulevard des Batignolles, au-delà de la place de Clichy
// 24 (T1210) : `villiers`, la suite du même boulevard jusqu'à la place Prosper-Goubaux : un serveur de niveau 23 la garde fermée
// 25 (T1251) : `monceau`, le boulevard de Courcelles de Villiers au parc Monceau : un serveur de niveau 24 la garde fermée
// 26 (T1249) : `butte`, la Butte Montmartre, sans rue et en relief : un serveur de niveau 25 la garde fermée, l'appui long y est refusé
// 27 (T1297) : `courcelles`, le boulevard de Courcelles du parc Monceau à la rue de Courcelles : un serveur de niveau 26 la garde fermée
// 28 (T1298) : `ternes`, le boulevard jusqu’à la place des Ternes
// 29 (T1299) : `wagram`, de la place des Ternes à la place de l’Étoile
export const ZONES_PROTO = 29;
// T194 : les voies de la circulation que page et serveur connaissent (champ `vo` de `hello` et de `welcome`). 2 : la rue Royale tourne
// au carrefour Saint-Honoré ; 3 (T420) : couloir d'une personne élargi, saut du coin seulement si la sortie est libre. PROTO ne bouge pas : un serveur sans ce champ fait rouler la page sur les voies d'avant, et le serveur
// convertit les abscisses pour une page qui ne l'envoie pas.
export const VOIES = 3;
// T764 : { t:'gp' } dans les deux sens et la trame binaire des voitures en course : shared/gp-salon.ts, annoncés par `gp` dans `welcome`.
/** Niveau des zones annoncé par le serveur joint (0 : aucune) ; chaque zone du catalogue dit le niveau qu'il lui faut. */
export const niveauZones = (welcome: { z?: unknown }): number => typeof welcome.z === 'number' ? welcome.z : 0;
/** Vrai si le `welcome` reçu vient d'un serveur qui connaît les zones. */
export const serveurSaitZones = (welcome: { z?: unknown }): boolean => niveauZones(welcome) >= 1;
// La page publique (GitHub Pages) et le serveur de jeu qu'elle appelle (offre gratuite de Render, sans page)
export const PAGE_HOTE = 'guillim.github.io';
export const PAGE_URL = `https://${PAGE_HOTE}/projet-obelisque/`;
export const SERVEUR_PUBLIC = 'projet-obelisque.onrender.com';
/** Machine ou réseau privé : localhost, *.local, boucle locale, adresses IPv4 privées. */
export function hoteLocal(hote: string): boolean {
  if (hote === 'localhost' || hote === '[::1]' || hote.endsWith('.local')) return true;
  const ip = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(hote);
  if (!ip) return false;
  const a = +ip[1], b = +ip[2];
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}
export const SEND_HZ = 15;
// ms : au-delà, le dernier état d'un joueur est trop vieux pour que le serveur relaie encore la vitesse de sa voiture (plus de 6 envois
// manqués de suite à SEND_HZ : au-dessus des à-coups ordinaires d'un réseau mobile, 100 à 300 ms ; un onglet gelé se tait des secondes)
export const ST_FRAIS_MS = 450;
export const INTERP_MS = 130;
export const MIN_LAP_S = 9;
export const HUG_MS = 5000;
export const AI_CARS = 14;   // T39 : circulation plus dense (12 jusque-là ; 16, 20 et 24 essayés, trop chers en temps d'image). Payée par un niveau lointain plus tôt pour ces voitures (MID_AI, client/src/cars.ts).
// Pièces d'or à ramasser (défi solo chronométré)
// Positions fixes, antérieures au plan de circulation actuel (T15) : elles ne suivent pas les voies des voitures (LANES, world.ts).
export const COINS: [number, number][] = [[38, 0], [38, 55], [0, 98], [-38, 55], [-38, 0], [-38, -55], [0, -98], [38, -55], [70, 50], [-70, -50], [0, 30], [0, -30], [97, -60], [-97, 60]];
export const HUG_RANGE = 2.3;

// [x, y, cap, couleur]
// Garées le long du terre-plein (trois) et le long des anciens fossés (deux), à l'écart des files ; la première, la monoplace et la
// moto au sud-est de l'obélisque (T433) : chacune a sa colonne libre vers le nord, aucune n'est devant une autre. Elles tiennent
// entre les pièces du festival et le cube, qui apparaissent la nuit (festival.test.ts, cube.test.ts).
export const CAR_SPAWNS: [number, number, number, number][] = [
  [27, -44, Math.PI / 2, 0xd8583f],
  [-19.5, 34, -Math.PI / 2, 0x3f78c9],
  [19.5, 30, Math.PI / 2, 0xf0d9a0],
  [-19.5, -46, -Math.PI / 2, 0x5aa469],
  [51.2, 58, Math.PI / 2, 0x8e6fc9],
  [-51.2, -34, -Math.PI / 2, 0x3fb3a6],
  [31, -35, Math.PI / 2, 0x1230a8],
  [18.5, -36, Math.PI / 2, 0x0b3fd0],
];
/** T433 — où étaient les voitures jusqu'au 26 déc. : un serveur pas encore redéployé les annonce encore là (rangs 0, 6 et 7 l'une
 *  derrière l'autre), et le mobilier est tiré autour d'elles (DEGAGES, world.ts). */
export const CAR_SPAWNS_AVANT: readonly (readonly [number, number])[] = CAR_SPAWNS.map(([x, y], i) => i === 0 ? [19.5, -40] : i === 6 ? [19.5, -30.5] : i === 7 ? [19.5, -24.5] : [x, y]);
export const F1_SLOT = 6;   // la monoplace, plus rapide (F1_CAR, shared/car.ts) : à droite de la voiture à côté de laquelle on commence
export const MOTO_SLOT = 7;   // la moto de course (MOTO_CAR), à gauche du passage

// T21 : places de réserve pour les voitures prises à la circulation ; une fois prise, une voiture automatique devient une voiture
// partagée comme les autres. Cachées hors du monde tant qu'elles ne servent pas. Plafond du parc : 7 + 4 + 14 = 25 voitures.
export const SPARE_CARS = 4;
const SPARE_Y = -9500;
export const CAR_SLOTS: [number, number, number, number][] = [...CAR_SPAWNS, ...Array.from({ length: SPARE_CARS }, (_, j): [number, number, number, number] => [0, SPARE_Y - j * 20, 0, 0x888888])];
export const spareHidden = (y: number) => y < SPARE_Y / 2;
// Place de réserve pour une voiture prise : une libre (cachée) d'abord, sinon la réserve inoccupée la plus éloignée de tout le
// monde, à plus de 40 m (elle disparaît hors de vue). -1 si aucune.
export function pickSpare(cars: readonly { x: number; y: number; owner: number }[], people: readonly { x: number; y: number }[]): number {
  let best = -1, bestD = 40;
  for (let j = CAR_SPAWNS.length; j < cars.length; j++) {
    const c = cars[j]; if (c.owner !== -1) continue;
    if (spareHidden(c.y)) return j;
    let d = 1e9; for (const p of people) d = Math.min(d, det.hypot(p.x - c.x, p.y - c.y));
    if (d > bestD) { bestD = d; best = j; }
  }
  return best;
}

export const PLAYER_COLORS = [0xe9b548, 0xd8583f, 0x3f78c9, 0x5aa469, 0x8e6fc9, 0x3fb3a6, 0xe07fa5, 0xf2f2f2];

// Point d'apparition à pied (T433) : un groupe par voiture partagée, tourné pour que l'obélisque soit dans l'image, sur le côté ; le
// passage droit devant est libre et longe la voiture, à portée de MONTER en deux secondes de course. [x, y, cap] de la première place
// du groupe. Celui de la voiture 0 est la première image du jeu : à 64 m de l'obélisque, la pointe entre dans le cadre.
const DEPARTS: readonly (readonly [number, number, number])[] = [
  [27.8, -58, 1.83], [-17, 47, -1.54], [23, 43, -1.62], [-16.5, -59, 1.57], [48.6, 71, -1.65], [-49.5, -47, 1.42], [30.6, -45.2, 1.83], [21.9, -45, 1.55],
];
// MAX_PLAYERS places distinctes (le serveur ne donne jamais à deux joueurs présents des numéros de même reste) : trois de front à
// 0,9 m, puis, au-delà de 24, les mêmes 1,6 m derrière. Le mobilier n'est pas tiré autour d'elles (DEGAGES, world.ts) : depart.test.ts
// vérifie qu'elles en sont dégagées.
export function spawnPoint(id: number): [number, number, number] {
  const k = id % MAX_PLAYERS, n = DEPARTS.length, [x, y, h] = DEPARTS[k % n], g = [0, 0.9, -0.9][Math.floor(k / n) % 3], r = k >= 3 * n ? 1.6 : 0;
  const c = det.cos(h), s = det.sin(h);
  return [x - c * r - s * g, y - s * r + c * g, h];
}

// Comptage anonyme des joueurs (T970, `POST /stats`) : ce que la page envoie et les bornes que le serveur vérifie. `PROTO` inchangé.
/** À chaque départ : jamais venu, premier passage du jour, déjà passé aujourd'hui ; et le mode. */
export type Venue = 'nouveau' | 'jour' | 'repasse';
export type Mode = 'solo' | 'multi';
export const VENUES: readonly Venue[] = ['nouveau', 'jour', 'repasse'], MODES: readonly Mode[] = ['solo', 'multi'];
/** s : au plus, pour un envoi de durée comme pour toute une visite. */
export const STATS_DUREE_MAX = 4 * 3600;
const PARIS = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
/** Le jour à Paris, `AAAA-MM-JJ`, à l'instant `ms`. */
export function jourParis(ms: number): string {
  const p = Object.fromEntries(PARIS.formatToParts(ms).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
