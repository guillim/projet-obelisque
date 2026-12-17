// Monde 2D de la place. Unités : mètres. Origine = obélisque.
// Repère : y = grand axe de la place (vers la rue Royale, « nord » du jeu), x = vers le jardin des Tuileries (« est » du jeu).
// Ce repère est tourné de ROT_DEG (≈ 26°) par rapport au nord géographique : la place réelle n'est pas orientée plein nord.
// Dimensions et positions réelles : shared/map-data.ts, généré par tools/map/extract.py depuis OpenStreetMap
// (© les contributeurs d'OpenStreetMap, ODbL). Ce fichier-ci n'ajoute que ce que la donnée ne contient pas : voies de jeu,
// ligne de départ, bancs et kiosques, zones de promenade, contour de jeu de l'esplanade piétonne est.
import { OSM_BALUSTRADES, OSM_BLOCKS, OSM_FOUNTAINS, OSM_ISLAND, OSM_ISLETS, OSM_LAMPS, OSM_PAVILIONS, OSM_REF, OSM_ROSTRAL, OSM_SIGNALS } from './map-data';
import { CAR_SPAWNS } from './proto';

// Limites jouables : pied des terrasses des Tuileries à l'est, bord des jardins à l'ouest, façades au nord, quai au sud.
export const WORLD = { halfW: 106.5, halfH: 172 };
export const inWorld = (x: number, y: number, m = 0) => Math.abs(x) <= WORLD.halfW - m && Math.abs(y) <= WORLD.halfH - m;

export type StaticShape =
  | { kind: 'circle'; x: number; y: number; r: number; tag: string }
  | { kind: 'box'; x: number; y: number; hw: number; hh: number; tag: string };

// Terre-plein central (piéton) : forme simplifiée (stade) de l'îlot réel, pour le Tour, les files et la mini-carte.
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

function inPoly(poly: readonly [number, number][], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < xi + (y - yi) * (xj - xi) / (yj - yi)) c = !c;
  }
  return c;
}
// Esplanade piétonne de la moitié est (aménagement de 2024) : dans OpenStreetMap, plus aucune voie ne traverse l'est de la place,
// entre le terre-plein et la terrasse des Tuileries, de la bordure sud jusqu'à la voie nord (accès depuis la rue de Rivoli, y ≈ 128
// à 164). Contour de jeu : bordure est du terre-plein, bord est de l'accès de la rue Royale et du pont (x ≈ 19,5), bordures relevées.
export const PLAZA: [number, number][] = [[19.5, EDGE.south], [EDGE.east, EDGE.south], [EDGE.east, 128], [19.5, 128], [19.5, 80], [15, 78], [15, -78], [19.5, -80]];
// Fermetures des quatre ouvertures (T18) : la rue continue au-delà du bord du monde, mais la limite jouable est matérialisée
// par un obstacle solide en travers de l'ouverture : chantier (barrières rayées, cônes) dans la rue Royale, potelets de granit
// chaînés et barrière basculante à l'entrée du pont, grille fermée des Tuileries, autocar et camionnette en stationnement en
// travers de l'avenue. `line` : face côté place de l'obstacle (en y au nord et au sud, en x à l'est et à l'ouest) ; `from` :
// début de la bande fermée (cônes et obstacle compris), qui n'est plus de la chaussée (surface 'closed').
export const CLOSURES = {
  north: { line: 169.9, from: 168.2 }, south: { line: -166.0, from: -164.4 }, east: { line: 105.5, from: 104.2 }, west: { line: -103.9, from: -102.4 },
};
// Nature du sol en un point : terre-plein, ancien fossé, trottoir du pourtour ou refuge (« walk »), esplanade piétonne est
// (« plaza »), bande fermée d'une ouverture (« closed », derrière le chantier, les potelets, la grille, l'autocar), ou chaussée.
export function surfaceAt(x: number, y: number): 'island' | 'block' | 'walk' | 'plaza' | 'closed' | 'road' {
  if (Math.abs(x) < 17 && Math.abs(y) < 80 && inPoly(OSM_ISLAND, x, y)) return 'island';
  if (Math.abs(x) > 18 && Math.abs(x) < 92 && Math.abs(y) < 130) for (const b of BLOCKS) if (inPoly(b, x, y)) return 'block';
  if (y > CLOSURES.north.from && Math.abs(x) <= EDGE.royaleHalf) return 'closed';
  if (y < CLOSURES.south.from && Math.abs(x) <= EDGE.bridgeHalf) return 'closed';
  if (x > CLOSURES.east.from && Math.abs(y) <= EDGE.gateHalf) return 'closed';
  if (x < CLOSURES.west.from && Math.abs(y) <= EDGE.avenueHalf) return 'closed';
  if (y > EDGE.north && Math.abs(x) > EDGE.royaleHalf) return 'walk';
  if (y < EDGE.south && Math.abs(x) > EDGE.bridgeHalf) return 'walk';
  if (x > EDGE.east && Math.abs(y) > EDGE.gateHalf) return 'walk';
  if (x < EDGE.west && Math.abs(y) > EDGE.avenueHalf) return 'walk';
  if (Math.abs(y) > 118) for (const b of ISLETS) if (inPoly(b, x, y)) return 'walk';
  if (x > 14 && inPoly(PLAZA, x, y)) return 'plaza';
  return 'road';
}
// Vrai si un objet de rayon r posé en (x, y) est entièrement hors chaussée.
export function offRoad(x: number, y: number, r = 0): boolean {
  return surfaceAt(x, y) !== 'road' && (r <= 0 || [[r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dy]) => surfaceAt(x + dx, y + dy) !== 'road'));
}

