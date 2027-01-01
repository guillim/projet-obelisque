// Foule d'ambiance (T39) : quelques centaines de personnes sur les trottoirs, la demi-place et autour des monuments, ajoutées à la
// foule du concert (même structure Crowd, mêmes règles : poussées par tous les corps, sorties de la foule le temps d'un geste).
// Aucune décision par personne : des groupes qui discutent, des gens seuls qui regardent un monument, et des marcheurs qui vont
// et viennent sur un segment vérifié à la création (jamais sur la chaussée, à travers un objet fixe ou une autre personne).
// Placement déterministe (même graine : mêmes personnes aux mêmes places de départ sur tous les téléphones), mais la foule reste
// locale à chaque téléphone, comme le concert : chaque téléphone a sa propre horloge et ses propres corps autour des marcheurs,
// si bien que deux joueurs ne voient pas un marcheur au même endroit de son segment au même instant.
// Les marcheurs regardent devant eux (T39, revue du 20 déc.) : ils contournent tôt un corps arrêté sur leur ligne, avancent
// toujours à la vitesse de leur cycle de marche, et s'arrêtent (boucle d'attente) plutôt que de marcher sur place.
import * as det from './maths';
import { LOOP, LOOP_DEMI } from './looping';
import { CAR_SLOTS, CAR_SPAWNS_AVANT, spawnPoint } from './proto';
import { COUNTER, TRUCK } from './camion';
import { SPEC_R, STAGE, type Crowd } from './concert';
import { cerclesFestival } from './festival';
import { CUBE } from './cube';
import { ZONES } from './zones';
import { BALLOON_SPOTS, CHANTIERS, inWorld, LANES, START_LINE, halfX, halfY, staticGap, STATICS, surfaceSansSorties, TRENCH, WORLD, type BoxShape } from './world';

/** Places sans promeneur arrêté : celles des anciennes pièces de la place (retirées, T1431). Gardées telles quelles : les enlever
 *  rebattrait le tirage de toute la foule. */
const PLACES_LIBRES: readonly (readonly [number, number])[] = [[38, 0], [38, 55], [0, 98], [-38, 55], [-38, 0], [-38, -55], [0, -98], [38, -55], [70, 50], [-70, -50], [0, 30], [0, -30], [97, -60], [-97, 60]];

export const AMB_N = 200;
export const A_IDLE = 3, A_TALK = 4, A_WALK = 5;      // boucles de la foule après les trois du concert (client : people.ts)
// AMB_V : allure de référence (seuils) ; chacun a la sienne (amb.v, T304)
export const AMB_V = 1.15, AMB_TURN = 0.9;            // m/s d'un marcheur ; s pour faire demi-tour au bout de son segment
export const AMB_LANE = 3;                            // m : aucune personne d'ambiance à moins de 3 m de l'axe d'une file
export const STRIDE = 2 * Math.PI / 4.4;                     // m par cycle de marche (même cadence que shared/peds.ts)
const IDLE_T = [6.5, 5.2];                            // s : durée jouée des boucles d'attente et de discussion
const CELL = 4;                                       // m : maille de la grille de présence (nearCrowd)
// T292 — où l'on s'arrête sur la place : x, y, puis pour un anneau ses deux rayons et son secteur (début, étendue en rad), pour un rectangle
// (regard 2 ou 3) sa largeur et sa hauteur puis le cap tenu ; part sur AMB_N personnes ; regard 0 : anneau, vers le monument le plus proche,
// 1 : anneau, vers son centre, 2 : rectangle, cap donné, 3 : rectangle, monument le plus proche, 4 : au pied d'un candélabre du cœur de la place.
const LIEUX: readonly (readonly number[])[] = [
  [0.4, -64.3, 9.8, 13.5, 0, 6.2832, 14, 1],          // bassin de la fontaine sud
  [0.3, 63.3, 9.8, 13.5, 0, 6.2832, 12, 1],           // bassin de la fontaine nord
  [0, 0, 7.6, 12, 0, 6.2832, 12, 1],                  // grille de l'obélisque
  [28, -16, 18, 34, 0, 0, 8, 3],                      // milieu de la moitié piétonne
  [6, -28, 8, 16, 0, 0, 5, 3],                        // du départ à l'obélisque
  [52.5, -40, 11, 16, 1.4, 2.2, 7, 1],                // devant le camion à crêpes, hors de sa file
  [71, -69, 17, 22, 0.6, 2.8, 8, 1],                  // derrière le public du concert
  [0, 0, 0, 0, 0, 0, 7, 4],                           // pieds de candélabres
  [40, 133, 58, 6, 1.5708, 0, 4, 2],                  // bordure nord, face aux palais
  [20, 166, 80, 4, -1.5708, 0, 3, 2],                 // trottoir des palais, face à la place
  [20, -169.5, 80, 5.5, -1.5708, 0, 4, 2],            // côté Seine, face à la vue
];
// T292 — le champ de la première image. Tout part d'un point à CAM m derrière la place de départ (la caméra de T292 ; depuis T160 elle n'est plus qu'à 4,7 m, les gens n'ont pas bougé) et est donné
// en (devant, à gauche) depuis lui : ce qu'on voit entre 6 et 20 m avant d'avoir bougé. Le passage droit devant reste libre.
const CAM = 6;
// groupes [devant, à gauche, personnes] ; personnes seules [devant, à gauche] ; marcheurs [de (devant, gauche) à (devant, gauche), abscisse au départ, de front]
// T433 : la place 0 regarde l'obélisque (à gauche) et les palais ; à droite la voiture puis la monoplace, à gauche la moto. Personne ne
// se tient entre le joueur et l'un d'eux ; à gauche, de 10 à 18 m, la place d'une pièce du festival de nuit reste vide (`tard`).
const VUE0 = {
  groupes: [[11.2, -8.2, 3], [14.2, -6.6, 2], [9.4, 8, 3], [8.6, 4.9, 2], [22, -9, 2], [24.6, 8, 2], [24.5, -13.2, 4], [36, 4.5, 4]],
  seuls: [[12.4, 3.1], [17.5, -9], [27, -16]],
  marcheurs: [[2, 5.75, 15, 2.3, 7, 2], [0, -7, 13.3, -4.7, 8, 2], [32, 9, 32, -14, 3, 2]],
};
const VUE = {
  groupes: [[11, -7, 3], [16, 6, 5], [18, -6, 2]],
  seuls: [[13, -15]],
  marcheurs: [[12, -12.5, 26.5, -12.5, 2, 2], [13, 10, 27.5, 10, 1, 2], [14, -3.4, 28, -3.4, 0, 2]],
};
// places 1 et 3, au bord ouest du terre-plein : les gens sont dessus, à gauche de l'une et à droite de l'autre
const VUE1 = { groupes: [[11, 7.5, 3], [15, 9, 4], [19.5, 5.5, 2]], seuls: [[13, 12]], marcheurs: [[6, 5, 21.5, 5, 3, 2], [0, -4.5, 13.5, -4.5, 8, 2]] };
const VUE3 = { groupes: [[11, -7.5, 3], [15, -9, 4], [19.5, -5.5, 2]], seuls: [[13, -12]], marcheurs: [[10, -5.8, 32, -5.8, 2, 2], [17, -12, 38, -12, 1, 2]] };
const VUES = [VUE0, VUE1, VUE, VUE3];                  // places de départ 0 à 3
const DEVANT = [45, 95];                              // m dégagés devant la première voiture : au tirage, puis en écartant qui reste (cinq secondes à fond)
const SEULS = 14;                                     // personnes de plus qui se tiennent seules (personne à moins de 2,5 m)
const TAILLES = [2, 2, 3, 3, 3, 3, 4, 4, 5, 5];           // tailles tirées : inégales, les grands groupes plus rares
const MARCHEURS = 62;                                  // sur AMB_N personnes
// lignes de marche (x0, y0, x1, y1, poids) : entre l'obélisque, les fontaines, le départ, le camion, le concert, les passages piétons et les
// grilles ; chaque marcheur va et vient sur 12 à 45 m de l'une d'elles, à 3 m au plus de son axe
const TRAJETS: readonly (readonly number[])[] = [
  [15, 14, 15, 50, 2], [15, -14, 15, -50, 2], [-15, 14, -15, 50, 1.4], [-15, -14, -15, -50, 1.4],
  [24, -38, 40, -30, 2], [16, -60, 50, -52, 1.6], [16, 10, 98, 10, 1.2], [19, 20, 19, 136, 1], [-11, 36, 40, 36, 1.2],
  [60, -48, 60, 100, 1], [82, -40, 82, 126, 0.7], [25, -158, 100, -158, 0.5], [-100, -150, -30, -150, 0.3], [40, 168.5, 100, 168.5, 0.4], [-75, -140, -75, 130, 0.35],
];

