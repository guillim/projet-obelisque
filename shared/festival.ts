// Nuit du passage secret (T64c) : voitures d'art et sculptures lumineuses du festival, posées sur la demi-place est, et le manège
// de chaises volantes sur la fontaine sud (la nuit seulement ; le décor du jour n'est jamais touché). Pièces originales,
// dans l'esprit des festivals du désert : aucune œuvre, aucun artiste ni aucun nom réels.
// Ici, la partie pure : emplacements, emprises solides (ajoutées aux solides du monde à l'arrivée de nuit, retirées au retour),
// mouvements (tentacules, jets de flammes, manège). `poserFestival` ajoute ces emprises à STATICS (marche, voitures) et à SOLIDS (ballon).

import * as det from './maths';
import { OSM_FOUNTAINS } from './map-data';
import { SOLIDS, STATICS, type SolidShape } from './world';

/** x puissance 1,5, exact sur tout moteur (T85). */
const puiss15 = (x: number) => x * Math.sqrt(x);

/** Une pièce posée : centre (m), cap de l'avant (0 = est, sens trigonométrique), cercles solides dans le repère de la pièce
 *  [u vers l'avant, v vers la gauche, rayon], hauteur pour le vol en ballon (m). */
/** `tard` : nombre de ses derniers cercles posés après le tirage de la foule d'ambiance (T64c, `shared/ambiance.ts`) : le tirage les
 *  ignore, pour que la foule de jour ne soit pas retirée au sort à chaque pièce de nuit ajoutée ; les trajets des marcheurs s'arrêtent avant eux. */
export interface Piece { nom: string; x: number; y: number; h: number; cercles: [number, number, number][]; z: number; tard?: number }

export const PIEUVRE: Piece = { nom: 'pieuvre', x: 36, y: -80, h: -0.35, z: 12,              // face au chemin qui vient des cabines
  cercles: [[-0.3, 0, 3.8], [3.6, 0, 1.9], [-3.9, 0, 1.9]] };
export const SONO: Piece = { nom: 'sono', x: 40, y: -30, h: Math.PI, z: 6.8,                 // le masque regarde l'obélisque
  cercles: [[-3.6, 0, 2.1], [0, 0, 2.1], [3.6, 0, 2.1]] };
export const ROBOT: Piece = { nom: 'robot', x: 40, y: 40, h: Math.PI, z: 15.5,   // scène-son, la mascotte au sommet
  cercles: [[-4, 0, 2.7], [0, 0, 2.7], [4, 0, 2.7], [12.2, 0, 2.0]], tard: 1 };                     // le dernier : les danseurs, au-delà de la boucle des vélos
/** Tunnel d'arches lumineuses : on le traverse ; seuls les pieds sont solides. */
export const ARCHES = { x: 32, y: 72, h: Math.PI / 2, n: 7, pas: 2.3, r: 3.2 };
export const ARCHE: Piece = { nom: 'arches', x: ARCHES.x, y: ARCHES.y, h: ARCHES.h, z: 3.5,
  cercles: Array.from({ length: ARCHES.n }, (_, i) => (i - (ARCHES.n - 1) / 2) * ARCHES.pas).flatMap(u => [[u, ARCHES.r, 0.3], [u, -ARCHES.r, 0.3]] as [number, number, number][]) };
/** Fleurs géantes : [x, y, échelle] ; la tige est solide. */
export const FLEURS: [number, number, number][] = [[20.9, -18.9, 1], [26, -18, 0.8], [21, -13, 1.2]];
export const FLEUR: Piece[] = FLEURS.map(([x, y, s], i) => ({ nom: `fleur${i}`, x, y, h: i * 2.1, z: 5.6 * s, cercles: [[0, 0, 0.45]] }));

