// Monde 2D de la place. Unités : mètres. Origine = obélisque.
// Repère : y = grand axe de la place (vers la rue Royale, « nord » du jeu), x = vers le jardin des Tuileries (« est » du jeu).
// Ce repère est tourné de ROT_DEG (≈ 26°) par rapport au nord géographique : la place réelle n'est pas orientée plein nord.
// Dimensions et positions réelles : shared/map-data.ts, généré par tools/map/extract.py depuis OpenStreetMap
// (© les contributeurs d'OpenStreetMap, ODbL). Ce fichier-ci n'ajoute que ce que la donnée ne contient pas : voies de jeu,
// ligne de départ, zones de promenade. Mobilier urbain : shared/furniture-data.ts (tools/map/furniture.py).
import * as det from './maths';
import { RELIEFS, poserReliefNomme, reliefDeGrille, reliefIci, retirerRelief } from './relief';
import { AIRES, PLACE, dansZone, desinscrire, inscrire, revAires, trottoirZone, zoneOuverte, type ZoneSim, voituresPres } from './zones';
import { OSM_BALUSTRADES, OSM_BLOCKS, OSM_FOUNTAINS, OSM_ISLAND, OSM_ISLETS, OSM_LAMPS, OSM_PAVILIONS, OSM_PLAZA, OSM_REF, OSM_ROADS, OSM_ROSTRAL, OSM_SIGNALS } from './map-data';
import { PARIS_DIR_ISLETS } from './marks-data';
import { BUS_POLES, BUS_SHELTERS, MORRIS, OSM_BIKE_RACKS, OSM_BINS, OSM_CAMERAS, OSM_METRO, PARIS_BORNES, PARIS_BORNES_HAUTES, PARIS_MUSOIRS } from './furniture-data';
import { CAR_SPAWNS_AVANT, COINS } from './proto';
import { LOOP_PANNEAUX, LOOP_PIED_R, LOOP_PIEDS, LOOP_RAMPES, surAcces } from './looping';
import { TRUCK_BOXES, VENDOR_AREA } from './camion';
import { STAGE, STAGE_BOXES, SUR_SCENE } from './concert';
import { CABINE_R, CABINES } from './passage';
import { HAUTEUR as MOSAIQUE_H, MUR_CERCLES, MUR_R } from './mosaique';
import { DEUX_ROUES, DR_FREIN, DR_LONG, DR_R } from './deux-roues';
import { CHAISE, TABLE } from './comportements/caracteres/postes';

// Limites jouables : pied des terrasses des Tuileries à l'est, bord des jardins à l'ouest, façades au nord, quai au sud.
export const WORLD = PLACE;
export const inWorld = (x: number, y: number, m = 0) => Math.abs(x) <= WORLD.halfW - m && Math.abs(y) <= WORLD.halfH - m;

export type StaticShape =
  | { kind: 'circle'; x: number; y: number; r: number; tag: string; horsVoitures?: boolean; /** Rayon vu par les véhicules, s'il diffère (T280). */ rv?: number }
  | { kind: 'box'; x: number; y: number; hw: number; hh: number; tag: string; horsVoitures?: boolean;
      /** Boîte tournée : cosinus et sinus de l'angle de son côté « hw » avec l'axe x (absents : boîte droite). */
      ca?: number; sa?: number };
export type BoxShape = Extract<StaticShape, { kind: 'box' }>;
// Repère d'une boîte (origine au centre, axes le long de ses côtés) : point du monde vers la boîte (boxU, boxV), vecteur de la
// boîte vers le monde (turnX, turnY), demi-encombrement le long des axes du monde (halfX, halfY). Droite : simples différences.
export const boxU = (b: BoxShape, x: number, y: number) => b.ca === undefined ? x - b.x : (x - b.x) * b.ca + (y - b.y) * b.sa!;
export const boxV = (b: BoxShape, x: number, y: number) => b.ca === undefined ? y - b.y : (y - b.y) * b.ca - (x - b.x) * b.sa!;
export const turnX = (b: BoxShape, u: number, v: number) => b.ca === undefined ? u : u * b.ca - v * b.sa!;
export const turnY = (b: BoxShape, u: number, v: number) => b.ca === undefined ? v : u * b.sa! + v * b.ca;
export const halfX = (b: BoxShape) => b.ca === undefined ? b.hw : Math.abs(b.ca) * b.hw + Math.abs(b.sa!) * b.hh;
export const halfY = (b: BoxShape) => b.ca === undefined ? b.hh : Math.abs(b.sa!) * b.hw + Math.abs(b.ca) * b.hh;
/** Distance d'un point au contour ou à l'intérieur d'un objet fixe (0 dedans pour une boîte, négative dans un cercle). */
export function staticGap(s: StaticShape, x: number, y: number): number {
  if (s.kind === 'circle') return det.hypot(x - s.x, y - s.y) - s.r;
  return det.hypot(Math.max(0, Math.abs(boxU(s, x, y)) - s.hw), Math.max(0, Math.abs(boxV(s, x, y)) - s.hh));
}

// Terre-plein central (piéton) : forme simplifiée (stade) de l'îlot réel, pour le Tour, et les files.
// Tout ce qui est posé dessus (potelets) ou peint suit le contour réel, OSM_ISLAND.
const IB = OSM_REF.islandBox, r1 = (v: number) => Math.round(v * 10) / 10, r1x = (v: number) => Math.round(v * 100) / 100;
export const ISLAND = { hw: r1((IB[1] - IB[0]) / 2), hh: r1((IB[3] - IB[2]) / 2), radius: r1((IB[1] - IB[0]) / 2) };
// Huit anciens fossés (aires piétonnes aux angles), contours réels.
export const BLOCKS = OSM_BLOCKS;
// Refuges et terre-pleins secondaires relevés comme surfaces piétonnes : terre-plein nord-ouest, refuge de l'avenue Gabriel,
// refuge de l'entrée du pont.
export const ISLETS = OSM_ISLETS;
// Trottoirs du pourtour et ouvertures : rue Royale au nord, pont au sud, grille des Tuileries à l'est, avenue à l'ouest.
// Bordures sud et est relevées (OSM_REF.kerbs) : au sud, tout ce qui est au-delà de la bordure est une promenade (la voie
// sur berge réelle passe dessous, en tunnel) ; à l'est, la bordure longe la file de candélabres des Tuileries.
export const EDGE = {
  north: 164, south: r1(OSM_REF.kerbs.south), east: r1(OSM_REF.kerbs.east), west: -103.5,
  royaleHalf: r1((OSM_REF.north.eastPalace[0] - OSM_REF.north.westPalace[1]) / 2), bridgeHalf: r1(OSM_REF.south.bridgeHalfW),
  gateHalf: r1(OSM_REF.east.gateHalf), avenueHalf: r1(OSM_REF.west.avenueHalf),
};

export function inPoly(poly: readonly [number, number][], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < xi + (y - yi) * (xj - xi) / (yj - yi)) c = !c;
  }
  return c;
}
// Demi-place est piétonne (depuis 2024) : de la bordure des Tuileries au bord est des chaussées ouvertes aux voitures.
// Contour calculé par tools/map/extract.py à partir des axes relevés et de leur nombre de voies.
export const PLAZA = OSM_PLAZA;
// Nature du sol en un point : terre-plein, ancien fossé, trottoir du pourtour ou refuge (« walk »), demi-place piétonne
// (« plaza » : on peut y rouler en roue libre, mais aucune voiture automatique n'y passe), ou chaussée.
// Lue à chaque image : boucles par indice, une boucle « for of » alloue un itérateur tant que V8 n'a pas optimisé (B234).
// T501 : les deux sorties est, percées au bout du mur des Tuileries : rue de Rivoli au nord, quai au sud. `dehors` : bordure côté palais
// ou promenade ; `dedans` : bordure côté jardin ; chacune part de la place et finit au bord du monde, entre les deux pieds des barrières.
// Au nord, les rives suivent l'axe relevé de la place vers la rue de Rivoli (104,3 ; 164,1) → (108,4 ; 166,9). Au sud, la voie relevée
// (Georges-Pompidou, axe à y = -165 au bord du monde) sort de terre : on la rejoint depuis la demi-place (tracé supposé).
type Rive = [number, number][];
export const SORTIES_EST: readonly { dehors: Rive; dedans: Rive }[] = [
  { dehors: [[92, 164], [95.5, 164.6], [98.6, 165.9], [101.4, 167.8], [104, 169.9], [106.5, 171.5]], dedans: [[EDGE.east, 152], [101.5, 154], [102.4, 155.9], [103.9, 157.6], [106.5, 158.9]] },
  { dehors: [[92.3, EDGE.south], [93.3, -144.7], [93.7, -146], [93.7, -153], [94.4, -157.5], [96.2, -161.8], [99.2, -165.6], [102.8, -169], [106.5, -171.5]], dedans: [[EDGE.east, EDGE.south], [EDGE.east, -150], [101.6, -153], [102.7, -155.6], [104.2, -157.5], [106.5, -158.9]] },
];
/** Contour de la chaussée de chaque sortie est (nord, sud). */
export const CHAUSSEES_EST: readonly Rive[] = SORTIES_EST.map(s => [...s.dehors, ...[...s.dedans].reverse()]);
const surSortieEst = (x: number, y: number) => x > 92 && x <= WORLD.halfW && Math.abs(y) >= -EDGE.south && inPoly(CHAUSSEES_EST[y > 0 ? 0 : 1], x, y);
export type Surface = 'island' | 'block' | 'walk' | 'plaza' | 'road';
export const surfaceAt = (x: number, y: number): Surface => (surSortieEst(x, y) ? 'road' : surfaceSansSorties(x, y));
/** La même sans les sorties est : ce que lisent les tirages du sol peint (sol-texture.ts, sol-vie.ts, sol-depots.ts, densite.ts, marks.ts),
 *  pour qu'aucune tache, plaque ou touffe d'ailleurs ne change de place. */
export function surfaceSansSorties(x: number, y: number): Surface {
  // T190 : hors de la place, une zone ouverte répond de son sol (trottoirs surélevés, chaussée ailleurs)
  if (AIRES.length !== 0 && !inWorld(x, y) && dansZone(x, y)) return trottoirZone(x, y) ? 'walk' : 'road';
  if (Math.abs(x) < 17 && Math.abs(y) < 80 && inPoly(OSM_ISLAND, x, y)) return 'island';
  if (Math.abs(x) > 18 && Math.abs(x) < 92 && Math.abs(y) < 130) for (let i = 0; i < BLOCKS.length; i++) if (inPoly(BLOCKS[i], x, y)) return 'block';
  // T194 : au carrefour Saint-Honoré, la rue transversale où tournent les voitures est une chaussée, zone ouverte ou non
  if (y > 347.5 && y < 365.5 && Math.abs(x) < 26) return 'road';
  if (y > EDGE.north && Math.abs(x) > EDGE.royaleHalf) return 'walk';
  if (y < EDGE.south && Math.abs(x) > EDGE.bridgeHalf) return 'walk';
  if (x > EDGE.east && Math.abs(y) > EDGE.gateHalf) return 'walk';
  if (x < EDGE.west && Math.abs(y) > EDGE.avenueHalf) return 'walk';
  if (Math.abs(y) > 118) for (let i = 0; i < ISLETS.length; i++) if (inPoly(ISLETS[i], x, y)) return 'walk';
  if (x > -26 && Math.abs(y) < 145 && inPoly(PLAZA, x, y)) return 'plaza';
  return 'road';
}
// Bordures (T16 D-2) : terre-plein, anciens fossés, trottoirs et refuges sont surélevés. Le dallage est à SLAB_H, la
// bordure de granit qui le ceinture affleure à KERB_H (2 cm plus haut, chanfrein compris). Purement visuel : la
// simulation reste plane ; le rendu pose les personnes et les voitures à groundAt(x, y).
export const KERB_H = 0.12, SLAB_H = 0.10;
// Petits îlots directionnels du plan de voirie de Paris qui ne sont pas déjà des refuges OSM (surélevés, sans collision).
export const DIR_ISLETS: [number, number][][] = PARIS_DIR_ISLETS.filter(p => {
  // écarte ceux qui recouvrent un refuge OSM (même îlot relevé deux fois) ou sortent de l'aire de jeu
  let n = 0, dup = 0, out = 0;
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const x = x0 + (i + 0.5) / 10 * (x1 - x0), y = y0 + (j + 0.5) / 10 * (y1 - y0);
    if (!inPoly(p, x, y)) continue; n++; if (ISLETS.some(b => inPoly(b, x, y))) dup++; if (!inWorld(x, y)) out++; }
  return n > 0 && dup < n * 0.3 && out === 0;
});
// Hauteur du sol au point (x, y) : dallage surélevé ou chaussée (0).
let relief: ((x: number, y: number) => number) | null = null;
/** Relief au-delà du mur est (les buttes de neige du stade des Tuileries, monde de Noël ; null : aucun). Posé par le client, jamais par un serveur ni un test de la place. */
export const poserRelief = (f: typeof relief): void => { relief = f; };
/** Le même, ou celui d'un lieu ouvert (T1240, relief.ts), nul ailleurs : ce que la caméra ajoute à sa hauteur. */
export const reliefEn = (x: number, y: number): number => {
  if (relief !== null && x > 106.5) return relief(x, y);
  if (RELIEFS.length === 0) return 0;
  const h = reliefIci(x, y); return h === h ? h : 0;
};
/** Monde de Noël : la patinoire est de niveau avec le terre-plein, même là où elle déborde sur la chaussée (shared/noel.ts). */
let glace: ((x: number, y: number) => boolean) | null = null;
export const poserGlace = (f: typeof glace): void => { glace = f; };
/** Grand Prix (T735) : le ruban d'enrobé couvre chaussée et trottoirs à une seule hauteur, partout où la course passe : à l'ouest des palais (0 : aucun). */
let ruban = 0;
export const poserRuban = (h: number): void => { ruban = h; };
export function groundAt(x: number, y: number): number {
  if (ruban > 0 && x < -440) return ruban;
  if (relief !== null && x > 106.5) return relief(x, y);
  // T1240 : le relief d'un lieu ouvert remplace le sol sur toute sa grille, trottoirs compris (NaN : hors de toute grille)
  if (RELIEFS.length !== 0) { const h = reliefIci(x, y); if (h === h) return h; }
  if (glace !== null && glace(x, y)) return SLAB_H;
  const s = surfaceAt(x, y);
  if (s === 'island' || s === 'block' || s === 'walk') return SLAB_H;
  for (let i = 0; i < DIR_ISLETS.length; i++) if (inPoly(DIR_ISLETS[i], x, y)) return SLAB_H;
  return 0;
}
// Hauteur de sol lissée, pour le rendu seulement : moyenne de quatre points à 0,3 m. Une personne ou une roue monte la
// bordure sur une rampe d'environ 0,6 m au lieu de sauter de 10 cm d'une image à l'autre (revue de D-2).
export function groundSmooth(x: number, y: number): number {
  // motif tourné : une bordure droite croise les quatre points à quatre distances différentes (marches de 2,5 cm au plus)
  return (groundAt(x - 0.3, y - 0.1) + groundAt(x + 0.1, y - 0.3) + groundAt(x + 0.3, y + 0.1) + groundAt(x - 0.1, y + 0.3)) * 0.25;
}
// Vrai si un objet de rayon r posé en (x, y) est entièrement hors chaussée.
export function offRoad(x: number, y: number, r = 0): boolean {
  return surfaceAt(x, y) !== 'road' && (r <= 0 || [[r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dy]) => surfaceAt(x + dx, y + dy) !== 'road'));
}

