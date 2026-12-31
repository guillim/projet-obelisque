// S'asseoir sur un banc ou une chaise d'une zone (T301). Une seule règle pour tout corps, déterministe, sans rendu.
// La simulation tient la personne assise à sa place DEBOUT, devant le siège (sol libre) : coups, plaquage, câlin et voiture
// agissent sur elle comme sur quelqu'un de debout. Seul le dessin la recule sur le siège (`reculAssis`).
import * as det from './maths';
import { lignesMargelles } from './comportements/margelles';
import { WALKER_R, type WalkerState } from './walker';
import { STATICS, type SolidShape } from './world';
import type { ZoneSim } from './zones';

/** (x, y) : sous le bassin ; h : où l'on regarde ; z : hauteur de l'assise ; (dx, dy) : où l'on se tient debout devant. */
export interface Siege { x: number; y: number; h: number; z: number; dx: number; dy: number }
/** Un siège décrit par une ligne : son milieu (x, y), où l'on y regarde (h), la hauteur de l'assise, s'il a un dossier, son nombre
 *  de places et leur écart (en travers du regard). Une margelle ou une chaise de plus : une ligne de plus. */
export interface LigneSiege { x: number; y: number; h: number; z: number; dossier: boolean; places: number; ecart: number }
/** Sièges fixes de la place (hors zones) : les margelles des deux fontaines (T312). */
export const SIEGES_PLACE: LigneSiege[] = lignesMargelles();
/** Copies du paquet (zones/paquet.ts) : cinq nombres par copie (x, hauteur, z, rotation, échelle), repère du rendu. */
export interface CopiesSiege { modele: string; poses: ArrayLike<number> }
/** Ce qu'on ajoute au solide d'un banc pour l'escalade : où est son devant. `double` : deux assises dos à dos le long de y. */
export interface Assise { double: boolean; avant: [number, number]; /** banc de pierre : on y monte et on en descend de tous les côtés */ sansDos?: boolean }

/** Hauteur du dessus d'une assise (m), où l'on se tient debout après l'avoir escaladée. */
export const ASSISE_Z = 0.46;
/** Devant du siège : à l'une de ces distances du bassin (la première libre). */
const DEBOUT_D = [0.75, 0.85, 1.0];
/** Écart (m) des places le long d'un long banc double. */
const PAS_DOUBLE = 0.7;
/** Portée du bouton (m, depuis la place debout). */
export const PORTEE_SIEGE = 2.2;

function jeu(s: SolidShape, x: number, y: number): number {
  if (s.kind === 'circle') return det.hypot(x - s.x, y - s.y) - s.r;
  const dx = x - s.x, dy = y - s.y, du = Math.abs(dx * (s.ca ?? 1) + dy * (s.sa ?? 0)) - s.hw, dv = Math.abs(dy * (s.ca ?? 1) - dx * (s.sa ?? 0)) - s.hh;
  return du > 0 && dv > 0 ? det.hypot(du, dv) : Math.max(du, dv);
}

/** Déplie les lignes en places, chacune avec sa place debout libre devant (sans elle, pas de place). Les ronds de jambes des gens déjà
 *  assis (`zone-assis`) ne comptent pas : mêmes places sur tous les téléphones. */
export function placesDe(lignes: readonly LigneSiege[], solides: readonly SolidShape[]): Siege[] {
  const out: Siege[] = [], fixes = solides.filter(s => s.tag !== 'zone-assis');
  for (const l of lignes) {
    const c = det.cos(l.h), s = det.sin(l.h);
    // T1201 : seuls les solides à portée d'une place debout de la ligne peuvent la gêner (1 m de rab), les autres ne sont pas relus
    const portee = Math.abs((l.places - 1) / 2 * l.ecart) + Math.max(...DEBOUT_D) + WALKER_R + 1;
    const pres = fixes.filter(o => { const dx = o.x - l.x, dy = o.y - l.y, r = portee + (o.kind === 'circle' ? o.r : det.hypot(o.hw, o.hh)); return !(dx * dx + dy * dy > r * r); });
    for (let k = 0; k < l.places; k++) {
      const t = (k - (l.places - 1) / 2) * l.ecart, x = l.x - s * t, y = l.y + c * t;
      const D = DEBOUT_D.find(d => pres.every(o => jeu(o, x + c * d, y + s * d) >= WALKER_R + 0.02));
      if (D !== undefined) out.push({ x, y, h: l.h, z: l.z, dx: x + c * D, dy: y + s * D });
    }
  }
  return out;
}
/** Les lignes de sièges d'une zone, tirées de son paquet (chaises en copies, bancs de `vie.mobilier`) ; marque au passage les
 *  solides des bancs pour l'escalade. */
