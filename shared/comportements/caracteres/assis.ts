// S'asseoir (T867), à la règle de tout le monde (siege.ts) : le corps reste debout devant le siège pour la simulation, coups et câlins
// agissent sur lui comme sur quelqu'un de debout, et seul le dessin l'y recule, d'après `Caractere.assis` et `Caractere.siege`.
import type { Ped } from '../../peds';
import { DUREE_CHUTE, DUREE_LEVE, DUREE_POSE, type Siege } from '../../siege';
import { type Caractere, ecart, va } from './etat';

/** Va devant ce siège et s'y assoit ; à rappeler ou non, il y reste jusqu'à `lever`. */
export function asseoir(c: Caractere, s: Siege): void { c.siege = s; c.veutAssis = true; va(c, s.dx, s.dy); }
export function lever(c: Caractere): void { c.veutAssis = false; }
/** Pas commun, arrivé à sa place : tourné comme le siège, il s'assoit ; sinon il se relève. */
export function pasAssis(c: Caractere, p: Ped, dt: number): void {
  const s = c.siege; if (!s) return;
  if (c.veutAssis) { c.face = s.h; if (ecart(p.st.h, s.h) < 0.2) c.assis = Math.min(1, c.assis + dt / DUREE_POSE); }
  else c.assis = Math.max(0, c.assis - dt / DUREE_LEVE);
}
/** Pris (coup, chute, câlin, plaquage) : il quitte le siège vite, et n'y revient que si sa conduite le redemande. */
export function deloger(c: Caractere, dt: number): void { c.veutAssis = false; c.assis = Math.max(0, c.assis - dt / DUREE_CHUTE); }
