// Monde 2D de la place. Repère : x = est, y = nord, origine = obélisque. Unités : mètres.
// DIMENSIONS PROVISOIRES (M1) : à remplacer en M4 par la géométrie issue d'OpenStreetMap / données ouvertes.

export const WORLD = { halfW: 180, halfH: 105 };

export type StaticShape =
  | { kind: 'circle'; x: number; y: number; r: number; tag: string }
  | { kind: 'box'; x: number; y: number; hw: number; hh: number; tag: string };

// Terre-plein central (piéton) : rectangle arrondi, sert au dessin du sol et au tracé du Tour.
export const ISLAND = { hw: 34, hh: 78, radius: 30 };

// Ligne de départ du Tour : segment sur l'axe est, de x0 à x1, à y = 0.
export const START_LINE = { x0: ISLAND.hw, x1: 104, y: 0 };

function pavilions(): StaticShape[] {
  const out: StaticShape[] = [];
  const pts: [number, number][] = [
    [-150, 60], [-112, 92], [112, 92], [150, 60],
    [-150, -60], [-112, -92], [112, -92], [150, -60],
  ];
  for (const [x, y] of pts) out.push({ kind: 'box', x, y, hw: 3.5, hh: 3.5, tag: 'pavilion' });
  return out;
}

function lamps(): StaticShape[] {
  const out: StaticShape[] = [];
  // Colonnes rostrales autour du terre-plein central.
  const n = 20;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / n;
    const x = Math.cos(a) * (ISLAND.hw - 3);
    const y = Math.sin(a) * (ISLAND.hh - 3);
    out.push({ kind: 'circle', x, y, r: 0.6, tag: 'lamp' });
  }
  return out;
}

export const STATICS: StaticShape[] = [
  { kind: 'box', x: 0, y: 0, hw: 4.7, hh: 4.7, tag: 'obelisk' },
  { kind: 'circle', x: 0, y: 52, r: 9.5, tag: 'fountain' },
  { kind: 'circle', x: 0, y: -52, r: 9.5, tag: 'fountain' },
  ...pavilions(),
  ...lamps(),
];

// Voies de circulation autour du terre-plein (rectangles arrondis, parcourus dans le sens inverse des aiguilles d'une montre).
export const LANES = [
  { a: ISLAND.hw + 21, b: ISLAND.hh + 4.5, r: ISLAND.radius + 4.5 },
  { a: ISLAND.hw + 35, b: ISLAND.hh + 9.5, r: ISLAND.radius + 9.5 },
];
export const LANE_EDGES = [[14, 2], [28, 7], [42, 12]];   // [décalage est-ouest, décalage nord-sud] des lignes pointillées
export function laneLength(l: { a: number; b: number; r: number }): number { return 4 * (l.a - l.r) + 4 * (l.b - l.r) + 2 * Math.PI * l.r; }

// Point à l'abscisse curviligne s sur une voie : position et cap.
export function lanePoint(l: { a: number; b: number; r: number }, s: number, out: { x: number; y: number; h: number }): void {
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

// ---------- Mobilier : mêmes positions pour le rendu et pour les collisions ----------
// [x, y, rotation de rendu]
export const EDGE_LAMPS: [number, number][] = [];
for (let x = -150; x <= 150; x += 30) for (const s of [-1, 1]) if (Math.abs(x) > 20) EDGE_LAMPS.push([x, s * 96]);
for (let y = -60; y <= 60; y += 30) for (const s of [-1, 1]) if (Math.abs(y) > 15) EDGE_LAMPS.push([s * 171, y]);
export const BENCHES: [number, number, number][] = [];
for (let x = -138; x <= 138; x += 23) { if (Math.abs(x) < 24) continue; BENCHES.push([x, 101.5, 0], [x, -101.5, Math.PI]); }
for (let y = -66; y <= 66; y += 22) { if (Math.abs(y) < 20) continue; BENCHES.push([175, y, Math.PI / 2], [-175, y, -Math.PI / 2]); }
export const KIOSKS: [number, number, number][] = [[-120, 100.5, 0], [120, -100.5, Math.PI], [174.5, -50, -Math.PI / 2], [-174.5, 50, Math.PI / 2]];

for (const [x, y] of EDGE_LAMPS) STATICS.push({ kind: 'circle', x, y, r: 0.6, tag: 'edgelamp' });
for (const [x, y, h] of BENCHES) { const ns = Math.abs(Math.sin(h)) < 0.5; STATICS.push({ kind: 'box', x, y, hw: ns ? 0.95 : 0.28, hh: ns ? 0.28 : 0.95, tag: 'bench' }); }
for (const [x, y] of KIOSKS) STATICS.push({ kind: 'circle', x, y, r: 1.35, tag: 'kiosk' });

// Mobilier renversable : potelets du terre-plein (kind 0) et feux des passages piétons (kind 1).
// Solide à faible vitesse ; au-delà de KNOCK_SPEED, il se couche et ne gêne plus.
export interface Prop { kind: 0 | 1; x: number; y: number; r: number; h: number; down: boolean; dx: number; dy: number; t0: number }
export const KNOCK_SPEED = 5;
export function makeProps(): Prop[] {
  const out: Prop[] = [], p = { x: 0, y: 0, h: 0 }, edge = { a: ISLAND.hw + 0.6, b: ISLAND.hh + 0.6, r: ISLAND.radius + 0.6 }, L = laneLength(edge);
  for (let d = 0; d < L - 2; d += 4.2) { lanePoint(edge, d, p); out.push({ kind: 0, x: p.x, y: p.y, r: 0.12, h: 0, down: false, dx: 0, dy: 0, t0: 0 }); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    out.push({ kind: 1, x: sx * 146.5, y: -sz * 10, r: 0.14, h: sx > 0 ? Math.PI : 0, down: false, dx: 0, dy: 0, t0: 0 });
    out.push({ kind: 1, x: sz * 14.5, y: -sx * 87.5, r: 0.14, h: sx > 0 ? -Math.PI / 2 : Math.PI / 2, down: false, dx: 0, dy: 0, t0: 0 });
  }
  return out;
}