export interface Ambient {
  n0: number;                                         // premier indice d'ambiance dans la foule (les précédents : concert)
  grp: Int16Array;                                    // T315 : groupe qui discute ou équipe qui marche (-1 : seul)
  kind: Uint8Array;                                   // 0 debout, 1 marcheur
  ax: Float32Array; ay: Float32Array; ux: Float32Array; uy: Float32Array; len: Float32Array; lat: Float32Array;   // segment du marcheur, écart latéral
  ct: Float32Array;                                   // personnes debout : décalage de leur boucle (s)
  // marcheurs : abscisse sur le segment (m), sens (±1), écart latéral d'évitement (m), état (0 marche, 1 demi-tour, 2 arrêté
  // devant un obstacle), minuterie de l'état (s), temps passé à être repoussé (s). Figés tant que la personne est sortie de la foule.
  s: Float32Array; dir: Int8Array; dv: Float32Array; st: Uint8Array; tm: Float32Array; stall: Float32Array;
  ko: Uint8Array; kw: number; kh: number;             // grille d'exclusion de 1 m (bit 1 files, 2 décor fixe et mobilier)
  clock: number;
  // T270 — zones (shared/vie-zones.ts) : fin des personnes d'ambiance de la place (au-delà : places de réserve d'une zone), allure
  // propre (m/s, aussi sur la place depuis T304 ; 0 : AMB_V), cap tenu pendant une halte (état 3, `tm` = temps qui reste) et grille d'exclusion de la zone posée.
  fin: number; v: Float32Array; face: Float32Array; zone?: Grille; /** T441 : à deux rues ouvertes, l'autre grille, et celle de chaque rang de réserve (défaut : `zone`). */ zone2?: Grille; grilles?: (Grille | undefined)[];
  /** T316 : distance (m) que le marcheur i garde en passant près du corps en (x, y), témoin d'un coup ; absent ou 0 : l'habituelle. */
  large?: (i: number, x: number, y: number) => number;
}
/** Grille d'exclusion d'une zone : case non nulle = on n'y marche pas. */
export interface Grille { ko: Uint8Array; kw: number; kh: number; x0: number; y0: number; cell: number }
export type AmbCrowd = Crowd & { amb: Ambient; n0: number };
const caseDe = (g: Grille, x: number, y: number): number => { const i = Math.floor((x - g.x0) / g.cell), j = Math.floor((y - g.y0) / g.cell); return i >= 0 && j >= 0 && i < g.kw && j < g.kh ? g.ko[j * g.kw + i] : -1; };
/** (x, y) est-il une case exclue des rues ouvertes ? Deux grilles se recouvrent à une porte : libre dans l'une suffit ; hors des deux, rien ne l'exclut. */
export function exclue(a: Ambient, x: number, y: number): boolean {
  const u = a.zone ? caseDe(a.zone, x, y) : -1, v = a.zone2 ? caseDe(a.zone2, x, y) : -1;
  return u !== 0 && v !== 0 && (u > 0 || v > 0);
}

