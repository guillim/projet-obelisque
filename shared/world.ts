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
  { kind: 'box', x: 0, y: 0, hw: 4.2, hh: 4.2, tag: 'obelisk' },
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
