// T1248 : les robots de la descente à ski (bosses.test.ts). Ils ne lisent que l'état, comme un joueur lit l'écran.
import { ECART, H, PERILLEUX, PISTE, SAUTS, nouvelleDescente, prochainSommet, stepDescente, type Descente, type Entree } from '@shared/bosses';
import * as det from '@shared/maths';

export interface Style {
  /** Braquage du slalom (part du stick) ; 0 : tout droit. */
  carre: number;
  /** Retard ajouté à chaque appui (s). */
  retard?: number;
  /** Sommets entre deux changements de carre. */
  rythme?: number;
  figure?: number;
  detente?: boolean;
}
export function piloter(style: Style): (d: Descente, e: Entree) => void {
  let cote = 1, dernier = 0, appuiA = -1;
  return (d, e) => {
    e.x = 0; e.y = 0;
    const s = prochainSommet(d);
    // slalom autour du milieu : on change de carre tous les `rythme` sommets, ou près d'un filet
    if (d.sommets - dernier >= (style.rythme ?? 2)) { cote = -cote; dernier = d.sommets; }
    if (d.u > PISTE.milieu + 3.5) cote = 1; else if (d.u < PISTE.milieu - 3.5) cote = -1;
    e.x = d.phase === 'course' && d.v < 120 && d.v > -2 ? cote * style.carre : Math.max(-0.3, Math.min(0.3, (d.u - PISTE.milieu) * 0.1));
    const appel = SAUTS.some(k => d.v > k.v && d.v - k.v <= k.appel);
    // détente : tenu dans l'appel, relâché au bord
    const bord = SAUTS.some(k => d.v > k.v && d.v - k.v <= Math.max(0.05, d.vitesse * H * 3));
    let tient = appel && !bord && style.detente !== false;
    if (!appel && d.phase === 'course' && s === s && appuiA < 0) {
      const dans = (d.v - s) / Math.max(1, d.vitesse * det.cos(d.cap));
      if (dans <= H * 2.5) appuiA = d.t + (style.retard ?? 0);
    }
    if (appuiA >= 0 && d.t >= appuiA) { tient = true; appuiA = -1; }
    if (d.phase === 'air') { e.x = 0; if (style.figure && d.t - d.envol > 0.05) { e.y = style.figure === ECART ? 1 : style.figure === PERILLEUX ? -1 : 0; e.x = style.figure === 3 ? 1 : style.figure === 2 ? -1 : 0; } }
    e.absorber = tient;
  };
}
/** Descend jusqu'au bout (ou `max` secondes), à `dt` par image. */
export function descendre(pilote: (d: Descente, e: Entree) => void, dt = 1 / 120, max = 150): Descente {
  const d = nouvelleDescente(), e: Entree = { x: 0, y: 0, absorber: false };
  while (d.phase !== 'fini' && d.t < max) { pilote(d, e); stepDescente(d, e, dt); }
  return d;
}
export const PARFAIT: Style = { carre: 0.4, figure: PERILLEUX };