export function lignesDe(sim: ZoneSim, vie: { mobilier: (string | number)[][] }, copies: readonly CopiesSiege[]): LigneSiege[] {
  const out: LigneSiege[] = [];
  for (const c of copies) if (c.modele === 'chaise') for (let i = 0; i < c.poses.length; i += 5) {
    const h = c.poses[i + 3];
    out.push({ x: c.poses[i] - det.cos(h) * 0.05, y: -c.poses[i + 2] - det.sin(h) * 0.05, h, z: 0.44, dossier: true, places: 1, ecart: 0 });
  }
  for (const m of vie.mobilier) {
    // T320 (B634) : les lignes « fauteuil » du paquet (fauteuils bas du jardin) ne donnent pas de place : la pose assise est droite,
    // à hauteur de chaise, et flottait au-dessus de leur assise renversée (vu en jeu) ; il leur faut une pose à elles (B653)
    // T505 : « banc-pierre », le bloc de 72 cm de la cour Carrée : ni dossier, ni devant sous le milieu des cuisses
    const bloc = m[0] === 'banc-pierre'; if (m[0] !== 'banc' && !bloc) continue;
    const x = +m[1], y = +m[2], h = +m[3];
    const b = sim.solides.find(o => o.tag === 'zone-banc' && o.x === x && o.y === y) as (SolidShape & { assise?: Assise }) | undefined;
    if (!b || b.kind !== 'box') continue;
    if (Math.min(b.hw, b.hh) >= 0.5) {
      // long banc double de la rue, le long de y
      b.assise = { double: true, avant: [1, 0] };
      const places = Math.floor((2 * b.hh - 1.2) / PAS_DOUBLE) + 1;
      for (const cote of [0, det.atan2(0, -1)]) out.push({ x: x + (cote ? -0.36 : 0.36), y, h: cote, z: ASSISE_Z, dossier: true, places, ecart: PAS_DOUBLE });
    } else {
      const c = det.cos(h), s = det.sin(h);
      // T320 : un banc de pierre est noté « pierre » par le paquet, il n'a pas de dossier
      const e = bloc ? 0.02 : -0.05, sansDos = bloc || m[4] === 'pierre';
      b.assise = { double: false, avant: [c, s], sansDos };
      out.push({ x: x + c * e, y: y + s * e, h, z: ASSISE_Z, dossier: !sansDos, places: 3, ecart: 0.55 });
    }
  }
  return out;
}
export const siegesDe = (sim: ZoneSim, vie: { mobilier: (string | number)[][] }, copies: readonly CopiesSiege[]): Siege[] => placesDe(lignesDe(sim, vie, copies), sim.solides);

/** La place est-elle prise par l'un de ces corps (assis dessus, ou debout devant) ? `xy` : x, y à la suite, `n` valeurs. */
export function siegePris(s: Siege, xy: ArrayLike<number>, n: number = xy.length): boolean {
  for (let i = 0; i < n; i += 2) if (det.hypot(xy[i] - s.x, xy[i + 1] - s.y) < 0.5 || det.hypot(xy[i] - s.dx, xy[i + 1] - s.dy) < 0.5) return true;
  return false;
}
/** De combien le dessin monte pour s'asseoir plus haut qu'une chaise (margelle), à la part de recul k : la hauteur vient d'abord,
 *  le recul ensuite, pour passer au-dessus du rebord. */
export const leveeAssise = (z: number, k: number): number => Math.max(0, z - ASSISE_Z) * k * (2 - k);
/** Quitter un siège haut (margelle), à la part u du lever (0 assis, 1 debout) : les mains poussent et le corps glisse jusqu'à ce que les
 *  pieds soient au sol, jambes encore pliées ; puis il se redresse. haute false : un siège ordinaire, rien de particulier. */
