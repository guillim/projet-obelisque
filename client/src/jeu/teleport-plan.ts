// T721, sans page ni monde : l'appui long sur la carte, le lieu visé, l'arrivée et la marche à suivre. La page : teleport.ts.
import * as det from '@shared/maths';
import { t, type Cle } from './langue';
import { dansAire } from '@shared/zones';
import { WALKER_R } from '@shared/walker';
import type { LapState } from '@shared/lap';
import { degage, placeLibre, zoneAbsente, type Lieu as Point } from './lieu-memoire';
import { PARC, porteDe, surLieu, versNord, ROND, type Lieu, type Pose } from './carte-plan';
import { ROT_DEG } from '@shared/map-data';
import type { CarState } from '@shared/car';
import type { Panne } from './teleport-panne';

/** Durée de l'appui (ms) et jeu toléré au doigt (px). */
export const APPUI_MS = 550, TOLERANCE = 9;
/** Un doigt immobile APPUI_MS : `fait(x, y)`. Un glissé, un second doigt ou un doigt annulé abandonne. */
export class AppuiLong {
  private doigts = new Set<number>();
  private depart = { x: 0, y: 0 };
  private minuteur: ReturnType<typeof setTimeout> | null = null;
  constructor(private fait: (x: number, y: number) => void) {}
  poser(id: number, x: number, y: number): void {
    this.doigts.add(id); this.abandonner();
    if (this.doigts.size > 1) return;
    this.depart.x = x; this.depart.y = y;
    this.minuteur = setTimeout(() => { this.minuteur = null; this.fait(this.depart.x, this.depart.y); }, APPUI_MS);
  }
  bouger(id: number, x: number, y: number): void { if (this.doigts.has(id) && det.hypot(x - this.depart.x, y - this.depart.y) > TOLERANCE) this.abandonner(); }
  lever(id: number): void { if (this.doigts.delete(id)) this.abandonner(); }
  oublier(): void { this.doigts.clear(); this.abandonner(); }
  private abandonner(): void { if (this.minuteur !== null) clearTimeout(this.minuteur); this.minuteur = null; }
}

/** T1400 : un toucher court, à un doigt, sans glisser : `fait` au lever. Passé `APPUI_MS`, c'est un appui long. */
export class ToucherBref {
  private doigts = new Set<number>();
  private depart: { id: number; x: number; y: number; t: number } | null = null;
  constructor(private fait: (x: number, y: number) => void, private heure: () => number = () => performance.now()) {}
  poser(id: number, x: number, y: number): void { this.doigts.add(id); this.depart = this.doigts.size > 1 ? null : { id, x, y, t: this.heure() }; }
  bouger(id: number, x: number, y: number): void { const d = this.depart; if (d && d.id === id && det.hypot(x - d.x, y - d.y) > TOLERANCE) this.depart = null; }
  lever(id: number): void { const d = this.depart; this.oublier(id); if (d && d.id === id && this.heure() - d.t < APPUI_MS) this.fait(d.x, d.y); }
  oublier(id: number): void { this.doigts.delete(id); if (this.depart?.id === id) this.depart = null; }
  tout(): void { this.doigts.clear(); this.depart = null; }
}

/** Jusqu'où (m) chercher un sol autour du point touché : 20 px de doigt à l'échelle `k`, entre 16 et 150 m. */
export const rayon = (k: number): number => Math.min(150, Math.max(16, 20 / k));
/** En dur sous le point visé (bâtiment, bassin) : on cherche au moins aussi loin (m). */
const LOIN_SOL = 40;
const ROT = ROT_DEG * Math.PI / 180;
export const versJeu = (e: number, n: number): { x: number; y: number } => ({ x: e * Math.cos(ROT) - n * Math.sin(ROT), y: e * Math.sin(ROT) + n * Math.cos(ROT) });