// Ligne de départ du Tour : segment sur l'axe est, de x0 à x1, à y = 0 (du terre-plein au bord des anciens fossés).
// Depuis T15, elle est sur la demi-place piétonne : le Tour reste une boucle autour du terre-plein, en roue libre.
export const START_LINE = { x0: ISLAND.hw, x1: 55, y: 0 };

// ---------- Circulation automatique : trajets sur les chaussées réelles (T15) ----------
// Depuis 2024, la moitié est de la place (côté Tuileries) est piétonne : les voitures n'empruntent plus que la moitié ouest.
// Trajets tracés sur les axes relevés (OSM_ROADS) avec un décalage latéral par tronçon (positif = à droite du sens de
// marche ; on roule à droite). Les files ne se croisent ni ne se rejoignent jamais (aucune priorité à gérer).
// T121 : chaque file est faite de morceaux ouverts qui partent au loin par la rue Royale, le pont ou les Champs-Élysées
// (LANE_END m au-delà de l'aire de jeu). Au bout d'un morceau, la voiture saute au début du suivant (`saut`) : l'abscisse
// reste continue et fermée, donc espacements, serveur et remplaçantes ne changent pas. LANE_END : à cette distance une
// voiture ne fait plus que quelques points à l'écran (voitures.md).
//  - File 0 : rue Royale → côté nord → chaussée ouest → Champs-Élysées ; retour par les Champs-Élysées → chaussée ouest →
//    côté sud → pont ; retour par le pont → le long du terre-plein → rue Royale.
//  - File 1 : rue Royale → ouest du terre-plein → traversée à hauteur de l'avenue → remontée → rue Royale.
// saut[i] : entre les points i et i+1, la voiture passe d'une rue à une autre (rien à parcourir) 
export interface Lane { x: Float64Array; y: Float64Array; h: Float64Array; vmax: Float64Array; saut: Uint8Array; L: number; n: number }
export const LANE_END = 130;
// off : décalage latéral en mètres, constant ou interpolé le long du tronçon entre des valeurs également espacées
// (changement de file progressif).
type Leg = { id: string; rev?: boolean; off: number | number[] } | { pts: [number, number][]; off?: number };
// Bouts des morceaux : rue Royale, pont, Champs-Élysées
const N_END = WORLD.halfH + LANE_END, W_END = -WORLD.halfW - LANE_END;
// T194 : au nord, la rue Royale tourne au carrefour Saint-Honoré et le bout du morceau (le saut d'une rue transversale à l'autre) est
// derrière le coin, hors de vue de la place et de la rue. Virage de 7 m pour la file extérieure (rayon commun de centre : les deux
// files restent concentriques, 3,2 m entre elles), départ à y = 345, bouts à |x| = 22,5 : la caisse s'arrête 1 m avant les séparateurs.
const VIRAGE_Y = 345, VIRAGE_X = 11.8, BOUT_X = 22.5;
/** Points de la branche nord, à `o` m de l'axe côté x > 0, de la transversale vers la place. */
function coin(o: number): [number, number][] {
  const r = VIRAGE_X - o, n = 8;
  return [[BOUT_X, VIRAGE_Y + r], ...Array.from({ length: n + 1 }, (_, k): [number, number] => { const a = (90 + 90 * k / n) * Math.PI / 180; return [VIRAGE_X + r * det.cos(a), VIRAGE_Y + r * det.sin(a)]; })];
}
// `tourne` faux : les voies d'avant T194 (tout droit jusqu'à y = 302), pour parler à une page ou un serveur qui ne connaît qu'elles
const royaleIn = (o: number, tourne: boolean): Leg => ({ pts: [...(tourne ? coin(o).map(([x, y]): [number, number] => [-x, y]) : [[-o, N_END] as [number, number]]), [-o, 153]] });
const royaleOut = (o: number, tourne: boolean): Leg => ({ pts: [[o, 153], ...(tourne ? coin(o).reverse() : [[o, N_END] as [number, number]])] });
const WEST: Leg[] = [
  { id: '69353877', off: 3 }, { id: '190626987', off: [3, -1.2, -1.2, 2] }, { id: '284633653', off: 2 }, { id: '1411802773', off: 2 }, { id: '1320414809', off: 2 },
  { id: '1413249769', off: 0 }, { id: '1320414807', off: 1 }, { id: '1582971203', off: 1 },
];
const UP: Leg[] = [{ id: '14882355', off: 1.6 }, { id: '1207439703', off: 1.6 }, { id: '1411802774', off: 1.6 }, { id: '1207439706', off: [1.6, 5] }, { id: '18510399', rev: true, off: [5, 6] }];
function routes(tourne: boolean): [number, number][][][] {
  const west = joinLegs([royaleIn(4.8, tourne), ...WEST]);
  // coupure de la chaussée ouest à la hauteur de l'avenue : au nord on la quitte vers l'ouest, au sud on la rejoint
  const turn = west.findIndex(([x, y]) => x < -95 && y < 13), join = west.findIndex(([x, y]) => x < -95 && y < -17);
  const south = west.slice(join), end = south.findIndex(([x, y]) => y < -120 && x > -22);
  const up = joinLegs([...UP, royaleOut(4.8, tourne)]);
  return [
    [
      [...west.slice(0, turn), [-101.2, 7], [-101.8, 2.4], [-103.4, -0.6], [-105.4, -1.6], [-108, -1.6], [-116, -1.6], [-134, 3], [W_END, 3]],
      [[W_END, -5], [-114, -5], [-108, -5], [-105.4, -5], [-103.4, -6], [-101.8, -9], [-101.3, -13], ...south.slice(0, end), [-15, -136.2], [-8, -138.5], [-5.2, -145], [-5, -156], [-5, -N_END]],
      [[5, -N_END], [5, -150], [5.2, -134], [3, -123], ...up.slice(up.findIndex(([, y]) => y > -112))],
    ],
    [joinLegs([royaleIn(1.6, tourne), { id: '18510399', off: 2 }, { id: '1320414808', off: [2, 1.5] }, { id: '1207439705', off: 0 },
      { id: '1207439703', off: -1.6 }, { id: '1411802774', off: -1.6 }, { id: '1207439706', off: [-1.6, 1.8] }, { id: '18510399', rev: true, off: [1.8, 2] }, royaleOut(1.6, tourne)])],
  ];
}
const A_LAT = 3.2, A_BRAKE = 2.4;   // accélération latérale tolérée en virage, freinage avant un virage (m/s²)

function legPoints(leg: Leg): [number, number][] {
  const raw = 'id' in leg ? OSM_ROADS[leg.id].pts.map(([x, y]) => [x, y] as [number, number]) : leg.pts.map(([x, y]) => [x, y] as [number, number]);
  if ('id' in leg && leg.rev) raw.reverse();
  const keys = typeof leg.off === 'number' ? [leg.off] : leg.off ?? [0]; if (keys.every(k => !k)) return raw;
  let len = 0; const at = raw.map((c, i) => (len += i ? det.hypot(c[0] - raw[i - 1][0], c[1] - raw[i - 1][1]) : 0));
  // Décalage à droite du sens de marche : normale moyenne aux sommets (onglet borné)
  return raw.map(([x, y], i) => {
    const u = (len > 0 ? at[i] / len : 0) * (keys.length - 1), k0 = Math.min(keys.length - 1, Math.floor(u)), k1 = Math.min(keys.length - 1, k0 + 1);
    const off = keys[k0] + (keys[k1] - keys[k0]) * (u - k0);
    const a = raw[Math.max(0, i - 1)], b = raw[Math.min(raw.length - 1, i + 1)], c = raw[i];
    const d1 = i > 0 ? norm(c[0] - a[0], c[1] - a[1]) : norm(b[0] - c[0], b[1] - c[1]), d2 = i < raw.length - 1 ? norm(b[0] - c[0], b[1] - c[1]) : d1;
    let nx = d1[1] + d2[1], ny = -d1[0] - d2[0]; const m = det.hypot(nx, ny) || 1; nx /= m; ny /= m;
    const k = Math.min(2, 1 / Math.max(0.5, nx * d1[1] - ny * d1[0]));
    return [x + nx * off * k, y + ny * off * k];
  });
}
function norm(x: number, y: number): [number, number] { const m = det.hypot(x, y) || 1; return [x / m, y / m]; }
// Raccorde les tronçons bout à bout. Entre deux axes relevés : si les droites de leurs extrémités se coupent près de la
// jonction, les deux s'arrêtent au croisement. Vers un tracé dessiné (raquette, virage élargi) : liaison directe, en sautant
// les premiers points du tronçon suivant qui seraient derrière.
function joinLegs(route: Leg[]): [number, number][] {
  const legs = route.map(l => ({ p: legPoints(l), osm: 'id' in l })), out: [number, number][] = [...legs[0].p];
  for (let k = 0; k < legs.length - 1; k++) {
    const B = legs[k + 1].p;
    const a1 = out[out.length - 2], a2 = out[out.length - 1], b1 = B[0], b2 = B[1];
    const rx = a2[0] - a1[0], ry = a2[1] - a1[1], sx = b2[0] - b1[0], sy = b2[1] - b1[1], den = rx * sy - ry * sx;
    let skip = 0, cut = false;
    if (legs[k].osm && legs[k + 1].osm && Math.abs(den) > 1e-6) {
      const t = ((b1[0] - a1[0]) * sy - (b1[1] - a1[1]) * sx) / den, ix = a1[0] + rx * t, iy = a1[1] + ry * t;
      if (det.hypot(ix - a2[0], iy - a2[1]) < 12 && det.hypot(ix - b1[0], iy - b1[1]) < 12) { out[out.length - 1] = [ix, iy]; skip = 1; cut = true; }
    }
    if (!cut) while (skip < B.length - 1 && (B[skip][0] - a2[0]) * (B[skip + 1][0] - B[skip][0]) + (B[skip][1] - a2[1]) * (B[skip + 1][1] - B[skip][1]) <= 0) skip++;
    out.push(...B.slice(skip));
  }
  return out;
}
// Lissage d'un morceau ouvert : points tous les 3 m au plus, trois passes de Chaikin (coins arrondis), bouts gardés
function smooth(p: [number, number][]): [number, number][] {
  const dense: [number, number][] = [];
  for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], n = Math.max(1, Math.ceil(det.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let k = 0; k < n; k++) dense.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  p = [...dense, p[p.length - 1]];
  for (let it = 0; it < 3; it++) p = [p[0], ...p.slice(0, -1).flatMap((a, i) => { const b = p[i + 1]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]] as [number, number][]; }), p[p.length - 1]];
  return p;
}
function makeLane(pieces: [number, number][][]): Lane {
  // Morceaux mis bout à bout en une seule abscisse (les sauts ne comptent pas), rééchantillonnée tous les mètres environ
  const seg: { a: [number, number]; b: [number, number]; s: number; len: number; piece: number }[] = [];
  let L = 0;
  pieces.forEach((q, piece) => { const p = smooth(q); for (let i = 0; i < p.length - 1; i++) { const len = det.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); seg.push({ a: p[i], b: p[i + 1], s: L, len, piece }); L += len; } });
  const n = Math.round(L), x = new Float64Array(n), y = new Float64Array(n), h = new Float64Array(n), vmax = new Float64Array(n), saut = new Uint8Array(n), of = new Int32Array(n);
  for (let i = 0, j = 0; i < n; i++) {
    const s = i * L / n; while (j < seg.length - 1 && seg[j + 1].s <= s) j++;
    const g = seg[j], t = g.len > 0 ? (s - g.s) / g.len : 0;
    x[i] = g.a[0] + (g.b[0] - g.a[0]) * t; y[i] = g.a[1] + (g.b[1] - g.a[1]) * t; of[i] = g.piece;
  }
  for (let i = 0; i < n; i++) saut[i] = of[i] !== of[(i + 1) % n] || pieces.length === 1 && i === n - 1 ? 1 : 0;
  for (let i = 0; i < n; i++) { const a = saut[(i + n - 1) % n] ? i : (i + n - 1) % n, b = saut[i] ? i : (i + 1) % n; h[i] = det.atan2(y[b] - y[a], x[b] - x[a]); }
  // Vitesse limite : courbure lissée sur ±3 m, puis anticipation du freinage (deux tours pour une boucle fermée)
  const ds = L / n, curv = new Float64Array(n);
  for (let i = 0; i < n; i++) { let d = saut[i] ? 0 : h[(i + 1) % n] - h[i]; d = det.atan2(det.sin(d), det.cos(d)); curv[i] = Math.abs(d) / ds; }
  for (let i = 0; i < n; i++) { let c = 0; for (let o = -3; o <= 3; o++) c = Math.max(c, curv[(i + o + n) % n]); vmax[i] = Math.min(30, Math.sqrt(A_LAT / Math.max(c, 1e-4))); }
  for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) vmax[i] = Math.min(vmax[i], Math.sqrt(vmax[(i + 1) % n] ** 2 + 2 * A_BRAKE * ds));
  return { x, y, h, vmax, saut, L, n };
}
export const LANES: Lane[] = routes(true).map(makeLane);
/** Les voies d'avant T194 : un serveur ou une page de cet âge compte les abscisses le long d'elles. */
export const LANES_AVANT: Lane[] = routes(false).map(makeLane);
// Décalage d'abscisse de chaque file : ce qui est commun aux deux jeux de voies se suit, `VOIES_AVANT` en tête puis `LANES` à s + décalage.
const DECALAGE = LANES.map((l, lane) => {
  const a = LANES_AVANT[lane], s = 60, p = { x: 0, y: 0, h: 0 }; lanePoint(a, s, p);
  let best = 0, d = Infinity;
  for (let i = 0; i < l.n; i++) { const e = det.hypot(l.x[i] - p.x, l.y[i] - p.y), u = i * l.L / l.n - s; if (e < d && u >= 0 && u < l.L - a.L) { d = e; best = i; } }
  const i = best, j = i + 1, ax = l.x[i], ay = l.y[i], bx = l.x[j] - ax, by = l.y[j] - ay;
  return (i + ((p.x - ax) * bx + (p.y - ay) * by) / (bx * bx + by * by)) * l.L / l.n - s;
});
/** Abscisse sur les voies d'avant T194 du point d'abscisse s des voies d'aujourd'hui ; -1 s'il n'y est pas (au-delà de y = 302). */
export function abscisseAvant(lane: number, s: number): number { const t = s - DECALAGE[lane]; return t >= 0 && t < LANES_AVANT[lane].L ? t : -1; }
/** L'inverse : abscisse d'aujourd'hui du point d'abscisse s des voies d'avant. */
export const abscisseApres = (lane: number, s: number): number => s + DECALAGE[lane];
export function laneLength(l: Lane): number { return l.L; }
// u dans [0, 1[ → abscisse d'un point de la file situé dans l'aire de jeu (décor semé au sol : rien au loin)
const dedans = new Map<Lane, number[]>();
export function laneS(l: Lane, u: number): number {
  let t = dedans.get(l);
  if (!t) { t = []; for (let i = 0; i < l.n; i++) if (inWorld(l.x[i], l.y[i])) t.push(i); dedans.set(l, t); }
  const f = u * t.length, k = Math.min(t.length - 1, Math.floor(f));
  return (t[k] + f - k) * l.L / l.n;
}
// Distance d'un point à l'axe d'une voie.
export function laneDist(l: Lane, x: number, y: number): number {
  let best = 1e9;
  for (let i = 0; i < l.n; i++) {
    if (l.saut[i]) continue;
    const j = (i + 1) % l.n, ax = l.x[i], ay = l.y[i], bx = l.x[j] - ax, by = l.y[j] - ay, bb = bx * bx + by * by;
    const t = bb > 0 ? Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / bb)) : 0;
    const d = det.hypot(x - ax - bx * t, y - ay - by * t); if (d < best) best = d;
  }
  return best;
}
const offLanes = (x: number, y: number, d: number) => LANES.every(l => laneDist(l, x, y) > d);

