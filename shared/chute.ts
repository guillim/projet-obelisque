// Côté de la chute (T130, B72) : une personne projetée dans son dos tombe en avant, à plat ventre, et se relève de là ; sinon elle
// tombe en arrière comme avant. Le côté se décide une fois, ici, du sens du choc contre le cap du corps, pour tous les corps
// (joueur, promeneur, spectateur tiré de la foule), et il est gardé jusqu'à ce que la personne soit debout. C'est le cap de la
// simulation qui le porte : en arrière le corps est tourné face au choc, en avant il lui garde le dos, le cap dans le sens de la
// projection. Dessin, collisions et gestes lisent ce même cap ; la tête part toujours dans le sens de la projection, donc l'emprise
// au sol est la même dans le monde (à plat ventre la tête est vers +cap, sur le dos vers −cap). Durées, hauteur, `tilt` et
// trajectoire ne dépendent pas du côté.
import * as det from './maths';

/** Choc « dans le dos » : la projection à moins de 60° du cap. */
export const DOS_COS = 0.5;

/** Projeté à la vitesse (vx, vy) : écrit le côté (`av` : 1 en avant) d'un corps encore debout, garde celui d'un corps déjà à terre,
 *  et renvoie le cap de la chute (face au choc en arrière, dos au choc en avant). Sans vitesse le corps tombe sur place, cap gardé. */
export function coteChute(p: { st: { h: number }; tilt: number; av: number }, vx: number, vy: number): number {
  const sp = det.hypot(vx, vy);
  if (p.tilt <= 0) p.av = sp > 0.1 && vx * det.cos(p.st.h) + vy * det.sin(p.st.h) > DOS_COS * sp ? 1 : 0;
  if (sp <= 0.1) return p.st.h;
  return p.av ? det.atan2(vy, vx) : det.atan2(-vy, -vx);
}

/** Ce qu'un autre téléphone retient d'un joueur relayé pour retrouver le côté de sa chute : sa position à l'image précédente. */
export interface VueChute { av: number; x: number; y: number; vu: boolean; fixe: boolean }
export const vueChute = (): VueChute => ({ av: 0, x: 0, y: 0, vu: false, fixe: false });
/** Inclinaison relayée à partir de laquelle le côté lu est gardé : à 9 rad/s et 15 instantanés par seconde, le premier instantané
 *  incliné ne dépasse pas 0,6 ; au-delà, cap et déplacement viennent tous deux d'après le choc. */
export const VUE_TILT = 1;
/** Autre téléphone : rien de plus n'est relayé que la position, le cap et `tilt`. Le corps projeté avance dans son cap s'il tombe en
 *  avant, contre son cap s'il tombe en arrière : lu à chaque image dès la première image inclinée, gardé à partir de VUE_TILT et
 *  jusqu'à ce que la personne soit debout. Entre le dernier instantané debout et le premier incliné, le déplacement interpolé mêle
 *  la marche d'avant le choc et la projection : le côté peut y être faux, un intervalle d'instantanés au plus. Chute sur place, ou
 *  joueur découvert déjà à terre : en arrière. */
export function coteVu(m: VueChute, x: number, y: number, h: number, tilt: number): number {
  const dx = x - m.x, dy = y - m.y, connu = m.vu;
  m.x = x; m.y = y; m.vu = true;
  if (tilt <= 0) { m.av = 0; m.fixe = false; return 0; }
  if (!m.fixe) {
    if (connu && dx * dx + dy * dy > 1e-8) m.av = dx * det.cos(h) + dy * det.sin(h) > 0 ? 1 : 0;
    if (!connu || tilt >= VUE_TILT) m.fixe = true;
  }
  return m.av;
}
