// T1289 (propriétaire, 31 déc.) : les activités déjà trouvées, c'est-à-dire où l'on est entré au moins une fois. Jusque-là, la carte montre
// un « ? » sans nom à leur place (carte-plan.ts, `nomsCarte`). Gardé sur le téléphone seulement, rien n'est envoyé ; les pages « #test » et le
// banc ne lisent ni n'écrivent ; stockage bloqué : la mémoire de la session. Sans page ni rendu.
import { CLE_RECORD_ARC, lireRecordArc } from '@shared/arc';
import { CLE_RECORD_PIGEON, lireRecordPigeon } from '@shared/pigeon';
import { EPREUVE_GP } from '@shared/records';
import { EPREUVES, lireRecords } from '@shared/stade';
import { VITESSE } from '@shared/vitesse';

/** Les activités, du nom de leur signe sur la carte ; `match` (T1400) n'y a pas de « ? » : le Parc des Princes y est toujours nommé (`PARC`, carte-plan.ts). */
export const ACTIVITES = ['playa', 'patin', 'course', 'pigeon', 'parachute', 'match'] as const;
export type Activite = typeof ACTIVITES[number];
export const estActivite = (s: string | undefined): s is Activite => (ACTIVITES as readonly string[]).includes(s ?? '');
export const CLE_ACTIVITES = 'obelisque.activites';

const coupe = (): boolean => typeof location !== 'undefined' && (location.hash === '#test' || /[?&]bench\b/.test(location.search));
function lire(cle: string): string | null { try { return localStorage.getItem(cle); } catch { return null; } }
const gardees = (): string[] => (lire(CLE_ACTIVITES) ?? '').split(/[^a-z]+/).filter(estActivite);

/** Ce qu'un joueur d'avant T1289 a sûrement fait, d'après ce que son téléphone garde déjà. */
function deduites(): Activite[] {
  const out: Activite[] = [], a = lireRecordArc(lire(CLE_RECORD_ARC));
  // l'aide du mur lue (arc-vue.ts) ou un record : il a escaladé l'Arc
  if (Number(lire('obelisque.arc.vu')) > 0 || a.hauteur > 0 || a.montee > 0) out.push('parachute');
  if (lireRecordPigeon(lire(CLE_RECORD_PIGEON)).vu) out.push('pigeon');
  // un record d'une épreuve d'hiver : il est allé à Noël
  if (Object.keys(lireRecords(lire('obelisque.stade.2'))).length) out.push('patin');
  // le Grand Prix n'a pas de record local : il n'en reste qu'un temps qui attend d'être envoyé (envois.ts), comme pour les épreuves d'hiver
  let file: unknown = null; try { file = JSON.parse(lire('obelisque.envois') ?? 'null'); } catch { /* ignoré */ }
  if (file && typeof file === 'object') {
    const cles = Object.keys(file);
    // la clé du Grand Prix (`EPREUVE_GP`) change avec le tracé : celle d'un tracé d'avant compte aussi
    if (cles.some(k => k.startsWith(EPREUVE_GP.slice(0, 3)))) out.push('course');
    // le patinage de vitesse n'est pas dans EPREUVES (shared/vitesse.ts)
    if (cles.some(k => k === VITESSE.id || EPREUVES.some(e => e.id === k))) out.push('patin');
  }
  return out;
}

let trouvees: Set<string> | null = null;
function ecrire(): void {
  if (coupe()) return;
  // un autre onglet a pu en trouver une
  for (const s of gardees()) trouvees!.add(s);
  try { localStorage.setItem(CLE_ACTIVITES, ACTIVITES.filter(a => trouvees!.has(a)).join(' ')); } catch { /* stockage bloqué */ }
}
function memoire(): Set<string> {
  if (trouvees) return trouvees;
  trouvees = new Set(coupe() ? [] : gardees());
  // ce qui est déduit est noté tout de suite : la file des envois se vide
  const neuves = coupe() ? [] : deduites().filter(a => !trouvees!.has(a));
  if (neuves.length) { for (const a of neuves) trouvees.add(a); ecrire(); }
  return trouvees;
}
export const aTrouve = (s: string): boolean => memoire().has(s);
/** La carte ouverte se redessine (carte.ts). */
export const aLaDecouverte: (() => void)[] = [];
export function trouver(a: Activite): void {
  if (memoire().has(a)) return;
  trouvees!.add(a); ecrire();
  for (const f of aLaDecouverte) f();
}
// lu au chargement de la page, avant que le jeu n'envoie les temps qui attendent
memoire();