// Point à l'abscisse curviligne s sur une voie : position et cap (interpolés), et vitesse limite en ce point.
export function lanePoint(l: Lane, s: number, out: { x: number; y: number; h: number; v?: number }): void {
  s = ((s % l.L) + l.L) % l.L;
  const f = s * l.n / l.L, i = Math.min(l.n - 1, Math.floor(f)), j = (i + 1) % l.n, t = f - i;
  // sur un saut : pas de point intermédiaire entre les deux rues
  if (l.saut[i]) { const q = t < 0.5 ? i : j; out.x = l.x[q]; out.y = l.y[q]; out.h = l.h[q]; out.v = l.vmax[q]; return; }
  out.x = l.x[i] + (l.x[j] - l.x[i]) * t; out.y = l.y[i] + (l.y[j] - l.y[i]) * t;
  let dh = l.h[j] - l.h[i]; dh = det.atan2(det.sin(dh), det.cos(dh)); out.h = l.h[i] + dh * t;
  out.v = l.vmax[i] + (l.vmax[j] - l.vmax[i]) * t;
}

// ---------- Monuments et mobilier : mêmes positions pour le rendu et pour les collisions ----------
// Colonnes rostrales, sur les balustrades : celles relevées dans OpenStreetMap, plus les deux du côté ouest par symétrie.
export const ROSTRAL: [number, number][] = [...OSM_ROSTRAL, [-85.1, 50.3], [-85.1, -50.3]];
// Sections de balustrade manquantes (T16 D-5) : au sud-ouest, le long des rampes du tunnel, des travées sont tombées ou ont
// été déposées. [indice dans OSM_BALUSTRADES, début, fin] le long du grand axe ; les trous sont aussi des passages.
export const BALUSTRADE_GAPS: [number, number, number][] = [[1, -66.2, -62.6], [3, -50.2, -46.6], [3, -34.4, -32.4]];
// Balustrades de pierre le long des anciens fossés : [x, y, demi-largeur, demi-hauteur], coupées aux sections manquantes
export const BALUSTRADES: [number, number, number, number][] = OSM_BALUSTRADES.flatMap(([x0, y0, x1, y1], i) => {
  const ns = Math.abs(y1 - y0) > Math.abs(x1 - x0), x = (x0 + x1) / 2, y = (y0 + y1) / 2;
  let runs: [number, number][] = [ns ? [Math.min(y0, y1), Math.max(y0, y1)] : [Math.min(x0, x1), Math.max(x0, x1)]];
  for (const [k, a, b] of BALUSTRADE_GAPS) if (k === i) runs = runs.flatMap(([lo, hi]): [number, number][] => b <= lo || a >= hi ? [[lo, hi]] : [[lo, a], [b, hi]].filter(([u, v]) => v - u > 0.5) as [number, number][]);
  return runs.map(([lo, hi]): [number, number, number, number] => ns ? [x, (lo + hi) / 2, 0.3, (hi - lo) / 2] : [(lo + hi) / 2, y, (hi - lo) / 2, 0.3]);
});

export const STATICS: StaticShape[] = [
  { kind: 'box', x: 0, y: 0, hw: 4.7, hh: 4.7, tag: 'obelisk' },
  ...OSM_FOUNTAINS.map(([x, y, r]): StaticShape => ({ kind: 'circle', x, y, r: r + 0.1, tag: 'fountain' })),
  // pavillons : tournés vers l'obélisque, comme leur maillage (decor/monuments.ts)
  ...OSM_PAVILIONS.map(([x, y]): StaticShape => { const d = det.hypot(x, y); return { kind: 'box', x, y, hw: 3.5, hh: 3.5, ca: -x / d, sa: -y / d, tag: 'pavilion' }; }),
  ...ROSTRAL.map(([x, y]): StaticShape => ({ kind: 'circle', x, y, r: 0.6, tag: 'lamp' })),
  ...BALUSTRADES.map(([x, y, hw, hh]): StaticShape => ({ kind: 'box', x, y, hw, hh, tag: 'balustrade' })),
  // Camion à crêpes (T26, shared/crepes.ts) : solide, jamais renversé ; intérieur creux pour le vendeur
  ...TRUCK_BOXES.map(([x, y, hw, hh]): StaticShape => ({ kind: 'box', x, y, hw, hh, tag: 'truck' })),
  // Scène du concert (T24, shared/concert.ts) : plateau, puis les deux enceintes posées au sol devant ses coins
  ...STAGE_BOXES.map(([x, y, hw, hh], k): StaticShape => ({ kind: 'box', x, y, hw, hh, tag: k ? 'enceinte' : 'scene' })),
  // Toilettes de chantier du passage secret (T64a, shared/passage.ts) : cabines tournées, d'où un cercle par cabine ; celle du Grand Prix
  // est un solide de son lieu, hors de la place (zones/paquet.ts)
  ...CABINES.map(({ x, y }): StaticShape => ({ kind: 'circle', x, y, r: CABINE_R, tag: 'cabine' })),
  // Mosaïque de pixels (T64e, shared/mosaique.ts) : mur tourné, une rangée de cercles le long de sa base
  ...MUR_CERCLES.map(({ x, y }): StaticShape => ({ kind: 'circle', x, y, r: MUR_R, tag: 'mosaique' })),
  // Looping (shared/looping.ts) : bas de chaque rampe, vu de derrière, pieds des béquilles et des panneaux
  ...LOOP_RAMPES.map(([x, y, hw, hh]): StaticShape => ({ kind: 'box', x, y, hw, hh, tag: 'looping' })),
  ...LOOP_PIEDS.map(([x, y]): StaticShape => ({ kind: 'circle', x, y, r: LOOP_PIED_R, tag: 'bequille' })),
  ...LOOP_PANNEAUX.map(([x, y]): StaticShape => ({ kind: 'circle', x, y, r: 0.12, tag: 'panneau' })),
];

// Candélabres : positions réelles. Solides : ceux de l'aire de jeu qui tiennent sur un trottoir, un fossé, un refuge ou le
// terre-plein (pied du fût jamais sur la chaussée, ni dans un monument). [x, y]
export const LAMP_R = 0.3;
// Revue D-3 : le candélabre de la rue Royale tombait contre l'angle du garde-corps de la bouche de métro (même calcul de trémie
// que METRO plus bas) ; il est poussé le long de x jusqu'à 1 m du garde-corps (63 cm, dans la tolérance du relevé).
const nudgeOffMetro = ([x, y]: [number, number]): [number, number] => {
  for (const [mx, my0] of OSM_METRO) { if (mx > WORLD.halfW - 3) continue; const my = Math.min(my0, WORLD.halfH - 1.45) - 0.9;
    if (Math.abs(x - mx) < 3.4 + 1 && Math.abs(y - my) < 1.25 + 1) return [r1x(mx + Math.sign(x - mx) * (3.4 + 1)), y]; }
  return [x, y];
};
export const EDGE_LAMPS: [number, number][] = OSM_LAMPS.filter(([x, y]) => inWorld(x, y, LAMP_R) && offRoad(x, y, 0.1) && offLanes(x, y, 2.6)
  && !STATICS.some(s => s.kind === 'circle' ? det.hypot(x - s.x, y - s.y) < s.r + 1 : Math.abs(x - s.x) < s.hw + 0.6 && Math.abs(y - s.y) < s.hh + 0.6)).map(nudgeOffMetro);
// Candélabres de décor, sans collision : ceux du jardin à l'ouest, hors de l'aire de jeu mais visibles à travers la grille.
// Ceux qui tomberaient dans le mur des terrasses à l'est (invisibles) ne sont pas repris.
export const SCENERY_LAMPS: [number, number][] = OSM_LAMPS.filter(([x, y]) => x < -WORLD.halfW - 0.5 && x > -WORLD.halfW - 6 && Math.abs(y) < WORLD.halfH);
for (const [x, y] of EDGE_LAMPS) STATICS.push({ kind: 'circle', x, y, r: LAMP_R, tag: 'edgelamp' });
// Les bancs et kiosques inventés des premières versions sont retirés (T16 D-3) : aucun n'existe dans la boîte réelle.

// ---------- Mobilier urbain fixe (T16 D-3) : positions réelles, shared/furniture-data.ts ----------
// Solide et non renversable (scellé au sol) : colonnes Morris, bouches de métro, abri et poteaux de bus, corbeilles,
// arceaux vélos, mâts de caméra. Chaque objet est repris seulement s'il tient hors chaussée, loin des files, des
// monuments, des candélabres, des voitures garées et des points d'apparition ; sinon il est abandonné (jamais déplacé loin).
// Le long d'une balustrade, la marge laisse passer un piéton (0,84 m) : entre elle et l'abri de bus, il était comprimé dedans (B245)
const PASSAGE = 0.95;
// Places tenues dégagées par le mobilier : les voitures et les 18 premiers départs d'avant T433. Figées, comme PARKED : le rang d'un
// objet renversable passe sur le réseau, il doit rester le même qu'au serveur, redéployé ou non.
const DEGAGES = Array.from({ length: 18 }, (_, k): [number, number] => { const [x, y] = CAR_SPAWNS_AVANT[k % 8]; return [x + (x >= 0 ? 1 : -1) * (2.7 + Math.floor(k / 8) * 0.9), y - 1.2]; });
const clearOf = (x: number, y: number, hw: number, hh: number, m: number) => STATICS.every(s => { const g = s.tag === 'balustrade' ? PASSAGE : m; return s.kind === 'circle'
  ? Math.abs(x - s.x) > hw + s.r + g || Math.abs(y - s.y) > hh + s.r + g : Math.abs(x - s.x) > hw + s.hw + g || Math.abs(y - s.y) > hh + s.hh + g; });
