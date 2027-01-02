// T1440 : ce téléphone a-t-il déjà joué ? Lu au chargement de la page, avant que la partie n'écrive quoi que ce soit (main.ts importe ce
// module en tête ; il n'importe rien). Les pages « #test », « #boucle » et le banc ne lisent ni n'écrivent ; stockage bloqué : la mémoire de la page.
export const CLE_DEBUT = 'obelisque.debut';
// clés écrites sans que l'on ait joué : réglage de l'écran de chargement, tableau du serveur lu à l'accueil, carte de rechargement
const SANS_JEU = ['finesse', 'charge', 'leaderboard', 'absolus', 'recharger'].map(k => 'obelisque.' + k);

export interface Cles { length: number; key(i: number): string | null }
/** Aucune partie gardée : ni repère des premiers pas, ni lieu, pseudo, record, activité, visite… */
export function estNeuf(s: Cles): boolean {
  for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k?.startsWith('obelisque.') && !SANS_JEU.includes(k)) return false; }
  return true;
}
export const coupe = (hash: string, search: string): boolean => hash === '#test' || hash.startsWith('#boucle') || /[?&]bench\b/.test(search);

const sansPage = typeof location === 'undefined' || coupe(location.hash, location.search);
export const NEUF: boolean = !sansPage && (() => { try { return estNeuf(localStorage); } catch { return true; } })();
export function noterDebut(): void { if (!sansPage) try { localStorage.setItem(CLE_DEBUT, '1'); } catch { /* stockage bloqué */ } }