// Cabine du duo Draft Punkash (groupe inventé), contre la clôture du chantier au sud-est de l'obélisque, face à la demi-place ;
// et quatre panneaux lumineux qui l'annoncent (« Draft Punkash à la Trash Fence le 19 août »), tournés vers l'obélisque.
export const CABINE_DJ: Piece = { nom: 'cabine-dj', x: 19.5, y: -52, h: 0, z: 4.8, cercles: [[0, 1.2, 1.9], [0, -1.2, 1.9]], tard: 2 };
// Les panneaux sont accrochés en bannière au fût d'un candélabre de bord (EDGE_LAMPS, déjà solide), entre 3,0 et 4,1 m : aucun
// cercle à eux, donc aucune place de la foule d'ambiance réservée en plus (B232) et rien ne change de jour.
export const PANNEAUX: Piece[] = ([[56.51, -51.49], [14.82, -39.66], [-13.77, -15.36], [14.81, 51.46]] as const)
  .map(([x, y], i) => ({ nom: `panneau${i}`, x, y, h: det.atan2(-y, -x), z: 0, cercles: [] as [number, number, number][] }));

// Allumeurs de réverbères (groupe inventé) : à la première nuit, une procession part du pied des cabines du passage, porte des
// palanches chargées de lanternes et allume au passage les lampes de son chemin (le meneur, à la perche) ; puis elle va et vient
// sur le même chemin. Chemin [x, y] vérifié hors des solides, des pièces, des boucles des vélos, des voies et de la foule du concert.
export const ALLUMEURS = { route: [[74, -90], [66, -85], [59, -80], [59, -14]] as [number, number][], n: 8, pas: 1.8, v: 1.1, portee: 7 };
const ROUTE_S: number[] = [0];
for (let k = 1; k < ALLUMEURS.route.length; k++) { const [ax, ay] = ALLUMEURS.route[k - 1], [bx, by] = ALLUMEURS.route[k]; ROUTE_S.push(ROUTE_S[k - 1] + Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2)); }
/** Longueur du chemin des allumeurs (m). */
export const LONGUEUR_ROUTE = ROUTE_S[ROUTE_S.length - 1];
/** Point du chemin à l'abscisse `s` (m), cap de la marche. Avant le départ (s < 0), en file derrière le point de départ ; au-delà
 *  du bout, demi-tour : va-et-vient sans fin. */
export function surRoute(s: number, dans: { x: number; y: number; h: number } = { x: 0, y: 0, h: 0 }): { x: number; y: number; h: number } {
  const R = ALLUMEURS.route, L = LONGUEUR_ROUTE;
  let u = s, retour = false;
  if (u > 0) { u %= 2 * L; if (u > L) { u = 2 * L - u; retour = true; } }
  let k = 0; while (k < R.length - 2 && u > ROUTE_S[k + 1]) k++;
  const ax = R[k][0], ay = R[k][1], bx = R[k + 1][0], by = R[k + 1][1], l = ROUTE_S[k + 1] - ROUTE_S[k], f = (u - ROUTE_S[k]) / l;   // B234 : sans déstructuration
  dans.x = ax + (bx - ax) * f; dans.y = ay + (by - ay) * f; dans.h = det.atan2(by - ay, bx - ax) + (retour ? Math.PI : 0);
  return dans;
}
/** Abscisse de l'allumeur `k` (0 : le meneur), `tr` s après le départ : au départ la file est déjà sur le chemin, le dernier au point de départ. */
export const abscisseAllumeur = (k: number, tr: number) => ALLUMEURS.v * tr + (ALLUMEURS.n - 1 - k) * ALLUMEURS.pas;
/** Heure (s après le départ) où le meneur passe à l'abscisse `s` du chemin (négative : déjà passé au départ). */
export const heureMeneur = (s: number) => (s - (ALLUMEURS.n - 1) * ALLUMEURS.pas) / ALLUMEURS.v;
/** Abscisse du chemin la plus proche d'un point (m) et sa distance, pour savoir quand le meneur passe près d'une lampe. */
export function procheRoute(x: number, y: number): { s: number; d: number } {
  const R = ALLUMEURS.route; let best = { s: 0, d: 1e9 };
  for (let k = 0; k + 1 < R.length; k++) {
    const [ax, ay] = R[k], [bx, by] = R[k + 1], dx = bx - ax, dy = by - ay, f = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    const d = Math.sqrt((ax + dx * f - x) ** 2 + (ay + dy * f - y) ** 2); if (d < best.d) best = { s: ROUTE_S[k] + f * (ROUTE_S[k + 1] - ROUTE_S[k]), d };
  }
  return best;
}

