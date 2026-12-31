// Comptage anonyme des joueurs (T970) : au départ d'une partie, « jamais venu, premier passage du jour ou déjà passé » et le mode ;
// à chaque fois que la page est cachée ou quittée, les secondes passées à l'écran depuis l'envoi d'avant. Le téléphone ne garde que
// le jour de sa dernière partie. Page publique seulement ; rien n'est attendu, rien dans la boucle de rendu.
import { jourParis, PAGE_HOTE, STATS_DUREE_MAX, type Mode, type Venue } from '@shared/proto';
import { apiServeur } from '../net';
import type { Memoire } from './envois';

export const JOUR = 'obelisque.jour';
export interface MondeComptage {
  /** Adresse HTTP du serveur, ou null : rien n'est compté. */
  api: string | null;
  memoire(): Memoire;
  aller: typeof fetch;
  /** Heure du calendrier, et horloge monotone (ms). */
  date(): number;
  horloge(): number;
  cachee(): boolean;
}

export function creerComptage(m: MondeComptage) {
  let partie = false, depuis: number | null = null, reste = 0, compte = 0;
  // corps en texte simple : pas de requête préalable du navigateur, l'envoi part même d'une page qu'on ferme (`keepalive`)
  const envoyer = (o: object) => m.aller(m.api + '/stats', { method: 'POST', body: JSON.stringify(o), keepalive: true, credentials: 'omit', cache: 'no-store' })
    .then(r => r.ok, () => false);
  const lire = (): string | null => { try { return m.memoire().getItem(JOUR); } catch { return null; } };
  const ecrire = (v: string | null) => { try { if (v === null) m.memoire().removeItem(JOUR); else m.memoire().setItem(JOUR, v); } catch { /* ignoré */ } };
  return {
    /** La partie commence (une fois par page). */
    partie(mode: Mode): void {
      if (!m.api || partie) return;
      partie = true;
      if (!m.cachee()) depuis = m.horloge();
      const avant = lire(), jour = jourParis(m.date()), v: Venue = avant === null ? 'nouveau' : avant === jour ? 'repasse' : 'jour';
      ecrire(jour);
      // pas arrivé (serveur d'avant, hors ligne) : le téléphone oublie, la prochaine partie le comptera
      void envoyer({ v, m: mode }).then(arrive => { if (!arrive) ecrire(avant); });
    },
    /** La page est cachée ou quittée : ce qui a été joué depuis la dernière fois part, une seule fois. */
    cacher(): void {
      if (depuis === null) return;
      reste += (m.horloge() - depuis) / 1000; depuis = null;
      const d = Math.min(Math.floor(reste), STATS_DUREE_MAX - compte);
      if (d < 1) return;
      reste -= Math.floor(reste); compte += d;
      void envoyer({ d });
    },
    revenir(): void { if (partie && depuis === null && !m.cachee()) depuis = m.horloge(); },
  };
}

/** La page publique, ouverte par une personne (pas un navigateur piloté par un script). */
export const comptee = (protocole: string, hote: string, pilote: boolean): boolean => protocole === 'https:' && hote === PAGE_HOTE && !pilote;
export const comptage = creerComptage({
  api: typeof location !== 'undefined' && comptee(location.protocol, location.hostname, !!navigator.webdriver) ? apiServeur(location.protocol, location.hostname, location.host) : null,
  memoire: () => localStorage, aller: (u, o) => fetch(u, o), date: () => Date.now(), horloge: () => performance.now(), cachee: () => document.hidden,
});
if (typeof addEventListener === 'function' && typeof document !== 'undefined') {
  addEventListener('visibilitychange', () => { if (document.hidden) comptage.cacher(); else comptage.revenir(); });
  addEventListener('pagehide', () => comptage.cacher());
  addEventListener('pageshow', () => comptage.revenir());
}
