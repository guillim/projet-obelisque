// Records absolus (leaderboard, T706) côté jeu : branche les envois (jeu/envois.ts) sur la page, la carte du pseudo et le serveur.
import { EPREUVE_PIGEON, EPREUVE_SAUT, type EpreuveRec } from '@shared/records';
import { apiServeur, net } from '../net';
import { creerEnvois, type Memoire } from './envois';
import { demanderPseudo, montrerCode } from './fiche-pseudo';

declare const __BUILD__: string;
/** Sans stockage, ou stockage bloqué par le navigateur (le seul fait de le nommer lève alors une erreur) : rien n'est gardé, le jeu continue. */
function stockage(): Memoire {
  try { if (typeof localStorage !== 'undefined' && localStorage) return localStorage; } catch { /* bloqué */ }
  return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
}
export const envois = creerEnvois({
  api: typeof location === 'undefined' ? null : apiServeur(location.protocol, location.hostname, location.host),
  memoire: stockage(), aller: (u, o) => fetch(u, o), version: typeof __BUILD__ === 'string' ? __BUILD__ : '?',
  alea: n => crypto.getRandomValues(new Uint8Array(n)),
  plusTard: (f, ms) => { setTimeout(f, ms); },
  demander: pris => demanderPseudo(envois, pris),
  reserve: montrerCode,
  refuse: () => net.onAvis('temps'),
});
export const absolu = (id: EpreuveRec) => envois.absolu(id);
/** T1370 : le record de tous les joueurs d'un jeu, et de qui : `valeur` en points pour le pigeon (le plus grand), en mètres d'ouverture
 *  pour le saut de l'Arc (le plus bas). Null tant que le serveur n'a rien dit (artefact, hors ligne, serveur d'avant, personne encore). */
export function recordAbsolu(jeu: 'pigeon' | 'arc'): { nom: string; valeur: number } | null {
  const a = envois.absolu(jeu === 'pigeon' ? EPREUVE_PIGEON : EPREUVE_SAUT);
  return a && { nom: a.nom, valeur: a.t };
}
/** Mon dernier tour en voiture vient de battre le record absolu (affiché le temps de l'éclair du chrono). */
export const neuf = { tour: false };
export const noter = (id: EpreuveRec, t: number, trace: string | null, muet?: boolean): boolean => envois.noter(id, t, trace, muet);
net.onRecords = l => envois.recevoir(l);
// de retour en ligne ou sur la page : ce qui attend repart sans attendre son heure
if (typeof addEventListener === 'function') {
  addEventListener('online', () => void envois.envoyer());
  addEventListener('visibilitychange', () => { if (!document.hidden) void envois.envoyer(); });
}