const boxOk = (x: number, y: number, hw: number, hh: number) => Math.abs(x) + hw <= WORLD.halfW && Math.abs(y) + hh <= WORLD.halfH
  && [[0, 0], [-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh], [0, hh], [0, -hh], [hw, 0], [-hw, 0]].every(([dx, dy]) => surfaceAt(x + dx, y + dy) !== 'road')
  && offLanes(x, y, det.hypot(hw, hh) + 1.6) && clearOf(x, y, hw, hh, 0.5)
  && !CAR_SPAWNS_AVANT.some(c => Math.abs(c[0] - x) < hw + 3.5 && Math.abs(c[1] - y) < hh + 3.5)
  && !DEGAGES.some(c => Math.abs(c[0] - x) < hw + 1.2 && Math.abs(c[1] - y) < hh + 1.2);
// [x, y, demi-largeur x, demi-hauteur y] et un cap de rendu (0 = face à +x).
export interface Furn { x: number; y: number; hw: number; hh: number; h: number }
// Le relevé tombe parfois de quelques décimètres sur la chaussée simplifiée du jeu : on cherche alors la position valide la
// plus proche, à 3 m au plus ; au-delà, l'objet est abandonné.
const furn = (tag: string, list: Furn[], circle = false) => {
  const out: Furn[] = [];
  for (const f0 of list) {
    let f: Furn | null = null;
    for (let r = 0; r <= 3 && !f; r += 0.25) for (let k = 0, n = r ? Math.ceil(r * 8) : 1; k < n && !f; k++) {
      const x = r1x(f0.x + r * det.cos(k * 2 * Math.PI / n)), y = r1x(f0.y + r * det.sin(k * 2 * Math.PI / n));
      if (boxOk(x, y, f0.hw, f0.hh)) f = { ...f0, x, y };
    }
    if (!f) continue;
    out.push(f); STATICS.push(circle ? { kind: 'circle', x: f.x, y: f.y, r: f.hw, tag } : { kind: 'box', x: f.x, y: f.y, hw: f.hw, hh: f.hh, tag });
  }
  return out;
};
// Bouches de métro : trémie dans le trottoir, garde-corps sur trois côtés, descente vers le mur. Rue Royale et avenue
// Gabriel : le long des façades (escalier dans le sens x) ; Orangerie : dans le mur des Tuileries (sens y), ramenée dans
// l'aire de jeu au pied du mur. h = direction de la descente.
// L'Orangerie s'écarte aussi le long de y à 1 m du candélabre voisin (T186) : entre eux et le bord de la place, 2 cm manquaient à un
// corps pour passer (0,84 m), et il y restait. Le candélabre garde sa place relevée.
const horsLampe = (x: number, y: number) => EDGE_LAMPS.reduce((v, [lx, ly]) =>
  Math.abs(lx - x) < 1.25 + LAMP_R && Math.abs(ly - v) < 3.4 + LAMP_R + 1 ? r1x(ly + (Math.sign(v - ly) || 1) * (3.4 + LAMP_R + 1)) : v, y);
export const METRO: Furn[] = furn('metro', OSM_METRO.map(([x, y]): Furn => x > WORLD.halfW - 3
  ? { x: WORLD.halfW - 1.3, y: horsLampe(WORLD.halfW - 1.3, y), hw: 1.25, hh: 3.4, h: Math.PI / 2 }
  : { x, y: Math.min(y, WORLD.halfH - 1.45) - 0.9, hw: 3.4, hh: 1.25, h: x < 0 ? Math.PI : 0 }));
export const MORRIS_COLS: Furn[] = furn('morris', MORRIS.map(([x, y]): Furn => ({ x, y: Math.min(y, WORLD.halfH - 0.75), hw: 0.68, hh: 0.68, h: 0 })), true);
export const SHELTERS: Furn[] = furn('shelter', BUS_SHELTERS.map(([x, y, d]): Furn => {
  const along = Math.abs(det.sin(d * Math.PI / 180)) > 0.5;      // abri allongé le long de y
  return { x, y, hw: along ? 0.75 : 2.3, hh: along ? 2.3 : 0.75, h: d * Math.PI / 180 };
}));
export const BUS_POLE_LIST: Furn[] = furn('buspole', BUS_POLES.map(([x, y]): Furn => ({ x, y, hw: 0.08, hh: 0.08, h: 0 })), true);
export const BINS: Furn[] = furn('bin', OSM_BINS.map(([x, y]): Furn => ({ x, y, hw: 0.22, hh: 0.22, h: 0 })), true);
// Arceaux vélos : une rangée de cinq, le long de x.
export const RACKS: Furn[] = furn('rack', OSM_BIKE_RACKS.map(([x, y]): Furn => ({ x, y, hw: 1.95, hh: 0.38, h: 0 })));
// Caméras dôme : sur leur mât quand il est dans l'aire de jeu et hors chaussée ; celles posées sur un candélabre ou un feu
// hors de l'aire de jeu restent du décor (CAMERAS_DECOR), sans collision.
export const CAMERAS: Furn[] = furn('camera', OSM_CAMERAS.filter(([x, y]) => inWorld(x, y, 0.2)).map(([x, y]): Furn => ({ x, y, hw: 0.1, hh: 0.1, h: 0 })), true);
export const CAMERAS_DECOR: [number, number][] = OSM_CAMERAS.filter(([x, y]) => !inWorld(x, y, 0.2));

// Poteaux des ballons cœur (T25) : demi-place piétonne (le long du terre-plein, axe des Tuileries) et terre-plein. Solides
// comme le reste du mobilier (un pied de 12 cm de rayon) ; ajoutés après le mobilier, aucun objet n'est déplacé pour eux.
export const BALLOON_SPOTS: [number, number][] = [[29, 12], [35, -64], [72, 4], [-7.5, 27]];
export const BAL_POST_R = 0.12;
for (const [x, y] of BALLOON_SPOTS) STATICS.push({ kind: 'circle', x, y, r: BAL_POST_R, tag: 'balpost' });

// ---------- Couches temporaires de l'automne-hiver 2026 (T16 D-6, docs/details-concorde.md §11) ----------
// Tout ce qui est provisoire sur la place réelle : emprises de chantier de la Ville (clôtures Heras sur plots béton),
// clôture le long du mur des Tuileries, panneau grillagé abandonné, tranchée ouverte du tunnel sud entre glissières béton,
// blocs de pierre anti-véhicules, barrières Vauban laissées de travers (renversables, dans makeProps). TEMP_LAYER = false
// retire tout d'un coup (collisions, mobilier renversable et rendu). Ajoutés après tout le reste : rien n'est déplacé pour eux.
export const TEMP_LAYER = true;
export const TEMP_TAGS = ['chantier', 'heras', 'tranchee', 'bloc'];
// Emprises de chantier [x0, x1, y0, y1] : positions et surfaces de l'open data « chantiers à Paris » (27 juil. 2026 →
// 31 mai 2027), recadrées pour rester hors chaussée, hors des files, des zones de promenade et du couloir du Tour (demi-place
// entre le terre-plein et les anciens fossés) ; un candélabre peut se retrouver dedans, jamais sous la clôture.
//  (27.4, 112.6) 257 m² → nord-est, sur l'ancien fossé et la demi-place ; (21.9, 120.0) 12 m² → petite emprise voisine ;
//  (12.8, 64.1) 72 m² et (11.5, -50.8) 188 m² → bandes le long du bord est du terre-plein, à côté des fontaines ;
//  (40.7, -104.5) 334 m² → ancien fossé sud-est. Celle de la rue Royale (1.1, 199.5) est hors de l'aire de jeu.
export const CHANTIERS: [number, number, number, number][] = TEMP_LAYER ? [[21, 35, 104, 117.2], [21.4, 24.8, 118.6, 121.2], [10.5, 16, 56, 72], [28, 45, -109, -95], [11.9, 16, -60, -44]] : [];
// Lignes de clôture Heras seules [x0, y0, x1, y1] (axe x ou y) : le long du mur des Tuileries (photo déc. 2025, x ≈ 105,
// y 60..130) et le panneau abandonné sur l'asphalte devant le pavillon de Lille (photo févr. 2026).
export const HERAS_LINES: [number, number, number, number][] = TEMP_LAYER ? [[104.8, 60.2, 104.8, 129.8], [63.05, 138.15, 66.45, 138.15]] : [];
export const HERAS_PANEL = 3.45, HERAS_HALF = 0.35;   // largeur d'un panneau ; demi-épaisseur au sol (plots béton)
// Tranchée ouverte du tunnel sud (voie sur berge, photos du 21 nov. 2026) : [-93..-24] × [-168..-152] dans le relevé,
// ramenée entre la file de candélabres de la promenade et la bande de promenade du bord du quai. Creusée dans le sol (rendu).
// Bord nord à y = -154 : la glissière (jusqu'à -153,35) passe à 0,5 m des pieds des candélabres (-152,3 et -152,5), pas dessous.
export const TRENCH = TEMP_LAYER ? { x0: -90, x1: -27, y0: -164.6, y1: -154.0, depth: 5.5 } : null;
// Glissières béton (profil Jersey, 0,6 m de base) posées à 0,05 m du vide tout autour : la collision s'arrête à leur face
// extérieure, TRENCH_J au-delà du bord du trou (temporaire.ts les dessine avec la même constante).
export const TRENCH_J = 0.65, TRENCH_JW = 0.3;   // débord extérieur ; demi-base d'une glissière
// Blocs de pierre cubiques par paires (anti-véhicules), trottoir nord devant l'hôtel de la Marine : [x, y]
export const STONE_BLOCKS: [number, number][] = TEMP_LAYER ? [[44.2, 167.6], [46.6, 167.6], [58.4, 167.6], [60.8, 167.6]] : [];
export const STONE_HALF = 0.3;
if (TEMP_LAYER) {
  for (const [x0, x1, y0, y1] of CHANTIERS) STATICS.push({ kind: 'box', x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: (x1 - x0) / 2 + 0.15, hh: (y1 - y0) / 2 + 0.15, tag: 'chantier' });
  for (const [x0, y0, x1, y1] of HERAS_LINES) STATICS.push({ kind: 'box', x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: Math.abs(x1 - x0) / 2 + HERAS_HALF, hh: Math.abs(y1 - y0) / 2 + HERAS_HALF, tag: 'heras' });
  if (TRENCH) STATICS.push({ kind: 'box', x: (TRENCH.x0 + TRENCH.x1) / 2, y: (TRENCH.y0 + TRENCH.y1) / 2, hw: (TRENCH.x1 - TRENCH.x0) / 2 + TRENCH_J, hh: (TRENCH.y1 - TRENCH.y0) / 2 + TRENCH_J, tag: 'tranchee' });
  for (const [x, y] of STONE_BLOCKS) STATICS.push({ kind: 'box', x, y, hw: STONE_HALF, hh: STONE_HALF, tag: 'bloc' });
}
// Barrières Vauban (2,2 m, renversables : mobilier d'index 4 dans makeProps) [x, y, cap] : groupes laissés de travers après
// les manifestations d'octobre et les démontages, au nord de la demi-place, près de la grille des Tuileries, et contre
// l'emprise nord-est.
export const VAUBAN_AT: [number, number, number][] = TEMP_LAYER ? [
  [30.2, 127.4, 0.05], [32.5, 127.6, -0.04], [34.7, 127.2, 0.12], [37.1, 127.9, 0.3], [39.2, 128.9, 0.62], [41.8, 127.0, -0.2],
  [90.2, 19.6, 0.42], [92.1, 21.0, 0.7], [94.6, 21.6, 0.08], [96.4, 23.4, 1.35], [91.0, 24.6, -0.3],
  [22.4, 102.7, 0.02], [24.8, 102.5, -0.1], [27.3, 102.9, 0.18],
] : [];
export const VAUBAN_HALF = 1.1, VAUBAN_R = 0.2;

