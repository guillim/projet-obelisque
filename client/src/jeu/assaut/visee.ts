// Aide à la visée (T1435), pure : ralentit le regard près de la silhouette d'un adversaire en vue et le tire à peine vers
// lui. Rien à travers un mur ni une fumée ; coupée en « difficile » par l'appelant. Dit aussi quand la mire est dessus
// (tir automatique, mire rouge).
import { mondeAssaut, SOUS_YEUX, visible, type Monde } from '@shared/assaut/collision';
import type { Fumee, Soldat } from '@shared/assaut/types';
import * as det from '@shared/maths';

export interface Aide {
  /** Facteur des mouvements du regard (1 : libre). */
  frein: number;
  /** Écart vers la cible la plus proche du centre (rad). */
  dyaw: number; dpitch: number;
  /** Une cible est dans le champ de l'aide ; `dessus` : la mire est sur sa silhouette. */
  cible: boolean; dessus: boolean;
}
export const aideVide = (): Aide => ({ frein: 1, dyaw: 0, dpitch: 0, cible: false, dessus: false });
/** Portée de l'aide (m), frein au plus près, vitesse de la traction (rad/s). */
export const PORTEE_AIDE = 55, FREIN = 0.55, TRACTION = 0.45;

const oeil = { x: 0, y: 0, z: 0 }, but = { x: 0, y: 0, z: 0 };
export const tour = (a: number): number => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/** Le segment passe-t-il dans une fumée ? */
export function enfume(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, fumees: readonly Fumee[]): boolean {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz || 1;
  for (const f of fumees) {
    const k = Math.max(0, Math.min(1, ((f.x - a.x) * dx + (f.y - a.y) * dy + (f.z - a.z) * dz) / l2));
    const ex = a.x + dx * k - f.x, ey = a.y + dy * k - f.y, ez = a.z + dz * k - f.z;
    if (ex * ex + ey * ey + ez * ez < f.rayon * f.rayon) return true;
  }
  return false;
}

export function aider(out: Aide, moi: Soldat, yaw: number, pitch: number, soldats: readonly Soldat[], fumees: readonly Fumee[], monde: Monde = mondeAssaut()): Aide {
  out.frein = 1; out.dyaw = out.dpitch = 0; out.cible = out.dessus = false;
  oeil.x = moi.x; oeil.y = moi.y; oeil.z = moi.z + moi.hauteur - SOUS_YEUX;
  let mieux = Infinity;
  for (const s of soldats) {
    if (!s.vivant || s.equipe === moi.equipe) continue;
    const dx = s.x - oeil.x, dy = s.y - oeil.y, h = det.hypot(dx, dy);
    but.x = s.x; but.y = s.y; but.z = s.z + s.hauteur * 0.66;
    const d = Math.sqrt(dx * dx + dy * dy + (but.z - oeil.z) ** 2);
    if (d > PORTEE_AIDE || d < 0.5) continue;
    const ecart = tour(det.atan2(dy, dx) - yaw), haut = det.atan2(but.z - oeil.z, h) - pitch;
    // demi-angles de la silhouette, élargis : l'aide commence un peu avant le bord
    const large = det.atan2(0.4, d), grand = det.atan2(s.hauteur * 0.5, d);
    const u = Math.abs(ecart) / (large * 2.2), v = Math.abs(haut) / (grand * 1.4);
    if (u >= 1 || v >= 1) continue;
    const e = Math.max(u, v); if (e >= mieux) continue;
    if (enfume(oeil, but, fumees) || !visible(monde, oeil, but)) continue;
    mieux = e; out.cible = true; out.dyaw = ecart; out.dpitch = haut; out.frein = FREIN + (1 - FREIN) * e * e;
    out.dessus = Math.abs(ecart) < large * 0.9 && haut < grand * 0.9 && haut > -grand * 1.2;
  }
  return out;
}