// Ligne de départ du Tour : segment sur l'axe est, de x0 à x1, à y = 0 (du terre-plein au bord des anciens fossés).
export const START_LINE = { x0: ISLAND.hw, x1: 55, y: 0 };

// Voies de la circulation automatique : boucles fermées suivant le schéma réel relevé dans OpenStreetMap (2024). La moitié est
// est piétonne ; les voitures roulent à l'ouest. Chaque voie est une ligne brisée fermée dont les angles sont arrondis (rayon r),
// parcourue dans l'ordre des points, sur la droite. Les deux boucles ne se croisent jamais (vérifié par un test).
//  - voie 0, « grande boucle » (sens inverse des aiguilles d'une montre) : accès du pont → file nord (x ≈ −25) de la chaussée
//    ouest → accès de la rue Royale → voie nord (y ≈ 148) vers l'ouest → voie du pourtour ouest (x ≈ −99) vers le sud → voie sud
//    (y ≈ −135) vers l'est → accès du pont ;
//  - voie 1, « navette » : file sud de la chaussée ouest (x ≈ −45) jusqu'à l'accès du pont, demi-tour devant le refuge du pont,
//    remontée par la file nord (x ≈ −30) jusqu'à l'accès de la rue Royale, demi-tour.
export interface Lane { pts: readonly [number, number][]; r: number }
export const LANES: Lane[] = [
  { r: 10, pts: [[8, -124], [8, -106], [3, -92], [-8, -80], [-20, -68], [-24.5, -56], [-24.5, 60], [-20, 78], [-4, 95], [2, 110], [2, 140], [-20, 148], [-63.3, 147],
    [-71.8, 143.5], [-77.4, 138.9], [-83.1, 133.2], [-86.1, 129.2], [-89, 125], [-92.2, 120], [-96, 113.9], [-98.6, 107], [-98.8, -94], [-78, -130.6], [-71, -135.4], [8, -135.4]] },
  { r: 4.5, pts: [[-17, 130], [-18, 112], [-28, 98], [-40, 86], [-45, 70], [-45, -66], [-41, -80], [-35, -88], [-26, -95], [-18, -100], [-12, -105], [-12, -124], [-3, -124],
    [-3, -105], [-8, -92], [-16, -80], [-26, -68], [-30, -56], [-30, 80], [-20, 95], [-12, 112], [-8, 130]] },
];
// Tracé développé d'une voie : segments droits et arcs de raccordement, avec l'abscisse curviligne de départ de chacun.
interface Piece { s0: number; len: number; x: number; y: number; ux: number; uy: number; cx: number; cy: number; a0: number; da: number; r: number }
const paths = new Map<Lane, { pieces: Piece[]; L: number }>();
function lanePath(l: Lane): { pieces: Piece[]; L: number } {
  let p = paths.get(l); if (p) return p;
  const n = l.pts.length, pieces: Piece[] = [];
  let s = 0;
  const arcs: { cx: number; cy: number; a0: number; da: number; r: number; len: number; in: [number, number]; out: [number, number] }[] = [];
  for (let i = 0; i < n; i++) {
    const P = l.pts[i], A = l.pts[(i - 1 + n) % n], B = l.pts[(i + 1) % n];
    let ax = A[0] - P[0], ay = A[1] - P[1], bx = B[0] - P[0], by = B[1] - P[1];
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by); ax /= la; ay /= la; bx /= lb; by /= lb;
    const cosT = Math.max(-1, Math.min(1, ax * bx + ay * by)), theta = Math.acos(cosT);   // angle intérieur au sommet
    if (theta > Math.PI - 1e-3) { arcs.push({ cx: P[0], cy: P[1], a0: 0, da: 0, r: 0, len: 0, in: [P[0], P[1]], out: [P[0], P[1]] }); continue; }   // sommet aligné : pas d'arc
    const r = Math.min(l.r, Math.tan(theta / 2) * Math.min(la, lb) * 0.49), t = r / Math.tan(theta / 2);   // recul des tangentes
    const pin: [number, number] = [P[0] + ax * t, P[1] + ay * t], pout: [number, number] = [P[0] + bx * t, P[1] + by * t];
    const mx = ax + bx, my = ay + by, ml = Math.hypot(mx, my), d = r / Math.sin(theta / 2);
    const cx = P[0] + mx / ml * d, cy = P[1] + my / ml * d;
    const a0 = Math.atan2(pin[1] - cy, pin[0] - cx); let da = Math.atan2(pout[1] - cy, pout[0] - cx) - a0;
    if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    arcs.push({ cx, cy, a0, da, r, len: Math.abs(da) * r, in: pin, out: pout });
  }
  for (let i = 0; i < n; i++) {
    const a = arcs[i], next = arcs[(i + 1) % n];
    if (a.len > 0) { pieces.push({ s0: s, len: a.len, x: 0, y: 0, ux: 0, uy: 0, cx: a.cx, cy: a.cy, a0: a.a0, da: a.da, r: a.r }); s += a.len; }
    const dx = next.in[0] - a.out[0], dy = next.in[1] - a.out[1], L = Math.hypot(dx, dy);
    pieces.push({ s0: s, len: L, x: a.out[0], y: a.out[1], ux: dx / L, uy: dy / L, cx: 0, cy: 0, a0: 0, da: 0, r: 0 }); s += L;
  }
  p = { pieces, L: s }; paths.set(l, p); return p;
}
export function laneLength(l: Lane): number { return lanePath(l).L; }
// Distance d'un point à l'axe d'une voie (exacte : segments et arcs).
export function laneDist(l: Lane, x: number, y: number): number {
  let best = Infinity;
  for (const p of lanePath(l).pieces) {
    let d: number;
    if (p.r > 0) {
      let a = Math.atan2(y - p.cy, x - p.cx) - p.a0; const sgn = Math.sign(p.da);
      a = ((a * sgn) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);   // angle parcouru depuis l'entrée, dans le sens de l'arc
      if (a <= Math.abs(p.da)) d = Math.abs(Math.hypot(x - p.cx, y - p.cy) - p.r);
      else { const e = p.a0 + p.da; d = Math.min(Math.hypot(x - p.cx - Math.cos(p.a0) * p.r, y - p.cy - Math.sin(p.a0) * p.r), Math.hypot(x - p.cx - Math.cos(e) * p.r, y - p.cy - Math.sin(e) * p.r)); }
    } else {
      const t = Math.max(0, Math.min(p.len, (x - p.x) * p.ux + (y - p.y) * p.uy));
      d = Math.hypot(x - p.x - p.ux * t, y - p.y - p.uy * t);
    }
    if (d < best) best = d;
  }
  return best;
}
const offLanes = (x: number, y: number, d: number) => LANES.every(l => laneDist(l, x, y) > d);

