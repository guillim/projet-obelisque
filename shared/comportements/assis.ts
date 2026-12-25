// Gens assis d'une zone (T280, B577) : quelques sièges du paquet (chaises et bancs des copies d'un jardin, bancs d'une rue) reçoivent
// quelqu'un. Décor seulement : hors de la foule simulée (ni visés, ni poussés) ; le siège et un rond solide devant ses jambes
// arrêtent le joueur et les promeneurs avant lui. Déterministe, sans rendu : mêmes places sur tous les téléphones.
import * as det from '../maths';
import type { SolidShape } from '../world';
import type { ZoneSim } from '../zones';

/** Personnes assises au plus : au jardin, et sur les bancs d'une rue. */
export const ASSIS_JARDIN = 28, ASSIS_RUE = 8;
/** (x, y) : sous le bassin de la personne ; h : où elle regarde. */
export interface Assis { x: number; y: number; h: number }
/** Copies du paquet (zones/paquet.ts) : cinq nombres par copie (x, hauteur, z, rotation, échelle), repère du rendu. */
export interface Copies { modele: string; poses: ArrayLike<number> }

const SIEGES = new Set(['chaise', 'banc', 'banc-pierre']);
/** Jambes d'une personne assise : rond solide de rayon JAMBE_R à JAMBE_D m devant son bassin. */
const JAMBE_D = 0.3, JAMBE_R = 0.2;

function dedans(s: SolidShape, x: number, y: number): boolean {
  if (s.kind === 'circle') return det.hypot(x - s.x, y - s.y) < s.r;
  const dx = x - s.x, dy = y - s.y;
  return Math.abs(dx * (s.ca ?? 1) + dy * (s.sa ?? 0)) < s.hw && Math.abs(dy * (s.ca ?? 1) - dx * (s.sa ?? 0)) < s.hh;
}

/** Choisit les places et AJOUTE leurs ronds de jambes à `sim.solides`, avant `garer`, `peupler` et `ouvrirZone`. Au jardin, les
 *  sièges à moins de 45 m de l'axe (grand bassin, Grande Allée) d'abord. */
export function asseoir(sim: ZoneSim, vie: { mobilier: (string | number)[][] }, copies: readonly Copies[], seed = 577): Assis[] {
  let s = seed >>> 0;
  const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const sieges: (Assis & { rang: number })[] = [];
  const siege = (x: number, y: number, h: number, pref: number) => sieges.push({ x, y, h, rang: r() + pref });
  for (const c of copies) if (SIEGES.has(c.modele)) for (let i = 0; i < c.poses.length; i += 5) {
    const x = c.poses[i], y = -c.poses[i + 2], h = c.poses[i + 3], cos = det.cos(h), sin = det.sin(h);
    // sur un banc (1,8 m), d'un côté ou de l'autre ; le bassin un peu en arrière du milieu de l'assise
    const cote = c.modele === 'chaise' ? 0 : r() < 0.5 ? -0.45 : 0.45;
    siege(x - cos * 0.05 - sin * cote, y - sin * 0.05 + cos * cote, h, Math.abs(y) < 45 ? 0 : 1);
  }
  const jardin = sieges.length > 0;
  // rue : longs bancs doubles, dos à dos, le long de y (leur boîte solide donne la longueur)
  if (!jardin) for (const m of vie.mobilier) {
    if (m[0] !== 'banc') continue;
    const x = +m[1], y = +m[2], b = sim.solides.find(o => o.tag === 'zone-banc' && o.x === x && o.y === y);
    if (!b || b.kind !== 'box') continue;
    for (let d = -b.hh + 0.8; d <= b.hh - 0.8; d += 1.6) for (const cote of [-1, 1]) siege(x + cote * 0.36, y + d, cote > 0 ? 0 : det.atan2(0, -1), 0);
  }
  const max = jardin ? ASSIS_JARDIN : ASSIS_RUE, out: Assis[] = [], fixes = sim.solides.slice();
  for (const v of sieges.sort((a, b) => a.rang - b.rang)) {
    if (out.length >= max) break;
    const cos = det.cos(v.h), sin = det.sin(v.h), px = v.x + cos * 0.45, py = v.y + sin * 0.45;
    // personne à moins de 1,2 m, et rien là où vont les pieds (son propre banc excepté : il s'arrête au bord de l'assise)
    if (out.some(o => det.hypot(o.x - v.x, o.y - v.y) < 1.2) || fixes.some(o => !dedans(o, v.x, v.y) && dedans(o, px, py))) continue;
    out.push({ x: v.x, y: v.y, h: v.h });
    sim.solides.push({ kind: 'circle', x: v.x + cos * JAMBE_D, y: v.y + sin * JAMBE_D, r: JAMBE_R, tag: 'zone-assis', z: 1.2 });
  }
  return out;
}