function rnd(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const SHIRTS = [0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a, 0xe8e2d2, 0x7a8f4a, 0xb0485a, 0x2f6f8f, 0xd9d4c8, 0x394049, 0xe0b44a];

/** T304 : allure propre (m/s) d'une équipe de marcheurs (seuls, à deux ou à trois, au même pas), tirée de son point de départ sans
 *  toucher au tirage des places : flâneurs, promeneurs, pressés ; à plusieurs on ne dépasse pas 1,35 m/s. */
export function allure(x: number, y: number, n: number): number {
  const u = Math.abs(det.sin(x * 91.7 + y * 47.3) * 43758.5453) % 1, v = u < 0.3 ? 0.9 + u / 2 : u < 0.75 ? 1.05 + (u - 0.3) / 2 : 1.275 + (u - 0.75) * 0.9;
  return n > 1 ? Math.min(1.35, v) : v;
}

/** Carte d'exclusion au mètre : bit 1 près d'une file, 2 près d'un objet solide (fixe ou renversable), 4 zone réservée, 8 quelqu'un,
 *  16 le passage droit devant une place de départ (personne ne s'y tient, on peut le traverser). */
function keepOut(props: readonly { x: number; y: number; r: number; l?: number }[], seats: Crowd) {
  const W = Math.ceil(2 * WORLD.halfW), H = Math.ceil(2 * WORLD.halfH), g = new Uint8Array(W * H);
  const disc = (x: number, y: number, r: number, bit: number) => {
    const x0 = Math.max(0, Math.floor(x + WORLD.halfW - r)), x1 = Math.min(W - 1, Math.floor(x + WORLD.halfW + r)), y0 = Math.max(0, Math.floor(y + WORLD.halfH - r)), y1 = Math.min(H - 1, Math.floor(y + WORLD.halfH + r));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const dx = Math.max(i - (x + WORLD.halfW), 0, x + WORLD.halfW - i - 1), dy = Math.max(j - (y + WORLD.halfH), 0, y + WORLD.halfH - j - 1); if (dx * dx + dy * dy <= r * r) g[j * W + i] |= bit; }
  };
  const rect = (x0: number, x1: number, y0: number, y1: number, bit: number) => {
    for (let j = Math.max(0, Math.floor(y0 + WORLD.halfH)); j <= Math.min(H - 1, Math.floor(y1 + WORLD.halfH)); j++) for (let i = Math.max(0, Math.floor(x0 + WORLD.halfW)); i <= Math.min(W - 1, Math.floor(x1 + WORLD.halfW)); i++) g[j * W + i] |= bit;
  };
  // boîte tournée : les cases (1 m) dont le centre est à moins de 0,75 m, plus une demi-diagonale
  const turned = (b: BoxShape) => {
    const ex = halfX(b) + 1.5, ey = halfY(b) + 1.5;
    for (let j = Math.max(0, Math.floor(b.y - ey + WORLD.halfH)); j <= Math.min(H - 1, Math.floor(b.y + ey + WORLD.halfH)); j++) for (let i = Math.max(0, Math.floor(b.x - ex + WORLD.halfW)); i <= Math.min(W - 1, Math.floor(b.x + ex + WORLD.halfW)); i++)
      if (staticGap(b, i + 0.5 - WORLD.halfW, j + 0.5 - WORLD.halfH) <= 1.45) g[j * W + i] |= 2;
  };
  for (const l of LANES) for (let i = 0; i < l.n; i++) disc(l.x[i], l.y[i], AMB_LANE + 0.6, 1);
  for (const s of STATICS) { if (s.kind === 'circle') disc(s.x, s.y, s.r + 0.75, 2); else if (s.ca !== undefined) turned(s); else rect(s.x - s.hw - 0.75, s.x + s.hw + 0.75, s.y - s.hh - 0.75, s.y + s.hh + 0.75, 2); }
  for (const q of props) disc(q.x, q.y, Math.max(q.r, q.l ?? 0) + 0.7, 2);
  // pièces du festival (B232) : réservées de jour comme de nuit, les places ne changent pas à l'arrivée de la nuit. Sur celles
  // posées après coup (`tard`, T64c), personne ne s'arrête (T433), et `horsPieces` écourte les trajets des marcheurs
  for (const q of cerclesFestival()) disc(q.x, q.y, q.r + 0.75, q.tard ? 16 : 2);
  for (const c of CAR_SLOTS) disc(c[0], c[1], 4.5, 4);
  for (const c of CAR_SPAWNS_AVANT) disc(c[0], c[1], 2.7, 4);   // T433 : là où un serveur pas encore redéployé les gare
  for (let id = 0; id < 18; id++) { const c = spawnPoint(id); disc(c[0], c[1], 2.5, 4); }
  for (const c of PLACES_LIBRES) disc(c[0], c[1], 1.6, 4);
  for (let id = 0; id < VUES.length; id++) { const c = spawnPoint(id), cx = det.cos(c[2]), cy = det.sin(c[2]); for (let d = 0; d <= 15; d += 1) disc(c[0] + cx * d, c[1] + cy * d, 1.5, 16); }
  for (let d = 0; d <= DEVANT[0]; d += 1) disc(CAR_SLOTS[0][0], CAR_SLOTS[0][1] + d, 1.8, 16);   // T433 : personne d'arrêté devant la première voiture qu'on conduit
  for (const c of BALLOON_SPOTS) disc(c[0], c[1], 2.6, 4);
  rect(seats.box[0] - 9, seats.box[1] + 9, STAGE.y - STAGE.hh - 4, seats.box[3] + 9, 4);   // concert : scène, foule et ses abords
  rect(TRUCK.x0 - 9, TRUCK.x1 + 3, Math.min(TRUCK.y0, COUNTER.y) - 4, TRUCK.y1 + 4, 4);   // camion à crêpes et sa file
  for (const [x0, x1, y0, y1] of CHANTIERS) rect(x0 - 1, x1 + 1, y0 - 1, y1 + 1, 4);
  if (TRENCH) rect(TRENCH.x0 - 1.5, TRENCH.x1 + 1.5, TRENCH.y0 - 1.5, TRENCH.y1 + 1.5, 4);
  rect(LOOP.x - 4.8, LOOP.x + 4.8, LOOP.y - LOOP_DEMI - 4, LOOP.y + LOOP_DEMI + 4, 4);   // looping et ses deux approches
  rect(START_LINE.x0 - 1, START_LINE.x1 + 1, START_LINE.y - 6, START_LINE.y + 6, 4);   // T292 : la ligne de départ et le passage des voitures de part et d'autre
  for (const z of ZONES) disc(z.x, z.y, 6, 4);
  rect(CUBE.x - CUBE.n * CUBE.c / 2 - 2, CUBE.x + CUBE.n * CUBE.c / 2 + 2, CUBE.y - CUBE.n * CUBE.c / 2 - 2, CUBE.y + CUBE.n * CUBE.c / 2 + 2, 4);   // T292 : le cube de la nuit, réservé de jour comme les pièces du festival   // T292 : personne dans la grille d'une zone
  return { g, W, H, disc };
}

/** T501 : les chaussées des sorties est, où aucun trajet ne passe ; comme les pièces posées après coup, elles écourtent sans changer le tirage. */
const EST = [[100, 163, 7.5], [100.5, -150, 7], [101, -161, 7.5]].map(([x, y, r]) => ({ x, y, r }));
/** Ajoute la foule d'ambiance à la foule du concert c (les spectateurs gardent leurs indices). props : mobilier renversable (makeProps). */
/** Plus long tronçon [a, b] (m, pas de 0,25) du segment d'un marcheur (départ x, y ; direction ux, uy ; longueur L ; écart latéral
 *  e) qui reste à un corps (0,75 m) des cercles `tard`. Sans cercle sur le trajet : [0, L]. */
