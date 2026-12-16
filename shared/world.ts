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

// Ligne de départ du Tour : segment à y = 0 en travers des chaussées de l'ouest, du bord des anciens fossés au terre-plein.
// Le tour se fait dans le sens de la circulation (vers le nord à l'ouest du terre-plein), puis revient par la demi-place piétonne.
export const START_LINE = { x0: -55, x1: -ISLAND.hw, y: 0 };

// ---------- Plan de circulation réel (place d'aujourd'hui) ----------
// Depuis 2024, la moitié est de la place est piétonne : les anciennes chaussées de l'anneau est, de l'axe vers les Tuileries
// et des diagonales sont relevées « highway=pedestrian, motor_vehicle=no » dans OpenStreetMap (OSM_PED_WAYS). Les voitures
// ne circulent plus que sur les chaussées de l'ouest, du nord et du sud (OSM_ROADS).
// PLAZA : contour de la demi-place piétonne, tracé à la main le long de ces relevés (OpenStreetMap ne donne que les axes,
// pas la limite entre les deux). À l'ouest, la limite suit le bord est de la chaussée qui contourne le terre-plein ; au nord,
// elle s'arrête avant la voie à accès restreint qui longe les palais (y > 138) ; au sud, à la bordure du quai.
export const PLAZA: [number, number][] = [
  [0, -79], [0, -100], [7, -117], [18, -127], [20, EDGE.south], [WORLD.halfW, EDGE.south],
  [WORLD.halfW, 153], [78, 153], [56, 138], [14, 138], [-3, 104], [-2, 79],
];
// Raccords entre chaussée et demi-place (tronçons du contour ci-dessus) : barrés d'un rang de potelets, voir makeProps.
export const PLAZA_GATES: [number, number][][] = [
  [[1.5, -81], [1.5, -100], [7, -117], [18, -127], [20, EDGE.south + 1]],
  [[-2, 80.5], [-3, 104], [14, 138]],
  [[14, 138], [56, 138], [78, 153], [EDGE.east - 1, 153]],
];
// Vrai sur l'ancienne chaussée devenue piétonne (sol au niveau de la chaussée, mais sans circulation).
export function inPlaza(x: number, y: number): boolean { return inPoly(PLAZA, x, y) && surfaceAt(x, y) === 'road'; }

