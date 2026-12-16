// Monde 2D de la place. Unités : mètres. Origine = obélisque.
// Repère : y = grand axe de la place (vers la rue Royale, « nord » du jeu), x = vers le jardin des Tuileries (« est » du jeu).
// Ce repère est tourné de ROT_DEG (≈ 26°) par rapport au nord géographique : la place réelle n'est pas orientée plein nord.
// Dimensions et positions réelles : shared/map-data.ts, généré par tools/map/extract.py depuis OpenStreetMap
// (© les contributeurs d'OpenStreetMap, ODbL). Ce fichier-ci n'ajoute que ce que la donnée ne contient pas : voies de jeu,
// ligne de départ, bancs et kiosques, zones de promenade.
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
// Nature du sol en un point : terre-plein, ancien fossé, trottoir du pourtour ou refuge (« walk »), ou chaussée.
export function surfaceAt(x: number, y: number): 'island' | 'block' | 'walk' | 'road' {
  if (Math.abs(x) < 17 && Math.abs(y) < 80 && inPoly(OSM_ISLAND, x, y)) return 'island';
  if (Math.abs(x) > 18 && Math.abs(x) < 92 && Math.abs(y) < 130) for (const b of BLOCKS) if (inPoly(b, x, y)) return 'block';
  if (y > EDGE.north && Math.abs(x) > EDGE.royaleHalf) return 'walk';
  if (y < EDGE.south && Math.abs(x) > EDGE.bridgeHalf) return 'walk';
  if (x > EDGE.east && Math.abs(y) > EDGE.gateHalf) return 'walk';
  if (x < EDGE.west && Math.abs(y) > EDGE.avenueHalf) return 'walk';
  if (Math.abs(y) > 118) for (const b of ISLETS) if (inPoly(b, x, y)) return 'walk';
  return 'road';
}
// Vrai si un objet de rayon r posé en (x, y) est entièrement hors chaussée.
export function offRoad(x: number, y: number, r = 0): boolean {
  return surfaceAt(x, y) !== 'road' && (r <= 0 || [[r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dy]) => surfaceAt(x + dx, y + dy) !== 'road'));
}

// Ligne de départ du Tour : segment sur l'axe est, de x0 à x1, à y = 0 (du terre-plein au bord des anciens fossés).
export const START_LINE = { x0: ISLAND.hw, x1: 55, y: 0 };

// Voies de circulation autour du terre-plein (rectangles arrondis, parcourus dans le sens inverse des aiguilles d'une montre).
// Elles suivent les deux files réelles de l'anneau (axes à environ 31 m et 45 m de l'axe de la place).
export interface Lane { a: number; b: number; r: number }
export const LANES: Lane[] = [
  { a: 31, b: ISLAND.hh + 7.6, r: 26 },
  { a: 45, b: ISLAND.hh + 13.1, r: 40 },
];
// Lignes pointillées peintes : entre le terre-plein et la première file, puis entre les deux files.
export const LANE_EDGES: Lane[] = [{ a: 24, b: ISLAND.hh + 4, r: 20 }, { a: 38, b: ISLAND.hh + 10.4, r: 33 }];
export function laneLength(l: Lane): number { return 4 * (l.a - l.r) + 4 * (l.b - l.r) + 2 * Math.PI * l.r; }
// Distance d'un point à l'axe d'une voie.
export function laneDist(l: Lane, x: number, y: number): number {
  const qx = Math.abs(x) - (l.a - l.r), qy = Math.abs(y) - (l.b - l.r);
  return Math.abs(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - l.r);
}
const offLanes = (x: number, y: number, d: number) => LANES.every(l => laneDist(l, x, y) > d);

