/* Page de charge (T1100) : le carnet gardé sur le téléphone. Chaque palier est noté
   AVANT de commencer (`enCours`) et après : si Safari recharge la page faute de
   mémoire, `enCours` est resté, et l'on sait où c'est arrivé. Quitter la page ou
   l'onglet l'efface proprement (`finir`), donc ne passe pas pour une panne. */
import { MONTEES, journalVide, type Axe, type Fin, type Journal, type Montee, type Palier } from './paliers';

// « obelisque.charge » est déjà la clé de l'écran de chargement du jeu, qui tourne dans la même page
export interface Stock { getItem(c: string): string | null; setItem(c: string, v: string): void; removeItem(c: string): void }
export const CLE = 'obelisque.palier';
export const CLE_APPAREIL = 'obelisque.palier.appareil';

export interface Appareil { modele: string; ios: string }
export interface Chaleur { montee: Montee; k: number; minutes: Palier[]; fin: Fin | 'complet' | null }
export interface Essai {
  v: 1;
  build: string;
  /** Date du départ, ISO. */
  debut: string;
  appareil: Appareil;
  /** Faux sur un ordinateur : ses chiffres ne valent rien pour un iPhone. */
  iphone: boolean;
  navigateur: string;
  carte: string;
  /** Finesse choisie par le jeu (pixels rendus par point), et paquets chargés. */
  finesse: number;
  paquets: string;
  /** Essai de la page elle-même, paliers raccourcis : chiffres à ne pas garder. */
  court: boolean;
  montees: Record<Montee, Journal>;
  enCours: { quoi: Montee | 'chaleur'; k: number } | null;
  chaleur: Chaleur | null;
}

export type Contexte = Pick<Essai, 'build' | 'debut' | 'appareil' | 'iphone' | 'navigateur' | 'carte' | 'finesse' | 'paquets' | 'court'>;
/** Une montée arrêtée par nous se refait ; une montée qui a fait tomber Safari, non : elle referait pareil. */
const A_REFAIRE: readonly (Fin | null)[] = [null, 'stop', 'fond'];

const bon = (e: unknown): e is Essai => {
  const x = e as Essai;
  return !!x && x.v === 1 && !!x.montees && !!x.appareil
    && MONTEES.every((m) => Array.isArray(x.montees[m]?.paliers));
};

export class Carnet {
  essai: Essai | null = null;
  /** Faux si le téléphone refuse d'écrire : une page rechargée ne saurait rien. */
  garde = true;
  /** Ce qui était en cours quand Safari a perdu la page. */
  coupure: { quoi: Montee | 'chaleur'; k: number } | null = null;

  constructor(private readonly stock: Stock | null) { this.garde = !!stock; this.ouvrir(); }

  private ouvrir(): void {
    try {
      const lu: unknown = JSON.parse(this.stock?.getItem(CLE) ?? 'null');
      if (bon(lu)) this.essai = lu;
    } catch { this.essai = null; }
    const c = this.essai?.enCours;
    if (!c) return;
    this.coupure = c;
    this.perdre(c.quoi, 'recharge');
  }

  /** La page (ou la carte graphique) a été perdue pendant le palier en cours. */
  perdre(quoi: Montee | 'chaleur', fin: Fin): void {
    if (quoi !== 'chaleur' && this.essai?.enCours) this.essai.montees[quoi].coupe = this.essai.enCours.k;
    this.finir(quoi, fin);
  }

  ecrire(): void {
    try { if (this.stock) this.stock.setItem(CLE, JSON.stringify(this.essai)); } catch { this.garde = false; }
  }

  commencer(c: Contexte): Essai {
    const vide = () => Object.fromEntries(MONTEES.map((m) => [m, journalVide()])) as Record<Montee, Journal>;
    this.essai = { v: 1, ...c, montees: vide(), enCours: null, chaleur: null };
    this.coupure = null;
    this.ecrire();
    return this.essai;
  }
  effacer(): void {
    this.essai = null; this.coupure = null;
    try { this.stock?.removeItem(CLE); } catch { /* rien à effacer */ }
  }

  /** Les montées encore à mesurer, dans l'ordre. */
  reste(): Montee[] { return MONTEES.filter((m) => this.essai && A_REFAIRE.includes(this.essai.montees[m].fin)); }

  ouvrirMontee(m: Montee, force = false): Journal {
    const j = journalVide();
    if (force) j.force = true;
    if (this.essai) this.essai.montees[m] = j;
    this.ecrire();
    return j;
  }
  ouvrirChaleur(montee: Montee, k: number): Chaleur {
    const c: Chaleur = { montee, k, minutes: [], fin: null };
    if (this.essai) this.essai.chaleur = c;
    this.ecrire();
    return c;
  }
  avant(quoi: Montee | 'chaleur', k: number): void {
    if (this.essai) this.essai.enCours = { quoi, k };
    this.ecrire();
  }
  /** Un palier (ou une minute de chaleur) mesuré jusqu'au bout. */
  apres(quoi: Montee | 'chaleur', p: Palier, axe?: Axe): void {
    const e = this.essai;
    if (!e) return;
    e.enCours = null;
    if (quoi === 'chaleur') e.chaleur?.minutes.push(p);
    else { if (axe) e.montees[quoi].axe = axe; e.montees[quoi].paliers.push(p); }
    this.ecrire();
  }
  finir(quoi: Montee | 'chaleur', fin: Fin | 'complet'): void {
    const e = this.essai;
    if (!e) return;
    e.enCours = null;
    if (quoi === 'chaleur') { if (e.chaleur) e.chaleur.fin = fin; }
    else if (fin !== 'complet') e.montees[quoi].fin = fin;
    this.ecrire();
  }
}

/** Le stockage du navigateur, ou rien s'il le refuse. */
export function stockLocal(): Stock | null {
  try {
    const s = window.localStorage;
    s.setItem(`${CLE}.essai`, '1'); s.removeItem(`${CLE}.essai`);
    return s;
  } catch { return null; }
}
