// T1251 : la neige de la Butte, un état de ce téléphone (rien n'en passe par le réseau). Ce n'est pas un monde (`Monde`, shared/passage.ts) : le
// lieu `butte` reste ouvert et la place reste de jour. Ici la règle et le temps seulement ; l'image est dans decor/neige-butte.ts, le bouton
// et le branchement dans actions/neige-butte.ts. Les gendarmes (T1252) et le ski (T1253) s'y abonnent par `brancherNeige`.
// Notice : docs/domaines/jeu/neige-butte.md.

/** `ete` ; `tombe` : le fondu d'entrée ; `hiver` ; `fond` : le fondu de sortie. */
export type PhaseNeige = 'ete' | 'tombe' | 'hiver' | 'fond';
/** Durée d'un fondu (s), et part à laquelle le voile blanc est plein : le décor change dessous, jamais à la vue. */
export const FONDU = { duree: 3, plein: 0.45, vide: 0.6, attente: 3 } as const;
/** Ce qu'un module ajoute à l'hiver. `preparer` : construire ce qu'il dessine, par morceaux, avant que l'hiver paraisse ; `debut` : l'hiver est
 *  posé, sous le voile plein ; `fin` : juste avant le retour de l'été, dans tous les cas où `preparer` a commencé (y rendre ce qu'on a créé). */
export interface BrancheNeige { preparer?: () => Generator<void, void>; debut?: () => void; fin?: () => void }

const branches: BrancheNeige[] = [];
/** L'état, à lire seulement. `voile` : opacité du voile blanc, de 0 à 1. */
export const neigeButte: { phase: PhaseNeige; voile: number } = { phase: 'ete', voile: 0 };
/** Les skis sont-ils dessinés sur l'épaule ? Le ski (T1253) les en ôte quand on les chausse ; remis à vrai à chaque début d'hiver. */
let epaule = true; export const surEpaule = (): boolean => epaule; export const mettreSurEpaule = (on: boolean): void => { epaule = on; };
let t = 0, attendu = 0, pose = false, chantier: Generator<void, void> | null = null;

/** L'hiver est-il posé ? Vrai de `debut` à `fin`, donc aussi pendant la seconde moitié du fondu d'entrée et la première du fondu de sortie. */
export const enNeige = (): boolean => pose;
/** À appeler une fois, au chargement du module. Ordre d'inscription à l'entrée, ordre inverse à la sortie. */
export function brancherNeige(b: BrancheNeige): void { branches.push(b); }

function* tout(): Generator<void, void> { for (const b of branches) if (b.preparer) yield* b.preparer(); }
function poser(): void { chantier = null; pose = epaule = true; for (const b of branches) b.debut?.(); }
function rendre(): void { chantier = null; pose = false; for (let i = branches.length - 1; i >= 0; i--) branches[i].fin?.(); }

/** Fait tomber la neige (fondu de 3 s). Faux si ce n'est pas l'été. */
export function demarrerNeige(): boolean {
  if (neigeButte.phase !== 'ete') return false;
  neigeButte.phase = 'tombe'; t = attendu = 0; chantier = tout(); return true;
}
/** Rend l'été : par un fondu, ou dans l'instant (`net` : le joueur a quitté le lieu). Faux s'il n'y avait rien à rendre. */
export function arreterNeige(net = false): boolean {
  if (neigeButte.phase === 'ete') return false;
  if (net) { neigeButte.phase = 'ete'; neigeButte.voile = 0; rendre(); return true; }
  if (neigeButte.phase !== 'hiver') return false;
  neigeButte.phase = 'fond'; t = 0; return true;
}
/** Un pas de jeu de `dt` s ; `budget` : temps de construction (ms). Le voile plein attend la fin du chantier, `FONDU.attente` s au plus, puis finit d'un bloc. */
export function pasNeige(dt: number, budget = 3): void {
  if (neigeButte.phase === 'ete' || neigeButte.phase === 'hiver') return;
  const a = FONDU.duree * FONDU.plein, b = FONDU.duree * FONDU.vide;
  if (chantier) {
    const t0 = performance.now(), fin = attendu >= FONDU.attente;
    do { if (chantier.next().done) { chantier = null; break; } } while (fin || performance.now() - t0 < budget);
  }
  if (chantier && t + dt >= a) { attendu += dt; neigeButte.voile = 1; return; }
  t += dt;
  if (neigeButte.phase === 'tombe' ? !pose && t >= a : pose && t >= a) { if (neigeButte.phase === 'tombe') poser(); else rendre(); }
  neigeButte.voile = t < a ? t / a : t < b ? 1 : Math.max(0, 1 - (t - b) / (FONDU.duree - b));
  if (t >= FONDU.duree) { neigeButte.voile = 0; neigeButte.phase = neigeButte.phase === 'tombe' ? 'hiver' : 'ete'; }
}