/** Point d'une boîte ouverte le plus proche de (x, y), à R m au plus ; null : rien, ou le point est dans un lieu fermé. */
export function viser(L: readonly Lieu[], x: number, y: number, R: number): { x: number; y: number } | null {
  const [e, n] = versNord(x, y);
  if (!surLieu(L.filter(l => l.ouvert), e, n) && surLieu(L.filter(l => !l.ouvert), e, n)) return null;
  let best: { x: number; y: number } | null = null, d = R;
  for (const l of L) if (l.ouvert) for (const [bx, by, w, h, a = 0] of l.boites) {
    const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), u = (x - bx) * c + (y - by) * s, v = (y - by) * c - (x - bx) * s;
    const m = (t: number, demi: number) => Math.max(-demi + WALKER_R + 0.05, Math.min(demi - WALKER_R - 0.05, t)), cu = m(u, w), cv = m(v, h);
    // déjà dedans (même au bord) : le point reste le sien
    const dedans = Math.abs(u) <= w && Math.abs(v) <= h, q = dedans && dansAire(x, y, WALKER_R) ? 0 : det.hypot(cu - u, cv - v);
    if (q <= d) { d = q; best = q === 0 ? { x, y } : { x: bx + cu * c - cv * s, y: by + cu * s + cv * c }; }
  }
  return best;
}
/** Le nom à dire : le plus proche parmi ceux des lieux ouverts qui contiennent le point. */
export function nomDe(L: readonly Lieu[], x: number, y: number): string {
  const [e, n] = versNord(x, y), ici = L.filter(l => l.ouvert && surLieu([l], e, n));
  let t = '', d = Infinity;
  for (const l of ici.length ? ici : L) for (const q of l.noms) if (!q.signe) { const r = det.hypot(q.p[0] - e, q.p[1] - n); if (r < d) { d = r; t = q.t; } }
  return t;
}
/** Le repère d'une activité sous le doigt (rond ou nom), le plus proche ; null sinon. `x`, `y` : pixels de la carte. */
export function entreeSous(poses: readonly Pose[], x: number, y: number): string | null {
  let s: string | null = null, d = ROND + 12;
  for (const p of poses) {
    if (!p.r || !porteDe(p.nom.signe ?? '')) continue;
    const surNom = p.c >= 0 && x >= p.x - 4 && x <= p.x + p.w + 4 && Math.abs(y - p.y) <= 11, q = surNom ? 0.5 * ROND : det.hypot(x - p.r[0], y - p.r[1]);
    if (q < d) { d = q; s = p.nom.signe!; }
  }
  return s;
}
/** Le cap d'arrivée : de 16, celui qui a le plus de champ devant (30 m au plus) et de la place derrière pour la caméra. */
export function capLibre(x: number, y: number, avant: number): number {
  const champ = (h: number, max: number): number => { let r = 1; while (r <= max && dansAire(x + det.cos(h) * r, y + det.sin(h) * r, WALKER_R) && degage(x + det.cos(h) * r, y + det.sin(h) * r)) r++; return r - 1; };
  let best = avant, mieux = champ(avant, 30) + champ(avant + Math.PI, 5);
  for (let i = 0; i < 16; i++) { const h = i * Math.PI / 8, v = champ(h, 30) + champ(h + Math.PI, 5); if (v > mieux) { mieux = v; best = h; } }
  return best;
}
/** Le but choisi : une porte (`porte`, cap tourné vers elle) ou un point d'un lieu ouvert. */
export interface But { t: string; x: number; y: number; h: number; porte: boolean; loin: number; /** T1400 : le Parc des Princes, donc le match (match-entree.ts). */ match?: true }
/** Ce que désigne l'appui ; null : la ville grise, un lieu fermé, ou aucun sol. Zone déjà là : le but est le point d'arrivée réel. */
export function butSous(q: { e: number; n: number; x: number; y: number; k: number; L: readonly Lieu[]; poses: readonly Pose[] }, voitures: readonly CarState[], h: number): But | null {
  const e = entreeSous(q.poses, q.x, q.y);
  // T1289 : le nom écrit sur la carte, et lui seul : une activité pas trouvée reste « ? » à la confirmation
  if (e === PARC.signe) return { t: PARC.t, ...porteDe(e)!, porte: true, loin: 4, match: true };
  if (e) return { t: q.poses.find(p => p.r && p.nom.signe === e)!.nom.t || '?', ...porteDe(e)!, porte: true, loin: 4 };
  const R = rayon(q.k), v = versJeu(q.e, q.n), p = viser(q.L, v.x, v.y, R); if (!p) return null;
  const loin = Math.max(LOIN_SOL, R), sur = zoneAbsente({ ...p, h }) ? p : placeLibre({ ...p, h }, voitures, loin);
  return sur ? { t: nomDe(q.L, sur.x, sur.y), x: sur.x, y: sur.y, h, porte: false, loin } : null;
}
/** Le point d'arrivée, une fois les zones du but ouvertes. */
export function arrivee(b: But, voitures: readonly CarState[]): Point | null {
  const p = placeLibre(b, voitures, b.loin);
  return p && !b.porte ? { ...p, h: capLibre(p.x, p.y, b.h) } : p;
}

