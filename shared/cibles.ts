// Qui peut recevoir un geste, et quand un promeneur peut lancer une prise au sol : décisions communes au jeu (client/src/jeu/pnj.ts,
// plaquage.ts) et aux tests (client/test/arene.ts). Mêmes règles pour tous ; `lulled` : engourdi par un câlin (le jeu le tient pour le joueur).
import * as det from './maths';
import { canTake } from './actor';
import { aloft, flying } from './balloon';
import { A_HUG } from './comportements/esprit';
import { memeNiveau } from './punch';
import { shielded, takeable, TAKE_REACH } from './takedown';
import type { Ped } from './peds';

// Peut recevoir un geste d'un promeneur, ou un câlin (T482 : jamais un enfant) : debout, rien en cours (ni titube, ni geste, ni prise), pas en l'air au ballon, pas engourdi.
export const reachable = (b: Ped, lulled: boolean) => !b.enf && b.duo === 0 && b.down <= 0 && b.stag <= 0 && b.tilt <= 0.3 && (b.lock <= 0 || !!b.enSelle) && (!aloft(b.fly) || b.sur > 0) && !lulled;
// Cible d'un esprit : où elle est, et si le geste peut partir (câlin : libre suffit ; coup ou prise : en plus, non protégée).
export const npcAim = (b: Ped, act: number, lulled: boolean) => ({ x: b.st.x, y: b.st.y, ok: reachable(b, lulled) && (act === A_HUG || !shielded(b)) });
// Un promeneur lance une prise au sol : délai, cible prenable et à portée (marge de 0,4 m : elle a pu bouger depuis la décision).
export const NPC_TAKE_SLACK = 0.4;
export const npcCanTake = (a: Ped, b: Ped, lulled: boolean) =>
  canTake(a) && takeable(b) && memeNiveau(a, b) && !b.duo && !flying(b.fly) && !lulled && det.hypot(b.st.x - a.st.x, b.st.y - a.st.y) <= TAKE_REACH + NPC_TAKE_SLACK;