export function descente(z: number, u: number): { haute: boolean; recul: number; levee: number; assise: number; mains: number } {
  const lisse = (a: number) => { const v = Math.max(0, Math.min(1, a)); return v * v * (3 - 2 * v); };
  const av = lisse(u / 0.37), e1 = lisse((u - 0.11) / 0.44), e2 = lisse((u - 0.55) / 0.45);
  return { haute: z > ASSISE_Z + 0.1, recul: 1 - 0.5 * av - 0.5 * e2, levee: (z - ASSISE_Z) * (1 - e1), assise: 1 - e2, mains: lisse(u / 0.25) };
}
/** Le même lever quand la place droit devant est prise (margelle) : d'abord glisser assis le long de la pierre (kt : part restante de
 *  l'écart), puis descendre droit devant comme `descente`, jamais en biais dans l'air. La margelle est ronde (rayon R) : après x mètres de
 *  côté elle a reculé de `creux` m, et l'on reste assis dessus. `v` : part de la descente. */
export function descenteCote(z: number, u: number, travers = 0, R = 0): ReturnType<typeof descente> & { kt: number; creux: number; v: number } {
  const v = Math.max(0, (u - 0.4) / 0.6), d = descente(z, v), kt = 1 - lisse(u / 0.4), x = Math.min(R, Math.abs(travers) * (1 - kt));
  return { ...d, kt, creux: (R - Math.sqrt(R * R - x * x)) * d.recul, v };
}
const lisse = (u: number) => { const k = u < 0 ? 0 : u > 1 ? 1 : u; return k * k * (3 - 2 * k); };
/** Se hisser sur un siège haut (margelle, T352), à la part u du mouvement (0 debout contre la pierre, 1 assis) : dos à elle, les mains
 *  se posent derrière sur le dessus, les genoux fléchissent à peine, puis les bras poussent, les hanches montent et reculent sur la
 *  pierre, les jambes suivent et pendent. recul : part du chemin vers le siège ; levee : montée des pieds (m) ; assise : poids de la pose
 *  assise ; mains : part des mains posées sur la pierre. */
export function hisse(z: number, u: number): { recul: number; levee: number; assise: number; mains: number } {
  return { recul: 0.6 * lisse(u / 0.35) + 0.4 * lisse((u - 0.55) / 0.35), levee: Math.max(0, z - ASSISE_Z) * lisse((u - 0.35) / 0.45),
    assise: 0.45 * lisse(u / 0.35) + 0.55 * lisse((u - 0.45) / 0.45), mains: lisse((u - 0.1) / 0.22) * (1 - lisse((u - 0.88) / 0.12)) };
}
/** Hauteur de pieds relayée par un joueur assis (m) : le serveur la transmet telle quelle, une page d'avant le voit debout devant
 *  son siège (1 cm plus haut), une page à jour l'assoit sur le siège qui est là. */
export const FY_ASSIS = 0.01;
/** Le siège qu'occupe un autre joueur d'après ce qu'on reçoit de lui, ou null. */
export function siegeDe(sieges: readonly Siege[], x: number, y: number, fy: number): Siege | null {
  if (Math.abs(fy - FY_ASSIS) > 0.004) return null;
  let best: Siege | null = null, bd = 0.2;
  for (const s of sieges) { const d = det.hypot(s.dx - x, s.dy - y); if (d < bd) { bd = d; best = s; } }
  return best;
}
/** Peut-on aller tout droit de (x, y) jusque devant le siège ? (Ni son dossier ni un autre meuble en travers.) */
export function voieLibre(s: Siege, x: number, y: number, solides: readonly (typeof STATICS)[number][] = STATICS): boolean {
  const d = det.hypot(s.dx - x, s.dy - y), n = Math.ceil(d / 0.1);
  for (let k = 1; k <= n; k++) {
    const px = x + (s.dx - x) * k / n, py = y + (s.dy - y) * k / n;
    for (let i = 0; i < solides.length; i++) {
      const o = solides[i];
      if (o.tag === 'zone-assis' || Math.abs(o.x - px) > 8 || Math.abs(o.y - py) > 8) continue;
      if (jeu(o as SolidShape, px, py) < WALKER_R - 0.02) return false;
    }
  }
  return true;
}