/** Ce qui fait que mon corps n'est pas à moi : une téléportation attend (tous faux pour partir). */
export type Etats = Record<'passage' | 'manege' | 'chute' | 'coup' | 'prise' | 'geste' | 'lethargie' | 'calin' | 'ballon' | 'grimpe' | 'boucle' | 'vol' | 'portiere' | 'abri', boolean>;
/** La raison à dire au joueur, ou '' s'il est libre (T753). La première vraie l'emporte, dans cet ordre. */
const MOTIFS: Record<keyof Etats, Cle> = {
  passage: 'refusPassage', manege: 'refusManege', abri: 'refusAbri', prise: 'refusPrise', chute: 'refusChute',
  coup: 'refusCoup', boucle: 'refusBoucle', ballon: 'refusBallon', grimpe: 'refusGrimpe', portiere: 'refusPortiere',
  vol: 'refusVol', calin: 'refusCalin', lethargie: 'refusLethargie', geste: 'refusGeste',
};
export const motifRefus = (e: Etats): string => {
  const k = (Object.keys(MOTIFS) as (keyof Etats)[]).find(x => e[x]);
  return k ? t(MOTIFS[k]) : '';
};
/** Un tour chronométré en cours ne compte plus : le saut ne le termine ni ne l'améliore. */
export function annulerTour(l: LapState): void { l.running = false; l.time = l.turned = 0; l.justFinished = false; }

export interface Hote {
  refuse(): boolean;
  /** Fige mon corps et le met à l'abri ; false le rend. */
  geler(on: boolean): void;
  noir(on: boolean): Promise<void>;
  ici(): Point;
  depart(): Point;
  /** Quitte voiture, engin, siège. */
  descendre(): void;
  /** Ouvre les zones du point ; null : ouvertes, sinon pourquoi pas. */
  charger(p: Point, de: Point): Promise<Panne | null>;
  arrivee(b: But): Point | null;
  poser(p: Point): void;
  annuler(): void;
}
const imprevue = (e: unknown): Panne => ({ quoi: 'autre', technique: String((e as Error)?.message ?? e) });
/** La marche à suivre. Une panne : on reste où l'on était (au départ habituel si même cela ne se rouvre pas). La main revient toujours. */
export async function sauter(h: Hote, b: But): Promise<'ok' | 'refus' | Panne> {
  if (h.refuse()) return 'refus';
  h.geler(true);
  try {
    await h.noir(true);
    const de = h.ici();
    h.descendre();
    let p: Point | null = null, panne: Panne | null;
    try {
      panne = await h.charger(b, de);
      if (!panne) { p = h.arrivee(b); if (!p) panne = { quoi: 'sol', technique: 'aucun sol libre à l\'arrivée' }; }
    } catch (e) { panne = imprevue(e); }
    if (!panne) { h.annuler(); h.poser(p!); return 'ok'; }
    if (await h.charger(de, b).catch(imprevue)) { h.annuler(); h.poser(h.depart()); panne = { ...panne, auDepart: true }; }
    return panne;
  } finally { h.geler(false); await h.noir(false); }
}