// Grand sapin de la nuit (T64c) : à la place du piédestal, du fût et du pyramidion (cachés la nuit), posé sur les marches de
// l'obélisque. Aucun cercle à lui : les solides de l'obélisque (marches, piédestal, fût jusqu'à 28,5 m) restent et le contiennent
// au sol, donc rien ne change pour la foule ni les voitures.
export const SAPIN_NUIT: Piece = { nom: 'sapin', x: 0, y: 0, h: 0, z: 31, cercles: [] };
export const PIECES_FESTIVAL: Piece[] = [PIEUVRE, SONO, ROBOT, ARCHE, ...FLEUR, CABINE_DJ, ...PANNEAUX, SAPIN_NUIT];

/** Cercles solides en coordonnées du monde, avec leur hauteur (vol en ballon). */
export function cerclesFestival(): { x: number; y: number; r: number; z: number; tard: boolean }[] {
  return PIECES_FESTIVAL.flatMap(p => p.cercles.map(([u, v, r], k) => ({
    x: +(p.x + det.cos(p.h) * u - det.sin(p.h) * v).toFixed(3), y: +(p.y + det.sin(p.h) * u + det.cos(p.h) * v).toFixed(3), r, z: p.z, tard: k >= p.cercles.length - (p.tard ?? 0) })));
}

// Les solides du monde de nuit (marche, voitures, escalade : STATICS ; vol au ballon, avec leur hauteur : SOLIDS, B342)
const SOLIDES: SolidShape[] = cerclesFestival().map(c => ({ kind: 'circle', x: c.x, y: c.y, r: c.r, tag: 'festival', z: c.z }));
/** Pose ou retire les solides des pièces du festival. Sans effet si c'est déjà fait. */
export function poserFestival(on: boolean): void {
  for (const c of SOLIDES) for (const liste of [STATICS, SOLIDS] as SolidShape[][]) { const i = liste.indexOf(c); if (on && i < 0) liste.push(c); else if (!on && i >= 0) liste.splice(i, 1); }
}

/** Manège de chaises volantes, planté sur la fontaine sud (le sapin a pris la place de l'obélisque, qui le portait) : centre
 *  (`x`, `y`), mât de `mat` m de rayon debout sur la pomme dorée du sommet (`pied` m) ; collier à `z` m au-dessus du sol, bras de
 *  `bras` m, chaînes de `chaine` m inclinées de `angle` rad par la vitesse ; `n` chaises ; un tour en 2π / `vitesse` s ; toile en
 *  haut à `toit` m. Les chaises tournent au-dessus de la margelle (bassin de 7,7 m de rayon), à plus de 10 m : la fontaine, déjà
 *  solide, porte le mât ; aucun cercle de plus, donc rien ne bouge dans la foule d'ambiance (B232). */
export const MANEGE = { x: OSM_FOUNTAINS[1][0], y: OSM_FOUNTAINS[1][1], mat: 0.32, pied: 7.9, z: 16, bras: 5.5, chaine: 6.5, angle: 0.62, n: 16, vitesse: 0.5, toit: 19.5 };
/** Rayon et hauteur des chaises (repère du manège). */
export function chaises(): { r: number; z: number } {
  return { r: MANEGE.bras + det.sin(MANEGE.angle) * MANEGE.chaine, z: MANEGE.z - det.cos(MANEGE.angle) * MANEGE.chaine };
}

/** Feu de la pieuvre : bras `i` (0..7), intensité de la salve 0..1 à l'instant t (s) ; entre deux salves, seule la veilleuse
 *  brûle. Une salve toutes les 5 s par bras ; les bras opposés partent ensemble, et les paires se suivent à 0,35 s (une vague
 *  qui fait le tour de la tête) ; montée franche, extinction en 1 s. */
