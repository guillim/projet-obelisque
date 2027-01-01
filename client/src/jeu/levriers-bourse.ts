// La bourse du parieur (docs/domaines/jeu/levriers.md) : des croquettes, qui ne valent rien ailleurs et ne s'achètent pas. Gardée sur le
// téléphone. Une course finie se paie toute seule, même si l'on est parti entre-temps : son résultat se recalcule depuis son numéro.
import { BOURSE, gain, HORAIRE, MISES, N_CHIENS, PARIS_MAX, RESULTAT, SECOURS, type Pari } from '@shared/levriers';

export const CLE_BOURSE = 'obelisque.levriers.1';
export interface Regle { pari: Pari; gain: number }
export interface Bourse { solde: number; paris: Pari[]; /** Le plus gros gain, et les courses jouées. */ record: number; courses: number }
const entier = (x: unknown, max: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max;
const pariSur = (p: unknown): p is Pari => {
  const q = p as Pari; return !!q && entier(q.n, 1e9) && entier(q.mise, 1e9) && q.mise > 0 && ['gagnant', 'place', 'tierce'].includes(q.genre) && Array.isArray(q.chiens) && q.chiens.length === (q.genre === 'tierce' ? 3 : 1) && q.chiens.every(c => entier(c, N_CHIENS - 1)) && new Set(q.chiens).size === q.chiens.length;
};
export function lireBourse(texte: string | null): Bourse {
  const neuve: Bourse = { solde: BOURSE, paris: [], record: 0, courses: 0 };
  try { const b = JSON.parse(texte ?? '') as Bourse; return entier(b.solde, 1e9) && Array.isArray(b.paris) ? { solde: b.solde, paris: b.paris.filter(pariSur).slice(0, 2 * PARIS_MAX), record: entier(b.record, 1e9) ? b.record : 0, courses: entier(b.courses, 1e9) ? b.courses : 0 } : neuve; } catch { return neuve; }
}
export const parisDe = (b: Bourse, n: number): Pari[] => b.paris.filter(p => p.n === n);
export type Refus = 'plein' | 'pauvre';
/** Mise : le pari est pris, ou la raison du refus. */
export function miser(b: Bourse, p: Pari): Refus | null {
  if (parisDe(b, p.n).length >= PARIS_MAX) return 'plein'; if (p.mise > b.solde || p.mise <= 0) return 'pauvre';
  b.solde -= p.mise; b.paris.push(p); return null;
}
/** Paie les courses dont l'arrivée est affichée à l'heure `h` ; rend les paris réglés. */
export function regler(b: Bourse, h: number): Regle[] {
  const o: Regle[] = [], vues = new Set<number>();
  for (const p of b.paris) if (h >= p.n * HORAIRE.cycle + RESULTAT) { const g = gain(p); o.push({ pari: p, gain: g }); b.solde = Math.min(1e9, b.solde + g); b.record = Math.max(b.record, g); vues.add(p.n); }
  if (o.length) { b.paris = b.paris.filter(p => !o.some(r => r.pari === p)); b.courses += vues.size; }
  return o;
}
/** Plus de quoi miser et rien en jeu : la maison offre une ration. */
export function secourir(b: Bourse): boolean { if (b.solde >= MISES[0] || b.paris.length) return false; b.solde += SECOURS; return true; }
