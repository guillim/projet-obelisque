// Records absolus (leaderboard, T706) : les trois meilleurs temps (ou score, ou hauteur) de chaque épreuve, un par pseudo. Le serveur les tient en base (server/base.ts) ;
// ici les règles partagées : planchers, rangement, jumeaux d'un pseudo. Règles complètes : docs/domaines/reseau.md.
import { cleanName } from './names';
import { MIN_LAP_S } from './proto';
import { courbure, demi, LONGUEUR } from './gp';
import { F1_DRS } from './drs';
import { H_ARC, H_MIN } from './arc';
import { COMBO_MAX, COUPS, DUREE, POINTS, RECHARGE } from './pigeon';

// L'épreuve « meilleur tour » du Grand Prix (T765) : son nom et son temps plancher sont tirés du tracé lui-même, sans aucun chiffre
// recopié. Si le tracé change (longueur ou largeur), le nom change : un tableau neuf s'ouvre tout seul, et les anciens temps restent
// en base sans être montrés (docs/domaines/reseau.md).
/** Le plus court chemin d'un tour (m) : chaque mètre d'axe vu de la corde la plus intérieure de la piste (majorant de ce qu'on gagne). */
let court = 0, large = 0;
for (let s = 0; s < LONGUEUR; s++) { court += Math.max(0, 1 - Math.abs(courbure(s)) * demi(s)); large += demi(s); }
/** Plancher (s) : ce chemin à la pointe de la monoplace volet ouvert, et 5 % de plus (un choc peut pousser au-delà de la pointe). */
export const PLANCHER_GP = Math.floor(court / (1.05 * F1_DRS.maxSpeed));
export const EPREUVE_GP = `gp-${LONGUEUR}-${Math.round(large / 10)}` as `gp-${number}-${number}`;

// T1370 : le pigeon (points, le plus grand gagne) et le saut de l'Arc (hauteur d'ouverture en m, le plus bas gagne, comme dans le jeu).
// Le numéro monte dès que la règle change ce que rend une même suite de gestes (test/jeux-classes.test.ts le voit) : un tableau neuf
// s'ouvre, et une page plus récente que le serveur garde son score en attente au lieu de se le voir refuser.
export const EPREUVE_PIGEON = 'pigeon-1', EPREUVE_SAUT = 'arc-1';
/** Le score le plus haut qu'une manche puisse donner : chaque coup qu'on peut tirer en tête d'un coureur, série au plus haut. */
export const PLAFOND_PIGEON = (COUPS + Math.floor(DUREE / RECHARGE)) * POINTS.court * COMBO_MAX;

/** Épreuves et temps le plus court admis (s) : en dessous, ce n'est pas une vraie course. */
const FIXES = { tour: MIN_LAP_S, sprint: 90, individuelle: 170, groupe: 105, vitesse: 38 } as const;
/** Descente à ski de la Butte (T1248) : 85 % du meilleur temps d'un robot parfait (20,5 s tout droit ; test/bosses.test.ts le recalcule). */
export const PLANCHER_BOSSES = 17;
export type EpreuveRec = keyof typeof FIXES | typeof EPREUVE_GP | 'bosses' | typeof EPREUVE_PIGEON | typeof EPREUVE_SAUT;
// les épreuves neuves en dernier, dans l'ordre où elles sont venues : une page d'avant ignore leurs lignes sans perdre les autres
// pigeon : la plus petite manche qui marque (une épaule) ; Arc : la plus basse ouverture valable
export const PLANCHERS: Record<EpreuveRec, number> = { ...FIXES, [EPREUVE_GP]: PLANCHER_GP, bosses: PLANCHER_BOSSES, [EPREUVE_PIGEON]: POINTS.epaule, [EPREUVE_SAUT]: H_MIN };
/** Épreuves ajoutées après T706 : un serveur d'avant les refuserait pour de bon, la page ne les envoie qu'à un serveur qui les annonce. */
export const RECENTES: readonly EpreuveRec[] = [EPREUVE_GP, 'bosses', EPREUVE_PIGEON, EPREUVE_SAUT];
export const RECORDS_N = 3, TEMPS_MAX = 3600;
/** La plus grande valeur admise : une heure pour un temps. */
export const plafond = (id: EpreuveRec): number => (id === EPREUVE_PIGEON ? PLAFOND_PIGEON : id === EPREUVE_SAUT ? H_ARC : TEMPS_MAX);
/** La valeur mise dans l'ordre du tableau : le plus petit rang gagne (un temps, une hauteur) ; les points du pigeon sont retournés. Le même
 *  ordre est écrit en SQL dans server/base.ts. */
export const rang = (id: string, v: number): number => (id.startsWith('pigeon-') ? -v : v);
export const IDS = Object.keys(PLANCHERS) as EpreuveRec[];
/** Épreuves retirées du jeu : leurs lignes restent en base sans être montrées ; une page d'avant qui envoie encore un temps le voit
 *  accepté et oublié, sans avis de refus ni renvoi (server/leaderboard.ts). « etoiles » : les pièces de la Concorde (T1431). */
export const RETIREES: readonly string[] = ['etoiles'];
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
/** Range un temps, un score ou une hauteur ; vrai si le tableau change. Pseudo refusé, épreuve inconnue ou valeur invraisemblable : rien. */
export function ranger(t: Tableau, id: unknown, nom: unknown, s: unknown): boolean {
  if (typeof id !== 'string' || !IDS.includes(id as EpreuveRec) || typeof s !== 'number' || !(s >= PLANCHERS[id as EpreuveRec] && s <= plafond(id as EpreuveRec))) return false;
  const n = cleanName(nom); if (!n) return false;
  const l = t[id as EpreuveRec], v = Math.round(s * 100) / 100, c = cleNom(n), i = l.findIndex(q => cleNom(q[0]) === c);
  if (i >= 0) { if (rang(id, l[i][1]) <= rang(id, v)) return false; l.splice(i, 1); }
  let k = 0; while (k < l.length && rang(id, l[k][1]) <= rang(id, v)) k++;
  if (k >= RECORDS_N) return false;
  l.splice(k, 0, [n, v]); l.length = Math.min(l.length, RECORDS_N); return true;
}
/** Range des lignes venues d'ailleurs (réseau, mémoire du téléphone), de forme quelconque ; vrai si le tableau change. */
export function rangerTout(t: Tableau, l: unknown): boolean {
  let change = false; if (Array.isArray(l)) for (const q of l.slice(0, IDS.length * (RECORDS_N + 1))) if (Array.isArray(q) && ranger(t, q[0], q[1], q[2])) change = true;
  return change;
}
export const lignes = (t: Tableau): Ligne[] => IDS.flatMap(id => t[id].map(([n, s]): Ligne => [id, n, s]));