export function flamme(i: number, t: number): number {
  const fin = finale(t); if (fin >= 0) return fin;
  const p = ((t + (i % 4) * 0.35) % 5 + 5) % 5;
  if (p > 1.2) return 0;
  return p < 0.12 ? p / 0.12 : puiss15(Math.max(0, 1 - (p - 0.12) / 1.08));
}

/** Grand final : toutes les 15 s, les huit bras et la bouche crachent ensemble pendant ~2 s (de 12 à 14,2 s du cycle). Hors du
 *  final : −1. */
export const FINALE = { periode: 15, debut: 12, tenue: 1.6, fin: 2.2 };
export function finale(t: number): number {
  const q = ((t % FINALE.periode) + FINALE.periode) % FINALE.periode - FINALE.debut;
  if (q < 0 || q >= FINALE.fin) return -1;
  return q < 0.1 ? q / 0.1 : q < FINALE.tenue ? 1 : puiss15(Math.max(0, 1 - (q - FINALE.tenue) / (FINALE.fin - FINALE.tenue)));
}
/** Feu de la bouche (fournaise) : une bouffée à 4,5 s et à 9,5 s du cycle, et le grand final. 0..1. */
export function flammeBouche(t: number): number {
  const fin = finale(t); if (fin >= 0) return fin;
  const p = ((t % FINALE.periode) + FINALE.periode) % FINALE.periode, q = Math.min(Math.abs(p - 4.5), Math.abs(p - 9.5));
  return q < 0.6 ? (1 - q / 0.6) ** 2 : 0;
}

/** Ondulation d'un tentacule `k` (0..7) au point `s` (0 à la base, 1 au bout), instant t : écarts de cap et d'élévation (rad). */
export function ondule(k: number, s: number, t: number, dans: { cap: number; el: number } = { cap: 0, el: 0 }): { cap: number; el: number } {
  dans.cap = 0.32 * s * det.sin(t * 0.8 + k * 0.9 + s * 2.6); dans.el = 0.28 * s * det.sin(t * 1.1 + k * 1.7 - s * 3.1);
  return dans;
}

// --- Vélos lumineux (T64c) : des cyclistes en costumes de LED tournent sur la demi-place, en petits groupes, sur deux boucles
// (rectangles aux coins arrondis, parcourus à vitesse constante). Décor : ils ne poussent personne et rien ne les arrête.
/** Boucle : [x0, x1, y0, y1, rayon des coins, sens (+1 trigonométrique, −1 horaire)]. */
export type Boucle = [number, number, number, number, number, number];
export const BOUCLES: Boucle[] = [[31.5, 49.5, -60, 56, 7, 1], [37.9, 43.1, -14, 23, 2.6, -1]];   // la petite tient à l'intérieur de la piste des éléphants (shared/playa.ts)
/** Un tracé et ce qui n'en dépend que de lui. Parcours trigonométrique depuis le bas, côté gauche du bord bas : bas →, coin, droite ↑,
 *  coin, haut ←, coin, gauche ↓, coin. Tronçons [longueur, x, y, cap, coin (x, y = centre, cap = angle de départ)], calculés une fois
 *  par tracé (B234 : ils étaient refaits à chaque appel, soit neuf tableaux par cycliste et par image). */
