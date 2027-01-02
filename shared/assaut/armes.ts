// L'Assaut des Invalides (T1432) : armes, grenades, articles, prix et argent. Seule source des chiffres.
import type { ArmeId, ArticleId, Camp, GrenadeId, ZoneCorps } from './types';

export interface FicheArme {
  nom: string;
  /** Dégâts d'une balle (ou d'un plomb) au torse, à bout portant, sans gilet. */
  degats: number;
  /** Temps entre deux coups (s). */
  cadence: number;
  /** Tir continu détente tenue ; sinon un coup par appui. */
  auto: boolean;
  chargeur: number;
  reserve: number;
  /** Durée du rechargement (s). */
  recharge: number;
  prix: number;
  /** Prime d'élimination. */
  prime: number;
  /** Perte par mètre : dégâts × exp(−chute × distance). */
  chute: number;
  /** Part des dégâts qui passe le gilet. */
  perce: number;
  /** Vitesse du porteur, en part de la course. */
  allure: number;
  // Demi-angle du cône (rad) : à l'arrêt, ajouté à pleine course, ajouté en l'air, facteur accroupi.
  cone: number; coneCourse: number; coneAir: number; coneAccroupi: number;
  /** Cône à l'arrêt en visant (lunette, épaulé). */
  coneVise: number;
  /** Montée du recul par coup (rad). */
  recul: number;
  /** Balancement latéral du recul (rad). */
  derive: number;
  /** Grossissements de la visée. */
  zoom: readonly number[];
  /** Plombs par coup. */
  plombs: number;
  /** Portée (m). */
  portee: number;
  /** Seul camp qui peut l'acheter. */
  camp?: Camp;
}

function a(f: Partial<FicheArme> & Pick<FicheArme, 'nom' | 'degats' | 'cadence' | 'chargeur' | 'reserve' | 'prix'>): FicheArme {
  return { auto: false, recharge: 2.2, prime: 300, chute: 0.006, perce: 0.6, allure: 0.95, cone: 0.006, coneCourse: 0.05, coneAir: 0.12, coneAccroupi: 0.65, coneVise: 0.004, recul: 0.012, derive: 0.004, zoom: [1.25], plombs: 1, portee: 160, ...f };
}

export const ARMES: Readonly<Record<ArmeId, FicheArme>> = {
  couteau: a({ nom: 'couteau', degats: 40, cadence: 0.5, auto: true, chargeur: 0, reserve: 0, prix: 0, prime: 1500, chute: 0, perce: 0.85, allure: 1, cone: 0, coneCourse: 0, coneAir: 0, coneVise: 0, recul: 0, derive: 0, zoom: [], portee: 1.8 }),
  pistolet: a({ nom: 'pistolet', degats: 28, cadence: 0.16, chargeur: 12, reserve: 48, prix: 200, chute: 0.011, perce: 0.52, allure: 0.98, coneCourse: 0.022, recul: 0.018 }),
  pistolet_lourd: a({ nom: 'pistolet lourd', degats: 54, cadence: 0.3, chargeur: 7, reserve: 35, prix: 700, chute: 0.006, perce: 0.9, allure: 0.96, cone: 0.007, coneCourse: 0.06, recul: 0.06 }),
  pm: a({ nom: 'pistolet-mitrailleur', degats: 25, cadence: 0.075, auto: true, chargeur: 30, reserve: 120, prix: 1250, prime: 600, chute: 0.013, perce: 0.6, allure: 0.97, cone: 0.012, coneCourse: 0.016, coneVise: 0.009, recul: 0.01, derive: 0.006 }),
  pompe: a({ nom: 'fusil à pompe', degats: 17, cadence: 0.9, chargeur: 6, reserve: 30, prix: 1100, prime: 900, recharge: 3, chute: 0.04, perce: 0.55, allure: 0.93, cone: 0.06, coneCourse: 0.015, coneVise: 0.05, coneAccroupi: 0.85, recul: 0.07, plombs: 8, portee: 60 }),
  assaut: a({ nom: "fusil d'assaut", degats: 35, cadence: 0.1, auto: true, chargeur: 30, reserve: 90, prix: 2700, recharge: 2.5, chute: 0.003, perce: 0.775, allure: 0.9, cone: 0.005, coneCourse: 0.07, coneVise: 0.003, recul: 0.016, derive: 0.007, camp: 'attaque' }),
  carabine: a({ nom: 'carabine', degats: 31, cadence: 0.09, auto: true, chargeur: 30, reserve: 90, prix: 2900, recharge: 2.8, chute: 0.0028, perce: 0.72, allure: 0.92, cone: 0.004, coneCourse: 0.06, coneVise: 0.0025, recul: 0.012, derive: 0.005, camp: 'defense' }),
  precision: a({ nom: 'fusil de précision', degats: 112, cadence: 1.4, chargeur: 5, reserve: 20, prix: 4750, prime: 100, recharge: 3.4, chute: 0.001, perce: 0.96, allure: 0.82, cone: 0.07, coneCourse: 0.12, coneVise: 0.0008, coneAccroupi: 0.8, recul: 0.08, zoom: [2.5, 5] }),
};
export const SECONDAIRES: ReadonlySet<ArmeId> = new Set<ArmeId>(['pistolet', 'pistolet_lourd']);

/** Multiplicateur de la zone touchée. */
export const ZONE_DEGATS: Readonly<Record<ZoneCorps, number>> = { tete: 4, torse: 1, ventre: 1.25, jambes: 0.75 };
/** Temps pour sortir l'objet pris en main (s). */
export const SORTIE_ARME = 0.5;

interface FicheGrenade { nom: string; prix: number; max: number; meche: number }
export const GRENADES: Readonly<Record<GrenadeId, FicheGrenade>> = {
  explosive: { nom: 'grenade explosive', prix: 300, max: 1, meche: 1.6 },
  fumigene: { nom: 'grenade fumigène', prix: 300, max: 1, meche: 1.8 },
  aveuglante: { nom: 'grenade aveuglante', prix: 200, max: 2, meche: 1.5 },
};
export const EXPLOSIVE = { degats: 98, rayon: 8, perce: 0.6 };
export const FUMEE = { rayon: 3.6, duree: 15 };
export const ECLAIR = { duree: 3.5, portee: 35 };

/** Armes au sol au plus (en ligne, la page n'en lit pas davantage) : au-delà, la plus ancienne disparaît. */
export const ARMES_SOL_MAX = 64;
export const ARMURE_PRIX = 650, CASQUE_PRIX = 350, KIT_PRIX = 400;
export function prixArticle(q: ArticleId): number {
  if (q === 'armure') return ARMURE_PRIX;
  if (q === 'casque') return CASQUE_PRIX;
  if (q === 'kit') return KIT_PRIX;
  return q === 'explosive' || q === 'fumigene' || q === 'aveuglante' ? GRENADES[q].prix : ARMES[q].prix;
}

export const ARGENT = { depart: 800, max: 16000, victoire: 3250, defaite: 1400, serie: 500, defaiteMax: 3400, pose: 300 };

export const DUREES = { achat: 10, manche: 105, charge: 40, pose: 3.2, desamorcage: 10, desamorcageKit: 5, finManche: 5 };
export const CHARGE = { rayon: 18, degats: 500, portee: 1.6 };