// Point à l'abscisse curviligne s sur une voie : position et cap.
export function lanePoint(l: Lane, s: number, out: { x: number; y: number; h: number }): void {
  const { pieces, L } = lanePath(l);
  s = ((s % L) + L) % L;
  let lo = 0, hi = pieces.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (pieces[mid].s0 <= s) lo = mid; else hi = mid - 1; }
  const p = pieces[lo], u = s - p.s0;
  if (p.r > 0) { const a = p.a0 + Math.sign(p.da) * u / p.r; out.x = p.cx + Math.cos(a) * p.r; out.y = p.cy + Math.sin(a) * p.r; out.h = a + Math.sign(p.da) * Math.PI / 2; }
  else { out.x = p.x + p.ux * u; out.y = p.y + p.uy * u; out.h = Math.atan2(p.uy, p.ux); }
}
// Points échantillonnés le long d'une voie, tous les `step` mètres (rendu des marquages, tests).
export function laneSamples(l: Lane, step: number, offset = 0): [number, number][] {
  const out: [number, number][] = [], p = { x: 0, y: 0, h: 0 }, L = laneLength(l);
  for (let s = 0; s < L; s += step) { lanePoint(l, s, p); out.push([p.x - Math.sin(p.h) * offset, p.y + Math.cos(p.h) * offset]); }
  return out;
}

