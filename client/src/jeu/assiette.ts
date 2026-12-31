// T594 : où dessiner un engin et son pilote sur une pente ou en vol : une seule règle pour les deux, pour qu'ils ne se séparent pas.
import { hypot } from '@shared/maths';
import { appui, assiette, DEMI_ENGIN, gradientPente, hauteurPente, type Assiette, type Gradient } from '@shared/pentes';
import { aDeuxRoues } from '@shared/trottinette';
import type { Pose } from '../people';

export interface PoseEngin { sol: number; tangage: number; roulis: number }
const a: Assiette = { p: 0, r: 0 }, out: PoseEngin = { sol: 0, tangage: 0, roulis: 0 };
/** Le maillage d'un engin en (x, y), cap h ; `z` : sa hauteur en vol (0 au sol). `tenue` : celle du pilote (absente : lue sous lui).
 *  null : à plat, rien à changer. */
export function enginSur(genre: number, x: number, y: number, h: number, z: number, tenue?: Assiette): PoseEngin | null {
  const s = appui(x, y, h, DEMI_ENGIN);
  if (s === 0 && z === 0) return null;
  const t = tenue ?? assiette(x, y, h, aDeuxRoues(genre), a);
  out.sol = Math.max(s, z); out.tangage = t.p; out.roulis = t.r;
  return out;
}
/** Le pilote penche comme son engin : cabré avec lui ; son roulis (vers la droite positif, comme Pose.trottRoulis à l'envers du
 *  maillage) suit le dévers. */
export function pencher(q: Pose, roulis: number, tenue: Assiette): void {
  q.trottTangage = tenue.p; q.trottRoulis = roulis - tenue.r; q.pente = undefined;
  // au pied d'une face il est levé avec l'engin (enginSur)
  const d = appui(q.x, q.y, q.h, DEMI_ENGIN) - hauteurPente(q.x, q.y);
  if (d > 0) q.lift = Math.max(q.lift ?? 0, d);
}
const gr: Gradient = { gx: 0, gy: 0 };
/** Le dessin d'un corps en (x, y), pieds à `z` : ombre sur la surface, jambes selon sa pente. */
export function surPente(q: Pose, x: number, y: number, z: number, saut = 0): Pose {
  const h = hauteurPente(x, y); if (h === 0 && z === 0) return q;
  q.floor = (q.floor ?? 0) + h; q.lift = Math.max(0, z - h) + saut;
  // à terre, le corps se couche sur la face (B911)
  if (h > 0 && z - h < 0.05) { gradientPente(x, y, gr); if (gr.gx || gr.gy) q.incline = { gx: gr.gx, gy: gr.gy }; }
  if (h > 0 && z - h < 0.05 && !q.trott) { gradientPente(x, y, gr); if (gr.gx || gr.gy) q.pente = { dz: 0, gx: gr.gx, gy: gr.gy }; }
  return q;
}

/** Elle et moi sommes au même niveau : à la même hauteur au-dessus de la surface, quelle que soit la pente entre nous (on remonte dans
 *  une voiture laissée en travers d'une face ; pas dans une voiture en vol ou dans le looping). */
export const memeHauteur = (cz: number, cx: number, cy: number, z: number, x: number, y: number): boolean =>
  Math.abs((cz - hauteurPente(cx, cy)) - (z - hauteurPente(x, y))) <= 1.5;

/** Distance à plat (m) où la caméra se rapproche de son sujet quand la face derrière lui la ferait monter. */
const PRES = 3.2;
let leve = 0, serre = 0;
/** La caméra monte avec le sujet (voiture à la hauteur `z`) et ne passe jamais sous la surface : une face dans son dos, elle se
 *  rapproche du sujet (x, y) puis monte ; sans à-coup, à `dt` s près. */
export function camPente(pos: { x: number; y: number; z: number }, vise: { y: number }, z: number, dt: number, x?: number, y?: number, pres = PRES): void {
  const k = Math.min(1, dt * 8);
  if (x !== undefined && y !== undefined) {
    const dx = pos.x - x, dy = -pos.z - y, d = hypot(dx, dy), dessous = d > pres && hauteurPente(pos.x, -pos.z) + 1.5 > pos.y + z;
    serre += ((dessous ? 1 - pres / d : 0) - serre) * k;
    if (serre > 0.001) { pos.x = x + dx * (1 - serre); pos.z = -(y + dy * (1 - serre)); }
  }
  // 1,5 m au-dessus : à moins, le plan proche de la caméra entre dans le verre d'une face à 50°
  const h = hauteurPente(pos.x, -pos.z), but = Math.max(z, h > 0 ? h + 1.5 - pos.y : 0);
  leve += (but - leve) * k;
  if (leve < 0.01 && but === 0) { leve = 0; return; }
  // le regard ne monte qu'avec le sujet : la caméra levée par la face dans son dos, elle, plonge sur lui
  pos.y += leve; vise.y += Math.min(leve, z);
}
