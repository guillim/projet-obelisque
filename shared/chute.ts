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
/** Le choc qui pousse vers (vx, vy) vient-il dans le dos d'un corps de cap h ? (à moins de 60° de son cap, `DOS_COS`) */
export const dansLeDos = (h: number, vx: number, vy: number): boolean => vx * det.cos(h) + vy * det.sin(h) > DOS_COS * det.hypot(vx, vy);
export function coteChute(p: { st: { h: number }; tilt: number; av: number }, vx: number, vy: number): number {
  const sp = det.hypot(vx, vy);
  if (p.tilt <= 0) p.av = sp > 0.1 && dansLeDos(p.st.h, vx, vy) ? 1 : 0;
  if (sp <= 0.1) return p.st.h;
  return p.av ? det.atan2(vy, vx) : det.atan2(-vy, -vx);
}

/** Vitesse à laquelle un corps renversé s'incline (rad/s, `stepKnocked`). */
export const TILT_CHUTE = 9;
/** Ce qu'un autre téléphone retient d'un joueur relayé pour retrouver le côté de sa chute : l'image précédente (position, cap,
 *  inclinaison, heure), et, de sa dernière image debout, sa vitesse et son cap. */
export interface VueChute { av: number; x: number; y: number; h: number; tilt: number; t: number; vx: number; vy: number; h0: number; vu: boolean; fixe: boolean }
export const vueChute = (): VueChute => ({ av: 0, x: 0, y: 0, h: 0, tilt: 0, t: 0, vx: 0, vy: 0, h0: 0, vu: false, fixe: false });
/** Inclinaison relayée à partir de laquelle le côté lu est gardé : à 9 rad/s et 15 instantanés par seconde, le premier instantané
 *  incliné ne dépasse pas 0,6 ; au-delà, cap et déplacement viennent tous deux d'après le choc. */
export const VUE_TILT = 1;
/** Autre téléphone : rien de plus n'est relayé que la position, le cap et `tilt` ; `t` est l'heure de l'image (s). Lu à chaque image
 *  dès la première image inclinée, gardé à partir de VUE_TILT et jusqu'à ce que la personne soit debout. Entre le dernier instantané
 *  debout et le premier incliné, le déplacement interpolé mêle la marche d'avant le choc et la projection : `tilt` ne monte qu'après
 *  le choc, à TILT_CHUTE, donc sa montée pendant l'image dit quelle part de l'image vient d'après le choc, et la marche d'avant (vitesse
 *  de la dernière image debout) est retirée du reste. La projection ainsi retrouvée est jugée comme dans `coteChute`, contre le cap de
 *  la dernière image debout, tant que le cap relayé tourne encore ; ensuite contre le cap relayé, qui est celui de la chute (le corps
 *  avance dans son cap tombé en avant, contre son cap tombé en arrière). Chute sur place, ou joueur découvert déjà à terre : en arrière. */
export function coteVu(m: VueChute, x: number, y: number, h: number, tilt: number, t: number): number {
  const connu = m.vu, dt = t - m.t, dx = x - m.x, dy = y - m.y, dT = tilt - m.tilt, dh = h - m.h;
  m.x = x; m.y = y; m.h = h; m.tilt = tilt; m.t = t; m.vu = true;
  if (tilt <= 0) {
    m.av = 0; m.fixe = false; m.h0 = h;
    if (!connu) m.vx = m.vy = 0; else if (dt > 0) { m.vx = dx / dt; m.vy = dy / dt; }
    return 0;
  }
  if (m.fixe) return m.av;
  if (!connu) { m.fixe = true; return m.av; }
  if (dt > 0) {
    const f = dT / (TILT_CHUTE * dt), part = f < 0 ? 0 : f > 1 ? 1 : f, qx = dx - (1 - part) * m.vx * dt, qy = dy - (1 - part) * m.vy * dt, n = det.hypot(qx, qy);
    if (n > 1e-4 && n > 0.1 * part * dt) m.av = dh * dh > 1e-12 ? (qx * det.cos(m.h0) + qy * det.sin(m.h0) > DOS_COS * n ? 1 : 0) : (qx * det.cos(h) + qy * det.sin(h) > 0 ? 1 : 0);
  }
  if (tilt >= VUE_TILT) m.fixe = true;
  return m.av;
}
