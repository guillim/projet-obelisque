// L'Assaut des Invalides (T1432) : balles (zones du corps selon la posture, boîtes minces traversées), dispersion, recul et vue.
import { type FicheArme } from './armes';
import { type Alea, tirer } from './alea';
import { V_COURSE, type Monde, SOUS_YEUX, creerImpact, rayon } from './collision';
import { cos, sin } from '../maths';
import type { Boite, Fumee, Soldat, Vec3, ZoneCorps } from './types';

// Volumes des zones : part de la hauteur du corps debout puis accroupi (bas, haut), demi-largeur (m).
const ZONES: readonly { zone: ZoneCorps; b: number; h: number; bc: number; hc: number; demi: number }[] = [
  { zone: 'tete', b: 0.835, h: 1, bc: 0.77, hc: 1, demi: 0.15 },
  { zone: 'torse', b: 0.6, h: 0.835, bc: 0.52, hc: 0.77, demi: 0.27 },
  { zone: 'ventre', b: 0.46, h: 0.6, bc: 0.35, hc: 0.52, demi: 0.24 },
  { zone: 'jambes', b: 0, h: 0.46, bc: 0, hc: 0.35, demi: 0.22 },
];

// Entrée du rayon dans un pavé, Infinity si manqué.
function pave(o: Vec3, d: Vec3, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number {
  let t0 = 0, t1 = Infinity;
  let i = d.x === 0 ? 1e30 : 1 / d.x, u = (x0 - o.x) * i, v = (x1 - o.x) * i;
  t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
  i = d.y === 0 ? 1e30 : 1 / d.y; u = (y0 - o.y) * i; v = (y1 - o.y) * i;
  t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
  i = d.z === 0 ? 1e30 : 1 / d.z; u = (z0 - o.z) * i; v = (z1 - o.z) * i;
  t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
  return t0 <= t1 ? t0 : Infinity;
}

export interface Touche { distance: number; zone: ZoneCorps }

/** Première zone du soldat sur le rayon, à moins de `max` : écrit dans `out`. */
export function toucher(s: Soldat, o: Vec3, d: Vec3, max: number, out: Touche): boolean {
  let mieux = max, qui: ZoneCorps | null = null;
  const c = s.accroupi, h = s.hauteur;
  for (let k = 0; k < ZONES.length; k++) {
    const q = ZONES[k];
    const t = pave(o, d, s.x - q.demi, s.y - q.demi, s.z + (c ? q.bc : q.b) * h, s.x + q.demi, s.y + q.demi, s.z + (c ? q.hc : q.h) * h);
    if (t < mieux) { mieux = t; qui = q.zone; }
  }
  if (!qui) return false;
  out.distance = mieux; out.zone = qui;
  return true;
}

/** Nombre de boîtes minces traversées avant `max`. */
export function minces(boites: readonly Boite[], o: Vec3, d: Vec3, max: number): number {
  let n = 0;
  for (let i = 0; i < boites.length; i++) {
    const b = boites[i];
    if (pave(o, d, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1) < max) n++;
  }
  return n;
}
/** Dégâts restants après `n` boîtes minces (la troisième arrête la balle). */
export const apresMinces = (n: number) => n === 0 ? 1 : n === 1 ? 0.55 : n === 2 ? 0.3 : 0;

/** Direction unitaire d'un cap et d'un site. */
export function direction(yaw: number, pitch: number, out: Vec3): Vec3 {
  const c = cos(pitch);
  out.x = c * cos(yaw); out.y = c * sin(yaw); out.z = sin(pitch);
  return out;
}
export function yeux(s: Soldat, out: Vec3): Vec3 {
  out.x = s.x; out.y = s.y; out.z = s.z + s.hauteur - SOUS_YEUX;
  return out;
}

/** Demi-angle du cône de dispersion (rad). */
export function cone(f: FicheArme, s: Soldat): number {
  const v = Math.min(1, Math.sqrt(s.vx * s.vx + s.vy * s.vy) / V_COURSE);
  // Sous 40 % de la course (marche lente, accroupi), presque aussi juste qu'à l'arrêt.
  const bouge = v < 0.15 ? 0 : v < 0.55 ? (v - 0.15) * 0.5 : 0.2 + (v - 0.55) * 1.78;
  const fixe = s.vise ? f.coneVise : f.cone;
  return fixe * (s.accroupi ? f.coneAccroupi : 1) + f.coneCourse * bouge + (s.auSol ? 0 : f.coneAir);
}

/** Direction d'une balle : regard, recul, puis un point tiré dans le cône. */
export function disperser(r: Alea, yaw: number, pitch: number, angle: number, out: Vec3): Vec3 {
  const a = angle * Math.sqrt(tirer(r)), t = 6.283185307179586 * tirer(r);
  return direction(yaw + a * cos(t) / Math.max(0.2, cos(pitch)), pitch + a * sin(t), out);
}

/** Recul du coup n° `n` (depuis 0) : d'abord droit vers le haut, puis en balancier. */
export function reculCoup(f: FicheArme, n: number, out: { yaw: number; pitch: number }) {
  out.pitch = n < 8 ? f.recul * (n < 2 ? 0.7 : 1.1) : f.recul * 0.15;
  out.yaw = n < 4 ? f.derive * 0.2 : f.derive * sin((n - 4) * 0.55) * 1.6;
}

const impact = creerImpact();
const ray: Vec3 = { x: 0, y: 0, z: 0 };
/** Le segment traverse-t-il une fumée ? */
export function enfume(fumees: readonly Fumee[], a: Vec3, b: Vec3): boolean {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz;
  for (let i = 0; i < fumees.length; i++) {
    const f = fumees[i];
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((f.x - a.x) * dx + (f.y - a.y) * dy + (f.z - a.z) * dz) / l2)) : 0;
    const px = a.x + dx * t - f.x, py = a.y + dy * t - f.y, pz = a.z + dz * t - f.z;
    if (px * px + py * py + pz * pz < f.rayon * f.rayon * 0.72) return true;
  }
  return false;
}
/** Les yeux voient-ils le point ? Les boîtes minces et les fumées cachent. */
export function voit(m: Monde, fumees: readonly Fumee[], a: Vec3, b: Vec3): boolean {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (d < 1e-3) return true;
  if (enfume(fumees, a, b)) return false;
  ray.x = dx / d; ray.y = dy / d; ray.z = dz / d;
  return rayon(m, a, ray, d - 1e-3, impact) < 0;
}
