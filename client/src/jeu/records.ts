// Records absolus (leaderboard, T706) côté jeu : branche les envois (jeu/envois.ts) sur la page, la carte du pseudo et le serveur.
import { entrerait, rang, tableau, type EpreuveRec } from '@shared/records';
import { apiServeur, net } from '../net';
import type { Resultat } from './carte-resultat';
import { creerEnvois, type Memoire } from './envois';
import { apresSaisie, demanderPseudo, montrerCode } from './fiche-pseudo';

declare const __BUILD__: string;
/** Sans stockage, ou stockage bloqué par le navigateur (le seul fait de le nommer lève alors une erreur) : rien n'est gardé, le jeu continue. */
function stockage(): Memoire {
  try { if (typeof localStorage !== 'undefined' && localStorage) return localStorage; } catch { /* bloqué */ }
  return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
}
// pigeon et Arc : aucun panneau sur une manche ni sur une carte de résultat, il attend la sortie
let occupe = (): boolean => false; const attente: (() => void)[] = [];
export const occupeTant = (f: () => boolean): void => { occupe = f; };
const aSonHeure = (f: () => void): void => { if (occupe()) attente.push(f); else f(); };
/** Chaque pas : ouvre ce qui attendait. */
export function liberer(): void { if (attente.length && !occupe()) for (const f of attente.splice(0)) f(); }
export const envois = creerEnvois({
  api: typeof location === 'undefined' ? null : apiServeur(location.protocol, location.hostname, location.host),
  memoire: stockage(), aller: (u, o) => fetch(u, o), version: typeof __BUILD__ === 'string' ? __BUILD__ : '?',
  alea: n => crypto.getRandomValues(new Uint8Array(n)),
  plusTard: (f, ms) => { setTimeout(f, ms); },
  demander: pris => aSonHeure(() => apresSaisie(() => demanderPseudo(envois, pris), true)),
  reserve: (nom, code) => aSonHeure(() => apresSaisie(() => montrerCode(nom, code))),
  refuse: () => net.onAvis('temps'),
});
export const absolu = (id: EpreuveRec) => envois.absolu(id);
/** Le record absolu comme la carte de résultat l'attend : à lire AVANT `envois.noter`, qui peut le remplacer. */
export function avant(id: EpreuveRec): Resultat['absolu'] { const a = absolu(id); return a ? { v: a.t, nom: a.nom } : envois.connu() ? 'aucun' : 'inconnu'; }
/** Ce temps, au centième comme au tableau, bat-il ce record ? `id` donne le sens : au pigeon, c'est faire plus grand (`rang`). */
export const bat = (t: number, a: Resultat['absolu'], id: EpreuveRec = 'tour'): boolean => typeof a === 'object' && Math.round(rang(id, t) * 100) < Math.round(rang(id, a.v) * 100);
/** Le même, face à ce temps. Un temps qui le bat le rend « inconnu » quand rien ne prouve le record : sans trace, la course ne compte
 *  pas ; sans réponse du serveur pendant cette visite, le tableau gardé peut être dépassé. */
export function faceA(id: EpreuveRec, t: number, trace: string | null): Resultat['absolu'] {
  const a = avant(id); return (trace && envois.connu()) || (typeof a === 'object' && !bat(t, a, id)) ? a : 'inconnu';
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
