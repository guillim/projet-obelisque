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
