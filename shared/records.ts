// Records absolus (leaderboard, T706) : les trois meilleurs temps de chaque épreuve, un par pseudo. Le serveur les tient en base (server/base.ts) ;
// ici les règles partagées : planchers, rangement, jumeaux d'un pseudo. Règles complètes : docs/domaines/reseau.md.
import { cleanName } from './names';
import { MIN_LAP_S } from './proto';
import { courbure, demi, LONGUEUR } from './gp';
import { F1_DRS } from './drs';

// L'épreuve « meilleur tour » du Grand Prix (T765) : son nom et son temps plancher sont tirés du tracé lui-même, sans aucun chiffre
// recopié. Si le tracé change (longueur ou largeur), le nom change : un tableau neuf s'ouvre tout seul, et les anciens temps restent
// en base sans être montrés (docs/domaines/reseau.md).
/** Le plus court chemin d'un tour (m) : chaque mètre d'axe vu de la corde la plus intérieure de la piste (majorant de ce qu'on gagne). */
let court = 0, large = 0;
for (let s = 0; s < LONGUEUR; s++) { court += Math.max(0, 1 - Math.abs(courbure(s)) * demi(s)); large += demi(s); }
/** Plancher (s) : ce chemin à la pointe de la monoplace volet ouvert, et 5 % de plus (un choc peut pousser au-delà de la pointe). */
export const PLANCHER_GP = Math.floor(court / (1.05 * F1_DRS.maxSpeed));
export const EPREUVE_GP = `gp-${LONGUEUR}-${Math.round(large / 10)}` as `gp-${number}-${number}`;

/** Épreuves et temps le plus court admis (s) : en dessous, ce n'est pas une vraie course. */
const FIXES = { tour: MIN_LAP_S, etoiles: 10, sprint: 90, individuelle: 170, groupe: 105, vitesse: 38 } as const;
/** Descente à ski de la Butte (T1248) : 85 % du meilleur temps d'un robot parfait (20,5 s tout droit ; test/bosses.test.ts le recalcule). */
export const PLANCHER_BOSSES = 17;
export type EpreuveRec = keyof typeof FIXES | typeof EPREUVE_GP | 'bosses';
// les épreuves neuves en dernier, dans l'ordre où elles sont venues : une page d'avant ignore leurs lignes sans perdre les autres
export const PLANCHERS: Record<EpreuveRec, number> = { ...FIXES, [EPREUVE_GP]: PLANCHER_GP, bosses: PLANCHER_BOSSES };
/** Épreuves ajoutées après T706 : un serveur d'avant les refuserait pour de bon, la page ne les envoie qu'à un serveur qui les annonce. */
export const RECENTES: readonly EpreuveRec[] = [EPREUVE_GP, 'bosses'];
export const RECORDS_N = 3, TEMPS_MAX = 3600;
export const IDS = Object.keys(PLANCHERS) as EpreuveRec[];
/** Par épreuve, du meilleur au moins bon : [pseudo, secondes], un pseudo une seule fois. */
export type Tableau = Record<EpreuveRec, [string, number][]>;
export type Ligne = [EpreuveRec, string, number];
export const tableau = (): Tableau => Object.fromEntries(IDS.map(id => [id, []])) as unknown as Tableau;

// Lettres jumelles : elles se lisent pareil au-dessus d'une tête (grec, cyrillique, barrées, chiffres)
const JUMELLES: Record<string, string> = {
  '0': 'o', '1': 'l', i: 'l', 'ı': 'l', 'ł': 'l', 'ø': 'o', 'đ': 'd', 'ħ': 'h', 'а': 'a', 'в': 'b', 'е': 'e', 'к': 'k', 'м': 'm', 'н': 'h', 'о': 'o', 'р': 'p',
  'с': 'c', 'т': 't', 'у': 'y', 'х': 'x', 'ѕ': 's', 'і': 'l', 'ј': 'j', 'ԁ': 'd', 'α': 'a', 'β': 'b', 'ε': 'e', 'ι': 'l', 'κ': 'k', 'ν': 'v', 'ο': 'o', 'ρ': 'p', 'τ': 't', 'υ': 'u', 'χ': 'x',
};
/** Ce qui fait qu'un pseudo est « le même » qu'un autre : ni majuscules, ni accents, ni espaces, tirets ou apostrophes, ni lettres jumelles. */
export const cleNom = (nom: string): string => [...nom.normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()].map(c => JUMELLES[c] ?? c).join('');
/** Ce temps entrerait-il au tableau ? (sans le changer) */
export function entrerait(t: Tableau, id: EpreuveRec, nom: string, s: number): boolean {
  const copie = tableau(); copie[id] = [...t[id]]; return ranger(copie, id, nom, s);
}
/** Range un temps ; vrai si le tableau change. Pseudo refusé, épreuve inconnue ou temps invraisemblable : rien. */
export function ranger(t: Tableau, id: unknown, nom: unknown, s: unknown): boolean {
  if (typeof id !== 'string' || !IDS.includes(id as EpreuveRec) || typeof s !== 'number' || !(s >= PLANCHERS[id as EpreuveRec] && s <= TEMPS_MAX)) return false;
  const n = cleanName(nom); if (!n) return false;
  const l = t[id as EpreuveRec], v = Math.round(s * 100) / 100, c = cleNom(n), i = l.findIndex(q => cleNom(q[0]) === c);
  if (i >= 0) { if (l[i][1] <= v) return false; l.splice(i, 1); }
  let k = 0; while (k < l.length && l[k][1] <= v) k++;
  if (k >= RECORDS_N) return false;
  l.splice(k, 0, [n, v]); l.length = Math.min(l.length, RECORDS_N); return true;
}
/** Range des lignes venues d'ailleurs (réseau, mémoire du téléphone), de forme quelconque ; vrai si le tableau change. */
export function rangerTout(t: Tableau, l: unknown): boolean {
  let change = false; if (Array.isArray(l)) for (const q of l.slice(0, IDS.length * (RECORDS_N + 1))) if (Array.isArray(q) && ranger(t, q[0], q[1], q[2])) change = true;
  return change;
}
export const lignes = (t: Tableau): Ligne[] => IDS.flatMap(id => t[id].map(([n, s]): Ligne => [id, n, s]));
