// Témoins d'un coup (T316, shared/comportements/temoins.ts) : ce que le jeu sait des corps. Un coup qui porte passe par coupVu ;
// temoinsPas, à chaque pas, fait garder leurs distances. Rien n'est envoyé : chaque téléphone a ses témoins, comme sa foule.
import { agression, FOULE, makeTemoins, oublier, pasFoule, pasPromeneurs, VUE, type Contexte, type Point } from '@shared/comportements/temoins';
import { friendOf } from '@shared/friend';
import { RK } from './calins';
import { angry, K_ME, NOBODY } from './coups';
import { crowd, DT, minds, PED_AMB, PED_N, pedGo, peds, pedSt, promo, shown, specPos, walker, world } from './monde';
import { specSkip } from './foule';
import { remotes } from './reseau';
import { mode } from './voiture';

export const temoins = makeTemoins();
// un spectateur sorti de la foule reste la même personne qu'à sa place
const personne = (k: number) => k >= PED_AMB && promo[k - PED_AMB] >= 0 ? FOULE + promo[k - PED_AMB] : k;
function ou(a: number): Point | null {
  if (a === K_ME) return mode === 'foot' ? walker : null;
  if (a >= FOULE) { const k = promo.indexOf(a - FOULE); return k >= 0 ? pedSt[PED_AMB + k] : specPos[a - FOULE]; }
  if (a >= 0) return shown(a) ? pedSt[a] : null;
  return remotes.find(r => RK(r.id) === a && r.m === 0) ?? null;
}
const allie = (a: number, b: number) => a >= 0 && a < PED_AMB && (friendOf(minds[a], b) || b >= 0 && b < PED_AMB && peds[a].grp >= 0 && peds[a].grp === peds[b].grp);
// ne s'écartent pas : les amis de l'auteur, et qui vient lui rendre un coup
const reste = (id: number, a: number) => id >= 0 && id < PED_AMB && (friendOf(minds[id], a) || angry(minds[id]) && minds[id].to === a);
const C: Contexte = { ou, reste, get props() { return world.props; } };

/** Un coup ou une prise porte (clés de corps des gestes : promeneur, K_ME, RK d'un autre joueur ; NOBODY : ignoré ici). */
export function coupVu(from: number, to: number): void {
  const a = personne(from), p = from === NOBODY ? null : ou(a); if (!p) return;
  agression(temoins, a, personne(to), p.x, p.y, voit => {
    for (let i = 0; i < PED_N; i++) if (shown(i) && peds[i].down <= 0) voit(personne(i), pedSt[i].x, pedSt[i].y);
    for (let i = 0; i < crowd.n; i++) { const s = specPos[i]; if (Math.abs(s.x - p.x) <= VUE && !specSkip(i)) voit(FOULE + i, s.x, s.y); }
  }, allie);
}
export function temoinsPas(): void {
  oublier(temoins, DT);
  pasPromeneurs(temoins, C, peds, PED_AMB, pedGo, DT);
  pasFoule(temoins, C, crowd, DT);
}
