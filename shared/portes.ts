// Portes de chargement entre deux lieux (T550, docs/domaines/zones.md) : tant que la rue suivante n'est pas prête, sa barrière est fermée.
// Une voiture lancée vers elle est freinée d'avance, comme par un conducteur qui la voit, et la touche au pas ; la barrière ouverte
// avant, elle ne perd presque rien. Déterministe, sans rendu : le client donne les portes fermées (client/src/zones/zones.ts).
import { boiteAire, PARENT, PLACE, ZONES, dansZone } from './zones';

/** Une porte vue d'un côté : (nx, ny) va vers la barrière, qui est à `s` m au-delà du point de la porte. */
export interface PorteBarree { x: number; y: number; nx: number; ny: number; s: number }
/** Freinage (m/s²), moins de la moitié de celui de la pédale ; au plus fort, quand on se tourne vers elle au dernier moment. */
const FREIN = 11, FORT = 32;
/** Vitesse d'arrivée (m/s) : sous le premier choc compté (`CHOC_V`, explosion.ts, 3 m/s), accélérateur à fond compris. */
export const V_BARRIERE = 1.5;
/** Demi-largeur (m) où l'on compte aller dans la barrière plutôt que le long, et arrêt visé en deçà d'elle. */
const LARGE = 15, JEU = 0.4;

const BOITES = ZONES.map(z => z.aire.map(boiteAire));
/** Le bord de l'aire du lieu `k` (-1 : la place) devant la porte de la zone `z`, en allant vers (nx, ny). */
function bord(k: number, z: number, nx: number, ny: number): number {
  const p = ZONES[z], dans = (s: number) => { const x = p.x + nx * s, y = p.y + ny * s; return k < 0 ? Math.abs(x) <= PLACE.halfW && Math.abs(y) <= PLACE.halfH : dansZone(x, y, 0, BOITES[k]); };
  let s = -12; while (s < 6 && dans(s + 0.05)) s += 0.05;
  return s;
}
/** Par zone : sa porte vue de la zone parente (0) et vue d'elle-même (1 ; aucune barrière du côté de la place). Les lisses levantes sont en
 *  deçà du bord de la place. */
export const COTES: [PorteBarree, PorteBarree | null][] = ZONES.map((z, k) => [
  { x: z.x, y: z.y, nx: z.nx, ny: z.ny, s: Math.min(z.porte >= 0 ? -0.15 : Infinity, bord(PARENT[k], k, z.nx, z.ny)) },
  PARENT[k] < 0 ? null : { x: z.x, y: z.y, nx: -z.nx, ny: -z.ny, s: bord(k, k, -z.nx, -z.ny) }]);

/** Ce qui reste de la vitesse (vx, vy) d'une voiture en (x, y), dont l'avant est à `garde` m, devant les portes fermées : 1 si rien ne
 *  la retient. */
export function partPermise(x: number, y: number, vx: number, vy: number, garde: number, portes: readonly PorteBarree[], dt: number): number {
  let f = 1;
  for (let i = 0; i < portes.length; i++) {
    const p = portes[i], dx = x - p.x, dy = y - p.y, d = p.s - garde - (dx * p.nx + dy * p.ny), vn = vx * p.nx + vy * p.ny;
    if (vn <= V_BARRIERE || d < -3 || d > 220) continue;
    // où je couperais la ligne de la barrière en continuant tout droit
    if (Math.abs(dy * p.nx - dx * p.ny + (vy * p.nx - vx * p.ny) * Math.max(0, d) / vn) > LARGE) continue;
    const permise = Math.sqrt(V_BARRIERE * V_BARRIERE + 2 * FREIN * Math.max(0, d - JEU));
    if (vn > permise) f = Math.min(f, Math.max(permise / vn, 1 - FORT * dt / Math.sqrt(vx * vx + vy * vy)));
  }
  return f;
}
/** Le point heurté est-il une barrière de chargement fermée ? Le choc, s'il en reste un, ne casse rien. */
export function surBarriere(x: number, y: number, portes: readonly PorteBarree[]): boolean {
  for (let i = 0; i < portes.length; i++) {
    const p = portes[i], dx = x - p.x, dy = y - p.y;
    if (Math.abs(dx * p.nx + dy * p.ny - p.s) < 1 && Math.abs(dy * p.nx - dx * p.ny) < LARGE) return true;
  }
  return false;
}