// ---------- Ouvertures fermées (T33a) ----------
// Les quatre rues qui quittent la place finissaient sur la limite invisible de l'aire de jeu. Chacune est barrée par un obstacle
// visible et solide, posé sur la chaussée entre sa ligne et le bord du monde (rendu : client/src/temporaire.ts, mêmes positions) :
//  - rue Royale (nord) : une emprise de chantier de chaque côté ; au milieu, les quatre files automatiques
//    (x = ±1,6 et ±4,8) passent sous deux barrières levantes, de part et d'autre d'un îlot ;
//  - pont (sud) : séparateurs de voie rouges et blancs, sens interdit, chantier derrière ; au milieu, deux barrières (T121) ;
//  - grille des Tuileries (est) : la grille, fermée ;
//  - T501, angles est : deux barrières levantes chacun, sans circulation automatique ;
//  - avenue (ouest) : un autocar et une camionnette sans marque garés en travers, séparateurs autour, deux barrières entre eux.
// Mêmes règles pour tous : marcheur, promeneur, voiture d'un joueur ou voiture libre s'y arrêtent comme sur tout décor fixe.
// Seules les voitures automatiques en circulation (sur rails, sans collision avec le décor) font lever une barrière.
export const CLOSURE_Z: Record<string, number> = { 'ouv-chantier': 2.0, 'ouv-separateur': 2.0, 'ouv-pont': 2.0, 'ouv-grille': 3.4, 'ouv-autocar': 3.2, 'ouv-camionnette': 2.5, 'ouv-ilot': 1.0, 'ouv-lisse': 1.1 };
export const isClosure = (tag: string) => tag in CLOSURE_Z;
// Autocar (12 m) et camionnette (5,4 m), le long de y, dans les 3 m entre la ligne des trottoirs et le bord du monde.
export const BUS = { x: -105.1, y: 7.6, hw: 1.3, hh: 6.05 }, VAN = { x: -105.2, y: -10.45, hw: 1.05, hh: 2.75 };
export const SEP_W = -104.35;   // axe des séparateurs de l'avenue
export const SEP_END = EDGE.avenueHalf + 0.5;   // les lignes de séparateurs dépassent l'avenue de 0,5 m, bouchon compris
export const SORTIE_X = 105, SORTIE_Y = 165.2;   // T501 : milieu des barrières des sorties est (y et -y)
// [x, y, demi-largeur, demi-hauteur, étiquette]
export const CLOSURE_BOXES: [number, number, number, number, string][] = [
  [-8.95, 170.8, 2.45, 0.9, 'ouv-chantier'], [8.95, 170.8, 2.45, 0.9, 'ouv-chantier'], [0, 170.3, 0.3, 0.55, 'ouv-ilot'],
  // pont : de -168,6 jusqu'au bord du monde (-172) : un marcheur est borné à -171,58, aucun jour derrière le volume
  [-(EDGE.bridgeHalf + 6.5) / 2, -170.3, (EDGE.bridgeHalf - 6.5) / 2, 1.7, 'ouv-pont'], [(EDGE.bridgeHalf + 6.5) / 2, -170.3, (EDGE.bridgeHalf - 6.5) / 2, 1.7, 'ouv-pont'],
  // les armoires des deux barrières, qui restent quand les clôtures s'écartent (B1246)
  [-6.7, -170.3, 0.25, 0.3, 'ouv-ilot'], [6.7, -170.3, 0.25, 0.3, 'ouv-ilot'],
  [0, -170.3, 0.3, 0.55, 'ouv-ilot'],
  [106.3, 0, 0.19, EDGE.gateHalf - 0.3, 'ouv-grille'],   // dans le plan du mur des Tuileries, qui commence au bord du monde ; 30 cm de moins à chaque bout pour dégager les bornes d'angle (personne ne passe dans 30 cm)
  [BUS.x, BUS.y, BUS.hw, BUS.hh, 'ouv-autocar'], [VAN.x, VAN.y, VAN.hw, VAN.hh, 'ouv-camionnette'],
  // entre l'autocar et la camionnette : îlot des barrières et les deux bouts qui les joignent aux véhicules
  [-106, -3.3, 0.45, 0.3, 'ouv-ilot'], [SEP_W, (BUS.y - BUS.hh + 0.8) / 2, 0.35, (BUS.y - BUS.hh - 0.8) / 2, 'ouv-separateur'],
  [SEP_W, (VAN.y + VAN.hh - 7.4) / 2, 0.35, (-7.4 - VAN.y - VAN.hh) / 2, 'ouv-separateur'],
  [SEP_W, (BUS.y + BUS.hh + SEP_END) / 2, 0.35, (SEP_END - BUS.y - BUS.hh) / 2, 'ouv-separateur'],
  [SEP_W, (VAN.y - VAN.hh - SEP_END) / 2, 0.35, (VAN.y - VAN.hh + SEP_END) / 2, 'ouv-separateur'],
  // bouchons aux deux bouts, du séparateur au bord du monde : personne ne se glisse derrière la ligne depuis le trottoir
  [(SEP_W - 0.35 - WORLD.halfW) / 2, EDGE.avenueHalf + 0.25, (WORLD.halfW + SEP_W - 0.35) / 2, 0.25, 'ouv-separateur'],
  [(SEP_W - 0.35 - WORLD.halfW) / 2, -EDGE.avenueHalf - 0.25, (WORLD.halfW + SEP_W - 0.35) / 2, 0.25, 'ouv-separateur'],
  // T501, sorties est : îlot entre les deux lisses, et les armoires au pied de chacune (jusqu'au bord du monde : aucun jour au bout)
  ...[1, -1].flatMap((s): [number, number, number, number, string][] => [[SORTIE_X, s * SORTIE_Y, 0.55, 0.3, 'ouv-ilot'], [SORTIE_X, s * 158.7, 0.25, 0.22, 'ouv-ilot'], [SORTIE_X, s * 171.73, 0.25, 0.27, 'ouv-ilot']]),
];
for (const [x, y, hw, hh, tag] of CLOSURE_BOXES) STATICS.push({ kind: 'box', x, y, hw, hh, tag });
// T280 : bornes amovibles en travers du portail des Tuileries, côté place (supposées : aucune sur les photos de la vraie grille) :
// elles donnent à voir pourquoi une voiture s'arrête au seuil du jardin, à pied seulement. Un marcheur passe entre elles (jeu de
// 1,3 m) ; pour les véhicules chacune est plus large (`rv`), sans quoi la moto, aussi fine qu'un marcheur, passait.
export const BORNES_GRILLE = { x: 105.45, y: [-2.2, -0.75, 0.75, 2.2], r: 0.1, rv: 0.55 };
for (const y of BORNES_GRILLE.y) STATICS.push({ kind: 'circle', x: BORNES_GRILLE.x, y, r: BORNES_GRILLE.r, rv: BORNES_GRILLE.rv, tag: 'borne-grille' });
// Barrières levantes : deux lisses par ouverture empruntée (rue Royale, pont, avenue), de l'îlot (à x0 de l'axe) au pied de
// l'armoire (x1). n : direction de sortie ; la droite de n est le côté des files qui sortent (on roule à droite).
// Lisse 2·porte + côté : côté 0 = files qui rentrent, côté 1 = files qui sortent. La levée ne dépend que de la position des
// voitures automatiques en circulation (état possédé par le serveur en ligne, donc le même sur tous les téléphones) :
// u = distance signée le long du sens de marche, négative avant la lisse. La lisse monte quand une voiture arrive entre
// rise[0] et rise[1], reste levée jusqu'à fall[0] après la lisse, est redescendue à fall[1].
export const GATE = { y: 170.3, x0: 0.3, x1: 6.5, thick: 0.2, rise: [-20, -9], fall: [5, 14], drop: 0.8, lever: 0.5, deep: 3 };
// reach : écart à l'axe jusqu'où une voiture compte (à l'avenue elle arrive en tournant depuis la chaussée ouest)
export const GATES = [
  { x: 0, y: GATE.y, nx: 0, ny: 1, x1: GATE.x1, pivot: 6.7, reach: GATE.x1 },
  { x: 0, y: -GATE.y, nx: 0, ny: -1, x1: GATE.x1, pivot: 6.7, reach: GATE.x1 },
  { x: -106, y: -3.3, nx: -1, ny: 0, x1: 3.85, pivot: 4, reach: 10 },
  // T501 : rue de Rivoli (rang 3) et quai (rang 4). Aucune file automatique n'y passe : fermées tant qu'aucun lieu ne porte leur rang
  { x: SORTIE_X, y: SORTIE_Y, nx: 1, ny: 0, x1: 6.3, pivot: 6.5, reach: 6.3 }, { x: SORTIE_X, y: -SORTIE_Y, nx: 1, ny: 0, x1: 6.3, pivot: 6.5, reach: 6.3 },
];
export interface GateCar { gone: number; st: { x: number; y: number } }
export function gateTarget(arm: number, cars: readonly GateCar[]): number {
  const g = GATES[arm >> 1], sg = arm & 1 ? 1 : -1; let best = 0;
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i], dx = c.st.x - g.x, dy = c.st.y - g.y, v = (dx * g.ny - dy * g.nx) * sg; if (c.gone !== 0 || v < 0 || v > g.reach) continue;
    const u = (dx * g.nx + dy * g.ny) * sg, k = u < 0 ? (u - GATE.rise[0]) / (GATE.rise[1] - GATE.rise[0]) : (GATE.fall[1] - u) / (GATE.fall[1] - GATE.fall[0]);
    if (k > best) best = k;
  }
  return Math.min(1, best);
}
// Levée courante de chaque lisse (0 = baissée, 1 = levée) et son volume de collision, mis à jour par stepClosures. Le volume va
// de sa face côté place jusqu'au-delà du bord du monde : baissée, la face est sur la ligne ; quand la lisse se lève, la face
// recule jusqu'au bord du monde (plus rien à heurter) ; quand elle redescend, la face revient et repousse doucement vers la
// place ce qui s'était avancé dessous (jamais de corps coincé derrière, jamais de saut : la descente dure au moins `drop` s,
// même si la voiture automatique disparaît d'un coup, prise par quelqu'un).
export const GATE_LIFT: number[] = GATES.flatMap(() => [0, 0]);
// T190 : levée minimale imposée à une porte, quelles que soient les voitures : 1 tant que sa zone est ouverte (les deux lisses
// restent levées pour tous et leur volume disparaît), une petite valeur qui bat pendant que la zone se charge (signe « ça ouvre »).
export const PORTE_MIN: number[] = GATES.map(() => 0);
const GATE_BOX = GATE_LIFT.map(() => ({ kind: 'box' as const, x: 0, y: 0, hw: 0, hh: 0, tag: 'ouv-lisse' }));
export function setGate(arm: number, lift: number): void {
  const g = GATES[arm >> 1], sg = arm & 1 ? 1 : -1, k = lift * lift * (3 - 2 * lift);
  const edge = (g.nx ? WORLD.halfW : WORLD.halfH) - (g.x * g.nx + g.y * g.ny), near = -GATE.thick / 2 + (edge + GATE.thick / 2) * k, far = edge + GATE.deep;
  const along = (near + far) / 2, across = sg * (GATE.x0 + g.x1) / 2, ha = (far - near) / 2, hc = (g.x1 - GATE.x0) / 2, b = GATE_BOX[arm];
  GATE_LIFT[arm] = lift; b.x = g.x + g.nx * along + g.ny * across; b.y = g.y + g.ny * along - g.nx * across;
  b.hw = g.nx ? ha : hc; b.hh = g.nx ? hc : ha;
  // porte tenue ouverte et lisse levée : plus de volume du tout (au-delà du bord, c'est la zone)
  if (PORTE_MIN[arm >> 1] >= 1 && lift >= 1) { b.x = 0; b.y = -4000; b.hw = 0; b.hh = 0; }
}
/** Somme qui change dès qu'une lisse bouge (gisant.ts : un corps posé dessous se réveille). */
export const leveesLisses = (): number => { let n = PONT.levee; for (let i = 0; i < GATE_LIFT.length; i++) n = n * 3 + GATE_LIFT[i]; return n; };
// T192 : portail à deux vantaux de la grille des Tuileries. `min` : signe pendant le chargement (les vantaux bougent, rien ne
// s'ouvre) ; `cible` 1 tant que la zone est ouverte. La boîte fermée ne laisse place aux grilles fixes et aux vantaux rabattus
// qu'une fois le portail grand ouvert : personne ne passe au travers d'un vantail encore en travers.
export const GRILLE = { levee: 0, cible: 0, min: 0, duree: 1.2 };
export const PORTAIL = { x: 106.3, demi: 3.1 };
let ouvertes: StaticShape[] | null = null, fermee: { b: BoxShape; s: BoxShape } | null = null;
function poserGrille(ouverte: boolean): void {
  if (ouverte === !!ouvertes) return;
  if (!fermee) fermee = { b: STATICS.find(o => o.tag === 'ouv-grille') as BoxShape, s: SOLIDS.find(o => o.tag === 'ouv-grille') as BoxShape };
  if (ouverte) {
    const H = fermee.b.hh, P = PORTAIL, c = (x: number, y: number, hw: number, hh: number): BoxShape => ({ kind: 'box', x, y, hw, hh, tag: 'ouv-grille' });
    ouvertes = [-1, 1].flatMap(k => [c(fermee!.b.x, k * (H + P.demi - 0.16) / 2, fermee!.b.hw, (H - P.demi + 0.16) / 2), c(P.x + P.demi / 2, k * (P.demi + 0.02), P.demi / 2, 0.08)]);
    fermee.b.y = fermee.s.y = -4000;
    for (const b of ouvertes) { STATICS.push(b); SOLIDS.push({ ...b, z: CLOSURE_Z['ouv-grille'] }); }
  } else {
    fermee.b.y = fermee.s.y = 0;
    for (const b of ouvertes!) STATICS.splice(STATICS.indexOf(b), 1);
    for (let i = SOLIDS.length - 1; i >= 0; i--) if (SOLIDS[i].tag === 'ouv-grille' && SOLIDS[i] !== fermee.s) SOLIDS.splice(i, 1);
    ouvertes = null;
  }
}
// B1246 : clôtures du pont. Porte tenue ouverte, celles des deux trottoirs glissent hors du pont (`glisse` m), puis se rangent contre le
// bord du quai (`recul` m) ; elles reviennent quand la porte se referme. À l'aller leur volume suit le dessin (client/src/decor/portail.ts)
// et pousse ce qu'il rencontre ; au retour il avance du bord du monde vers la place, comme une lisse : personne n'est balayé ni coincé.
// En route il porte l'étiquette des lisses (dans toutes les cases de la grille, ignoré des chemins) ; arrêté, c'est un décor fixe neuf :
// les caches bâtis sur STATICS le relisent.
export const PONT = { levee: 0, duree: 4, glisse: 12.5, recul: 1.9 };
const doux = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
export const glissePont = (l: number): number => PONT.glisse * doux(l / 0.85);
export const reculPont = (l: number): number => PONT.recul * doux((l - 0.7) / 0.3);
let clotures: { b: BoxShape; s: SolidShape }[] | null = null;
function pasPont(dt: number): void {
  const vers = PORTE_MIN[1] >= 1 ? 1 : 0, avant = PONT.levee; if (avant === vers) return;
  const l = PONT.levee = vers ? Math.min(1, avant + dt / PONT.duree) : Math.max(0, avant - dt / PONT.duree);
  const arret = l === vers, neuf = arret || avant === 1 - vers;
  // ce que le volume laisse libre entre sa face et la ligne fermée (3,4 m jusqu'au bord du monde), et son écart de côté
  const jeu = vers ? 1.8 * reculPont(l) / PONT.recul : 3.4 * l, cote = vers ? glissePont(l) : 0;
  clotures ??= STATICS.filter(o => o.tag === 'ouv-pont').map(o => ({ b: o as BoxShape, s: SOLIDS.find(q => q.tag === o.tag && q.x === o.x)! }));
  for (const [k, c] of clotures.entries()) {
    const sg = k ? 1 : -1;
    if (neuf) {
      const b: BoxShape = { ...c.b, tag: arret ? 'ouv-pont' : 'ouv-lisse' }, s: SolidShape = { ...b, z: CLOSURE_Z['ouv-pont'] };
      STATICS[STATICS.indexOf(c.b)] = b; SOLIDS[SOLIDS.indexOf(c.s)] = s; c.b = b; c.s = s; mouvements++;
    }
    const s = c.s as BoxShape; c.b.x = s.x = sg * ((EDGE.bridgeHalf + 6.5) / 2 + cote); c.b.y = s.y = -170.3 - jeu / 2; c.b.hh = s.hh = 1.7 - jeu / 2;
  }
}
export function stepClosures(cars: readonly GateCar[], dt: number): void {
  const vers = Math.max(GRILLE.cible, GRILLE.min), pas = dt / GRILLE.duree;
  GRILLE.levee = vers > GRILLE.levee ? Math.min(vers, GRILLE.levee + pas) : Math.max(vers, GRILLE.levee - pas);
  poserGrille(GRILLE.cible >= 1 && GRILLE.levee >= 1);
  pasPont(dt);
  for (let arm = 0; arm < GATE_LIFT.length; arm++) setGate(arm, Math.max(Math.min(Math.max(gateTarget(arm, cars), PORTE_MIN[arm >> 1]), GATE_LIFT[arm] + dt / GATE.lever), GATE_LIFT[arm] - dt / GATE.drop));
}
GATE_LIFT.forEach((_, arm) => setGate(arm, 0)); STATICS.push(...GATE_BOX);

