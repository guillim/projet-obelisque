// T314 : ce qu'une PERSONNE garde d'une rencontre à l'autre : son caractère et ses souvenirs. Attaché à la personne et non à la place
// qu'elle occupe parmi les promeneurs (une place de réserve du concert change d'occupant) : la fiche suit la personne, et l'on se souvient
// d'un promeneur par sa fiche, jamais par son rang. Aucune dépendance : esprit.ts en crée une par esprit.

/** Caractère : C_GARDE (vendeur, place de réserve sans identité) garde la conduite d'avant T314. */
export const C_GARDE = 0, C_PEUREUX = 1, C_BAGARREUR = 2, C_ORDINAIRE = 3;
export const MAUVAIS_T = 180;            // s : un mauvais souvenir, compté depuis le dernier coup
export const BON_T = 300;                // s : un bon souvenir, compté depuis la fin de l'amitié
export const SOUVENIRS_MAX = 4;          // par personne : le plus ancien cède la place
/** De qui l'on se souvient : une fiche (promeneur), ou la clé d'un joueur (< 0 : moi, ou un autre joueur), qui ne change pas. */
export type Auteur = Personne | number;
/** t : secondes restantes ; vu : s avant de pouvoir le reconnaître de nouveau ; loin : il s'est éloigné depuis la dernière rencontre. */
export interface Souvenir { qui: Auteur; coups: number; bon: boolean; t: number; vu: number; loin: boolean }
export interface Personne { caractere: number; souvenirs: Souvenir[] }
export function makePersonne(caractere = C_GARDE): Personne { return { caractere, souvenirs: [] }; }

export function souvenirDe(p: Personne, qui: Auteur): Souvenir | null { for (const s of p.souvenirs) if (s.qui === qui) return s; return null; }
function noter(p: Personne, qui: Auteur): Souvenir {
  let s = souvenirDe(p, qui);
  if (!s) {
    s = { qui, coups: 0, bon: false, t: 0, vu: 0, loin: false };
    if (p.souvenirs.length >= SOUVENIRS_MAX) { let k = 0; for (let j = 1; j < p.souvenirs.length; j++) if (p.souvenirs[j].t < p.souvenirs[k].t) k = j; p.souvenirs.splice(k, 1); }
    p.souvenirs.push(s);
  }
  return s;
}
/** `qui` vient de l'agresser : mauvais souvenir (un bon est effacé), un coup de plus au compte. */
export function retenirCoup(p: Personne, qui: Auteur): Souvenir { const s = noter(p, qui); s.bon = false; s.coups++; s.t = MAUVAIS_T; s.loin = false; return s; }
/** `qui` l'a câliné : bon souvenir ; un mauvais devient bon (la paix). */
export function retenirCalin(p: Personne, qui: Auteur): Souvenir { const s = noter(p, qui); s.bon = true; s.coups = 0; s.t = BON_T; s.loin = false; return s; }
export function oublier(p: Personne, qui?: Auteur): void {
  if (qui === undefined) p.souvenirs.length = 0;
  else for (let j = p.souvenirs.length - 1; j >= 0; j--) if (p.souvenirs[j].qui === qui) p.souvenirs.splice(j, 1);
}
/** Le temps passe sur les souvenirs ; `garde` : celui dont le temps ne court pas (la personne dont on est l'ami). */
export function vieillir(p: Personne, dt: number, garde?: Auteur): void {
  for (let j = p.souvenirs.length - 1; j >= 0; j--) {
    const s = p.souvenirs[j]; if (s.vu > 0) s.vu -= dt;
    if (s.qui === garde && s.bon) s.t = BON_T; else if ((s.t -= dt) <= 0) p.souvenirs.splice(j, 1);
  }
}
