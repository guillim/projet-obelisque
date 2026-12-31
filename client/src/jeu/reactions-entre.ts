// T1229 : les réactions entre PNJ dans le jeu. La règle est pure (shared/comportements/reactions-entre.ts) ; ici, qui est à l'écran,
// ce que chacun regarde, et les membres d'un groupe qu'un coup concerne. Rien n'est alloué dans un pas.
import { groupeTouche, makeEntre, oublierEntre, pasEntre, type Membre } from '@shared/comportements/reactions-entre';
import { makeSujet, PRES_M } from '@shared/comportements/reactions';
import * as G from '@shared/comportements/reaction-genres';
import { K_LOOK } from '@shared/comportements/regarder';
import { P_WAIT } from '@shared/comportements/etat';
import { M_IDLE } from '@shared/npc';
import { enNoel } from '../decor/noel';
import { K_ME } from './coups';
import { cars, DT, goals, minds, PED_AMB, PED_N, peds, walker } from './monde';
import { cles, debout, la, reacs, sujetDe, tous } from './reactions';
import { driving, mode } from './voiture';

/** m : au-delà, un joueur ne distingue plus ces gestes, on ne les joue pas. */
export const VU_M = 25;
const E = makeEntre(PED_N);
const gens: Membre[] = Array.from({ length: PED_N }, () => Object.assign(makeSujet(), { grp: -1, la: false, libre: false, regarde: false, px: 0, py: 0 }));
const connus = new Int32Array(PED_N).fill(-1);
// le point d'un coup vu : (x, y) et les secondes qu'il retient encore le regard
const coupX = new Float64Array(PED_N), coupY = new Float64Array(PED_N), coupT = new Float64Array(PED_N);

function membre(i: number, ox: number, oy: number): void {
  const q = gens[i], p = peds[i];
  q.la = false;
  if (!la(i) || cles[i] < 0) return;
  const dx = p.st.x - ox, dy = p.st.y - oy; if (dx * dx + dy * dy > VU_M * VU_M) return;
  if (connus[i] !== cles[i]) { connus[i] = cles[i]; oublierEntre(E, i); coupT[i] = 0; }
  sujetDe(i, q);
  const m = minds[i], k = reacs[i];
  q.la = true; q.grp = p.grp;
  q.libre = debout(i) && !m.bg && m.mode === M_IDLE && !(k.dist < PRES_M);
  if (coupT[i] > 0) { coupT[i] -= DT; q.regarde = true; q.px = coupX[i]; q.py = coupY[i]; }
  else if (i < PED_AMB && goals.kind[i] === K_LOOK && goals.ph[i] === P_WAIT) { q.regarde = true; q.px = goals.fx[i]; q.py = goals.fy[i]; }
  else q.regarde = false;
}

/** Un pas, après pasReactions. */
export function pasReactionsEntre(): void {
  if (enNoel()) return;
  const moi = mode === 'foot' ? walker : cars[driving]?.s ?? walker;
  for (let i = 0; i < PED_N; i++) membre(i, moi.x, moi.y);
  pasEntre(E, tous, gens, DT);
}

/** Un coup porté par qui se tient en (x, y) sur le corps `to` (après bruitReactions) : qui a sursauté regarde là, et le groupe de la
 *  victime s'en mêle. */
export function coupEntre(x: number, y: number, from: number, to: number): void {
  if (enNoel()) return;
  for (let i = 0; i < PED_N; i++) if (la(i) && reacs[i].genre === G.REAC_SURSAUT) { coupX[i] = x; coupY[i] = y; coupT[i] = 3; }
  if (to < 0 || to >= PED_N || to === K_ME || peds[to].grp < 0) return;
  const g = peds[to].grp, v = peds[to].st;
  let pris = false;
  for (let i = 0; i < PED_N; i++) {
    if (i === to || i === from || peds[i].grp !== g || !la(i) || !debout(i) || minds[i].bg || minds[i].mode !== M_IDLE || minds[i].fr > 0) continue;
    sujetDe(i, gens[i]);
    if (groupeTouche(E, reacs[i], gens[i], i, x, y, v.x, v.y, pris)) pris = true;
  }
}