// Voies de la circulation automatique : deux boucles fermées, tracées à la main sur les chaussées réelles et dans leur sens
// réel (toutes sont à sens unique). OpenStreetMap donne l'axe de chaque chaussée, pas ses files : chaque boucle suit un axe
// ou s'en écarte de quelques mètres pour que les deux boucles ne se chevauchent jamais là où elles partagent une chaussée.
//  0. Boucle intérieure : remonte vers le nord le long du terre-plein (x ≈ -33), fait demi-tour au nord par la gauche, redescend
//     par la chaussée voisine (x = -45), puis demi-tour au sud pour repartir vers le nord.
//  1. Grand tour de l'ouest : remonte à droite de la boucle intérieure (x ≈ -27), prend la grande chaussée du nord vers l'ouest
//     (y ≈ 146), descend la chaussée du bord ouest (x ≈ -100), revient par celle du sud (y ≈ -137) et tourne à gauche vers le nord.
// Approximations : pas d'entrée ni de sortie par les Champs-Élysées, la rue Royale ou le pont (boucles fermées) ; une seule file
// de voitures par boucle.
export interface Lane { n: number; step: number; len: number; x: Float64Array; y: Float64Array; h: Float64Array; vmax: Float64Array }
// Points d'un arc de cercle parcouru dans le sens inverse des aiguilles d'une montre (angles en degrés) : demi-tours et virages serrés.
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): [number, number][] =>
  Array.from({ length: n + 1 }, (_, k) => { const a = (a0 + (a1 - a0) * k / n) * Math.PI / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const LANE_CTRL: [number, number][][] = [
  [[-33.5, -45], [-33.5, 0], [-33.5, 45], [-32.6, 64], [-30.3, 77], [-26.5, 88], ...arc(-28.6, 97.5, 6, -20, 160, 4),
   [-40.3, 86.8], [-44.2, 75], [-45, 62], [-45, 0], [-45, -62], [-44.2, -73], [-41.2, -81], [-35.5, -90], [-29.3, -96.2], [-23.2, -100.6],
   [-18.4, -105.6], [-15.8, -111.5], [-14.6, -120], ...arc(-8.4, -124.5, 5.6, 190, 382, 4), [-3.6, -117.5], [-8, -106.5], [-11, -100.4],
   [-14, -95.2], [-20, -87.4], [-26, -80.4], [-31.3, -72.6], [-33.3, -62]],
  [[-27.5, -45], [-27.5, 0], [-27.5, 45], [-26.7, 62], [-24.2, 75], [-20.6, 85], [-15, 98], [-9.5, 113], [-6.5, 126], [-7.5, 138], [-15, 145.6],
   [-30, 146.8], [-63, 146], [-72.4, 141.8], [-78, 137.3], [-83.6, 131.3], [-89.5, 123], [-96, 112], [-99.3, 104], [-99.8, 90], [-99.8, 0],
   [-99.8, -88], [-98.6, -96.5], [-88, -115], [-78.5, -131.2], [-70, -136.4], [-45, -137.2], [-8, -137.2], ...arc(3.5, -130.7, 6.5, -90, 28, 3),
   [3.2, -116.4], [-1.4, -104.8], [-4.2, -99.2], [-9.3, -91.8], [-15.2, -84], [-21.2, -77], [-25.6, -70], [-27.3, -60]],
];
const A_LAT = 2.6, V_SLOW = 3.6, A_BRAKE = 2.5;   // accélération latérale admise en virage (m/s²), vitesse plancher, freinage anticipé
// Courbe de Catmull-Rom centripète fermée passant par les points de contrôle, rééchantillonnée à pas constant (≈ 0,5 m).
function makeLane(ctrl: [number, number][]): Lane {
  const m = ctrl.length, px: number[] = [], py: number[] = [], SUB = 24;
  const P = (i: number) => ctrl[((i % m) + m) % m];
  for (let i = 0; i < m; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const d = (a: [number, number], b: [number, number]) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1]));
    const t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    for (let k = 0; k < SUB; k++) {
      const t = t1 + (t2 - t1) * k / SUB;
      for (let c = 0; c < 2; c++) {
        const a1 = (t1 - t) / t1 * p0[c] + t / t1 * p1[c], a2 = (t2 - t) / (t2 - t1) * p1[c] + (t - t1) / (t2 - t1) * p2[c], a3 = (t3 - t) / (t3 - t2) * p2[c] + (t - t2) / (t3 - t2) * p3[c];
        const b1 = (t2 - t) / t2 * a1 + t / t2 * a2, b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3;
        (c ? py : px).push((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2);
      }
    }
  }
  // Rééchantillonnage à pas constant, lissage (les raccords entre arcs et lignes droites ne doivent pas faire de coude), puis
  // nouveau rééchantillonnage : le pas final est exactement len / n.
  const resample = (qx: ArrayLike<number>, qy: ArrayLike<number>) => {
    const N = qx.length, cum = [0];
    for (let i = 0; i < N; i++) cum.push(cum[i] + Math.hypot(qx[(i + 1) % N] - qx[i], qy[(i + 1) % N] - qy[i]));
    const len = cum[N], n = Math.round(len / 0.5), step = len / n, x = new Float64Array(n), y = new Float64Array(n);
    for (let i = 0, j = 0; i < n; i++) {
      const s = i * step; while (cum[j + 1] < s) j++;
      const f = (s - cum[j]) / (cum[j + 1] - cum[j]), k = (j + 1) % N;
      x[i] = qx[j] + (qx[k] - qx[j]) * f; y[i] = qy[j] + (qy[k] - qy[j]) * f;
    }
    return { len, n, step, x, y };
  };
  const r0 = resample(px, py);
  for (let pass = 0; pass < 24; pass++) for (const a of [r0.x, r0.y]) {
    const first = a[0]; let prev = a[r0.n - 1];
    for (let i = 0; i < r0.n; i++) { const cur = a[i], next = i + 1 < r0.n ? a[i + 1] : first; a[i] = (prev + 2 * cur + next) / 4; prev = cur; }
  }
  const { len, n, step, x, y } = resample(r0.x, r0.y), h = new Float64Array(n), vmax = new Float64Array(n);
  for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; h[i] = Math.atan2(y[b] - y[a], x[b] - x[a]); }
  // Vitesse admise : limitée par la courbure (moyennée sur 3 m), puis abaissée en amont des virages pour freiner à temps.
  for (let i = 0; i < n; i++) {
    const a = (i + n - 3) % n, b = (i + 3) % n; let dh = h[b] - h[a]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const k = Math.abs(dh) / (6 * step); vmax[i] = k < 1e-4 ? 99 : Math.max(V_SLOW, Math.sqrt(A_LAT / k));
  }
  for (let pass = 0; pass < 2; pass++) for (let i = n - 1; i >= 0; i--) vmax[i] = Math.min(vmax[i], Math.sqrt(vmax[(i + 1) % n] ** 2 + 2 * A_BRAKE * step));
  return { n, step, len, x, y, h, vmax };
}
export const LANES: Lane[] = LANE_CTRL.map(makeLane);
export function laneLength(l: Lane): number { return l.len; }
// Distance d'un point à l'axe d'une voie.
export function laneDist(l: Lane, x: number, y: number): number {
  let best = 1e18;
  for (let i = 0; i < l.n; i++) { const dx = l.x[i] - x, dy = l.y[i] - y, d = dx * dx + dy * dy; if (d < best) best = d; }
  return Math.sqrt(best);
}
const offLanes = (x: number, y: number, d: number) => LANES.every(l => laneDist(l, x, y) > d);

