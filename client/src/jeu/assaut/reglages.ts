// Réglages et record de l'Assaut (T1435), gardés sur le téléphone seulement ; stockage bloqué : la mémoire de la session.
import type { Niveau } from '@shared/assaut/types';

export const CLE_ASSAUT = 'obelisque.assaut';
export interface Reglages {
  niveau: Niveau;
  /** Facteurs de la visée au doigt ou à la souris, au regard libre et en visant. */
  sens: number; sensViser: number;
  tirAuto: boolean; feuGauche: boolean;
  /** Record personnel : éliminations et manches gagnées en une partie. */
  tues: number; manches: number;
}
const defaut = (): Reglages => ({ niveau: 'normal', sens: 1, sensViser: 1, tirAuto: false, feuGauche: false, tues: 0, manches: 0 });

export function lireReglages(s: string | null): Reglages {
  const r = defaut();
  let v: unknown = null; try { v = JSON.parse(s ?? 'null'); } catch { /* ignoré */ }
  if (!v || typeof v !== 'object') return r;
  const o = v as Record<string, unknown>;
  if (o.niveau === 'facile' || o.niveau === 'normal' || o.niveau === 'difficile') r.niveau = o.niveau;
  for (const k of ['sens', 'sensViser'] as const) if (typeof o[k] === 'number') r[k] = Math.min(3, Math.max(0.3, o[k] as number));
  for (const k of ['tirAuto', 'feuGauche'] as const) if (typeof o[k] === 'boolean') r[k] = o[k] as boolean;
  for (const k of ['tues', 'manches'] as const) if (typeof o[k] === 'number' && (o[k] as number) > 0) r[k] = Math.floor(o[k] as number);
  return r;
}
let memoire: string | null = null;
export function chargerReglages(): Reglages {
  try { return lireReglages(localStorage.getItem(CLE_ASSAUT) ?? memoire); } catch { return lireReglages(memoire); }
}
export function garderReglages(r: Reglages): void {
  memoire = JSON.stringify(r);
  try { localStorage.setItem(CLE_ASSAUT, memoire); } catch { /* ignoré */ }
}