// Point à l'abscisse curviligne s sur une voie : position et cap.
export function lanePoint(l: Lane, s: number, out: { x: number; y: number; h: number }): void {
  const sv = 2 * (l.b - l.r), sh = 2 * (l.a - l.r), arc = Math.PI * l.r / 2, L = 2 * sv + 2 * sh + 4 * arc;
  s = ((s % L) + L) % L;
  const cx = l.a - l.r, cy = l.b - l.r;
  const corner = (ox: number, oy: number, a0: number, d: number) => { const a = a0 + d / l.r; out.x = ox + Math.cos(a) * l.r; out.y = oy + Math.sin(a) * l.r; out.h = a + Math.PI / 2; };
  if (s < sv) { out.x = l.a; out.y = -cy + s; out.h = Math.PI / 2; return; } s -= sv;
  if (s < arc) { corner(cx, cy, 0, s); return; } s -= arc;
  if (s < sh) { out.x = cx - s; out.y = l.b; out.h = Math.PI; return; } s -= sh;
  if (s < arc) { corner(-cx, cy, Math.PI / 2, s); return; } s -= arc;
  if (s < sv) { out.x = -l.a; out.y = cy - s; out.h = -Math.PI / 2; return; } s -= sv;
  if (s < arc) { corner(-cx, -cy, Math.PI, s); return; } s -= arc;
  if (s < sh) { out.x = -cx + s; out.y = -l.b; out.h = 0; return; } s -= sh;
  corner(cx, -cy, 1.5 * Math.PI, s);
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
  if (b) BENCHES.push([r1x(b[0] - sx * (b[2] + BENCH_HALF.across + 0.02)), sy * y, sx * Math.PI / 2]);
}
for (const x of [-81, -34, 34, 81]) BENCHES.push([x, 170.8, 0]);
export const KIOSKS: [number, number, number][] = [[-52, 166.6, 0], [52, 166.6, 0], [-63, -167, Math.PI], [63, -167, Math.PI]];

for (const [x, y] of EDGE_LAMPS) STATICS.push({ kind: 'circle', x, y, r: LAMP_R, tag: 'edgelamp' });
for (const [x, y, h] of BENCHES) { const ns = Math.abs(Math.sin(h)) < 0.5; STATICS.push({ kind: 'box', x, y, hw: ns ? BENCH_HALF.along : BENCH_HALF.across, hh: ns ? BENCH_HALF.across : BENCH_HALF.along, tag: 'bench' }); }
for (const [x, y] of KIOSKS) STATICS.push({ kind: 'circle', x, y, r: 1.35, tag: 'kiosk' });

// Zones de promenade des piétons d'ambiance [xmin, xmax, ymin, ymax] : terre-plein, intérieur des huit anciens fossés,
// trottoirs nord et sud.
export const PED_ZONES: [number, number, number, number][] = [
  [-ISLAND.hw + 3.5, ISLAND.hw - 3.5, -55, 55],
  [58, 83, 17, 80], [-83, -58, 17, 80], [58, 83, -80, -17], [-83, -58, -80, -17],
  [36, 58, 110, 120], [-58, -36, 110, 120], [36, 58, -120, -110], [-58, -36, -120, -110],
  [14, 102, 165.5, 170], [-102, -14, 165.5, 170], [22, 102, -170, -165.5], [-102, -22, -170, -165.5],
];

// Mobilier renversable : potelets du terre-plein (kind 0) et feux des passages piétons (kind 1).
// Solide à faible vitesse ; au-delà de KNOCK_SPEED, il se couche et ne gêne plus.
export interface Prop { kind: 0 | 1; x: number; y: number; r: number; h: number; down: boolean; dx: number; dy: number; t0: number }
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
    if (!inWorld(x, y, 1) || !offLanes(x, y, 3.2) || kept.some(q => Math.hypot(q[0] - x, q[1] - y) < 5) || CAR_SPAWNS.some(c => Math.hypot(c[0] - x, c[1] - y) < 4.5)) continue;
    if (STATICS.some(s => s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) < s.r + 0.6 : Math.abs(x - s.x) < s.hw + 0.5 && Math.abs(y - s.y) < s.hh + 0.5) || out.some(q => Math.hypot(q.x - x, q.y - y) < 0.8)) continue;
    kept.push([x, y]);
    const h = Math.abs(x) * 1.6 > Math.abs(y) ? (x > 0 ? Math.PI : 0) : (y > 0 ? -Math.PI / 2 : Math.PI / 2);
    out.push({ kind: 1, x, y, r: 0.14, h, down: false, dx: 0, dy: 0, t0: 0 });
  }
  return out;
}
