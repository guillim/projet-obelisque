// Se rasseoir (T352, B680) : qui s'est levé d'un siège y retourne après un moment de calme, sur le sien s'il est libre, sinon sur un
// autre, s'y tient debout dos au siège, puis s'assied. La simulation le tient à sa place DEBOUT, devant le siège, comme qui s'en lève ;
// seul le dessin le recule dessus. Déterministe, sans rendu : le jeu (jeu/rasseoir.ts) sort la personne de la foule et l'y rend.
import * as det from '../maths';
import type { AmbCrowd } from '../ambiance';
import { OSM_FOUNTAINS } from '../map-data';
import { voieLibre, type Siege } from '../siege';
import { retours, type Assis, type Retour } from './assis';
import type { Corps } from './lever';
import { fontaineDe, MARGELLE_R, MARGELLE_Z, PANNEAUX, siegeMargelle } from './margelles';

/** Calme demandé avant d'y retourner (s), nouvel essai après un échec (s), marche abandonnée au bout de (s). */
export const CALME = 10, ESSAI = 3, MARCHE_MAX = 60;
/** Qui vient de loin par une allée (T412) a plus de temps (s). */
const MARCHE_ALLEE = 150;
/** Lui, ne regarde qui gêne qu'à cette distance du siège (m), et attend ce temps (s) que la voie se dégage. */
const VOIT_D = 2.5, PATIENCE = 8;
/** S'asseoir (s), et revenir debout quand on est interrompu (s). */
export const DUREE_ASSEOIR = 1.1, DUREE_ABANDON = 0.2;
/** Vitesse de la marche (m/s). */
export const V_RETOUR = 0.9;
/** Au plus autant de personnes en route à la fois, et autant de places de réserve laissées libres aux gestes. */
export const RETOURS_MAX = 2, RESERVE_GARDEE = 2;
/** Pas de voiture à moins de (m), personne à moins de (m) de qui attend. */
export const VOITURE_PRES = 5, GENS_PRES = 0.65;
/** Au-delà (m), on ne retourne pas à un siège. */
export const RAYON = 25;

/** Ce corps gêne-t-il qui veut s'asseoir en s ? Devant (là où l'on se tient) `large`, sur le siège et entre les deux 0,5 m. */
export function genePour(s: Assis, g: Corps, large: number): boolean {
  if (det.hypot(g.x - s.sx, g.y - s.sy) < large) return true;
  for (let u = 0; u <= 0.75; u += 0.25) if (det.hypot(g.x - s.x - (s.sx - s.x) * u, g.y - s.y - (s.sy - s.y) * u) < 0.5) return true;
  return false;
}
/** Le siège s est-il libre pour la personne i ? Personne d'assis dessus, personne en route vers lui, aucun corps de `gens` devant. */
export function siegeLibre(c: AmbCrowd, i: number, s: Assis, gens: readonly Corps[], large = 0.7): boolean {
  if (c.assis?.some((o, j) => o && j !== i && !c.out[j] && det.hypot(o.x - s.x, o.y - s.y) < 0.5)) return false;
  for (const [j, r] of retours(c)) if (j !== i && r.debout && r.etat > 0 && det.hypot(r.siege.x - s.x, r.siege.y - s.y) < 0.5) return false;
  return !gens.some(g => genePour(s, g, large));
}

const sol: Siege = { x: 0, y: 0, h: 0, z: 0, dx: 0, dy: 0 };
/** Le siège libre où retourner depuis (x, y) : le sien d'abord, puis le plus proche. Sur la place : les places de la même margelle ;
 *  dans une zone : les sièges quittés par d'autres, atteints tout droit. null : attendre. */
export function choisirSiege(c: AmbCrowd, i: number, r: Retour, x: number, y: number, gens: readonly Corps[]): Assis | null {
  const margelle = r.propre.levee === MARGELLE_Z;
  const bon = (s: Assis): boolean => {
    if (det.hypot(s.sx - x, s.sy - y) > RAYON || !siegeLibre(c, i, s, gens)) return false;
    if (margelle) return true;
    sol.dx = s.sx; sol.dy = s.sy;
    return voieLibre(sol, x, y);
  };
  if (bon(r.propre)) return r.propre;
  const autres: Assis[] = [];
  if (margelle) {
    const f = fontaineDe(r.propre);
    for (let j = 0; j < PANNEAUX; j++) for (let k = -1; k <= 1; k++) autres.push(siegeMargelle(f, j, k));
  } else autres.push(...(c.sieges ?? []));
  const d = (s: Assis) => det.hypot(s.sx - x, s.sy - y);
  return autres.sort((a, b) => d(a) - d(b)).find(bon) ?? null;
}