export function horsPieces(tard: readonly { x: number; y: number; r: number }[], x: number, y: number, ux: number, uy: number, L: number, e: number): [number, number] {
  let a = 0, b = 0, d = 0;
  for (let s = 0; s <= L + 0.25; s += 0.25) {
    if (s <= L && tard.every(q => (x + ux * s - q.x) ** 2 + (y + uy * s - q.y) ** 2 >= (q.r + 0.75 + e) ** 2)) continue;   // carrés : aucun appel de `det`
    if (s - 0.25 - d > b - a) { a = d; b = s - 0.25; }
    d = s + 0.25;
  }
  return [a, b];
}

export function addAmbient(c: Crowd, props: readonly { x: number; y: number; r: number; l?: number }[], count = AMB_N, seed = 6070): AmbCrowd {
  const r = rnd(seed), K = keepOut(props, c), { g, W } = K, tard = cerclesFestival().filter(q => q.tard),
    coupe = [...tard, ...EST];
  // nature du sol retenue par maille de 0,5 m (1 hors chaussée, 2 chaussée) : les segments des marcheurs la relisent souvent
  const SW = Math.ceil(4 * WORLD.halfW) + 1, SH = Math.ceil(4 * WORLD.halfH) + 1, soil = new Uint8Array(SW * SH);   // T501 : sans les sorties est, pour que personne d'ailleurs ne change de place
  const vert = (i: number, j: number) => { const k = j * SW + i; if (!soil[k]) soil[k] = surfaceSansSorties(i / 2 - WORLD.halfW, j / 2 - WORLD.halfH) === 'road' ? 2 : 1; return soil[k] === 1; };
  // hors chaussée aux quatre coins de la maille (les sommets sont partagés entre mailles voisines : une lecture du sol par maille en moyenne)
  const dry = (x: number, y: number) => { const i = Math.floor((x + WORLD.halfW) * 2), j = Math.floor((y + WORLD.halfH) * 2); return i >= 0 && j >= 0 && i < SW - 1 && j < SH - 1 && vert(i, j) && vert(i + 1, j) && vert(i, j + 1) && vert(i + 1, j + 1); };
  const ok = (x: number, y: number, mask = 31) => inWorld(x, y, 1.6) && !(g[Math.floor(y + WORLD.halfH) * W + Math.floor(x + WORLD.halfW)] & mask) && dry(x, y)
    && dry(x + 0.75, y) && dry(x - 0.75, y) && dry(x, y + 0.75) && dry(x, y - 0.75);
  const sights = STATICS.filter(s => s.tag === 'obelisk' || s.tag === 'fountain' || s.tag === 'pavilion');
  interface P { x: number; y: number; h: number; loop: number; kind: number; ax: number; ay: number; ux: number; uy: number; len: number; lat: number; u?: number; v?: number }
  const groups: P[][] = [];
  const stand = (x: number, y: number, h: number, loop: number): P => ({ x, y, h, loop, kind: 0, ax: x, ay: y, ux: 0, uy: 0, len: 0, lat: 0 });
  let total = 0, avant = 0;
  // T292 — la place habitée. Les gens debout se tiennent là où l'on s'arrête (LIEUX), en groupes de 2 à 5 de tailles inégales, quelques-uns
  // seuls ; les marcheurs vont seuls, à deux ou à trois sur des lignes qui mènent quelque part (TRAJETS). Même nombre de personnes.
  const vers = (x: number, y: number) => { let bd = 900, v: typeof sights[number] | undefined; for (const s of sights) { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < bd) { bd = d; v = s; } } return v ? det.atan2(v.y - y, v.x - x) : r() * 2 * Math.PI; };   // carrés : un seul appel de `det`
  /** Taille du prochain groupe : jamais deux fois de suite la même tant que la place restante le permet. */
  const taille = (max: number) => { let k = 2; for (let e = 0; e < 6; e++) { k = TAILLES[Math.floor(r() * TAILLES.length)]; if (k !== avant && k <= max) break; } return Math.min(k, max); };
  /** k personnes épaule contre épaule en léger arc autour de (x, y), tournées vers le cap `vue`, les bouts un peu rentrés. */
  const rang = (x: number, y: number, k: number, vue: number, parle: number): P[] => {
    const cx = det.cos(vue), cy = det.sin(vue), d = 0.64 + 0.16 * r(), creux = 0.1 + 0.16 * r(), g: P[] = [];
    for (let m = 0; m < k; m++) { const o = (m - (k - 1) / 2) * d, f = creux * o * o + (r() - 0.5) * 0.08; g.push(stand(x - cy * o + cx * f, y + cx * o + cy * f, vue - 0.24 * o + (r() - 0.5) * 0.2 - (m === parle ? Math.sign(o || 1) * 0.5 : 0), m === parle ? A_TALK : A_IDLE)); }
    return g;
  };
  /** Un groupe de k autour de (x, y). Forme 0 : cercle de discussion, un parle et les autres sont tournés vers lui ; 1 : rang face à `vue` ;
   *  2 : photo, k − 1 posent dos à `vue` et le dernier les cadre à 2,6–3,4 m. Refusé (liste vide) si deux voisins sortent de 0,6–1,1 m. */
  const groupe = (x: number, y: number, k: number, forme: number, vue: number): P[] => {
    let g: P[] = [], n = k;
    if (k === 1) return [stand(x, y, vue + (r() - 0.5) * 0.5, A_IDLE)];
    if (forme === 1) g = rang(x, y, k, vue, r() < 0.6 ? Math.floor(r() * k) : -1);
    else if (forme === 2) { n = k - 1; const e = 2.6 + 0.8 * r(); g = rang(x, y, n, vue + Math.PI, -1); g.push(stand(x - det.cos(vue) * e, y - det.sin(vue) * e, vue + (r() - 0.5) * 0.16, A_IDLE)); }
    else {
      const d = 0.78 + 0.18 * r(), R = d / (2 * det.sin(Math.PI / k)), a0 = r() * 2 * Math.PI, parle = Math.floor(r() * k), autre = k > 3 && r() < 0.35 ? (parle + 2) % k : -1;
      for (let m = 0; m < k; m++) { const a = a0 + (m + (r() - 0.5) * 0.16) * 2 * Math.PI / k, q = R * (0.95 + 0.1 * r()); g.push(stand(x + det.cos(a) * q, y + det.sin(a) * q, 0, m === parle || m === autre ? A_TALK : A_IDLE)); }
      // celui qui parle regarde le milieu des autres, les autres le regardent (à quatre ou cinq, parfois deux se parlent en aparté)
      for (let m = 0; m < k; m++) { const t = g[m === parle ? (autre >= 0 ? autre : (m + 1 + Math.floor(r() * (k - 1))) % k) : m === autre || autre < 0 || (m + parle) % 2 ? parle : autre]; g[m].h = det.atan2(t.y - g[m].y, t.x - g[m].x) + (r() - 0.5) * 0.3; }
    }
    for (let m = 0; m < n; m++) { let v = 9; for (let j = 0; j < n; j++) if (j !== m) v = Math.min(v, (g[j].x - g[m].x) ** 2 + (g[j].y - g[m].y) ** 2); if (v < 0.36 || v > 1.21) return []; }
    return g;
  };
  const pose = (g: P[]) => { if (!g.length || !g.every(q => ok(q.x, q.y))) return false; for (const q of g) K.disc(q.x, q.y, 1.3, 8);
    if (g.length > 1 && (g[0].x - g[g.length - 1].x) ** 2 + (g[0].y - g[g.length - 1].y) ** 2 > 4) K.disc((g[0].x + g[g.length - 1].x) / 2, (g[0].y + g[g.length - 1].y) / 2, 0.95, 8);   // entre le photographe et ceux qui posent
    groups.push(g); total += g.length; avant = g.length; return true; };
  // personne seule : à plus de 2,6 m de quiconque est debout, et la place reste à elle (téléphones et selfies, T241)
  const seul = (x: number, y: number, vue: number, e = 2.6) => ok(x, y) && groups.every(g => g.every(q => q.kind || (q.x - x) ** 2 + (q.y - y) ** 2 > e * e)) && pose([stand(x, y, vue + (r() - 0.5) * 0.5, A_IDLE)]) && (K.disc(x, y, e, 8), true);
  /** Une équipe de marcheurs depuis (x, y) vers (ux, uy) : de front aux écarts `lats`, sur `max` m libres au plus (12 au moins) ; s0 : abscisse au départ. */
  const equipe = (x: number, y: number, ux: number, uy: number, max: number, lats: readonly number[], s0?: number) => {
    const bord = lats[lats.length - 1];
    if (!ok(x, y, 15)) return 0;
    let best = 0, free = true; while (best < max && ok(x + ux * (best + 1), y + uy * (best + 1), 15) && ok(x + ux * (best + 0.5), y + uy * (best + 0.5), 15)) best++;
    if (best < 12) return 0;
    if (bord) for (let s = 0; s <= best && free; s += 0.5) for (const l of [-bord, bord]) if (!ok(x + ux * s - uy * (l + Math.sign(l) * 0.2), y + uy * s + ux * (l + Math.sign(l) * 0.2), 15)) { free = false; break; }
    if (!free) return 0;
    // (T64c) le trajet s'arrête avant une pièce du festival posée après le tirage ; sans elle, a = 0 et b = best au bit près
    const [ta, tb] = horsPieces(coupe, x, y, ux, uy, best, bord), ox = x + ux * ta, oy = y + uy * ta, grp: P[] = [];
    if (tb - ta < 12) return 0;
    for (const l of lats) grp.push({ x: ox - uy * l, y: oy + ux * l, h: det.atan2(uy, ux), loop: A_WALK, kind: 1, ax: ox, ay: oy, ux, uy, len: tb - ta, lat: l, u: s0 === undefined ? undefined : Math.min(0.49, s0 / (2 * (tb - ta))), v: allure(ox, oy, lats.length) });
    for (let s = 0; s <= best; s += 0.5) K.disc(x + ux * s, y + uy * s, 1.15 + bord, 8);
    groups.push(grp); total += grp.length; return grp.length;
  };
  const FRONT = [[0], [-0.33, 0.33], [-0.64, 0, 0.64]], marcheurs = Math.min(count - total, Math.round(MARCHEURS * count / AMB_N));
  let faits = 0;
  // 1. La première image : depuis les places de départ, des équipes qui marchent, des groupes et quelques personnes seules entre 6 et 20 m
  if (count === AMB_N) VUES.forEach((V, id) => {
    const [px, py, cap] = spawnPoint(id), cx = det.cos(cap), cy = det.sin(cap);
    const X = (f: number, g: number) => px + cx * (f - CAM) - cy * g, Y = (f: number, g: number) => py + cy * (f - CAM) + cx * g;
    const pres = (f: number, g: number, e: number): [number, number] => [X(f, g) + (r() - 0.5) * e, Y(f, g) + (r() - 0.5) * e];
    for (const [f0, g0, f1, g1, s0, k] of V.marcheurs) for (let tries = 0; tries < 60; tries++) {
      const [x, y] = pres(f0, g0, tries / 15), [x1, y1] = pres(f1, g1, tries / 15), D = det.hypot(x1 - x, y1 - y), n = equipe(x, y, (x1 - x) / D, (y1 - y) / D, D, FRONT[k - 1], s0);
      if (n) { faits += n; break; }
    }
    for (const [f, g, k] of V.groupes) for (let tries = 0; tries < 80; tries++) {
      const [x, y] = pres(f, g, tries / 16), v = r();
      if (ok(x, y) && pose(groupe(x, y, k, k > 2 && v < 0.2 ? 2 : 0, vers(x, y)))) break;
    }
    for (const [f, g] of V.seuls) for (let tries = 0; tries < 80; tries++) { const [x, y] = pres(f, g, tries / 16); if (ok(x, y) && seul(x, y, vers(x, y))) break; }
  });
  // 2. Des gens seuls au cœur de la place, les trois premiers à l'écart de tout le monde (6 m)
  for (let tries = 0, n = 0; tries < 4000 && n < Math.min(count - total, Math.round(SEULS * count / AMB_N)); tries++) {
    const x = -20 + r() * 115, y = (r() * 2 - 1) * 140;
    if (ok(x, y) && seul(x, y, vers(x, y), n < 3 ? 6 : 2.6)) n++;
  }
  // 3. Les lieux d'arrêt, chacun pour sa part des `count` personnes
  const pieds = STATICS.filter(s => s.tag === 'edgelamp' && s.x > -20 && s.x < 98 && Math.abs(s.y) < 135);
  for (const [lx, ly, r0, r1, a0, da, part, regard] of LIEUX) {
    let reste = Math.min(count - total, Math.round(part * count / AMB_N));
    for (let tries = 0; tries < 600 && reste > 0; tries++) {
      let x: number, y: number, vue: number;
      if (regard === 4) { const s = pieds[Math.floor(r() * pieds.length)], a = r() * 2 * Math.PI, e = 1.7 + 0.7 * r(); x = s.x + det.cos(a) * e; y = s.y + det.sin(a) * e; vue = a + Math.PI; }
      else if (regard >= 2) { x = lx + r() * r0; y = ly + r() * r1; vue = regard === 2 ? a0 : vers(x, y); }
      else { const a = a0 + r() * da, e = r0 + r() * (r1 - r0); x = lx + det.cos(a) * e; y = ly + det.sin(a) * e; vue = regard === 1 ? a + Math.PI : vers(x, y); }
      if (!ok(x, y)) continue;
      const u = r(), k = u < 0.1 ? 1 : taille(reste), v = r(), forme = regard === 4 || regard === 0 ? (v < 0.8 ? 0 : 1) : regard === 3 ? (v < 0.6 ? 0 : 1) : v < 0.4 ? 1 : v < 0.55 && k > 2 ? 2 : 0;
      const g = groupe(x, y, k, forme, vue + (r() - 0.5) * 0.3); if (pose(g)) reste -= g.length;
    }
  }
  // 4. Les autres marcheurs : seuls, à deux ou à trois de front au même pas, le long d'un trajet (12 à 45 m libres devant l'ancrage)
  const longs = TRAJETS.map(t => det.hypot(t[2] - t[0], t[3] - t[1]) * t[4]), somme = longs.reduce((a, b) => a + b, 0);
  for (let tries = 0; tries < 12000 && faits < marcheurs; tries++) {
    let q = r() * somme, t = 0; while (t < TRAJETS.length - 1 && q > longs[t]) q -= longs[t++];
    const [x0, y0, x1, y1] = TRAJETS[t], sens = r() < 0.5 ? 1 : -1, D = det.hypot(x1 - x0, y1 - y0), biais = det.atan2(y1 - y0, x1 - x0) + (r() - 0.5) * 0.3, ux = sens * det.cos(biais), uy = sens * det.sin(biais), s = r() * D, e = (r() * 2 - 1) * 3;   // ±0,15 rad : pas de lignes parallèles
    const x = (sens > 0 ? x0 : x1) + ux * s - uy * e, y = (sens > 0 ? y0 : y1) + uy * s + ux * e, u = r();
    faits += equipe(x, y, ux, uy, Math.min(45, D - s + 18), FRONT[u < 0.42 || marcheurs - faits < 2 ? 0 : u < 0.55 || marcheurs - faits < 3 ? 1 : 2]);
  }
  // 5. Le reste : des groupes et des gens seuls ailleurs, plus de la moitié au cœur de la place
  for (let tries = 0; tries < 20000 && total < count; tries++) {
    const coeur = r() < 0.55, x = coeur ? -20 + r() * 115 : (r() * 2 - 1) * WORLD.halfW, y = coeur ? (r() * 2 - 1) * 132 : (r() * 2 - 1) * WORLD.halfH;
    if (!ok(x, y)) continue;
    const u = r(); pose(groupe(x, y, u < 0.3 ? 1 : taille(count - total), 0, vers(x, y) + (r() - 0.5) * 0.5));
  }
  // T433 : plus loin devant la première voiture, qui s'y est arrêté est décalé de côté, son groupe entier ; le tirage des autres ne change pas
  const [vx, vy] = CAR_SLOTS[0], gene = (x: number, y: number) => Math.abs(x - vx) < 1.8 && y > vy && y < vy + DEVANT[1];
  if (count === AMB_N) for (const g of groups) if (g.some(q => !q.kind && gene(q.x, q.y))) for (let e = 2; e <= 12; e += 0.25) {
    const s = [e, -e].find(d => g.every(q => ok(q.x + d, q.y) && !gene(q.x + d, q.y))); if (s === undefined) continue;
    for (const q of g) { q.x += s; q.ax += s; K.disc(q.x, q.y, 1.3, 8); } break;
  }
  // Ordre au hasard : la foule réduite par le garde-fou (les premiers seulement) reste répartie sur toute la place
  for (let i = groups.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = groups[i]; groups[i] = groups[j]; groups[j] = t; }
  const list = groups.flat().slice(0, count), n0 = c.n, n = n0 + list.length;
  const f32 = (a: Float32Array) => { const o = new Float32Array(n); o.set(a); return o; }, u8 = (a: Uint8Array) => { const o = new Uint8Array(n); o.set(a); return o; };
  const shirt = new Uint32Array(n); shirt.set(c.shirt);
  const amb: Ambient = { n0, grp: new Int16Array(n).fill(-1), kind: new Uint8Array(n), ax: new Float32Array(n), ay: new Float32Array(n), ux: new Float32Array(n), uy: new Float32Array(n), len: new Float32Array(n), lat: new Float32Array(n), ct: new Float32Array(n), s: new Float32Array(n), dir: new Int8Array(n).fill(1), dv: new Float32Array(n), st: new Uint8Array(n), tm: new Float32Array(n), stall: new Float32Array(n), ko: g, kw: W, kh: K.H, clock: 0, fin: n, v: new Float32Array(n), face: new Float32Array(n) };
  const gw = Math.ceil(2 * WORLD.halfW / CELL), gh = Math.ceil(2 * WORLD.halfH / CELL), grid = new Uint8Array(gw * gh);
  const mark = (x: number, y: number) => { grid[Math.min(gh - 1, Math.max(0, Math.floor((y + WORLD.halfH) / CELL))) * gw + Math.min(gw - 1, Math.max(0, Math.floor((x + WORLD.halfW) / CELL)))] = 1; };
  const out: AmbCrowd = { ...c, n, hx: f32(c.hx), hy: f32(c.hy), h: f32(c.h), ox: f32(c.ox), oy: f32(c.oy), act: u8(c.act), out: u8(c.out), pf: u8(c.pf), shirt, loop: u8(c.loop), ph: f32(c.ph), amb, n0, grid: { d: grid, w: gw, h: gh, cell: CELL, x0: -WORLD.halfW, y0: -WORLD.halfH } };
  const num = groups.flatMap((g, k) => g.map(() => g.length > 1 ? k : -1)).slice(0, count);
  // un groupe coupé à son premier membre : il est seul
  if (num[num.length - 1] !== num[num.length - 2]) num[num.length - 1] = -1;
  num.forEach((g, k) => { amb.grp[n0 + k] = g; });
  list.forEach((q, k) => {
    const i = n0 + k; out.hx[i] = q.x; out.hy[i] = q.y; out.h[i] = q.h; out.loop[i] = q.loop; out.ph[i] = r();
    out.pf[i] = Math.floor(r() * 4); out.shirt[i] = SHIRTS[Math.floor(r() * SHIRTS.length)];
    amb.kind[i] = q.kind; amb.ax[i] = q.ax; amb.ay[i] = q.ay; amb.ux[i] = q.ux; amb.uy[i] = q.uy; amb.len[i] = q.len; amb.lat[i] = q.lat; amb.v[i] = q.v ?? 0;
    // les deux d'un couple partagent leur horloge (même ancrage) ; les autres partent d'un point quelconque de leur aller-retour
    const u = q.u ?? Math.abs(det.sin(q.ax * 12.9898 + q.ay * 78.233) * 43758.5453) % 1;
    amb.ct[i] = r() * 60; if (q.kind) { amb.s[i] = (u < 0.5 ? 2 * u : 2 - 2 * u) * q.len; amb.dir[i] = u < 0.5 ? 1 : -1; }
    if (q.kind) for (let s = 0; s <= q.len; s += 2) mark(q.ax + q.ux * s, q.ay + q.uy * s); else mark(q.x, q.y);
  });
  stepAmbient(out, 0);
  return out;
}

