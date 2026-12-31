// T1202 : une liste de solides d'un lieu, coupée en tranches de rangs qui se suivent, chacune avec sa boîte : qui cherche autour d'un
// point passe les tranches entières qui n'y touchent pas, sans changer l'ordre de visite. Les solides ne doivent pas s'y déplacer
// (un rayon peut changer d'au plus JEU) ; une liste qui s'allonge ou raccourcit est refaite à son prochain `ranger`.
import type { SolidShape } from '@shared/world';

export const TRANCHE = 32;
const JEU = 1;
interface Tranches { n: number; /** x0, y0, x1, y1 par tranche */ b: Float64Array }
const RANGEES = new WeakMap<readonly SolidShape[], Tranches>();

/** Range la liste si elle ne l'est pas (ou a changé de longueur) et la rend. Sans rien à refaire, rien n'est alloué. */
export function ranger<L extends readonly SolidShape[]>(l: L): L {
  if (RANGEES.get(l)?.n === l.length) return l;
  const b = new Float64Array(Math.ceil(l.length / TRANCHE) * 4);
  for (let i = 0; i < l.length; i++) {
    const s = l[i], r = (s.kind === 'circle' ? Math.max(0, s.r) : s.hw + s.hh) + JEU, k = Math.floor(i / TRANCHE) * 4, neuve = i % TRANCHE === 0;
    b[k] = neuve ? s.x - r : Math.min(b[k], s.x - r); b[k + 1] = neuve ? s.y - r : Math.min(b[k + 1], s.y - r);
    b[k + 2] = neuve ? s.x + r : Math.max(b[k + 2], s.x + r); b[k + 3] = neuve ? s.y + r : Math.max(b[k + 3], s.y + r);
  }
  RANGEES.set(l, { n: l.length, b }); return l;
}
/** Les tranches d'une liste rangée, à jour ; undefined : tout parcourir. */
export function tranchesDe(l: readonly SolidShape[]): Tranches | undefined { const t = RANGEES.get(l); return t?.n === l.length ? t : undefined; }
/** La tranche qui commence au rang `i` est-elle toute hors du carré de centre (x, y) et de demi-côté d ? */
export function hors(t: Tranches, i: number, x: number, y: number, d: number): boolean {
  const k = i / TRANCHE * 4, b = t.b;
  return b[k] > x + d || b[k + 2] < x - d || b[k + 1] > y + d || b[k + 3] < y - d;
}