export const S_RIEN = 0, S_VERS = 1, S_POSE = 2, S_ASSIS = 3;
/** s'asseoir, se relever, être délogé (un coup, une chute) : durées (s). */
export const DUREE_POSE = 0.8, DUREE_LEVE = 0.6, DUREE_CHUTE = 0.2;
/** Marche vers le siège : part du stick, vitesse du dernier pas (m/s), virage (rad/s), abandon (s). */
const STICK_VERS = 0.42, V_FIN = 1.0, VIRAGE = 8, ABANDON = 3.5;

export interface Sit { etat: number; siege: Siege | null; t: number; /** part assise du dessin, 0 à 1 */ u: number; /** le stick a été relâché depuis l'appui */ neuf: boolean; vite: boolean }
export const makeSit = (): Sit => ({ etat: S_RIEN, siege: null, t: 0, u: 0, neuf: false, vite: false });
/** Ce que le pas demande au jeu : consigne de marche, et si la règle tient le corps (aucun autre déplacement). */
export interface Ordre { actif: boolean; mx: number; my: number; tient: boolean }

export function asseoirSur(a: Sit, s: Siege): void { a.etat = S_VERS; a.siege = s; a.t = 0; a.neuf = false; a.vite = false; }
export function seLeverDe(a: Sit, vite = false): void { if (a.etat !== S_RIEN) { a.etat = S_RIEN; a.vite = vite; } }

/** Un pas. `stick` : amplitude du joystick ; `gene` : le corps est occupé (coup, chute, geste, ballon, voiture, siège disparu). */
export function pasSit(a: Sit, w: WalkerState, stick: number, gene: boolean, dt: number, o: Ordre): Ordre {
  o.actif = o.tient = false; o.mx = o.my = 0;
  if (a.etat !== S_RIEN && gene) seLeverDe(a, true);
  if (stick < 0.2) a.neuf = true; else if (a.neuf && stick > 0.3 && a.etat !== S_RIEN) seLeverDe(a);
  const s = a.siege;
  if (a.etat === S_RIEN || !s) {
    if (a.u <= 0) return o;
    a.u = Math.max(0, a.u - dt / (a.vite ? DUREE_CHUTE : DUREE_LEVE));
    // le temps de se relever, les pieds restent en place : pas de marche (sauf délogé)
    if (!a.vite && !gene && a.u > 0.3) o.actif = o.tient = true;
    return o;
  }
  o.actif = true; a.t += dt;
  if (a.etat === S_VERS) {
    const ex = s.dx - w.x, ey = s.dy - w.y, d = det.hypot(ex, ey);
    if (a.t > ABANDON) { seLeverDe(a); o.actif = false; return o; }
    if (d > 0.25) { o.mx = ex / d * STICK_VERS; o.my = ey / d * STICK_VERS; return o; }
    o.tient = true; w.vx = w.vy = 0;
    const k = Math.min(1, V_FIN * dt / (d || 1)); w.x += ex * k; w.y += ey * k;
    const r = det.atan2(det.sin(s.h - w.h), det.cos(s.h - w.h));
    w.h += Math.max(-VIRAGE * dt, Math.min(VIRAGE * dt, r));
    if (d < 0.02 && Math.abs(r) < 0.03) { w.x = s.dx; w.y = s.dy; w.h = s.h; a.etat = S_POSE; a.t = 0; }
    return o;
  }
  o.tient = true; w.vx = w.vy = 0; w.h = s.h;
  a.u = Math.min(1, a.u + dt / DUREE_POSE);
  if (a.u >= 1) a.etat = S_ASSIS;
  return o;
}

/** Poids de la pose assise, et part du recul vers le siège, pour une part assise u. Le recul n'avance jamais sur la flexion : debout,
 *  on ne s'approche qu'à 0,42 m du bassin assis, pour que les jambes ne passent jamais dans le siège. */
export const poidsAssis = (u: number) => lisse((u - 0.2) / 0.65);
export const reculAssis = (u: number) => Math.min(lisse(u / 0.9), 0.45 + 0.55 * poidsAssis(u));
