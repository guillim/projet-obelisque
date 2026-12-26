// Lignes du rapport iPhone sur le chargement (T444, T472, T474) et sa longueur bornée : calcul pur, essayé dans avancement.test.ts.
import type { Essai, ReleveLots } from '../prechauffe';

const s1 = (ms: number) => (ms / 1000).toFixed(1) + ' s';
// T444 : le chargement étape par étape, et les secondes annoncées à côté de celles qui ont vraiment suivi
export function lignesChargement(d: Record<string, number>, a: readonly (readonly [number, number, number | null])[], pretMs: number | undefined, rallonge = 0): string[] {
  const dits = pretMs === undefined ? [] : a.filter(x => x[2] !== null && x[0] < pretMs), pas = Math.max(1, Math.ceil(dits.length / 12));
  const muet = a.find(x => x[2] !== null);
  return [`étapes (ms) : ${Object.entries(d).filter(x => x[1] >= 50).map(([n, ms]) => `${n} ${ms}`).join(', ') || 'aucune'} (moins de 50 ms : non dites)`,
    `reste annoncé contre vrai : ${dits.filter((_, i) => i % pas === 0).map(x => `à ${s1(x[0])} ${x[2]} s, vrai ${s1(pretMs! - x[0])}`).join(' ; ') || 'rien d\'annoncé'}${muet ? ` (première annonce à ${s1(muet[0])}${rallonge ? `, rallongée à ${s1(rallonge)}` : ''})` : ''}`];
}
/** T472 : la vitesse de la carte graphique, essayée au début du chargement, puis payée par la préparation (ms par millier de caractères de programme). */
export const ligneCarte = (e: Essai | null, paye: number | null): string => `carte graphique : ${e ? `essai de ${e.programmes} programmes en ${Math.round(e.filMs + e.carteMs)} ms (liaison ${Math.round(e.lienMs)}, fil ${Math.round(e.filMs)}, carte ${Math.round(e.carteMs)}), soit ${((e.filMs + e.carteMs) / e.poids).toFixed(2)} ms par millier de caractères` : 'essai sans réponse'} ; lots ${paye === null ? '?' : paye.toFixed(2)}`;
/** T474, T472 : ce que les lots ont coûté, et les plus lents avec leurs matières : c'est là qu'on voit si l'attente est la fabrication des états. */
export function lignesLots(r: ReleveLots): string[] {
  const n = Math.round, m = (l: string[]) => { const t = [...new Set(l.map(x => x.replace(/^Mesh(\w+)Material/, '$1').replace(/ de sans nom$/, '') || 'sans nom'))].join('+'); return t.length > 70 ? t.slice(0, 69) + '…' : t; };
  return [`lots : ${r.lots} en ${n(r.ms)} ms (fil ${n(r.filMs)}, attente de la carte ${n(r.carteMs)}, questions aux programmes ${n(r.questionsMs)}), ${r.etats} états, ${r.dessins} dessins, ${r.omis} omis`,
    ...(r.lents.length ? ['lots les plus lents (ms : fil+carte, états, matières) :', ...r.lents.map(l => `  ${n(l.ms)} : ${n(l.filMs)}+${n(l.carteMs)}, ${l.etats}, ${m(l.matieres)}`)] : [])];
}
/** Assez court pour être collé dans une conversation : au-delà de RAPPORT_MAX, les changements du milieu sont retirés, le début et la fin restent. */
export const RAPPORT_MAX = 4000;
export function borner(avant: string[], l: readonly string[], apres: string[]): string {
  const texte = (x: readonly string[]) => [...avant, `changements :\n  ${x.join('\n  ') || 'aucun'}`, ...apres].join('\n');
  const garde = [...l]; let retires = 0, t = texte(garde);
  while (t.length > RAPPORT_MAX && garde.length > 4) { garde.splice(garde.length >> 1, 1); retires++; t = texte([...garde.slice(0, garde.length >> 1), `(${retires} retirés)`, ...garde.slice(garde.length >> 1)]); }
  return t;
}
