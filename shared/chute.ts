// Côté de la chute (T130, B72) : une personne projetée dans son dos tombe en avant, à plat ventre, et se relève de là ; sinon elle
// tombe en arrière comme avant. Le côté se décide une fois, ici, du sens du choc contre le cap du corps, pour tous les corps
// (joueur, promeneur, spectateur tiré de la foule) ; il est gardé jusqu'à ce que la personne soit debout. Rien d'autre ne change
// dans la simulation : même cap (face au choc), mêmes durées, même hauteur, même `tilt`, même emprise au sol (la tête part toujours
// dans le sens de la projection). `av` ne sert qu'au dessin : le corps y garde le cap qu'il avait, dos au choc.
import * as det from './maths';

/** Choc « dans le dos » : la projection à moins de 60° du cap. */
export const DOS_COS = 0.5;

/** Projeté à la vitesse (vx, vy) : écrit le côté (`av` : 1 en avant) d'un corps encore debout, de cap `st.h` ; un corps déjà à terre
 *  garde le sien. À appeler avant que le cap ne soit tourné face au choc. */
export function coteChute(p: { st: { h: number }; tilt: number; av: number }, vx: number, vy: number): void {
  if (p.tilt > 0) return;
  const sp = det.hypot(vx, vy);
  p.av = sp > 0.1 && vx * det.cos(p.st.h) + vy * det.sin(p.st.h) > DOS_COS * sp ? 1 : 0;
}

/** Ce qu'un autre téléphone retient d'un joueur relayé pour retrouver le côté de sa chute : dernière position et dernier cap debout. */
export interface VueChute { av: number; x: number; y: number; h: number; fixe: boolean }
export const vueChute = (): VueChute => ({ av: 0, x: 0, y: 0, h: 0, fixe: false });
/** Déplacement (m) depuis la dernière position debout à partir duquel le côté est lu. */
export const VUE_PAS = 0.12;
/** Autre téléphone : rien de plus n'est relayé que la position, le cap et `tilt`. Même règle que coteChute, avec le déplacement du
 *  corps projeté contre le cap qu'il avait debout : lu une fois, dès VUE_PAS de déplacement, gardé jusqu'à ce qu'il soit debout.
 *  Avant cela, et pour une chute sur place, c'est la chute en arrière. */
export function coteVu(m: VueChute, x: number, y: number, h: number, tilt: number): number {
  if (tilt <= 0) { m.av = 0; m.x = x; m.y = y; m.h = h; m.fixe = false; return 0; }
  const dx = x - m.x, dy = y - m.y, d2 = dx * dx + dy * dy;
  if (!m.fixe && d2 >= VUE_PAS * VUE_PAS) { m.av = dx * det.cos(m.h) + dy * det.sin(m.h) > DOS_COS * Math.sqrt(d2) ? 1 : 0; m.fixe = true; }
  return m.av;
}