export interface Trace { B: Boucle; L: number; segs: [number, number, number, number, number][] }
export function tracer(B: Boucle): Trace {
  const [x0, x1, y0, y1, r] = B, w = x1 - x0 - 2 * r, hh = y1 - y0 - 2 * r, q = Math.PI / 2 * r;
  return { B, L: 2 * w + 2 * hh + 2 * Math.PI * r, segs: [[w, x0 + r, y0, 0, 0], [q, x1 - r, y0 + r, -Math.PI / 2, 1], [hh, x1, y0 + r, Math.PI / 2, 0], [q, x1 - r, y1 - r, 0, 1],
    [w, x1 - r, y1, Math.PI, 0], [q, x0 + r, y1 - r, Math.PI / 2, 1], [hh, x0, y1 - r, -Math.PI / 2, 0], [q, x0 + r, y0 + r, Math.PI, 1]] };
}
const TRACES = BOUCLES.map(tracer);
/** Point de la boucle `b` à l'abscisse curviligne `s` (m) : position et cap (sens de la marche). */
export const surBoucle = (b: number, s: number, dans?: { x: number; y: number; h: number }) => surTrace(TRACES[b], s, dans);
/** Le même calcul pour n'importe quel tracé. `dans` : objet à remplir (appels faits à chaque image) ; sans lui, un objet neuf. */
export function surTrace(T: Trace, s: number, dans: { x: number; y: number; h: number } = { x: 0, y: 0, h: 0 }): { x: number; y: number; h: number } {
  const { B, L, segs } = T, r = B[4], sens = B[5], q = segs[7][0];
  let d = ((s % L) + L) % L; if (sens < 0) d = L - d;
  for (let i = 0; i < 8; i++) {
    const sg = segs[i], l = sg[0], a = sg[1], c = sg[2], h = sg[3];
    if (d <= l || l === q && d <= l + 1e-6) {
      let cap: number;
      if (sg[4]) { const ang = h + d / r; dans.x = a + det.cos(ang) * r; dans.y = c + det.sin(ang) * r; cap = ang + Math.PI / 2; }
      else { dans.x = a + det.cos(h) * d; dans.y = c + det.sin(h) * d; cap = h; }
      dans.h = sens < 0 ? cap + Math.PI : cap;
      return dans;
    }
    d -= l;
  }
  dans.x = B[0] + r; dans.y = B[2]; dans.h = sens < 0 ? Math.PI : 0;
  return dans;
}
/** Un cycliste : boucle, départ (m), vitesse (m/s, la même pour toute la boucle : personne ne rattrape personne), phase de son
 *  léger va-et-vient dans le groupe (±0,5 m), écart latéral (m, à gauche du sens de marche), couleurs (roues, costume). */
export interface Velo { b: number; s0: number; v: number; ph: number; dec: number; roues: number; tenue: number }
const VITESSE = [4.8, 4.0];
const TEINTES = [0x2fe4ff, 0xff3fd2, 0x39ff6a, 0xffd60a, 0x9b5cff, 0xff8a2a];
export const VELOS: Velo[] = (() => {
  const out: Velo[] = [];
  // groupes : [boucle, départ du groupe, vitesse, nombre]
  const groupes: [number, number, number][] = [[0, 0, 4], [0, 65, 3], [0, 130, 5], [0, 205, 2], [1, 0, 3], [1, 38, 3]];   // [boucle, départ du groupe, nombre]
  let k = 0;
  for (const [b, s, n] of groupes) for (let i = 0; i < n; i++, k++) {
    out.push({ b, s0: s - i * 2.6, v: VITESSE[b], ph: k * 1.9, dec: (i % 2 ? 0.7 : -0.7) * (b ? 0.8 : 1), roues: TEINTES[k % 6], tenue: TEINTES[(k * 5 + 2) % 6] });
  }
  return out;
})();
/** Distance parcourue par un cycliste à l'instant t (m). */
export const abscisseVelo = (v: Velo, t: number) => v.s0 + v.v * t + 0.5 * det.sin(0.35 * t + v.ph);
/** Position d'un cycliste à l'instant t : centre de la machine au sol, cap. */
export function posVelo(v: Velo, t: number, dans: { x: number; y: number; h: number } = { x: 0, y: 0, h: 0 }): { x: number; y: number; h: number } {
  const p = surBoucle(v.b, abscisseVelo(v, t), dans), dx = det.sin(p.h) * v.dec, dy = det.cos(p.h) * v.dec;
  p.x -= dx; p.y += dy;
  return p;
}
/** Longueur de la boucle `b` (m). */
export const longueurBoucle = (b: number): number => TRACES[b].L;