// ---------- Densité (T39) : voitures garées, trottinettes ----------
// Voitures garées le long des bordures : sur la chaussée, contre un trottoir, un refuge, un ancien fossé ou le terre-plein, hors de
// portée des files (aucune voiture automatique ne les frôle), loin des points d'apparition, des pièces et du mobilier. Fixes et
// solides (trois cercles le long de la caisse) : on ne peut pas les prendre (seules les voitures de la circulation le peuvent, T21).
export interface Parked { x: number; y: number; h: number; model: number; color: number; /** T300 : sa voiture est sortie, la place est libre */ vide?: boolean }
export const PARKED_R = 0.95, PARKED_OFF = 1.35;
const awayFrom = (x: number, y: number, d: number) => !CAR_SPAWNS_AVANT.some(c => det.hypot(c[0] - x, c[1] - y) < d + 4)
  && !DEGAGES.some(c => det.hypot(c[0] - x, c[1] - y) < d + 1.5) && !COINS.some(c => det.hypot(c[0] - x, c[1] - y) < d + 1.5);
// T121 : places figées. Elles étaient cherchées le long des files ; les nouvelles files les déplaçaient (deux dans la bouche du
// pont) et changeaient ce qu'on grimpe. Valeurs relevées sur la base d'avant ; densite.test.ts et trafic.test.ts les vérifient.
export const PARKED: Parked[] = ([
  [-91.5, -56.1, -1.5726875774950788, 1, 7], [-51.68, -129.65, -0.005612288238141622, 0, 7], [54.5, 162.95, 3.141592653589793, 1, 0],
  [-74.03, 124.49, -2.3002326948497167, 1, 9], [-91.67, 46.78, -1.5428578214417004, 1, 5], [-91.49, -50.4, -1.5726875774950788, 0, 3],
  [-51.75, -142.75, -0.005612288238141622, 1, 6], [48.5, 162.95, 3.141592653589793, 0, 2], [-86.4, 135.56, -2.3002326948497167, 0, 8],
  [-91.58, 52.49, -1.5428578214416981, 0, 1],
] as const).map(([x, y, h, model, color]) => ({ x, y, h, model, color }));
for (const c of PARKED) for (const o of [-PARKED_OFF, 0, PARKED_OFF]) STATICS.push({ kind: 'circle', x: c.x + det.cos(c.h) * o, y: c.y + det.sin(c.h) * o, r: PARKED_R, tag: 'garee' });
// Trottinettes en libre-service rangées près des arceaux vélos : solides et scellées (jamais renversées). Chacune n'est gardée que
// si elle tient hors chaussée, loin des files et du reste (boxOk). Pas de kiosque : aucun n'existe sur la place réelle (T16 D-3).
export const SCOOTER_R = 0.3;
const nearOk = (x0: number, y0: number, hw: number, reach: number): [number, number] | null => {
  for (let r = 0; r <= reach; r += 0.5) for (let k = 0, n = r ? Math.ceil(r * 6) : 1; k < n; k++) {
    const x = Math.round((x0 + r * det.cos(k * 2 * Math.PI / n)) * 10) / 10, y = Math.round((y0 + r * det.sin(k * 2 * Math.PI / n)) * 10) / 10;
    if (boxOk(x, y, hw, hw) && awayFrom(x, y, hw + 1)) return [x, y];
  }
  return null;
};
export const SCOOTERS: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  const rows: [number, number, number][] = RACKS.map((q): [number, number, number] => [q.x, q.y + 1.5, Math.PI / 2]);
  rows.forEach(([x0, y0, h], ri) => {
    const q = nearOk(x0, y0, 1.1, 4); if (!q || out.length > 20) return;
    for (let k = 0; k < 3 + ri % 3; k++) { const x = Math.round((q[0] + (k - 1.5) * 0.62 * det.sin(h)) * 100) / 100, y = Math.round((q[1] - (k - 1.5) * 0.62 * det.cos(h)) * 100) / 100;
      if (boxOk(x, y, SCOOTER_R, SCOOTER_R)) out.push([x, y, h + ((k * 5 + ri) % 3 - 1) * 0.12]); }
  });
  return out;
})();
for (const [x, y] of SCOOTERS) STATICS.push({ kind: 'circle', x, y, r: SCOOTER_R, tag: 'scooter' });
// T563 : trois vélos par rangée d’arceaux, du côté opposé aux trottinettes, roue arrière aux arceaux (on repart droit devant). Des engins (trottinette.ts),
// pas des solides d'ici : leurs ronds vont et viennent avec eux.
export const VELOS_PLACE: [number, number, number][] = RACKS.flatMap(r => [-1.2, 0, 1.2].map((dx): [number, number, number] => [r.x + dx, r.y - 1.3, -Math.PI / 2]));

// ---------- Détails de la place réelle (T123, B25) ----------
// Ajoutés après tout le reste : rien n'est déplacé pour eux (voitures garées, trottinettes, mobilier renversable inchangés).
// Mâts des projecteurs LED de 8,2 m aux trémies du tunnel sud (inventaire « Paris éclairage », docs/details-concorde.md §6 :
// x -82..-105, y -117..-135 et autour de (0, -152)) : trois sur le trottoir ouest, deux sur les trottoirs qui encadrent
// l'accès au pont (pas sur le refuge central : ils barraient la vue de l'obélisque vers le palais de l'autre rive).
// Solides (pied de 12 cm), validés comme le reste du mobilier (hors chaussée, loin des files et des autres objets).
export const MATS_LED: Furn[] = furn('mat', ([[-103.85, -118], [-103.85, -127], [-103.85, -136], [-22, -150], [24, -150]] as [number, number][])
  .map(([x, y]): Furn => ({ x, y, hw: 0.12, hh: 0.12, h: 0 })), true);
// Barrières Vauban rangées debout, serrées et enchaînées, contre la clôture du mur des Tuileries (relevé D-6 : « stockées
// empilées et enchaînées ») : [x, y, nombre], le long de y. Solides et fixes (les barrières isolées de VAUBAN_AT se renversent,
// pas un paquet enchaîné). Hors des zones de promenade : la zone 15 s'arrête à x = 99,5. Franchis à pied avec la clôture
// (classe « fin » de shared/escalade.ts).
export const PILE = { long: 1.25, pas: 0.055, pied: 0.5 };   // demi-longueur (le long de y) ; pas entre deux barrières ; longueur d'un pied
/** Demi-épaisseur d'un paquet de `n` barrières, pieds compris, à 3 cm près. */
export const pileEp = (n: number) => PILE.pied / 2 + (n - 1) / 2 * PILE.pas + 0.03;
export const VAUBAN_PILES: [number, number, number][] = TEMP_LAYER ? ([[77.5, 8], [118.4, 5]] as [number, number][])
  .map(([y, n]): [number, number, number] => [r1x(HERAS_LINES[0][0] - HERAS_HALF - 0.05 - pileEp(n)), y, n]) : [];
for (const [x, y, n] of VAUBAN_PILES) STATICS.push({ kind: 'box', x, y, hw: pileEp(n), hh: PILE.long, tag: 'pile' });

// La terrasse du serveur vexé (T856b) : son guéridon et une chaise
STATICS.push({ kind: 'circle', x: TABLE.x, y: TABLE.y, r: TABLE.r, tag: 'gueridon' }, { kind: 'circle', x: CHAISE.x, y: CHAISE.y, r: CHAISE.r, tag: 'chaise' });

// ---------- Hauteurs du décor fixe (T25, vol au ballon) ----------
// Au sol, seul le pied compte (STATICS). En l'air, un corps plus bas que le haut d'un objet s'y heurte ; plus haut, il le
// survole. Hauteur du pied de chaque famille (m, d'après les maillages de client/src/scene.ts et ornements.ts) :
export const STATIC_Z: Record<string, number> = {
  obelisk: 1.0,       // marches et plateforme (9,2 m de côté)
  fountain: 1.1,      // margelle du bassin
  pavilion: 6.6,      // toit-terrasse du pavillon (6,6 m de côté)
  lamp: 9.6,          // colonnes rostrales, lanterne comprise
  balustrade: 1.2, edgelamp: 5.0, metro: 1.2, morris: 3.6, shelter: 2.6, buspole: 2.6, bin: 1.0, rack: 0.9, camera: 4.3, balpost: 1.3,
  truck: 3.5,         // camion à crêpes (T26) : toit à 2,85 m, enseigne jusqu'à 3,5 m
  scene: 1.35, enceinte: 2.3, cabine: 2.45, mosaique: MOSAIQUE_H,   // cabine : toit des toilettes de chantier (T64a)   // plateau du concert (T24) et enceintes empilées
  looping: 3.2, bequille: 8, panneau: 2.9,
  garee: 1.5, scooter: 1.15,   // voitures garées, trottinettes (T39)
  mat: 8.2, pile: 1.15,   // mâts des projecteurs LED, barrières Vauban rangées (T123)
  gueridon: TABLE.z, chaise: CHAISE.z,
  'borne-grille': 0.9,   // T280
  chantier: 2.0, heras: 2.0, tranchee: 0.85, bloc: 0.6,   // clôtures Heras, glissières de la tranchée, blocs de pierre (T16 D-6)
};
Object.assign(STATIC_Z, CLOSURE_Z);   // fermetures des ouvertures (T33a)
export const staticZ = (s: StaticShape) => STATIC_Z[s.tag] ?? 3;
// Parties hautes plus étroites que le pied (ne comptent qu'en vol : au sol, le pied plus large arrête déjà le corps).
/** z : sommet ; z0 : dessous d'un solide en hauteur seulement (B610), absent : il part du sol. */
export type SolidShape = StaticShape & { z: number; z0?: number };
const fountainK = (r: number) => r / 9.9;   // échelle du maillage des fontaines (scene.ts : FS)
export const STATICS_UP: SolidShape[] = [
  { kind: 'box', x: 0, y: 0, hw: 2.3, hh: 2.3, tag: 'obelisk', z: 6.0 },          // piédestal de granit (4,1 à 4,6 m de côté)
  { kind: 'circle', x: 0, y: 0, r: 1.3, tag: 'obelisk', z: 28.5 },                // fût et pyramidion
  ...STATICS.filter(s => s.tag === 'pavilion').map((s): SolidShape => ({ ...(s as BoxShape), hw: 1.3, hh: 1.3, z: 10 })),   // statue assise, tournée comme le pavillon
  ...STATICS.flatMap((s): SolidShape[] => s.kind !== 'circle' || s.tag !== 'fountain' ? [] : [
    { kind: 'circle', x: s.x, y: s.y, r: 7.0 * fountainK(s.r), tag: 'fountain', z: 3.1 },   // figures sur rochers dans le bassin
    { kind: 'circle', x: s.x, y: s.y, r: 4.3 * fountainK(s.r), tag: 'fountain', z: 4.2 },   // vasque basse
    { kind: 'circle', x: s.x, y: s.y, r: 2.2 * fountainK(s.r), tag: 'fountain', z: 8.0 },   // vasque haute et couronnement
  ]),
  // Concert (T24) : portique au fond du plateau (deux tours et la poutre des projecteurs, client/src/concert.ts)
  { kind: 'box', x: STAGE.x, y: STAGE.y - STAGE.hh + 0.35, hw: STAGE.hw, hh: 0.35, tag: 'scene', z: 6.6 },
  // T532 : instruments, retours et barres lumineuses (l'escalade les lit : on ne les traverse pas là-haut)
  ...Object.values(SUR_SCENE).map(({ h, ...b }): SolidShape => ({ kind: 'box', ...b, tag: 'scene', z: STAGE.z + h })),
];
// Tout le décor solide en vol : pieds (avec leur hauteur) et parties hautes
export const SOLIDS: SolidShape[] = [...STATICS.map(s => ({ ...s, z: staticZ(s) })), ...STATICS_UP];
// T190 : une zone ouverte pose ses solides (marche, voitures, escalade : STATICS ; vol au ballon : SOLIDS), son aire et ses
// trottoirs (zones.ts), et tient sa porte levée ; fermée, tout est retiré et les lisses redescendent d'elles-mêmes. Sans effet si
// c'est déjà fait. Le client n'appelle `fermerZone` ni avec son joueur ni avec rien de mobile dans la zone (T195, zones/cycle.ts).
export function ouvrirZone(z: ZoneSim, porte: number): void {
  if (zoneOuverte(z.nom)) return;
  // T1240 : une grille abîmée lève ici, avant que rien ne soit posé
  if (z.relief) poserReliefNomme(reliefDeGrille(z.nom, z.relief));
  inscrire(z); for (const b of z.solides) {
    // T192 : tout entier au-delà de la place dans une zone à pied : aucune voiture ne peut l'atteindre (car.ts l'ignore)
    if (z.pietons) { const e = b.kind === 'circle' ? b.r : b.hw + b.hh; if ((Math.abs(b.x) - e > WORLD.halfW || Math.abs(b.y) - e > WORLD.halfH) && !voituresPres(b.x, b.y, e)) b.horsVoitures = true; }
    STATICS.push(b); SOLIDS.push(b);
  }
  // T286 : en hauteur seulement, la caméra (et le vol) les voient, ni la marche ni les voitures
  for (const b of z.dessus ?? []) SOLIDS.push(b);
  if (porte === -1) GRILLE.cible = 1; else if (porte >= 0) PORTE_MIN[porte] = 1;   // T381 : entre deux zones (-2), rien à lever ici
}
export function fermerZone(nom: string, porte: number): void {
  const z = desinscrire(nom); retirerRelief(nom);
  // la grille se referme pour la simulation dans le pas (son aire vient de partir) ; les vantaux reviennent en 1,2 s à l'image
  if (porte === -1) { GRILLE.cible = 0; poserGrille(false); } else if (porte >= 0) PORTE_MIN[porte] = 0;
  if (!z) return;
  for (const b of z.solides) { let i = STATICS.indexOf(b); if (i >= 0) STATICS.splice(i, 1); i = SOLIDS.indexOf(b); if (i >= 0) SOLIDS.splice(i, 1); }
  for (const b of z.dessus ?? []) { const i = SOLIDS.indexOf(b); if (i >= 0) SOLIDS.splice(i, 1); }
}