// ---------- Monuments et mobilier : mêmes positions pour le rendu et pour les collisions ----------
// Colonnes rostrales, sur les balustrades : celles relevées dans OpenStreetMap, plus les deux du côté ouest par symétrie.
export const ROSTRAL: [number, number][] = [...OSM_ROSTRAL, [-85.1, 50.3], [-85.1, -50.3]];
// Balustrades de pierre le long des anciens fossés : [x, y, demi-largeur, demi-hauteur]
export const BALUSTRADES: [number, number, number, number][] = OSM_BALUSTRADES.map(([x0, y0, x1, y1]) => {
  const ns = Math.abs(y1 - y0) > Math.abs(x1 - x0);
  return [(x0 + x1) / 2, (y0 + y1) / 2, ns ? 0.3 : Math.abs(x1 - x0) / 2, ns ? Math.abs(y1 - y0) / 2 : 0.3];
});

export const STATICS: StaticShape[] = [
  { kind: 'box', x: 0, y: 0, hw: 4.7, hh: 4.7, tag: 'obelisk' },
  ...OSM_FOUNTAINS.map(([x, y, r]): StaticShape => ({ kind: 'circle', x, y, r: r + 0.1, tag: 'fountain' })),
  ...OSM_PAVILIONS.map(([x, y]): StaticShape => ({ kind: 'box', x, y, hw: 3.5, hh: 3.5, tag: 'pavilion' })),
  ...ROSTRAL.map(([x, y]): StaticShape => ({ kind: 'circle', x, y, r: 0.6, tag: 'lamp' })),
  ...BALUSTRADES.map(([x, y, hw, hh]): StaticShape => ({ kind: 'box', x, y, hw, hh, tag: 'balustrade' })),
];

// Candélabres : positions réelles. Solides : ceux de l'aire de jeu qui tiennent sur un trottoir, un fossé, un refuge ou le
// terre-plein (pied du fût jamais sur la chaussée, ni dans un monument). [x, y]
export const LAMP_R = 0.3;
export const EDGE_LAMPS: [number, number][] = OSM_LAMPS.filter(([x, y]) => inWorld(x, y, LAMP_R) && offRoad(x, y, 0.1) && offLanes(x, y, 2.6)
  && !STATICS.some(s => s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) < s.r + 1 : Math.abs(x - s.x) < s.hw + 0.6 && Math.abs(y - s.y) < s.hh + 0.6));
// Candélabres de décor, sans collision : ceux du jardin à l'ouest, hors de l'aire de jeu mais visibles à travers la grille.
// Ceux qui tomberaient dans le mur des terrasses à l'est (invisibles) ne sont pas repris.
export const SCENERY_LAMPS: [number, number][] = OSM_LAMPS.filter(([x, y]) => x < -WORLD.halfW - 0.5 && x > -WORLD.halfW - 6 && Math.abs(y) < WORLD.halfH);
// Bancs et kiosques : absents de la donnée (il n'y en a pas de relevés sur la place) ; placés pour le jeu, adossés aux
// balustrades (dossier contre la pierre, sans interstice) et sur les trottoirs nord et sud. [x, y, rotation de rendu]
export const BENCH_HALF = { along: 0.95, across: 0.28 };
export const BENCHES: [number, number, number][] = [];
for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const y of [41, 67]) {
  const b = BALUSTRADES.find(([bx, by, hw, hh]) => hh > hw && bx * sx > 0 && Math.abs(sy * y - by) < hh - 1.5);
  if (b) BENCHES.push([r1x(b[0] - sx * (b[2] + BENCH_HALF.across + 0.02)), sy * y, -sx * Math.PI / 2]);   // dossier contre la balustrade (rendu : le dossier est côté −z local)
}
for (const x of [-81, -34, 34, 81]) BENCHES.push([x, 170.8, 0]);
export const KIOSKS: [number, number, number][] = [[-52, 166.6, 0], [52, 166.6, 0], [-63, -167, Math.PI], [63, -167, Math.PI]];

