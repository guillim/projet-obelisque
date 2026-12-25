// Se rasseoir (T352), côté jeu : qui attend d'être au calme, sa sortie de la foule, sa marche, son retour dans la foule une fois assis,
// et le dessin du mouvement. Règle : shared/comportements/rasseoir.ts.
import * as det from '@shared/maths';
import { specX, specY } from '@shared/concert';
import { reasseoir, retours, type Retour } from '@shared/comportements/assis';
import { CALME, choisirSiege, DUREE_ABANDON, ESSAI, GENS_PRES, pasRetour, RESERVE_GARDEE, RETOURS_MAX, VOITURE_PRES, viaBassin, type Allure } from '@shared/comportements/rasseoir';
import type { Corps } from '@shared/comportements/lever';
import { descente, poidsAssis, reculAssis, ASSISE_Z } from '@shared/siege';
import { crowd, DT, PED_AMB, peds, PROMO_N, promo, specPos } from './monde';
import { alentour, enGeste, promote, rendre } from './foule';
import { INVITE } from './foule-memoire';
import type { Pose } from '../personnages/couche';

// le dessin, par promeneur : part assise, et de sa place debout vers le siège
interface Geste { u: number; r: Retour; dx: number; dy: number; z: number }
const gestes: (Geste | undefined)[] = [];
/** La place de réserve est rendue : son prochain occupant n'hérite pas du mouvement. */
export const oublierGeste = (p: number): void => { gestes[p] = undefined; };
/** Le promeneur p est-il en train de s'asseoir ? Il ne cède pas sa place à ce moment-là. */
export const seRassied = (p: number): boolean => { const g = gestes[p]; return !!g && g.r.etat === 2; };

/** Les corps près de (x, y), la personne i et son promeneur p exceptés ; `autos` : les voitures, sur place. */
const pres: Corps[] = [];
function corps(x: number, y: number, i: number, p: number): { gens: Corps[]; autos: readonly Corps[] } {
  const { voisins, autos } = alentour(p);
  pres.length = 0;
  for (const g of voisins) if (Math.abs(g.x - x) < 30 && Math.abs(g.y - y) < 30) pres.push(g);
  for (let j = 0; j < crowd.n; j++) if (j !== i && !crowd.out[j] && !crowd.assis?.[j] && Math.abs(specPos[j].x - x) < 30 && Math.abs(specPos[j].y - y) < 30) pres.push(specPos[j]);
  return { gens: pres, autos };
}
const voiture = (autos: readonly Corps[], x: number, y: number) => autos.some(v => det.hypot(v.x - x, v.y - y) < VOITURE_PRES);

/** Un pas : qui est debout et au calme depuis CALME sort de la foule pour retourner s'asseoir ; les mouvements interrompus reviennent. */
export function pasRasseoir(): void {
  for (let p = 0; p < gestes.length; p++) {
    const g = gestes[p]; if (!g || g.r.etat === 2) continue;
    g.u -= DT / DUREE_ABANDON; if (g.u <= 0) gestes[p] = undefined;
  }
  let enRoute = 0, libres = 0;
  for (let k = 0; k < PROMO_N; k++) { if (promo[k] < 0) libres++; else if (retours(crowd).get(promo[k])?.etat) enRoute++; }
  for (const [i, r] of retours(crowd)) {
    if (!r.debout) continue;
    if (promo.indexOf(i) >= 0) { if (!r.etat) r.t = 0; continue; }
    // sorti de la route sans passer par ici (place cédée à un geste, zone, autre monde)
    if (r.etat) { r.etat = 0; r.t = 0; }
    const x = specX(crowd, i), y = specY(crowd, i);
    if (crowd.out[i] || det.hypot(x - crowd.hx[i], y - crowd.hy[i]) > 3) { r.t = 0; continue; }
    if ((r.t += DT) < CALME) continue;
    const { gens, autos } = corps(x, y, i, -1);
    if (gens.some(g => det.hypot(g.x - x, g.y - y) < GENS_PRES) || voiture(autos, x, y)) { r.t = 0; continue; }
    const s = enRoute < RETOURS_MAX && libres > RESERVE_GARDEE ? choisirSiege(crowd, i, r, x, y, gens) : null;
    if (!s || voiture(autos, s.sx, s.sy) || promote(i, INVITE) < 0) { r.t = CALME - ESSAI; continue; }
    r.siege = s; r.etat = 1; r.t = 0; enRoute++; libres--;
  }
}

/** La consigne du promeneur de la place de réserve k, s'il retourne s'asseoir ou rentre autour d'une margelle : écrite dans `go`.
 *  false : consigne ordinaire. `calme` : ni geste, ni chute, ni ami, ni consigne. */
export function retourGo(k: number, calme: boolean, go: Allure): boolean {
  const i = promo[k], p = PED_AMB + k, r = retours(crowd).get(i);
  if (!r?.debout || !r.etat) return false;
  const st = peds[p].st, { gens, autos } = corps(st.x, st.y, i, p), avant = r.etat;
  const fin = pasRetour(crowd, i, r, st, gens, calme && !enGeste(p) && !voiture(autos, st.x, st.y), DT, go);
  if (r.etat === 2 && avant === 1) { const s = r.siege; gestes[p] = { u: 0, r, dx: s.x - s.sx, dy: s.y - s.sy, z: s.levee ?? 0 }; }
  const g = gestes[p];
  if (g && r.etat === 2) g.u = r.u;
  if (fin === 'abandon') { r.etat = 0; r.t = 0; return false; }
  if (fin === 'assis') { gestes[p] = undefined; rendre(k); reasseoir(crowd, i, r.siege); }
  return true;
}
/** Qui rentre à sa place à pied (ami quitté, coup reçu) contourne le bassin : corrige la direction écrite dans `go`. */
export function contourner(i: number, x: number, y: number, hx: number, hy: number, go: Allure): void {
  const r = retours(crowd).get(i);
  if (!r?.debout) return;
  const b = viaBassin(r.siege, x, y, hx, hy), d = det.hypot(b.x - x, b.y - y);
  if (d > 0.01) { go.dx = (b.x - x) / d; go.dy = (b.y - y) / d; }
}

/** Le dessin du promeneur p qui s'assied (ou se ravise) : mains sur la pierre et l'on se hisse (margelle), ou l'on plie et recule. */
export function poseRasseoir(p: number, q: Pose): Pose {
  const g = gestes[p];
  if (!g) return q;
  const haut = g.z > ASSISE_Z + 0.1, d = haut ? descente(g.z, 1 - g.u) : null, recul = d ? d.recul : reculAssis(g.u);
  q.x += g.dx * recul; q.y += g.dy * recul;
  if (d) q.floor = (q.floor ?? 0) + d.levee;
  q.assise = q.tilt ? 0 : d ? d.assise : poidsAssis(g.u); q.appui = q.tilt || !d ? 0 : d.mains;
  return q;
}
