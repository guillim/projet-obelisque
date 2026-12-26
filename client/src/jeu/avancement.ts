// T444 : combien du chargement est fait, combien de secondes restent. Calcul pur (sans page ni horloge), essayé dans avancement.test.ts.
// Le chargement est une suite d'unités dont le temps a été mesuré d'avance (chargement.ts) ; le téléphone corrige ces temps par la
// vitesse réelle de ce qu'il a déjà fait, puis par les durées retenues de la visite précédente. Trois règles :
//   - la part ne recule jamais et n'atteint 1 qu'à la fin réelle ;
//   - les secondes annoncées ne remontent jamais ; si l'estimation devient nettement plus longue que l'annonce, on se tait (null) ;
//   - tant que la vitesse du téléphone n'est pas connue : null.
/** calcul : le fil principal ; programmes : le compilateur du téléphone (vitesse à part) ; horloge : durée fixe ; reseau : se fait
 *  à côté des autres, et ne retient la fin que de `plafond` ms au plus une fois tout le reste prêt. */
export type Genre = 'calcul' | 'programmes' | 'horloge' | 'reseau';
export interface Unite { nom: string; etape: string; genre: Genre; ms: number }
interface Suivi extends Unite { debut: number; fraction: number; duree: number }
export interface Lecture { part: number; etape: string; resteS: number | null }
/** Travail déjà mesuré à partir duquel la vitesse du téléphone est jugée connue (ms, au barème). */
const CONNU_MS = 700;
const PLAFOND_PART = 0.99;

export class Avancement {
  private readonly u: Suivi[]; private readonly retenu: boolean;
  private part = 0; private affiche: number | null = null; private muet = false; private avant = 0; private etape: string;
  /** `memoire` : durées de la dernière visite, par nom d'unité ; elles remplacent le barème. */
  constructor(unites: readonly Unite[], memoire: Record<string, number> | null, private readonly plafond: number) {
    const lu = unites.filter(x => x.genre !== 'reseau' && memoire && memoire[x.nom] >= 0);
    this.retenu = lu.length > unites.length / 2;
    // une unité nouvelle depuis la dernière visite : le barème, à la vitesse de ce téléphone
    const k = this.retenu ? lu.reduce((s, x) => s + memoire![x.nom], 0) / Math.max(1, lu.reduce((s, x) => s + x.ms, 0)) : 1;
    this.u = unites.map(x => ({ ...x, ms: this.retenu && x.genre !== 'reseau' ? memoire![x.nom] ?? x.ms * k : x.ms, debut: -1, fraction: 0, duree: -1 }));
    this.etape = unites[0].etape;
  }
  private de(nom: string): Suivi | undefined { return this.u.find(x => x.nom === nom); }
  commence(nom: string, t: number): void { const x = this.de(nom); if (!x || x.debut >= 0) return; x.debut = t; if (x.genre !== 'reseau') this.etape = x.etape; }
  /** Reprend où la page en était pendant sa réception. */
  reprendre(part: number, resteS: number | null): void { this.part = Math.min(PLAFOND_PART, part); if (resteS !== null && this.retenu) this.affiche = resteS * 1000; }
  /** Un temps mieux connu que le barème (les paquets, d'après la vitesse à laquelle la page est arrivée). */
  prevoir(nom: string, ms: number): void { const x = this.de(nom); if (x) x.ms = ms; }
  /** Part faite d'une unité en cours (0 à 1) ; elle ne recule pas. */
  fraction(nom: string, f: number): void { const x = this.de(nom); if (x) x.fraction = Math.max(x.fraction, Math.min(1, f)); }
  finit(nom: string, t: number): void { const x = this.de(nom); if (x && x.debut >= 0 && x.duree < 0) x.duree = t - x.debut; }
  /** Étape montrée pendant l'attente du réseau. */
  montrer(nom: string): void { const x = this.de(nom); if (x) this.etape = x.etape; }
  durees(): Record<string, number> { return Object.fromEntries(this.u.filter(x => x.duree >= 0).map(x => [x.nom, Math.round(x.duree)])); }

  /** Vitesse du téléphone pour un genre : temps réel sur temps attendu, de ce qui est fini. */
  private vitesse(g: Genre): number {
    if (g === 'horloge') return 1;
    let reel = 0, prevu = 0;
    for (const x of this.u) if (x.genre === g && x.duree >= 0) { reel += x.duree; prevu += x.ms; }
    if (prevu >= (g === 'calcul' ? 1 : CONNU_MS / 3)) return reel / prevu;
    return g === 'calcul' ? 1 : this.vitesse('calcul');
  }
  private connu(): boolean { return this.retenu || this.u.reduce((s, x) => s + (x.genre === 'calcul' && x.duree >= 0 ? x.ms : 0), 0) >= CONNU_MS; }
  /** Temps qui reste à une unité (ms). */
  private resteDe(x: Suivi, t: number, v: number): number {
    if (x.duree >= 0) return 0;
    const prevu = x.ms * v; if (x.debut < 0) return prevu;
    const passe = t - x.debut, f = x.fraction;
    // la part faite et le temps passé disent la durée ; au tout début ils ne disent rien, le barème parle
    const vu = f > 0 ? passe / f * (1 - f) : prevu, p = Math.max(0, Math.min(1, (f - 0.05) / 0.2));
    return Math.max(0.05 * prevu, p * vu + (1 - p) * (f > 0 ? prevu * (1 - f) : prevu - passe));
  }
  /** Temps qui reste en tout (ms). */
  reste(t: number): number {
    const v = { calcul: this.vitesse('calcul'), programmes: this.vitesse('programmes'), horloge: 1, reseau: 1 };
    let r = 0;
    for (const x of this.u) r = x.genre === 'reseau' ? Math.max(r, Math.min(this.resteDe(x, t, 1), r + this.plafond)) : r + this.resteDe(x, t, v[x.genre]);
    return r;
  }
  /** À lire régulièrement ; `t` : ms depuis l'ouverture de la page. */
  lire(t: number): Lecture {
    const r = this.reste(t), dt = Math.max(0, t - this.avant), cible = t / (t + r); this.avant = t;
    // en retard sur l'annonce : la part avance encore, trois fois moins vite que le vrai travail, le temps que celui-ci la rattrape
    this.part = Math.min(PLAFOND_PART, Math.max(this.part, cible > this.part ? cible : this.part + (1 - this.part) * Math.min(1, dt / Math.max(1, r)) * 0.3));
    if (!this.connu()) return { part: this.part, etape: this.etape, resteS: null };
    if (this.affiche === null) this.affiche = r * 1.1;
    else {
      const a = this.affiche;
      if (r <= a) this.affiche = Math.max(r, a - dt - (a - r) * Math.min(1, dt / 1500));
      else if (!this.muet) this.affiche = Math.max(a / 2, a - dt * Math.max(0.15, 1 - (r - a) / Math.max(1000, a)));
      this.muet = this.muet ? r > this.affiche * 1.15 + 1000 : r > this.affiche * 1.35 + 2000;
    }
    return { part: this.part, etape: this.etape, resteS: this.muet ? null : Math.max(1, Math.ceil(this.affiche / 1000)) };
  }
}
