/* Page de charge (T1100) : la logique, sans rendu ni horloge, donc essayable
   (`test/page-charge.test.ts`). Tout se déduit du journal des paliers déjà mesurés :
   `suite()` dit quoi mesurer ensuite, `bilan()` lit les seuils. Rien d'autre à
   garder en mémoire, et une reprise après rechargement repart du même journal. */

export type Montee = 'triangles' | 'appels' | 'pixels' | 'ombres';
export const MONTEES: readonly Montee[] = ['triangles', 'appels', 'pixels', 'ombres'];

/** Une image « lente » dure plus que ça (ms) ; ça rame au-delà de cette part d'images lentes. */
export const IMAGE_LENTE = 20;
export const PART_LENTE = 0.05;
/** Sous 30 images par seconde : une demi-image de tolérance, un écran calé sur 30 pile n'y est pas. */
export const SOUS_30 = 29.5;
/** Une seule image plus longue que ça arrête la montée (ms) : Safari est sur le point de lâcher. */
export const IMAGE_BLOQUEE = 2000;
/** Un palier (ms) : la première seconde est ignorée. */
export const IGNORE = 1000;
export const MESURE = 3000;
/** Montée rapide : la charge totale est multipliée par ça à chaque palier. */
export const PAS_RAPIDE = 1.35;
/** Paliers fins : on coupe en deux jusqu'à cet écart entre « tient » et « rame ». */
export const FINESSE = 0.05;
/** Refroidissement entre deux montées (ms). */
export const PAUSE = 45_000;
/** Le budget du jeu (CLAUDE.md, § 7) : ne change pas sans l'accord du propriétaire. */
export const BUDGET = { triangles: 350_000, appels: 150 } as const;
/** Plafonds de sécurité, charge totale de la montée (les ombres se comptent en appels). */
export const PLAFOND: Record<Montee, number> = { triangles: 4_000_000, appels: 4_000, pixels: 8_300_000, ombres: 3_000 };

export interface Mesure {
  /** Images comptées, images par seconde, part d'images lentes, plus longue image (ms). */
  n: number; ips: number; lentes: number; pire: number;
}
export interface Palier extends Mesure {
  /** Unités ajoutées à la scène, et passage (1, ou 2 pour confirmer). */
  k: number; passage: 1 | 2;
  /** Réellement dessinés, ombres comprises. */
  triangles: number; appels: number; pixels: number;
}
/** La charge d'une montée : `base + k × unite`, jusqu'à `max` unités ajoutées. */
export interface Axe { base: number; unite: number; max: number }

/** Pourquoi une montée s'est arrêtée. */
export type Fin =
  | 'seuils' // les deux seuils sont trouvés
  | 'plafond' // plafond de sécurité atteint
  | 'base' // la scène normale ne tient pas 60
  | 'bloque' // une image de plus de 2 s
  | 'stop' // bouton Stop
  | 'fond' // onglet passé en arrière-plan, ou page quittée
  | 'recharge' // Safari a rechargé la page
  | 'contexte'; // Safari a repris la carte graphique

/** `coupe` : le palier (en unités) pendant lequel la page a été perdue. */
/** `force` : la scène normale rame, mais on cherche quand même le seuil de 30. */
export interface Journal { axe: Axe | null; paliers: Palier[]; fin: Fin | null; coupe?: number; force?: boolean }
export const journalVide = (): Journal => ({ axe: null, paliers: [], fin: null });

/** Résume les durées d'images (ms) d'un palier. */
export function mesurer(durees: readonly number[]): Mesure {
  let somme = 0, lentes = 0, pire = 0;
  for (const d of durees) { somme += d; if (d > IMAGE_LENTE) lentes++; if (d > pire) pire = d; }
  const n = durees.length;
  return { n, ips: somme > 0 ? (n * 1000) / somme : 0, lentes: n ? lentes / n : 1, pire };
}
export const rame = (m: Mesure) => m.lentes > PART_LENTE;
export const sous30 = (m: Mesure) => m.ips < SOUS_30;

/** Un palier en cours : on lui donne l'heure de chaque image, il dit quand il a fini. */
export class Echantillon {
  readonly durees: number[] = [];
  bloque = false;
  private debut = -1;
  private prec = -1;
  constructor(private readonly ignore = IGNORE, private readonly duree = MESURE) {}
  /** Vrai quand le palier est fini (ou bloqué). */
  image(t: number): boolean {
    if (this.debut < 0) { this.debut = this.prec = t; return false; }
    const d = t - this.prec, compte = this.prec - this.debut >= this.ignore;
    this.prec = t;
    if (compte) this.durees.push(d);
    if (d > IMAGE_BLOQUEE) this.bloque = true;
    return this.bloque || t - this.debut >= this.ignore + this.duree;
  }
}

export const charge = (axe: Axe, k: number) => axe.base + k * axe.unite;

/** Prépare une montée à partir de ce que dessine la scène normale. */
export function axeDe(m: Montee, base: number, unite: number, maxObjets = Infinity): Axe {
  return { base, unite, max: Math.max(1, Math.min(maxObjets, Math.floor((PLAFOND[m] - base) / unite))) };
}

const rapide = (axe: Axe, k: number) =>
  Math.min(axe.max, Math.max(k + 1, Math.round((charge(axe, k) * PAS_RAPIDE - axe.base) / axe.unite)));

