// Les noms affichés de l'Assaut (T1435) : armes, articles, acteurs.
import type { ArticleId, ObjetId } from '@shared/assaut/types';
import { bloc, t, type Cle } from '../langue';

const CLES: Record<ObjetId | ArticleId | 'charge', Cle> = {
  couteau: 'asCouteau', pistolet: 'asPistolet', pistolet_lourd: 'asPistoletLourd', pm: 'asPm', pompe: 'asPompe', assaut: 'asAssaut', carabine: 'asCarabine', precision: 'asPrecision',
  explosive: 'asExplosive', fumigene: 'asFumigene', aveuglante: 'asAveuglante', armure: 'asArmure', casque: 'asCasque', kit: 'asKit', charge: 'asExplosion',
};
export const nomObjet = (o: ObjetId | ArticleId | 'charge'): string => t(CLES[o]);
/** En ligne, une place sans bot est tenue par quelqu'un : le serveur n'envoie pas de pseudo. */
export const nomSoldat = (s: { id: number; bot: boolean }, moi: number): string => s.id === moi ? t('asVous') : t(s.bot ? 'asBot' : 'asJoueur', { n: bloc(String(s.id)) });
export const heure = (s: number): string => { const v = Math.max(0, Math.ceil(s)); return bloc(`${(v / 60) | 0}:${String(v % 60).padStart(2, '0')}`); };