// Point à l'abscisse curviligne s sur une voie : position et cap.
export function lanePoint(l: Lane, s: number, out: { x: number; y: number; h: number }): void {
  s = ((s % l.len) + l.len) % l.len;
  const u = s / l.step, i = Math.min(l.n - 1, Math.floor(u)), j = (i + 1) % l.n, f = u - i;
  out.x = l.x[i] + (l.x[j] - l.x[i]) * f; out.y = l.y[i] + (l.y[j] - l.y[i]) * f;
  let dh = l.h[j] - l.h[i]; if (dh > Math.PI) dh -= 2 * Math.PI; else if (dh < -Math.PI) dh += 2 * Math.PI;
  out.h = l.h[i] + dh * f;
}
// Vitesse admise à l'abscisse s (virages serrés et demi-tours se prennent au pas).
export function laneSpeed(l: Lane, s: number): number { return l.vmax[Math.min(l.n - 1, Math.floor((((s % l.len) + l.len) % l.len) / l.step))]; }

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
// trottoirs nord et sud, puis (à partir de PLAZA_ZONE0) la demi-place piétonne : ancienne chaussée le long du terre-plein
// (à l'écart des voitures garées), axe vers la grille des Tuileries, bord est, et les deux passages au nord-est et au sud-est.
export const PLAZA_ZONE0 = 13;
export const PED_ZONES: [number, number, number, number][] = [
  [-ISLAND.hw + 3.5, ISLAND.hw - 3.5, -55, 55],
  [58, 83, 17, 80], [-83, -58, 17, 80], [58, 83, -80, -17], [-83, -58, -80, -17],
  [36, 58, 110, 120], [-58, -36, 110, 120], [36, 58, -120, -110], [-58, -36, -120, -110],
  [14, 102, 165.5, 170], [-102, -14, 165.5, 170], [22, 102, -170, -165.5], [-102, -22, -170, -165.5],
  [23, 48, -72, 72], [57, 99, -9, 9], [93.5, 99.5, -88, 88], [20, 44, 78, 91], [20, 44, -91, -78],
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
  // Potelets en travers de chaque raccord entre une chaussée et la demi-place piétonne, tous les 3 m : une voiture passe encore
  // entre deux (ou les couche), mais la limite se lit. Rangs : sud du terre-plein, nord du terre-plein, voie des palais.
  for (const row of PLAZA_GATES) for (let k = 0; k + 1 < row.length; k++) {
    const [ax, ay] = row[k], [bx, by] = row[k + 1], L = Math.hypot(bx - ax, by - ay), m = Math.round(L / 3);
    for (let j = k ? 1 : 0; j <= m; j++) {
      const x = r1x(ax + (bx - ax) * j / m), y = r1x(ay + (by - ay) * j / m);
      if (surfaceAt(x, y) !== 'road' || !offLanes(x, y, 2.6) || out.some(q => Math.hypot(q.x - x, q.y - y) < 1.5)) continue;
      if (STATICS.some(s => s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) < s.r + 0.6 : Math.abs(x - s.x) < s.hw + 0.5 && Math.abs(y - s.y) < s.hh + 0.5)) continue;
      out.push({ kind: 0, x, y, r: 0.12, h: 0, down: false, dx: 0, dy: 0, t0: 0 });
    }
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
