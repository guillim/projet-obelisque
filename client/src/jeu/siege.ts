// S'asseoir (T301), côté jeu : mon état, la place offerte, et le dessin des gens assis (moi et les autres joueurs).
// Règle : shared/siege.ts ; pose : personnages/assis.ts.
import * as det from '@shared/maths';
import { free } from '@shared/actor';
import { libreAuSol } from '@shared/escalade';
import { STATICS, type SolidShape } from '@shared/world';
import { asseoirSur, FY_ASSIS, leveeAssise, makeSit, pasSit, placesDe, SIEGES_PLACE, poidsAssis, PORTEE_SIEGE, reculAssis, descente, S_ASSIS, S_POSE, S_RIEN, seLeverDe, siegeDe, siegePris, voieLibre, type Ordre, type Siege } from '@shared/siege';
import { flying } from '@shared/balloon';
import { siegesPres } from '../zones/zones';
import { allCarStates, crowd, DT, meBody, walker, world } from './monde';
import { gensAutour } from './foule';
import { caracteres } from './caracteres';
import { lulled } from './calins';
import { mode } from './voiture';
import type { Pose } from '../people';

export const monSiege = makeSit();
const ordre: Ordre = { actif: false, mx: 0, my: 0, tient: false };
const pres: Siege[] = [], gens: number[] = [];
let fixes: Siege[] | null = null;
/** Les places à moins de r m : celles des zones montrées, puis celles de la place (`SIEGES_PLACE`). */
function autour(x: number, y: number, r: number): Siege[] {
  siegesPres(x, y, r, pres);
  for (const s of fixes ??= placesDe(SIEGES_PLACE, STATICS as SolidShape[])) if (Math.abs(s.x - x) < r && Math.abs(s.y - y) < r) pres.push(s);
  return pres;
}

/** La place libre la plus proche à portée de mon personnage, ou null. */
export function siegeOffert(): Siege | null {
  if (mode !== 'foot' || monSiege.etat !== S_RIEN || monSiege.u > 0 || !free(meBody) || lulled() || meBody.sur > 0 || flying(meBody.fly)) return null;
  autour(walker.x, walker.y, PORTEE_SIEGE + 1);
  if (!pres.length) return null;
  let n = gensAutour(walker.x, walker.y, PORTEE_SIEGE + 1.5, gens);
  (crowd.assis ?? []).forEach((s, i) => { if (s && !crowd.out[i] && Math.abs(s.x - walker.x) < 4 && Math.abs(s.y - walker.y) < 4) { gens[n++] = s.x; gens[n++] = s.y; } });
  // et la place d'un personnage assis (la dame du banc)
  for (const c of caracteres.c) if (c.siege && c.assis > 0 && c.rang >= 0) { gens[n++] = c.siege.x; gens[n++] = c.siege.y; }
  const dehors = { voitures: [], cars: allCarStates, props: world.props, gens: [] };
  let best: Siege | null = null, bd = PORTEE_SIEGE;
  for (const s of pres) {
    const d = det.hypot(s.dx - walker.x, s.dy - walker.y);
    if (d < bd && !siegePris(s, gens, n) && libreAuSol(s.dx, s.dy, dehors) && voieLibre(s, walker.x, walker.y)) { bd = d; best = s; }
  }
  return best;
}
/** Le bouton : se lever, ou s'asseoir sur la place offerte. */
export function asseoirOuLever(): void {
  if (monSiege.etat !== S_RIEN) { seLeverDe(monSiege); return; }
  const s = siegeOffert();
  if (s) asseoirSur(monSiege, s);
}
/** Un pas de simulation, avant celui de mon personnage. */
export function pasMonSiege(stick: number, autre: boolean): Ordre {
  const s = monSiege.siege;
  let gene = autre || mode !== 'foot' || !free(meBody) || lulled() || flying(meBody.fly);
  // la zone fermée (ou la nuit tombée) emporte son siège
  if (!gene && s && monSiege.etat !== S_RIEN && !autour(s.x, s.y, 1).includes(s)) gene = true;
  return pasSit(monSiege, walker, stick, gene, DT, ordre);
}
export const jeSuisAssis = (): boolean => monSiege.etat === S_POSE || monSiege.etat === S_ASSIS;

/** Recule la pose du siège et l'assoit. */
function assise(q: Pose, s: Siege, u: number, quitte: boolean): Pose {
  if (u <= 0) return q;
  // T341 : on quitte une margelle en poussant sur les mains (seulement parti bien assis : à mi-chemin, on revient par le même trajet)
  const d = quitte ? descente(s.z, 1 - u) : null, haut = d?.haute === true;
  const k = haut ? d!.recul : reculAssis(u);
  q.x += (s.x - s.dx) * k; q.y += (s.y - s.dy) * k; q.floor = (q.floor ?? 0) + (haut ? d!.levee : leveeAssise(s.z, k));
  q.speed = 0; q.assise = q.tilt ? 0 : haut ? d!.assise : poidsAssis(u); q.appui = q.tilt || !haut ? 0 : d!.mains;
  return q;
}
let bienAssis = false;
export function poseMonSiege(q: Pose): void {
  q.appui = 0;
  if (monSiege.u >= 1) bienAssis = true; else if (monSiege.etat !== S_RIEN || monSiege.u <= 0) bienAssis = false;
  if (monSiege.siege) assise(q, monSiege.siege, monSiege.u, bienAssis);
}

const autres = new Map<number, { s: Siege; u: number; plein: boolean }>();
/** La pose d'un autre joueur : assis s'il se tient devant un siège avec la hauteur convenue (`FY_ASSIS`). */
export function poseSiegeDe(r: { id: number; x: number; y: number; fy: number }, q: Pose, dt: number): Pose {
  let a = autres.get(r.id);
  q.appui = 0;
  const s = Math.abs(r.fy - FY_ASSIS) < 0.004 ? siegeDe(autour(r.x, r.y, 2), r.x, r.y, r.fy) : null;
  if (s) { if (!a) autres.set(r.id, a = { s, u: 0, plein: false }); a.s = s; a.u = Math.min(1, a.u + dt / 0.8); if (a.u >= 1) a.plein = true; else a.plein = false; }
  else if (a) { a.u -= dt / 0.4; if (a.u <= 0) { autres.delete(r.id); return q; } }
  return a ? assise(q, a.s, a.u, !s && a.plein) : q;
}
