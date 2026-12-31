// T753 (owner, 29 déc. : « les bugs doivent avoir une raison ») : pourquoi une téléportation a échoué, en mots de joueur, et la
// raison technique pour le rapport copié. Pur : ni page ni monde.

import { t, type Cle } from './langue';

/** horsligne, reseau (rien ne vient), lent (ça vient, mais pas assez vite), refus (le serveur répond une erreur), interrompu (chargement
 *  abandonné en route : app quittée…), appareil (arrivé mais pas monté à temps), absent (la
 *  publication n'a plus ce paquet), manquant (de même, et la version publiée est bien la nôtre), ancienne (et la version publiée est une autre), serveur (en ligne, il n'a pas ce lieu), page
 *  (cette page n'a pas les lieux), sol (nulle part où poser les pieds), autre. */
export type Quoi = 'horsligne' | 'reseau' | 'lent' | 'refus' | 'interrompu' | 'appareil' | 'absent' | 'manquant' | 'ancienne' | 'serveur' | 'page' | 'sol' | 'autre';
export interface Panne { quoi: Quoi; technique: string; /** Même le départ n'a pas rouvert : on est au départ habituel. */ auDepart?: boolean }

const TEXTES: Record<Exclude<Quoi, 'autre'>, Cle> = {
  horsligne: 'raisonHorsLigne', reseau: 'raisonReseau', lent: 'raisonLent', refus: 'raisonRefus', interrompu: 'raisonInterrompu',
  appareil: 'raisonAppareil', absent: 'raisonAbsent', manquant: 'raisonManquant',
  ancienne: 'raisonAncienne', serveur: 'raisonServeur', page: 'raisonPage', sol: 'raisonSol',
};
/** La raison technique, raccourcie pour tenir à l'écran. */
const COURT = 40;
/** Le remède est de recharger le jeu. */
export const aRecharger = (p: Panne): boolean => p.quoi === 'absent' || p.quoi === 'ancienne';
export function messagePanne(p: Panne): string {
  const raison = p.quoi === 'autre' ? t('raisonAutre', { detail: p.technique.slice(0, COURT) || t('raisonInconnue') }) : t(TEXTES[p.quoi]);
  const message = t('raisonImpossible', { raison });
  return p.auDepart ? t('raisonRetour', { message }) : message;
}

/** Les messages d'un `fetch` sans réponse, selon le navigateur (Chrome, Safari, Firefox). */
const RESEAU = /failed to fetch|load failed|networkerror|network error|connection was lost|error in input stream/i;
/** La panne d'une zone qui ne s'est pas ouverte : son état et sa raison au moment de l'échec (client/src/zones/). */
export function panneZone(z: { nom: string; etat: string; raison: string; recu?: number; enMain?: boolean }, horsLigne: boolean): Panne {
  const r = z.raison, technique = `${z.nom} ${z.etat}${r ? ` (${r})` : ''}`, p = (quoi: Quoi): Panne => ({ quoi, technique });
  const statut = /^paquet absent \((\d+)\)/.exec(r)?.[1];
  if (statut) return p(statut === '404' || statut === '410' ? 'absent' : 'refus');
  if (r === 'pas de paquet ici') return p('page');
  // le chantier commence une fois tout reçu : le réseau n'y est pour rien
  if (z.etat === 'chantier') return p('appareil');
  // T755 : paquet en main (du cache, sans un octet du réseau) et pas décodé à temps : de même
  if (z.enMain && (z.etat === 'charge' || r.startsWith('rien reçu'))) return p('appareil');
  if (horsLigne) return p('horsligne');
  if (RESEAU.test(r)) return p('reseau');
  // pas un octet : ce n'est pas de la lenteur
  if (z.etat === 'charge' && z.recu === 0) return p('reseau');
  if (z.etat === 'charge' || r.startsWith('rien reçu')) return p('lent');
  if (z.etat === 'repos' || r === 'abandonné') return p('interrompu');
  return { quoi: 'autre', technique: r || technique };
}

const VERSION = /^[0-9a-f]{7,40}$/;
/** Un paquet introuvable (404) : selon la version publiée (version.txt, T317 ; '' si elle n'est pas venue), recharger est le remède
 *  ('ancienne'), n'en est pas un ('manquant', T755), ou on ne sait pas ('absent'). Les autres pannes ne changent pas. */
export function selonVersion(p: Panne, publiee: string, page: string): Panne {
  if (p.quoi !== 'absent' || !VERSION.test(publiee) || !VERSION.test(page)) return p;
  return { ...p, quoi: publiee === page ? 'manquant' : 'ancienne' };
}
