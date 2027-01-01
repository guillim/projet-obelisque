// Les noms affichés de l'Assaut (T1435) : armes, articles, acteurs.
import type { ArticleId, ObjetId } from '@shared/assaut/types';
import { bloc, t, type Cle } from '../langue';

const CLES: Record<ObjetId | ArticleId | 'charge', Cle> = {
  couteau: 'asCouteau', pistolet: 'asPistolet', pistolet_lourd: 'asPistoletLourd', pm: 'asPm', pompe: 'asPompe', assaut: 'asAssaut', carabine: 'asCarabine', precision: 'asPrecision',
  explosive: 'asExplosive', fumigene: 'asFumigene', aveuglante: 'asAveuglante', armure: 'asArmure', casque: 'asCasque', kit: 'asKit', charge: 'asExplosion',
};
export const nomObjet = (o: ObjetId | ArticleId | 'charge'): string => t(CLES[o]);
export const nomSoldat = (id: number, moi: number): string => id === moi ? t('asVous') : t('asBot', { n: bloc(String(id)) });
export const heure = (s: number): string => { const v = Math.max(0, Math.ceil(s)); return bloc(`${(v / 60) | 0}:${String(v % 60).padStart(2, '0')}`); };
