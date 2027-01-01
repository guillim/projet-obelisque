// T1316 : à pied, heurter un promeneur, quelqu'un de la foule ou un autre joueur me coûte de l'allure et un peu d'équilibre
// (règle : shared/bousculade.ts). Les contacts viennent des boucles qui existent : sepFromPeople (calins.ts) et stepConcert (foule.ts).
import { BOUSCULE, bousculeNeuf, heurter, pasBouscule, razBouscule, type Bouscule } from '@shared/bousculade';
import { REAC_HEURT, REAC_TREBUCHE } from '@shared/comportements/reaction-genres';
import type { WalkerConfig } from '@shared/walker';
import { hypot } from '@shared/maths';
import { thud } from '../audio';
import type { Pose } from '../people';
import { DT, meBody, walker } from './monde';
import { abri, setShake, shake } from './etat';

const moi = bousculeNeuf();
/** Direction voulue de ce pas, écartée par un choc : celle que suit la marche. */
export const devie = { x: 0, y: 0 };
let libre = false;
/** Avant la marche : freine `cfg` (à moi, jamais un réglage partagé) ; `ok` : mes jambes seules me mènent, sur un sol qui ne glisse pas. */
export function marcheBousculee(cfg: WalkerConfig, mx: number, my: number, ok: boolean): void {
  libre = ok && !abri && meBody.stag <= 0 && meBody.down <= 0;
  if (!libre) { razBouscule(moi, DT); devie.x = mx; devie.y = my; return; }
  pasBouscule(moi, mx, my, devie, DT);
  const m = Math.min(1, hypot(mx, my)); if (m > 1e-3) cfg.speed = Math.min(cfg.speed, moi.plaf / m);
}
/** Ce n'est plus la marche qui me mène (skis, Arc, volant) : ni geste figé, ni contact compté. */
export function oublierBouscule(): void { libre = false; razBouscule(moi, DT); }
/** Un contact peut me coûter quelque chose : je suis libre de mes jambes et j'avance. */
export const jeBouscule = (): boolean => libre && hypot(walker.vx, walker.vy) > BOUSCULE.seuil;
/** Je touche quelqu'un en (dx, dy) de moi, qui va à (ox, oy) m/s. */
export function toucher(dx: number, dy: number, ox: number, oy: number): void {
  const g = heurter(moi, walker.vx, walker.vy, dx, dy, ox, oy); if (g === 0) return;
  thud(g === 2 ? 0.3 : 0.05 + 0.12 * moi.w);
  // la caméra ne bouge qu'au faux pas, toutes les 2,2 s au plus : courir dans les gens ne tremble pas
  if (g === 2) setShake(Math.max(shake, 0.16));
}
/** Mon corps (ou celui d'un coureur, T1318) déséquilibré, au plus bas de la chaîne des poses : tout autre geste le remplace. */
export function poseBouscule(q: Pose, b: Bouscule = moi): Pose {
  if (b.genre !== 0) { q.reac = b.genre === 2 ? REAC_TREBUCHE : REAC_HEURT; q.reacT = b.t; q.reacD = b.d; q.reacVers = b.vers; q.reacW = b.w; }
  return q;
}
