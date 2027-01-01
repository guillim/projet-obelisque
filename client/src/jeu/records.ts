// Records absolus (leaderboard, T706) côté jeu : branche les envois (jeu/envois.ts) sur la page, la carte du pseudo et le serveur.
import { entrerait, rang, tableau, type EpreuveRec } from '@shared/records';
import { apiServeur, net } from '../net';
import type { Resultat } from './carte-resultat';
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
/** Le record absolu comme la carte de résultat l'attend : à lire AVANT `envois.noter`, qui peut le remplacer. */
export function avant(id: EpreuveRec): Resultat['absolu'] { const a = absolu(id); return a ? { v: a.t, nom: a.nom } : envois.connu() ? 'aucun' : 'inconnu'; }
/** Le même, face à ce temps : sans trace la course ne compte pas, un temps qui l'aurait battu le rend donc « inconnu », et la carte
 *  n'annonce pas un record que le serveur n'aura jamais. */
export function faceA(id: EpreuveRec, t: number, trace: string | null): Resultat['absolu'] {
  // `rang` : au pigeon, battre le tableau c'est faire plus grand
  const a = avant(id); return trace || (typeof a === 'object' && rang(id, t) >= rang(id, a.v)) ? a : 'inconnu';
}
/** Note mon temps et rend le record absolu d'AVANT, pour la carte. */
export function noter(id: EpreuveRec, t: number, trace: string | null, muet?: boolean): Resultat['absolu'] {
  const a = faceA(id, t, trace); envois.noter(id, t, trace, muet); return a;
}
/** Pigeon et Arc (T1370), `t` null : rien à noter (saut manqué). Tant que le serveur de cette visite n'annonce pas leur tableau (serveur
 *  d'avant, pas de réponse), la carte compare à mon record. La carte du pseudo attend `envois.relancer()`. */
export function noterJeu(id: EpreuveRec, t: number | null, trace: string | null): Resultat['absolu'] {
  const a = t === null ? avant(id) : noter(id, t, trace, true);
  if (!envois.tient(id)) return 'perso';
  // tableau vide et score hors des bornes : il n'entrera jamais, ce n'est pas le premier record
  return t !== null && a === 'aucun' && !entrerait(tableau(), id, 'zz', t) ? 'perso' : a;
}
net.onRecords = l => envois.recevoir(l);
// de retour en ligne ou sur la page : ce qui attend repart sans attendre son heure
if (typeof addEventListener === 'function') {
  addEventListener('online', () => void envois.envoyer());
  addEventListener('visibilitychange', () => { if (!document.hidden) void envois.envoyer(); });
}
