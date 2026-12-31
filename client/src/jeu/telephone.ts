// Téléphone en main des promeneurs (T125, B4) : qui le sort et quand vient de shared/comportements/telephone.ts (fonction pure du
// rang et de l'heure) ; ici on vérifie seulement que la personne est libre de son corps. Local à chaque téléphone, comme les promeneurs.
import { telPose, telVu } from '@shared/comportements/telephone';
import { VENDOR } from '@shared/crepes';
import { epingle } from '@shared/comportements/caracteres/postes';
import { holding } from '@shared/balloon';
import { crepes, goals, minds, PED_N, peds } from './monde';
import { PEDK, posing } from './calins';
import { angry } from './coups';
import { grimpeurs, vueDe } from './escalade';

/** Vitesses (m/s) : au-dessus de TEL_COURT le téléphone est rangé, il ressort sous TEL_MARCHE. */
export const TEL_MARCHE = 2.4, TEL_COURT = 3;

/** Ce que crepes.ts dessine dans la main de chaque promeneur : étape du selfie (T43), ou 1 quand il regarde son téléphone. */
export const tels = new Uint8Array(PED_N);

/** Le promeneur i regarde-t-il son téléphone à cette image ? `occupe` : geste en cours ou parole dans un groupe (connus du rendu).
 *  Remplit aussi `tels[i]`. Jamais le vendeur ni quelqu'un tiré d'une foule (rangs sans but), jamais pendant autre chose. */
export function telPed(i: number, occupe: boolean, nowMs: number): boolean {
  const sf = i < goals.n ? goals.sf[i] : 0, p = peds[i], t = nowMs / 1000;
  const libre = i < goals.n && i !== VENDOR && !epingle(i) && !occupe && sf === 0 && goals.hd[i] === 0 && !(crepes.hold[i] > 0) && p.tilt <= 0 && p.stag <= 0 && p.lull <= 0
    && !holding(p.fly) && !vueDe(grimpeurs.g[i]) && !angry(minds[i]) && !((posing.get(PEDK(i)) ?? 0) > nowMs);
  // en courant le téléphone est rangé (la pose s'efface de 2,4 à 3,6 m/s, personnages/telephone.ts) : le boîtier part à TEL_COURT et ne
  // revient que sous TEL_MARCHE, pour ne pas clignoter autour d'un seuil
  const v = p.amp, sorti = tels[i] === 1 ? v < TEL_COURT : v < TEL_MARCHE;
  tels[i] = sf || (libre && sorti && telVu(i, t) ? 1 : 0);
  return libre && sorti && telPose(i, t);
}