const LOOK = 3.2;        // m : distance à laquelle un marcheur voit un corps sur sa ligne (2,8 s de marche)
const V_LAT = 0.6;       // m/s : vitesse latérale d'un contournement
export const DV_MAX = 1.8;      // m : écart latéral maximal autour de sa ligne
const WAIT_MAX = 5;      // s : arrêté devant un obstacle sans issue, il fait demi-tour au bout de ce temps
const NONE: readonly { x: number; y: number; r: number }[] = [];
const bA = new Float32Array(16), bL = new Float32Array(16), bR = new Float32Array(16);
/** Un pas de la foule d'ambiance : les boucles avancent ; les marcheurs avancent sur leur segment (demi-tour aux deux bouts) en
 *  contournant les corps de bodies (cercles : joueurs, promeneurs, voitures) vus à moins de LOOK m devant eux. Un marcheur poussé
 *  repart d'où on l'a mis (son décalage passe dans son abscisse et son écart) ; sans passage libre, il s'arrête puis fait demi-tour. */
/** `place` faux : la place n'est pas simulée (vue de nulle part), seuls les passants de la zone avancent. */
export function stepAmbient(c: AmbCrowd, dt: number, bodies: readonly { x: number; y: number; r: number }[] = NONE, place = true, seul = -1): void {
  const a = c.amb; let z = a.zone; a.clock += dt;
  const surPlace = (x: number, y: number) => { const i = Math.floor(x + WORLD.halfW), j = Math.floor(y + WORLD.halfH); return i >= 0 && j >= 0 && i < a.kw && j < a.kh && !(a.ko[j * a.kw + i] & 3); };
  const enZone = (x: number, y: number) => { const i = Math.floor((x - z!.x0) / z!.cell), j = Math.floor((y - z!.y0) / z!.cell); return i >= 0 && j >= 0 && i < z!.kw && j < z!.kh && !z!.ko[j * z!.kw + i]; };
  for (let i = seul >= 0 ? seul : place ? a.n0 : a.fin, n = seul >= 0 ? seul + 1 : z ? c.n : a.fin; i < n; i++) {
    if (i >= a.fin) z = a.grilles?.[i] ?? a.zone;
    const libre = i < a.fin ? surPlace : enZone, V = a.v[i] || AMB_V;
    if (!a.kind[i]) { const T = IDLE_T[c.loop[i] === A_TALK ? 1 : 0], u = (a.clock + a.ct[i]) / T; c.ph[i] = u - Math.floor(u); continue; }
    const ux = a.ux[i], uy = a.uy[i], len = a.len[i], lat = a.lat[i];
    if (!c.out[i] && dt > 0) {
      const d = a.dir[i];
      // 1. Poussé hors de sa ligne : il repart d'où on l'a mis, le reste du décalage revient comme pour tout le monde (stepCrowd)
      if (c.ox[i] !== 0 || c.oy[i] !== 0) {
        const al = c.ox[i] * ux + c.oy[i] * uy, la = -c.ox[i] * uy + c.oy[i] * ux;
        const s1 = Math.min(len, Math.max(0, a.s[i] + al)), v1 = Math.min(DV_MAX + 0.7, Math.max(-DV_MAX - 0.7, a.dv[i] + la)), ds = s1 - a.s[i], dl = v1 - a.dv[i];
        a.s[i] = s1; a.dv[i] = v1; c.ox[i] -= ds * ux - dl * uy; c.oy[i] -= ds * uy + dl * ux;
        // repoussé vers l'arrière plus vite qu'il n'avance : il marcherait sur place
        if (a.st[i] === 0 && ds * d < -0.3 * V * dt) a.stall[i] += dt; else a.stall[i] = Math.max(0, a.stall[i] - dt);
      } else a.stall[i] = Math.max(0, a.stall[i] - dt);
      if (a.st[i] === 1) { a.tm[i] += dt; if (a.tm[i] >= AMB_TURN) { a.dir[i] = -d as 1 | -1; a.st[i] = 0; a.tm[i] = 0; } }
      else if (a.st[i] === 3) {   // halte : il se tourne vers ce qu'il regarde, puis repart
        a.tm[i] -= dt;
        let e = a.face[i] - c.h[i]; e -= 2 * Math.PI * Math.round(e / (2 * Math.PI)); c.h[i] += Math.max(-3 * dt, Math.min(3 * dt, e));
        if (a.tm[i] <= 0) { a.st[i] = 0; a.tm[i] = 0; }
      } else {
        // 2. Corps devant lui : abscisse devant (ah), écart latéral sur sa ligne (L), encombrement (R)
        const px = a.ax[i] + ux * a.s[i] - uy * (lat + a.dv[i]), py = a.ay[i] + uy * a.s[i] + ux * (lat + a.dv[i]), dv = a.dv[i];
        let m = 0, near = 1e9, gene = false;
        for (let k = 0; k < bodies.length && m < 16; k++) {
          const b = bodies[k], rx = b.x - px, ry = b.y - py; if (Math.abs(rx) > LOOK + 4 || Math.abs(ry) > LOOK + 4) continue;
          const R = Math.max(b.r + SPEC_R + 0.3, a.large?.(i, b.x, b.y) ?? 0), ah = (rx * ux + ry * uy) * d, sd = -rx * uy + ry * ux;
          if (ah < -R - 0.6 || ah > LOOK + b.r || Math.abs(sd + dv) > DV_MAX + R) continue;
          const dessus = Math.abs(sd) < R;
          // juste derrière lui, sur sa ligne (un promeneur plus rapide qui le rattrape) : il s'écarte sans s'arrêter, sinon il serait
          // poussé plus vite que son cycle ; contre lui : rien à décider, les corps s'écartent (stepCrowd)
          if (ah < 0.2 && dessus && ah > -0.1) continue;
          if (ah < -R && !dessus) continue;
          bA[m] = ah; bL[m] = sd + dv; bR[m] = R; m++;
          if (ah >= 0.2 && dessus) { gene = true; near = Math.min(near, ah - R); }
        }
        const pris = (v: number) => { for (let k = 0; k < m; k++) if (Math.abs(v - bL[k]) < bR[k]) return true; return false; };
        const ouvert = (v: number) => { if (v === 0) return true; if (Math.abs(v) > DV_MAX) return false;
          const s1 = Math.min(len, Math.max(0, a.s[i] + d * 1.5));
          return libre(a.ax[i] + ux * a.s[i] - uy * (lat + v), a.ay[i] + uy * a.s[i] + ux * (lat + v)) && libre(a.ax[i] + ux * s1 - uy * (lat + v), a.ay[i] + uy * s1 + ux * (lat + v)); };
        let cible = dv, trouve = false, cout = 1e9;
        // un passage de l'autre côté d'un corps tout proche obligerait à lui passer au travers : écarté
        // (un corps pile dans son dos n'est d'aucun côté : sans cela le seul côté libre pouvait être écarté, et il était poussé, B109)
        const travers = (v: number) => { for (let k = 0; k < m; k++) if ((bL[k] - dv) * (bL[k] - v) < 0 && bA[k] < bR[k] + 0.8 && !(bA[k] < 0 && Math.abs(bL[k] - dv) < 0.05)) return true; return false; };
        const essai = (v: number) => { if (pris(v) || !ouvert(v) || travers(v)) return; const q = Math.abs(v - dv) + 0.3 * Math.abs(v); if (q < cout) { cout = q; cible = v; trouve = true; } };
        essai(0); for (let k = 0; k < m; k++) { essai(bL[k] - bR[k] - 0.05); essai(bL[k] + bR[k] + 0.05); }
        // sans passage : un corps juste devant, ou son écart du moment qui mène dans une file ou un objet
        const impasse = !trouve && ((gene && near < 0.6) || !ouvert(dv));
        if (a.st[i] === 2) {
          a.tm[i] += dt;
          if (a.tm[i] > WAIT_MAX) { a.st[i] = 1; a.tm[i] = 0; }                            // toujours sans issue : demi-tour
          else if (a.tm[i] > 1 && !impasse) { a.st[i] = 0; a.tm[i] = 0; }                  // la voie s'est libérée
        } else if (impasse || a.stall[i] > 0.4) { a.st[i] = 2; a.tm[i] = 0; a.stall[i] = 0; }
        if (a.st[i] === 0) {
          // 3. Il avance : l'écart latéral va vers sa cible, la vitesse totale reste celle du cycle de marche
          let vl = Math.sign(cible - dv) * V_LAT;
          if (V_LAT * dt > Math.abs(cible - dv)) vl = (cible - dv) / dt;
          const vf = gene && near < 0 ? 0 : Math.sqrt(Math.max(0, V * V - vl * vl));   // contre l'obstacle : il finit son pas de côté d'abord
          let s1 = a.s[i] + d * vf * dt;
          if (s1 >= len || s1 <= 0) { s1 = Math.min(len, Math.max(0, s1)); a.st[i] = 1; a.tm[i] = 0; }
          const dist = det.hypot(s1 - a.s[i], vl * dt);
          a.s[i] = s1; a.dv[i] = dv + vl * dt;
          const v = c.ph[i] + dist / STRIDE; c.ph[i] = v - Math.floor(v);
          if (a.st[i] === 0 && dist > 1e-5) {
            // cap : celui du déplacement réel, lissé (3 rad/s)
            const want = det.atan2(uy * d * vf + ux * vl, ux * d * vf - uy * vl); let e = want - c.h[i]; e -= 2 * Math.PI * Math.round(e / (2 * Math.PI));
            c.h[i] += Math.max(-3 * dt, Math.min(3 * dt, e));
          }
        }
      }
    }
    const h0 = det.atan2(uy * a.dir[i], ux * a.dir[i]);
    if (a.st[i] === 1) c.h[i] = h0 + Math.PI * a.tm[i] / AMB_TURN; else if (dt <= 0) c.h[i] = h0;
    c.hx[i] = a.ax[i] + ux * a.s[i] - uy * (lat + a.dv[i]); c.hy[i] = a.ay[i] + uy * a.s[i] + ux * (lat + a.dv[i]);
    c.loop[i] = a.st[i] === 0 ? A_WALK : A_IDLE;
    if (a.st[i] !== 0) { const v = a.clock / IDLE_T[0]; c.ph[i] = v - Math.floor(v); }
  }
}
/** Ceux qui se trouveraient un jour là où `gene` est vrai : spectateurs et gens debout par leur place (0,7 m de jeu, le temps d'être poussés),
 *  marcheurs par tout leur trajet, sur la largeur entière de leurs écarts (contournement et poussée, voir stepAmbient). */
export function surTrajet(c: AmbCrowd, gene: (x: number, y: number) => boolean): number[] {
  const a = c.amb, l: number[] = [];
  for (let i = 0; i < c.n; i++) {
    let oui = false;
    if (!a.kind[i]) { const x = c.hx[i], y = c.hy[i]; oui = gene(x, y) || gene(x + 0.7, y) || gene(x - 0.7, y) || gene(x, y + 0.7) || gene(x, y - 0.7); }
    else for (let s = 0; s <= a.len[i] + 0.5 && !oui; s += 0.5) for (let k = -2; k <= 2 && !oui; k++) { const v = a.lat[i] + k * (DV_MAX + 0.7) / 2; oui = gene(a.ax[i] + a.ux[i] * s - a.uy[i] * v, a.ay[i] + a.uy[i] * s + a.ux[i] * v); }
    if (oui) l.push(i);
  }
  return l;
}
/** Vitesse d'avance (m/s) de la personne d'ambiance i : celle des marcheurs en marche, 0 sinon. */
export const ambSpeed = (c: AmbCrowd, i: number) => c.amb.kind[i] && c.loop[i] === A_WALK ? c.amb.v[i] || AMB_V : 0;