// Obstacles des fermetures (mêmes positions pour le rendu, scene.ts) : [x, y, demi-largeur, demi-hauteur, étiquette].
// Rue Royale : une rangée de barrières de chantier sur toute la largeur. Pont : potelets chaînés, une barrière basculante au
// centre (une seule boîte basse). Tuileries : la grille fermée. Avenue : autocar (12 m) et camionnette (5,2 m) garés en travers,
// barrières rayées entre les deux et sur les côtés.
export const BUS = { x: r1x(CLOSURES.west.line - 1.3), y: 5.6, hw: 1.3, hh: 6.0 }, VAN = { x: r1x(CLOSURES.west.line - 1.15), y: -7.2, hw: 1.15, hh: 2.6 };
export const CLOSURE_BOXES: [number, number, number, number, string][] = [
  [0, r1x(CLOSURES.north.line + 0.25), EDGE.royaleHalf, 0.25, 'works'],
  [0, r1x(CLOSURES.south.line - 0.25), EDGE.bridgeHalf, 0.25, 'chain'],
  [r1x(CLOSURES.east.line + 0.2), 0, 0.2, EDGE.gateHalf, 'gate'],
  [BUS.x, BUS.y, BUS.hw, BUS.hh, 'bus'], [VAN.x, VAN.y, VAN.hw, VAN.hh, 'van'],
  [r1x(CLOSURES.west.line - 0.25), (BUS.y - BUS.hh + VAN.y + VAN.hh) / 2, 0.25, (BUS.y - BUS.hh - VAN.y - VAN.hh) / 2, 'works'],
  [r1x(CLOSURES.west.line - 0.25), (BUS.y + BUS.hh + EDGE.avenueHalf) / 2, 0.25, (EDGE.avenueHalf - BUS.y - BUS.hh) / 2, 'works'],
  [r1x(CLOSURES.west.line - 0.25), (VAN.y - VAN.hh - EDGE.avenueHalf) / 2, 0.25, (VAN.y - VAN.hh + EDGE.avenueHalf) / 2, 'works'],
];
for (const [x, y, hw, hh, tag] of CLOSURE_BOXES) STATICS.push({ kind: 'box', x, y, hw, hh, tag });
for (const [x, y] of EDGE_LAMPS) STATICS.push({ kind: 'circle', x, y, r: LAMP_R, tag: 'edgelamp' });
for (const [x, y, h] of BENCHES) { const ns = Math.abs(Math.sin(h)) < 0.5; STATICS.push({ kind: 'box', x, y, hw: ns ? BENCH_HALF.along : BENCH_HALF.across, hh: ns ? BENCH_HALF.across : BENCH_HALF.along, tag: 'bench' }); }
for (const [x, y] of KIOSKS) STATICS.push({ kind: 'circle', x, y, r: 1.35, tag: 'kiosk' });

// Zones de promenade des piétons d'ambiance [xmin, xmax, ymin, ymax] : terre-plein, intérieur des huit anciens fossés,
// trottoirs nord et sud, puis l'esplanade piétonne de l'est (entre le terre-plein et les fossés est, axe vers la grille des
// Tuileries, bande sud-est, bande est le long des candélabres).
export const PED_ZONES: [number, number, number, number][] = [
  [-ISLAND.hw + 3.5, ISLAND.hw - 3.5, -55, 55],
  [58, 83, 17, 80], [-83, -58, 17, 80], [58, 83, -80, -17], [-83, -58, -80, -17],
  [36, 58, 110, 120], [-58, -36, 110, 120], [36, 58, -120, -110], [-58, -36, -120, -110],
  [14, 102, 165.5, 170], [-102, -14, 165.5, 170], [22, 102, -170, -165.5], [-102, -22, -170, -165.5],
  [20, 50, -76, 76], [56, 100, -10, 10], [23, 100, -141, -131], [93, 100, -125, 125],
];