// T300 : retirer ou reposer les ronds d'une voiture garée qu'on prend. Les caches bâtis sur STATICS lisent `revSolides` (la longueur
// seule ne suffit pas : un retrait puis une pose la laissent identique).
let mouvements = 0;
export const revSolides = (): number => STATICS.length + 65536 * mouvements;
const retires = new WeakMap<StaticShape, SolidShape | null>();
/** Sans effet si c'est déjà fait. Le même rond est dans SOLIDS (vol, caméra), en copie pour la place de la Concorde. */
export function poserRonds(ronds: readonly StaticShape[], present: boolean): void {
  for (const b of ronds) {
    if (present === !retires.has(b)) continue;
    mouvements++;
    if (present) { const s = retires.get(b); retires.delete(b); STATICS.push(b); if (s) SOLIDS.push(s); continue; }
    const i = STATICS.indexOf(b), k = SOLIDS.findIndex(s => s === b || (s.tag === b.tag && s.x === b.x && s.y === b.y));
    if (i >= 0) STATICS.splice(i, 1);
    retires.set(b, k >= 0 ? SOLIDS.splice(k, 1)[0] : null);
  }
}

/** T326 : un rond mobile (trottinette laissée ailleurs) change de place ; le même dans STATICS et SOLIDS, grille refaite. */
export function deplacerRond(b: StaticShape, x: number, y: number): void {
  poserRonds([b], false);
  const s = retires.get(b); b.x = x; b.y = y; if (s) { s.x = x; s.y = y; }
  poserRonds([b], true);
}

// La grille des objets fixes : qui cherche ce qu'un corps ou une voiture touche ne parcourt que ceux de sa case (T62b, B1111).
/** Étiquette des boîtes d'eau d'un bassin. */
export const BASSIN = 'zone-bassin';
/** Une case garde tout ce qui est à moins de GRID_M d'un corps (rayon 0,42 m) : poussé moins loin, il n'a rien de plus à essayer. */
export const GRID_M = 2;
const PORTEE = GRID_M + 0.42;
/** Rangs dans STATICS des objets à moins de PORTEE (2,42 m) de (x, y), et d'autres un peu plus loin ; null hors de la grille : tous. */
export function fixesPres(x: number, y: number): readonly number[] | null {
  // le dernier objet : autant retirés que posés (le festival, puis Noël) laisse la longueur telle quelle
  if (gridN !== revSolides() || gridA !== revAires() || gridFin !== STATICS[STATICS.length - 1]) buildGrid();
  const gx = Math.floor((x + GRID_OX) / GRID_C) + gridI, gy = Math.floor((y + GRID_OY) / GRID_C) + gridJ;
  return gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H ? grid[gy * GRID_W + gx] : null;
}
/** Un objet fixe, de centre à moins de 8 m sur chaque axe, est-il à moins de r m (GRID_M au plus) de (x, y) ? Comme `STATICS.some`, sans
 *  tout parcourir (T1202). */
export function fixeContre(x: number, y: number, r: number): boolean {
  const pres = fixesPres(x, y);
  for (let k = 0, n = pres ? pres.length : STATICS.length; k < n; k++) { const o = STATICS[pres ? pres[k] : k]; if (Math.abs(o.x - x) < 8 && Math.abs(o.y - y) < 8 && staticGap(o, x, y) < r) return true; }
  return false;
}
// Grille des objets fixes : cases de GRID_C m ; un objet est dans chaque case que touche sa boîte élargie de PORTEE.
// Les lisses de la rue Royale (tag ouv-lisse) changent de taille en jeu : elles sont dans toutes les cases. Reconstruite si STATICS grandit.
// T195, T381 : la grille couvre aussi les zones ouvertes (shared/zones.ts `AIRES`), par rangées de cases ajoutées de chaque côté de
// celle de la place (`gridI`, `gridJ` : cases ajoutées à l'ouest et au sud), dont les cases ne bougent pas ; refaite quand une zone s'ouvre ou se ferme (dans le pas de
// simulation qui suit, pas dans le chantier de la zone : durée dans docs/lieux/moteur.md).
const GRID_C = 4, GRID_OX = WORLD.halfW + 40, GRID_OY = WORLD.halfH + 40, GRID_W0 = Math.ceil(2 * GRID_OX / GRID_C), GRID_H0 = Math.ceil(2 * GRID_OY / GRID_C);
/** Cases à portée d'un bassin : ailleurs `ecartBassin` répond sans rien parcourir (B1091). */
export const mouillees = new Set<readonly number[]>();
let grid: number[][] = [], gridN = -1, gridA = -1, GRID_W = GRID_W0, GRID_H = GRID_H0, gridI = 0, gridJ = 0, gridFin: StaticShape | undefined;
function buildGrid(): void {
  GRID_W = GRID_W0; GRID_H = GRID_H0; gridI = gridJ = 0;
  for (let i = 0; i < AIRES.length; i++) {
    const b = AIRES[i];
    GRID_W = Math.max(GRID_W, Math.ceil((b.x + halfX(b) + 40 + GRID_OX) / GRID_C)); GRID_H = Math.max(GRID_H, Math.ceil((b.y + halfY(b) + 40 + GRID_OY) / GRID_C));
    gridI = Math.max(gridI, Math.ceil((halfX(b) + 40 - b.x - GRID_OX) / GRID_C)); gridJ = Math.max(gridJ, Math.ceil((halfY(b) + 40 - b.y - GRID_OY) / GRID_C));
  }
  GRID_W += gridI; GRID_H += gridJ; const ox = GRID_OX + gridI * GRID_C, oy = GRID_OY + gridJ * GRID_C;
  // T1241 : une case qu'aucun objet à elle ne touche garde la liste `commune` (les lisses, ou rien), la même partout : loin de la place la grille
  // en a des dizaines de milliers. `prises` : les cases qui ont leur liste. Contenu et ordre sont ceux d'une liste par case.
  const commune: number[] = [], prises: number[][] = [];
  grid = new Array<number[]>(GRID_W * GRID_H).fill(commune); mouillees.clear(); gridN = revSolides(); gridA = revAires(); gridFin = STATICS[STATICS.length - 1];
  for (let i = 0; i < STATICS.length; i++) {
    const sh = STATICS[i], e = PORTEE + 1e-3;
    if (sh.tag === 'ouv-lisse') { commune.push(i); for (const l of prises) l.push(i); continue; }
    const hw = sh.kind === 'circle' ? sh.r : halfX(sh), hh = sh.kind === 'circle' ? sh.r : halfY(sh);
    const ax = Math.max(0, Math.floor((sh.x - hw - e + ox) / GRID_C)), bx = Math.min(GRID_W - 1, Math.floor((sh.x + hw + e + ox) / GRID_C));
    const ay = Math.max(0, Math.floor((sh.y - hh - e + oy) / GRID_C)), by = Math.min(GRID_H - 1, Math.floor((sh.y + hh + e + oy) / GRID_C));
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) { const k = y * GRID_W + x; if (grid[k] === commune) prises.push(grid[k] = [...commune, i]); else grid[k].push(i); if (sh.tag === BASSIN) mouillees.add(grid[k]); }
  }
}

// Zones de promenade des piétons d'ambiance [xmin, xmax, ymin, ymax] : terre-plein, intérieur des huit anciens fossés,
// trottoirs nord et sud, et (zones 13 à 18) la demi-place est piétonne : le long du terre-plein, sur l'axe vers la grille
// des Tuileries, le long du trottoir est, et au nord et au sud entre les anciens fossés et la chaussée.
export const PED_ZONES: [number, number, number, number][] = [
  [-ISLAND.hw + 3.5, ISLAND.hw - 3.5, -55, 55],
  [58, 83, 17, 80], [-83, -58, 17, 80], [58, 83, -62, -17], [-83, -58, -80, -17],   // fossé sud-est : au nord du concert (T24)
  [36, 58, 110, 120], [-58, -36, 110, 120], [36, 58, -120, -110], [-58, -36, -120, -110],
  [39.5, 102, 165.5, 170], [-102, -39.5, 165.5, 170], [22, 102, -170, -165.5], [-102, -22, -170, -165.5],
  [19, 48, -78, 78], [50, 99, -9, 9], [93.5, 99.5, -14, 98], [51.3, 98, 130, 137.5], [60.5, 98, -142, -131], [10, 18, 84, 118],
  // 19 à 22 (T16 D-3) : trottoir nord entre la rue Royale et les bouches de métro, et la demi-place de part et d'autre des
  // arceaux vélos (un promeneur ne vise jamais l'intérieur d'un objet fixe : il y resterait bloqué)
  [14, 30.5, 165.5, 170], [-30.5, -14, 165.5, 170], [12, 45.5, 130, 137.5], [22, 54.7, -142, -131],
  // 23 (T26) : derrière le comptoir du camion à crêpes, réservée au vendeur (aucun poids dans makePeds)
  VENDOR_AREA,
];