/** Où marcher pour aller en (tx, ty) sans buter dans le bassin de la margelle : tout droit, sinon en tournant autour. */
export function viaBassin(s: Assis, x: number, y: number, tx: number, ty: number): Corps {
  if (s.levee !== MARGELLE_Z) return { x: tx, y: ty };
  const [fx, fy] = OSM_FOUNTAINS[fontaineDe(s)], px = x - fx, py = y - fy, dx = tx - x, dy = ty - y;
  const u = Math.max(0, Math.min(1, -(px * dx + py * dy) / (dx * dx + dy * dy || 1)));
  // le segment ne doit pas passer plus près du bassin que ses deux bouts, ni que R
  const R = MARGELLE_R + 0.7, mini = Math.min(R, det.hypot(px, py), det.hypot(tx - fx, ty - fy)) - 0.05;
  if (det.hypot(px + dx * u, py + dy * u) >= mini) return { x: tx, y: ty };
  const a = det.atan2(py, px), b = det.atan2(ty - fy, tx - fx), sens = det.sin(b - a) < 0 ? -1 : 1, v = a + sens * 0.25;
  return { x: fx + det.cos(v) * (MARGELLE_R + 1.6), y: fy + det.sin(v) * (MARGELLE_R + 1.6) };
}

const PERSONNE: readonly Corps[] = [];
export interface Allure { dx: number; dy: number; speed: number; fh?: number }
const ecart = (a: number, b: number) => det.atan2(det.sin(a - b), det.cos(a - b));
/** Un pas de qui est sorti de la foule pour se rasseoir (r.etat 1 puis 2). `st` : son corps, qu'il déplace un peu à la fin ; écrit son
 *  allure dans `go`. 'assis' : fini ; 'abandon' : il redevient un passant ordinaire ; sinon 'route'. */
export function pasRetour(c: AmbCrowd, i: number, r: Retour, st: { x: number; y: number; h: number }, gens: readonly Corps[], calme: boolean, dt: number, go: Allure): 'route' | 'assis' | 'abandon' {
  go.dx = go.dy = go.speed = 0; go.fh = undefined;
  r.t += dt;
  if (!calme) return 'abandon';
  let s = r.siege;
  if (r.etat === 2) {
    // en s'asseyant, seul qui vient tout contre l'interrompt
    if (!siegeLibre(c, i, s, gens, 0.45)) return 'abandon';
    st.x += (s.sx - st.x) * 0.15; st.y += (s.sy - st.y) * 0.15; st.h += ecart(s.h, st.h) * 0.2; go.fh = s.h;
    r.u = Math.min(1, r.u + dt / DUREE_ASSEOIR);
    return r.u >= 1 ? 'assis' : 'route';
  }
  if (r.t > (r.chemin ? MARCHE_ALLEE : MARCHE_MAX)) return 'abandon';
  if (r.chemin) {
    // venu par une allée : un passant devant le siège ne compte qu'en arrivant, et l'on patiente ; pas de ligne droite vers un autre
    const pris = !siegeLibre(c, i, s, det.hypot(s.sx - st.x, s.sy - st.y) < VOIT_D ? gens : PERSONNE);
    if (pris) return (r.attente = (r.attente ?? 0) + dt) > PATIENCE ? 'abandon' : 'route';
  } else if (!siegeLibre(c, i, s, gens)) {
    const autre = choisirSiege(c, i, r, st.x, st.y, gens);
    if (!autre) return 'abandon';
    r.siege = s = autre;
  }
  const l = r.chemin, k = r.etape ?? 0;
  if (l && k < l.length) {
    const ux = l[k] - st.x, uy = l[k + 1] - st.y, u = det.hypot(ux, uy);
    // le point est atteint : le suivant au pas d'après
    if (u < 0.15) r.etape = k + 2;
    go.dx = ux / (u || 1); go.dy = uy / (u || 1); go.speed = V_RETOUR;
    return 'route';
  }
  const but = viaBassin(s, st.x, st.y, s.sx, s.sy), ex = but.x - st.x, ey = but.y - st.y, d = det.hypot(ex, ey), D = det.hypot(s.sx - st.x, s.sy - st.y);
  if (D < 0.12) go.fh = s.h;
  if (D < 0.08 && Math.abs(ecart(s.h, st.h)) < 0.2) { r.etat = 2; r.t = 0; r.u = 0; return 'route'; }
  if (D >= 0.05) { go.dx = ex / d; go.dy = ey / d; go.speed = Math.min(V_RETOUR, 0.15 + D * 2); }
  return 'route';
}