// Mobilier renversable : potelets du terre-plein (kind 0), feux des passages piétons (kind 1), cônes de chantier devant les
// fermetures nord et ouest (kind 2). Solide à faible vitesse ; au-delà de KNOCK_SPEED, il se couche et ne gêne plus.
export interface Prop { kind: 0 | 1 | 2; x: number; y: number; r: number; h: number; down: boolean; dx: number; dy: number; t0: number }
export const KNOCK_SPEED = 5;
// Points espacés de `step` le long d'un contour fermé, décalés de `inset` vers l'intérieur ; départ au sommet `start`,
// parcours dans le sens inverse des aiguilles d'une montre.
function alongPoly(poly: readonly [number, number][], inset: number, step: number, start: number): [number, number][] {
  let area = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) area += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  const n = poly.length, dir = area > 0 ? 1 : -1, out: [number, number][] = [];
  let carry = 0;
  for (let k = 0; k < n; k++) {
    const a = poly[((start + dir * k) % n + n) % n], b = poly[((start + dir * (k + 1)) % n + n) % n];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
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
    const a = k * Math.PI / 24, cx = Math.cos(a), cy = Math.sin(a);
    if (surfaceAt(x + cx * r, y + cy * r) === 'road') continue;
    const qx = x + cx * (r + 0.5), qy = y + cy * (r + 0.5);
    if (offRoad(qx, qy, 0.4)) return [r1x(qx), r1x(qy)];
  }
  return null;
}
// Vrai s'il y a de la chaussée à moins de `d` mètres : un feu qui n'en borde plus aucune (esplanade est) a été déposé.
function nearRoad(x: number, y: number, d: number): boolean {
  for (let k = 0; k < 16; k++) if (surfaceAt(x + Math.cos(k * Math.PI / 8) * d, y + Math.sin(k * Math.PI / 8) * d) === 'road') return true;
  return false;
}
export const BOLLARD_INSET = 0.35;
export function makeProps(): Prop[] {
  const out: Prop[] = [];
  // Potelets : sur le bord du terre-plein réel, juste en retrait de la bordure, tous les 4,2 m ; pas au pied d'un candélabre.
  let s0 = 0; OSM_ISLAND.forEach(([x, y], i) => { if (x - y > OSM_ISLAND[s0][0] - OSM_ISLAND[s0][1]) s0 = i; });   // sommet sud-est : la liste commence le long du bord est
  const ring = alongPoly(OSM_ISLAND, BOLLARD_INSET, 4.2, s0);
  for (const [x, y] of ring) {
    if (EDGE_LAMPS.some(l => Math.hypot(l[0] - x, l[1] - y) < 0.9) || out.some(q => Math.hypot(q.x - x, q.y - y) < 2)) continue;
    out.push({ kind: 0, x: r1x(x), y: r1x(y), r: 0.12, h: 0, down: false, dx: 0, dy: 0, t0: 0 });
  }
  // Feux tricolores : carrefours réels. Dans la donnée, un feu est un point de l'axe de la chaussée : chacun est reporté sur
  // la bordure la plus proche (à moins de 9 m, sinon abandonné), loin des voitures garées, un seul par carrefour (écart de 5 m).
  const kept: [number, number][] = [];
  for (const [sx, sy] of OSM_SIGNALS) {
    const k = inWorld(sx, sy, 1) ? toKerb(sx, sy, 9) : null; if (!k) continue;
    const [x, y] = k;
    if (!inWorld(x, y, 1) || !offLanes(x, y, 3.2) || !nearRoad(x, y, 2) || kept.some(q => Math.hypot(q[0] - x, q[1] - y) < 5) || CAR_SPAWNS.some(c => Math.hypot(c[0] - x, c[1] - y) < 4.5)) continue;
    if (STATICS.some(s => s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) < s.r + 0.6 : Math.abs(x - s.x) < s.hw + 0.5 && Math.abs(y - s.y) < s.hh + 0.5) || out.some(q => Math.hypot(q.x - x, q.y - y) < 0.8)) continue;
    kept.push([x, y]);
    const h = Math.abs(x) * 1.6 > Math.abs(y) ? (x > 0 ? Math.PI : 0) : (y > 0 ? -Math.PI / 2 : Math.PI / 2);
    out.push({ kind: 1, x, y, r: 0.14, h, down: false, dx: 0, dy: 0, t0: 0 });
  }
  // Cônes : dans la bande fermée, 0,9 m devant les barrières de chantier de la rue Royale et de l'avenue.
  for (const x of [-7.5, -2.5, 3, 8.5]) out.push({ kind: 2, x, y: r1x(CLOSURES.north.line - 0.9), r: 0.2, h: 0, down: false, dx: 0, dy: 0, t0: 0 });
  for (const y of [-2.4, 12.4, -11.6]) out.push({ kind: 2, x: r1x(CLOSURES.west.line + 0.9), y, r: 0.2, h: 0, down: false, dx: 0, dy: 0, t0: 0 });
  return out;
}