type Critere = (m: Mesure) => boolean;
/** Un défaut ne compte que vu aux deux passages du même palier. */
const confirme = (p: readonly Palier[], k: number, c: Critere) => {
  const passages = p.filter((x) => x.k === k);
  return passages.length > 1 && passages.every(c);
};
/** Le passage qui décide : le second s'il existe. */
const decisif = (p: readonly Palier[], k: number) => p.filter((x) => x.k === k).pop() ?? null;

function reperes(p: readonly Palier[]) {
  const ks = [...new Set(p.map((x) => x.k))].sort((a, b) => a - b);
  const mauvais = ks.find((k) => confirme(p, k, rame));
  const bons = ks.filter((k) => decisif(p, k) && !confirme(p, k, rame) && (mauvais === undefined || k < mauvais)
    // un palier vu une seule fois, et mauvais, n'est pas encore jugé
    && !(p.filter((x) => x.k === k).length === 1 && rame(decisif(p, k)!)));
  return { ks, mauvais, bon: bons.length ? bons[bons.length - 1] : undefined, bas: ks.find((k) => confirme(p, k, sous30)) };
}

export type Phase = 'base' | 'rapide' | 'fin' | 'vers30';
export type Suite = { fin: Fin } | { fin: null; k: number; passage: 1 | 2; phase: Phase };

/** Le prochain palier d'une montée, ou sa fin. */
export function suite(j: Journal): Suite {
  if (j.fin) return { fin: j.fin };
  const p = j.paliers, der = p[p.length - 1];
  if (!der || !j.axe) return { fin: null, k: 0, passage: 1, phase: 'base' };
  const { ks, mauvais, bon, bas } = reperes(p), axe = j.axe;
  const phase: Phase = der.k === 0 ? 'base' : mauvais === undefined ? 'rapide' : der.k < mauvais ? 'fin' : 'vers30';
  // une fois le seuil de 60 dépassé, tout rame : seul le passage sous 30 reste à confirmer
  const douteux = mauvais !== undefined && der.k > mauvais ? sous30(der) : rame(der);
  if (der.passage === 1 && douteux) return { fin: null, k: der.k, passage: 2, phase };
  if (mauvais === 0 && !j.force) return { fin: 'base' };
  const haut = ks[ks.length - 1];
  if (mauvais === undefined) {
    return haut >= axe.max ? { fin: 'plafond' } : { fin: null, k: rapide(axe, haut), passage: 1, phase: 'rapide' };
  }
  const g = bon ?? 0;
  if (mauvais - g > 1 && ((mauvais - g) * axe.unite) / charge(axe, mauvais) > FINESSE) {
    return { fin: null, k: Math.round((g + mauvais) / 2), passage: 1, phase: 'fin' };
  }
  if (bas !== undefined) return { fin: 'seuils' };
  return haut >= axe.max ? { fin: 'plafond' } : { fin: null, k: rapide(axe, haut), passage: 1, phase: 'vers30' };
}

export interface Bilan {
  base: Palier | null;
  /** Dernière charge qui tient 60, première qui rame. */
  tient: Palier | null; rame: Palier | null;
  /** Premier palier sous 30, et le dernier palier au-dessus. */
  avant30: Palier | null; sous30: Palier | null;
  /** Le dernier palier mesuré jusqu'au bout. */
  dernier: Palier | null;
}
export function bilan(j: Journal): Bilan {
  const p = j.paliers, { ks, mauvais, bon, bas } = reperes(p);
  const de = (k: number | undefined) => (k === undefined ? null : decisif(p, k));
  return {
    base: de(0), tient: de(bon), rame: de(mauvais), sous30: de(bas),
    avant30: bas === undefined ? null : de(ks.filter((k) => k < bas).pop()),
    dernier: p[p.length - 1] ?? null,
  };
}

/** L'état de la scène normale avant de commencer : tient-elle 60 images par seconde ? */
export type Depart = 'ok' | 'economie' | 'lent';
export function depart(passages: readonly Mesure[]): Depart {
  if (passages.some((m) => !rame(m))) return 'ok';
  // bridé à 30 pile : le mode économie d'énergie, ou une page que Safari n'a pas vue touchée
  return passages.every((m) => m.ips > 27 && m.ips < 33) ? 'economie' : 'lent';
}

/** Le test de chaleur : 70 % de la charge totale qui tient, jamais moins que la scène normale. */
export const PART_CHALEUR = 0.7;
export const MINUTES_CHALEUR = 10;
export function chargeChaleur(j: Journal): number | null {
  const t = bilan(j).tient;
  return t && j.axe ? Math.max(0, Math.round((charge(j.axe, t.k) * PART_CHALEUR - j.axe.base) / j.axe.unite)) : null;
}

/** Durée d'un test complet (ms), pour l'annoncer : autant de paliers que le demande une chute
    régulière du 60 vers le 30, `seuil` fois la charge normale. */
export function dureeEstimee(bases: Record<Montee, number>, seuil: number): number {
  let total = 0;
  for (const m of MONTEES) {
    const j: Journal = { axe: axeDe(m, bases[m], bases[m] / 100), paliers: [], fin: null };
    for (let s = suite(j); s.fin === null; s = suite(j)) {
      const x = charge(j.axe!, s.k) / (bases[m] * seuil), ips = x <= 1 ? 60 : 60 / x;
      j.paliers.push({ k: s.k, passage: s.passage, n: 180, ips, lentes: x <= 1 ? 0 : 1, pire: 1000 / ips, triangles: 0, appels: 0, pixels: 0 });
      total += IGNORE + MESURE;
    }
  }
  return total + (MONTEES.length - 1) * PAUSE;
}
