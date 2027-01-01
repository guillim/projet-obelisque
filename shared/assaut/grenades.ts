// L'Assaut des Invalides (T1432) : vol et rebonds des grenades, angle de lancer.
import { type Monde, creerImpact, rayon } from './collision';
import { atan2 } from '../maths';
import type { GrenadeVol, Vec3 } from './types';

export const VITESSE_LANCER = 15, LEVE_LANCER = 0.12, GRAVITE_GRENADE = 11;
const impact = creerImpact();
const dir: Vec3 = { x: 0, y: 0, z: 0 };
const pos: Vec3 = { x: 0, y: 0, z: 0 };

/** Avance d'un pas ; vrai à un rebond assez fort pour s'entendre. */
export function voler(m: Monde, g: GrenadeVol, dt: number): boolean {
  g.vz -= GRAVITE_GRENADE * dt;
  let reste = dt, bruit = false;
  for (let i = 0; i < 3 && reste > 1e-6; i++) {
    const v = Math.sqrt(g.vx * g.vx + g.vy * g.vy + g.vz * g.vz);
    if (v < 0.05) break;
    dir.x = g.vx / v; dir.y = g.vy / v; dir.z = g.vz / v;
    pos.x = g.x; pos.y = g.y; pos.z = g.z;
    const d = rayon(m, pos, dir, v * reste + 0.08, impact);
    if (d < 0) { g.x += g.vx * reste; g.y += g.vy * reste; g.z += g.vz * reste; break; }
    const avance = Math.max(0, d - 0.08);
    g.x += dir.x * avance; g.y += dir.y * avance; g.z += dir.z * avance;
    reste -= avance / v;
    // Rebond : la composante normale se retourne et s'amortit, la tangente frotte.
    const n = g.vx * impact.nx + g.vy * impact.ny + g.vz * impact.nz;
    g.vx = (g.vx - n * impact.nx) * 0.7 - n * impact.nx * 0.4;
    g.vy = (g.vy - n * impact.ny) * 0.7 - n * impact.ny * 0.4;
    g.vz = (g.vz - n * impact.nz) * 0.7 - n * impact.nz * 0.4;
    if (Math.abs(n) > 2) bruit = true;
  }
  if (g.z < 0.06) { g.z = 0.06; if (g.vz < 0) g.vz = 0; }
  return bruit;
}

/** Vitesse de départ d'un lancer dans le regard. */
export function lancer(yaw: number, pitch: number, out: { vx: number; vy: number; vz: number }, cosinus: (a: number) => number, sinus: (a: number) => number) {
  const p = Math.min(1.5, pitch + LEVE_LANCER), c = cosinus(p);
  out.vx = VITESSE_LANCER * c * cosinus(yaw); out.vy = VITESSE_LANCER * c * sinus(yaw); out.vz = VITESSE_LANCER * sinus(p);
}

const a: Vec3 = { x: 0, y: 0, z: 0 }, u: Vec3 = { x: 0, y: 0, z: 0 };
/** Site de visée pour qu'un lancer tombe vers `but`, null si l'arc (tendu) heurte quelque chose avant. */
export function angleLancer(m: Monde, de: Vec3, but: Vec3): number | null {
  const dx = but.x - de.x, dy = but.y - de.y, d = Math.sqrt(dx * dx + dy * dy), h = but.z - de.z;
  const v2 = VITESSE_LANCER * VITESSE_LANCER, g = GRAVITE_GRENADE;
  const delta = v2 * v2 - g * (g * d * d + 2 * h * v2);
  if (delta < 0 || d < 3) return null;
  const tang = (v2 - Math.sqrt(delta)) / (g * d);
  const site = atan2(tang, 1);
  // Six cordes de l'arc, jusqu'à 85 % du trajet.
  const vh = VITESSE_LANCER / Math.sqrt(1 + tang * tang), T = d / vh;
  a.x = de.x; a.y = de.y; a.z = de.z;
  for (let i = 1; i <= 6; i++) {
    const t = T * 0.85 * i / 6, k = vh * t / d;
    const bx = de.x + dx * k, by = de.y + dy * k, bz = de.z + vh * tang * t - g * t * t / 2;
    const l = Math.sqrt((bx - a.x) * (bx - a.x) + (by - a.y) * (by - a.y) + (bz - a.z) * (bz - a.z));
    u.x = (bx - a.x) / l; u.y = (by - a.y) / l; u.z = (bz - a.z) / l;
    if (rayon(m, a, u, l, impact) >= 0) return null;
    a.x = bx; a.y = by; a.z = bz;
  }
  return site - LEVE_LANCER;
}