// Mobilier renversable (index partagé par tous les clients et le serveur : l'ordre de makeProps est déterministe) :
//  0 potelet blanc bas en béton (bord de la demi-place piétonne côté chaussée), 1 feu tricolore, 2 borne noire de Paris
//  (plan de voirie, bande blanche réfléchissante), 3 borne haute blanche à réflecteur en nez d'îlot (signalisation de Paris),
//  4 barrière Vauban (T16 D-6) : un segment de demi-longueur l le long du cap h, épaissi de r (les autres : l = 0, un disque).
// Solide à faible vitesse ; au-delà de KNOCK_SPEED, il se couche et ne gêne plus.
//  5 deux-roues garé (T325, `shared/deux-roues.ts`) : un segment comme la barrière, couché de travers par une voiture.
export type PropKind = 0 | 1 | 2 | 3 | 4 | 5;
export const PK = { POST: 0, SIGNAL: 1, BORNE: 2, MUSOIR: 3, VAUBAN: 4, DEUX_ROUES: 5 } as const;
export interface Prop { kind: PropKind; x: number; y: number; r: number; l: number; h: number; down: boolean; dx: number; dy: number; t0: number; /** deux-roues enfourché : ce n'est plus du mobilier (trottinette.ts) */ pris?: boolean }
// Ralentissement d'une voiture qui couche un objet (fonte lourde, béton, feu sur son fût, barrière légère).
export const PROP_DRAG: Record<PropKind, number> = { 0: 0.92, 1: 0.86, 2: 0.88, 3: 0.9, 4: 0.95, 5: DR_FREIN };
// Point de l'objet le plus proche de (x, y) : son centre, ou le point le plus proche de son segment (barrière).
export function propNearest(q: Prop, x: number, y: number, out: { x: number; y: number }): void {
  if (q.l <= 0) { out.x = q.x; out.y = q.y; return; }
  const ux = det.cos(q.h), uy = det.sin(q.h), t = Math.max(-q.l, Math.min(q.l, (x - q.x) * ux + (y - q.y) * uy));
  out.x = q.x + ux * t; out.y = q.y + uy * t;
}
function sortDuCentre(q: Prop, s: { x: number; y: number; vx?: number; vy?: number; h?: number }, rr: number, venu?: { x0: number; y0: number }): void {
  let dx = venu ? venu.x0 - near.x : 0, dy = venu ? venu.y0 - near.y : 0;
  if (det.hypot(dx, dy) <= 0.01) { dx = -(s.vx ?? 0); dy = -(s.vy ?? 0); }
  if (det.hypot(dx, dy) <= 0.01) { dx = -det.cos(s.h ?? 0); dy = -det.sin(s.h ?? 0); }
  // obstacle allongé : on en sort par le travers, jamais le long de son axe
  if (q.l > 0) { const ux = det.cos(q.h), uy = det.sin(q.h), k = dx * -uy + dy * ux < 0 ? -1 : 1; dx = -uy * k; dy = ux * k; }
  const d = det.hypot(dx, dy);
  s.x = near.x + dx / d * rr; s.y = near.y + dy / d * rr;
}
export const KNOCK_SPEED = 5;
// Points espacés de `step` le long d'un contour fermé, décalés de `inset` vers l'intérieur ; départ au sommet `start`,
// parcours dans le sens inverse des aiguilles d'une montre.
function alongPoly(poly: readonly [number, number][], inset: number, step: number, start: number): [number, number][] {
  let area = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) area += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  const n = poly.length, dir = area > 0 ? 1 : -1, out: [number, number][] = [];
  let carry = 0;
  for (let k = 0; k < n; k++) {
    const a = poly[((start + dir * k) % n + n) % n], b = poly[((start + dir * (k + 1)) % n + n) % n];
    const L = det.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    for (; carry < L; carry += step) out.push([a[0] + ux * carry - uy * inset, a[1] + uy * carry + ux * inset]);
    carry -= L;
  }
  return out;
}
// Point de bordure le plus proche d'un point de chaussée : 0,5 m à l'intérieur du trottoir, du fossé, du refuge ou du
// terre-plein le plus proche, ou null s'il n'y en a pas à moins de `max` mètres.
function toKerb(x: number, y: number, max: number): [number, number] | null {
  if (offRoad(x, y, 0.4)) return [x, y];
  for (let r = 0.25; r <= max; r += 0.25) for (let k = 0; k < 48; k++) {
    const a = k * Math.PI / 24, cx = det.cos(a), cy = det.sin(a);
    if (surfaceAt(x + cx * r, y + cy * r) === 'road') continue;
    const qx = x + cx * (r + 0.5), qy = y + cy * (r + 0.5);
    if (offRoad(qx, qy, 0.4)) return [r1x(qx), r1x(qy)];
  }
  return null;
}
// Potelets blancs (photos 2025, docs/details-concorde.md §5 et §12) : une ligne basse et irrégulière, côté chaussée
// seulement, le long du bord ouest de la demi-place piétonne (devant le terre-plein et les tabliers des fontaines) et de
// son bord nord, avec des passages laissés libres (accès en roue libre, tour de l'obélisque par les pointes).
export const POST_STEP = 3;
const POST_GAPS_N = [25, 50, 75];
// Les couches temporaires (T16 D-6) ne retirent aucun objet permanent : elles sont placées autour d'eux.
const blocked = (x: number, y: number, r: number) => !STATICS.every(s => TEMP_TAGS.includes(s.tag) || isClosure(s.tag) || (s.kind === 'circle' ? det.hypot(x - s.x, y - s.y) > s.r + r : Math.abs(x - s.x) > s.hw + r || Math.abs(y - s.y) > s.hh + r));
const nearSpawn = (x: number, y: number, car: number, foot: number) => CAR_SPAWNS_AVANT.some(c => det.hypot(c[0] - x, c[1] - y) < car)
  || DEGAGES.some(c => det.hypot(c[0] - x, c[1] - y) < foot);
const COINS_NEAR = (x: number, y: number) => COINS.some(c => det.hypot(c[0] - x, c[1] - y) < 1.2);
export function makeProps(): Prop[] {
  const out: Prop[] = [];
  const free = (x: number, y: number, r: number, d: number) => !out.some(q => det.hypot(q.x - x, q.y - y) < d) && !blocked(x, y, r + 0.25)
    && !nearSpawn(x, y, 3.5, 1.5) && !COINS_NEAR(x, y);
  // Potelets blancs : 0,6 m en retrait du bord de la demi-place, là où la chaussée est à moins de 1,5 m.
  let s0 = 0; PLAZA.forEach(([x, y], i) => { if (x + y < PLAZA[s0][0] + PLAZA[s0][1]) s0 = i; });
  for (const [x0, y0] of alongPoly(PLAZA, 0.6, POST_STEP, s0)) {
    const x = r1x(x0), y = r1x(y0);
    const west = x < -10 && Math.abs(y) < 60, north = y > 125 && x > 12 && x < 94 && POST_GAPS_N.every(g => Math.abs(x - g) > 3.5);
    if (!(west || north) || surfaceAt(x, y) !== 'plaza' || !inWorld(x, y, 0.5)) continue;
    let road = false; for (let k = 0; k < 8; k++) if (surfaceAt(x + det.cos(k * Math.PI / 4) * 1.5, y + det.sin(k * Math.PI / 4) * 1.5) === 'road') road = true;
    if (!road || !offLanes(x, y, 1.8) || !free(x, y, 0.11, 2)) continue;
    out.push({ kind: 0, x, y, r: 0.11, l: 0, h: 0, down: false, dx: 0, dy: 0, t0: 0 });
  }
  // Feux tricolores : carrefours réels. Dans la donnée, un feu est un point de l'axe de la chaussée : chacun est reporté sur
  // la bordure la plus proche (à moins de 9 m, sinon abandonné), loin des voitures garées, un seul par carrefour (écart de 5 m).
  const kept: [number, number][] = [];
  for (const [sx, sy] of OSM_SIGNALS) {
    // Ceux de la demi-place piétonne (traversées de pistes cyclables) ne sont pas repris : plus de voitures de ce côté.
    const k = inWorld(sx, sy, 1) && surfaceAt(sx, sy) !== 'plaza' ? toKerb(sx, sy, 9) : null; if (!k) continue;
    const [x, y] = k;
    if (!inWorld(x, y, 1) || !offLanes(x, y, 3.2) || kept.some(q => det.hypot(q[0] - x, q[1] - y) < 5) || CAR_SPAWNS_AVANT.some(c => det.hypot(c[0] - x, c[1] - y) < 4.5)
      || DEGAGES.some(c => det.hypot(c[0] - x, c[1] - y) < 2)) continue;
    if (blocked(x, y, 0.5) || out.some(q => q.kind === 1 && det.hypot(q.x - x, q.y - y) < 0.8)) continue;
    kept.push([x, y]);
    const h = Math.abs(x) * 1.6 > Math.abs(y) ? (x > 0 ? Math.PI : 0) : (y > 0 ? -Math.PI / 2 : Math.PI / 2);
    out.push({ kind: 1, x, y, r: 0.14, l: 0, h, down: false, dx: 0, dy: 0, t0: 0 });
  }
  // Un feu réel prime sur un potelet blanc posé au même endroit.
  for (let j = out.length - 1; j >= 0; j--) if (out[j].kind === 0 && out.some(q => q.kind === 1 && det.hypot(q.x - out[j].x, q.y - out[j].y) < 1)) out.splice(j, 1);
  // Bornes noires de Paris : positions du plan de voirie, reprises seulement hors chaussée, hors des files et hors de l'accès au looping.
  for (const [x, y] of PARIS_BORNES) {
    if (!inWorld(x, y, 0.3) || !offRoad(x, y, 0.12) || !offLanes(x, y, 2.4) || surAcces(x, y) || !free(x, y, 0.1, 0.6)) continue;
    out.push({ kind: 2, x, y, r: 0.1, l: 0, h: 0, down: false, dx: 0, dy: 0, t0: 0 });
  }
  // Bornes hautes en nez d'îlot (une seule là où un musoir et une borne se superposent dans le relevé) ; ramenées sur la
  // bordure la plus proche (2 m au plus). La plupart des nez relevés tombent sur la chaussée simplifiée du jeu (les refuges
  // de l'avenue et du pont n'y sont pas) : ils sont abandonnés, comme les caissons lumineux des musoirs.
  const noses: [number, number][] = [];
  for (const p of [...PARIS_MUSOIRS, ...PARIS_BORNES_HAUTES]) if (!noses.some(q => det.hypot(q[0] - p[0], q[1] - p[1]) < 1.2)) noses.push(p);
  for (const [sx, sy] of noses) {
    const k = inWorld(sx, sy, 0.5) ? toKerb(sx, sy, 2) : null; if (!k) continue;
    const [x, y] = k;
    if (!offRoad(x, y, 0.3) || !offLanes(x, y, 2.6) || !free(x, y, 0.3, 1)) continue;
    // face à la circulation qui arrive : vers le côté de la chaussée le plus proche
    let best = 0, bd = 9; for (let j = 0; j < 16; j++) { const a = j * Math.PI / 8; for (let r = 0.5; r < bd; r += 0.5) if (surfaceAt(x + det.cos(a) * r, y + det.sin(a) * r) === 'road') { if (r < bd) { bd = r; best = a; } break; } }
    out.push({ kind: 3, x, y, r: 0.3, l: 0, h: best, down: false, dx: 0, dy: 0, t0: 0 });
  }
  // Barrières Vauban (T16 D-6), en dernier : les index des autres objets ne changent pas. Chacune est reprise seulement si
  // tout son segment est hors chaussée, loin des files, des obstacles fixes (couches temporaires comprises) et des autres.
  for (const [x, y, h] of VAUBAN_AT) {
    const pts = [-1, -0.5, 0, 0.5, 1].map(t => [x + det.cos(h) * VAUBAN_HALF * t, y + det.sin(h) * VAUBAN_HALF * t]);
    if (!pts.every(([px, py]) => inWorld(px, py, 0.4) && offRoad(px, py, 0.3) && offLanes(px, py, 2.6) && free(px, py, VAUBAN_R, 0.6)
      && STATICS.every(s => s.kind === 'circle' ? det.hypot(px - s.x, py - s.y) > s.r + 0.5 : Math.abs(px - s.x) > s.hw + 0.5 || Math.abs(py - s.y) > s.hh + 0.5))) continue;
    out.push({ kind: 4, x, y, r: VAUBAN_R, l: VAUBAN_HALF, h, down: false, dx: 0, dy: 0, t0: 0 });
  }
  // Deux-roues garés (T325), après tout le reste : leur rang dans DEUX_ROUES est leur index moins `out.length` d'ici. Liste figée,
  // sans filtre : deux-roues.test.ts vérifie chaque place.
  for (const d of DEUX_ROUES) out.push({ kind: 5, x: d.x, y: d.y, r: DR_R, l: DR_LONG, h: d.h, down: false, dx: 0, dy: 0, t0: 0 });
  return out;
}

// Repousse un corps (rayon rad) hors du mobilier renversable encore debout : rien ne traverse une borne ou un feu.
// Grille de 4 m construite une fois par liste (les objets ne bougent pas ; un objet couché est ignoré).
const near = { x: 0, y: 0 };
const PROP_CELL = 4, propGrids = new WeakMap<Prop[], Map<number, number[]>>();
const cellKey = (cx: number, cy: number) => (cx + 512) * 1024 + (cy + 512);
function grilleProps(props: Prop[]): Map<number, number[]> {
  let g = propGrids.get(props);
  if (!g) {
    const m = g = new Map<number, number[]>(); propGrids.set(props, m);
    props.forEach((q, i) => { const k = cellKey(Math.floor(q.x / PROP_CELL), Math.floor(q.y / PROP_CELL)); const l = m.get(k); if (l) l.push(i); else m.set(k, [i]); });
  }
  return g;
}
/** Écrit dans `out` le mobilier debout dont le centre est à moins de `d` m (4 au plus) de (x, y) sur chaque axe ; renvoie leur nombre. */
export function mobilierPres(props: Prop[], x: number, y: number, d: number, out: Prop[]): number {
  const g = grilleProps(props), cx = Math.floor(x / PROP_CELL), cy = Math.floor(y / PROP_CELL); let n = 0;
  for (let ix = cx - 1; ix <= cx + 1; ix++) for (let iy = cy - 1; iy <= cy + 1; iy++) {
    const l = g.get(cellKey(ix, iy)); if (!l) continue;
    for (let k = 0; k < l.length; k++) { const q = props[l[k]]; if (!q.down && Math.abs(q.x - x) < d && Math.abs(q.y - y) < d) out[n++] = q; }
  }
  return n;
}
// Si s porte une vitesse (vx, vy), sa composante vers le mobilier est annulée : un corps qui glisse (titube, tombe, se fend) s'arrête contre lui au lieu de forcer.
// Un corps au centre d'un obstacle (à 1 cm près) n'a plus de côté : il sort vers `venu` (départ de son dernier pas, actor.ts),
// sinon à rebours de sa vitesse, sinon dans son dos (B298).
export function pushFromProps(props: Prop[], s: { x: number; y: number; vx?: number; vy?: number; h?: number }, rad: number, venu?: { x0: number; y0: number }): void {
  const g = grilleProps(props);
  const cx = Math.floor(s.x / PROP_CELL), cy = Math.floor(s.y / PROP_CELL);
  for (let ix = cx - 1; ix <= cx + 1; ix++) for (let iy = cy - 1; iy <= cy + 1; iy++) {
    const l = g.get(cellKey(ix, iy)); if (!l) continue;
    for (const i of l) {
      const q = props[i]; if (q.down) continue;
      propNearest(q, s.x, s.y, near);
      const dx = s.x - near.x, dy = s.y - near.y, rr = rad + q.r, d = det.hypot(dx, dy);
      if (d < rr && d > 0.01) {
        s.x += dx * (rr - d) / d; s.y += dy * (rr - d) / d;
        if (s.vx !== undefined && s.vy !== undefined) { const vn = (s.vx * dx + s.vy * dy) / d; if (vn < 0) { s.vx -= vn * dx / d; s.vy -= vn * dy / d; } }
      } else if (d <= 0.01) sortDuCentre(q, s, rr, venu);
    }
  }
}
