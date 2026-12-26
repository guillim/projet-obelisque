// T444, T472 : combien du chargement est fait, combien de secondes restent. Calcul pur (sans page ni horloge), essayé dans avancement.test.ts.
// Le chargement est une suite d'unités dont le temps a été mesuré d'avance (chargement.ts), corrigé par trois vitesses qui ne se
// déduisent pas l'une de l'autre : le processeur (ce qui est déjà monté), la carte graphique (essayée tôt, prechauffe.ts, puis chaque
// lot fini) et le réseau (octets reçus, à côté du reste). Règles :
//   - la part ne recule jamais et n'atteint 1 qu'à la fin réelle ; en avance, elle avance au pas qui la mène à la fin prévue ;
//   - tant qu'une des vitesses manque : aucun chiffre (null) ;
//   - les secondes ne remontent pas, sauf une fois, et dit (`plusLong`) : si l'estimation devient nettement plus longue que l'annonce
//     (avec un dixième de marge : on ne se trompe pas deux fois dans le même sens ; sous 7 s, « quelques secondes » reste vrai).
//     Une seconde fois, on se tait jusqu'à ce que le chiffre soit de nouveau vrai.
/** calcul : le fil principal ; programmes : écrits par lui, liés par le compilateur ; graphique : dessins de préparation, payés au
 *  poids des programmes dessinés pour la première fois ; horloge : durée fixe ; reseau : à côté des autres, et ne retient la fin que de `plafond` ms au plus. */
export type Genre = 'calcul' | 'programmes' | 'graphique' | 'horloge' | 'reseau';
/** `poids` (graphique) : texte des programmes dessinés pour la première fois, en milliers de caractères ; `max` : ce que
 *  la carte peut y ajouter au plus (ms).
 *  `themes` : clés d'étape montrées tour à tour pendant une unité qui peut durer (sur iPhone, `lots` prenait presque toute l'attente). */
export interface Unite { nom: string; etape: string; genre: Genre; ms: number; poids?: number; max?: number; themes?: readonly string[] }
interface Suivi extends Unite { bareme: number; debut: number; fraction: number; dessines: number; vu: number; duree: number }
export interface Lecture { part: number; etape: string; resteS: number | null; plusLong: boolean }
/** Travail déjà mesuré à partir duquel la vitesse du processeur est jugée connue (ms, au barème). */
const CONNU_MS = 700;
/** Prix (ms par millier de caractères) supposé, pour la barre seule, tant que la carte n'a pas été essayée ; et poids, dans la moyenne
 *  avec les lots passés, de ce que l'essai a dit. */
const PRIX_SUPPOSE = 1.2, POIDS_ESSAI = 300;
/** Les premiers lots paient aussi ce qui sert à tous (ombre, cibles) : la suite coûte moins que leur moyenne, dans tous les cas mesurés. */
const SUITE = 0.88;
/** Part d'un programme écrite par le fil principal ; le reste est au compilateur, qui ne suit pas sa vitesse (×4 : 3,5 s au lieu de 1,5). */
const PART_FIL = 0.42;
const PLAFOND_PART = 0.99, DOUTE_MS = 250, COURT_MS = 7000;
const borne = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));

export class Avancement {
  private readonly u: Suivi[]; private enCours: Suivi | undefined; private theme = 0; private prix: number | null = null; private liaison = 1; private reseauFin = -1; private rapport: number;
  private part = 0; private affiche: number | null = null; private muet = false; private corrige = false; private doute = -1; private avant = 0; private etape: string;
  /** `memoire` : durées de la dernière visite, par nom d'unité ; elles ne corrigent que les proportions du processeur (la vitesse est
   *  mesurée à chaque visite) et le rapport entre l'essai de la carte et ses lots (`rapport`). */
  constructor(unites: readonly Unite[], memoire: Record<string, number> | null, private readonly plafond: number) {
    const lu = unites.filter(x => x.genre === 'calcul' && memoire && memoire[x.nom] >= 0);
    const k = lu.length > unites.length / 2 ? lu.reduce((s, x) => s + memoire![x.nom], 0) / Math.max(1, lu.reduce((s, x) => s + x.ms, 0)) : 0;
    this.u = unites.map(x => ({ ...x, bareme: x.ms, ms: k > 0 && x.genre === 'calcul' && memoire![x.nom] >= 0 ? borne(memoire![x.nom] / k, x.ms / 2, x.ms * 2) : x.ms, debut: -1, fraction: 0, dessines: 0, vu: -1, duree: -1 }));
    this.rapport = borne(memoire?.rapport || 1, 0.5, 2);
    this.etape = unites[0].etape;
  }
  private de(nom: string): Suivi | undefined { return this.u.find(x => x.nom === nom); }
  commence(nom: string, t: number): void { const x = this.de(nom); if (!x || x.debut >= 0) return; x.debut = x.vu = t; if (x.genre !== 'reseau') { this.etape = x.etape; this.enCours = x; this.theme = 0; } }
  /** Reprend où la page en était pendant sa réception. */
  reprendre(part: number): void { this.part = Math.min(PLAFOND_PART, part); }
  /** Part faite d'une unité en cours (0 à 1) ; elle ne recule pas. */
  fraction(nom: string, f: number, t: number): void { const x = this.de(nom); if (x && f > x.fraction) { x.fraction = Math.min(1, f); x.vu = t; } }
  finit(nom: string, t: number): void { const x = this.de(nom); if (x && x.debut >= 0 && x.duree < 0) x.duree = t - x.debut; }
  /** Étape montrée pendant l'attente du réseau. */
  montrer(nom: string): void { const x = this.de(nom); if (x) { this.etape = x.etape; this.enCours = undefined; } }
  /** La carte graphique a été essayée : `prix`, en ms par millier de caractères de programme neuf ; `liaison`, temps mis à lier sur celui du barème. */
  graphique(prix: number, liaison = 1): void { if (this.prix === null) { this.prix = Math.max(0, prix); this.liaison = Math.max(1, liaison); } }
  /** Lots passés : part des objets, part des programmes neufs dessinée, et leur poids réel. */
  lots(nom: string, objets: number, programmes: number, poids: number, t: number): void { const x = this.de(nom); if (!x) return; x.poids = poids; x.dessines = programmes; this.fraction(nom, objets, t); }
  /** Ce que le réseau doit encore apporter arrivera à `fin` (ms depuis l'ouverture). */
  reseau(fin: number): void { this.reseauFin = fin; }
  durees(): Record<string, number> { return Object.fromEntries(this.u.filter(x => x.duree >= 0).map(x => [x.nom, Math.round(x.duree)])); }
  /** Pour la prochaine visite : les durées, et le rapport entre le prix payé par les lots et celui qu'annonçait l'essai. */
  memoire(): Record<string, number> { const p = this.prix, q = this.prixPaye(false); return { ...this.durees(), rapport: p !== null && p > 0.15 && q !== null ? +borne(q / p, 0.5, 2).toFixed(2) : 1 }; }

  /** Vitesse du processeur : temps réel sur temps attendu, de ce qui est fini ; au barème (`bareme`) ou aux durées retenues. */
  fil(cle: 'ms' | 'bareme'): number {
    let reel = 0, prevu = 0;
    for (const x of this.u) if (x.genre === 'calcul' && x.duree >= 0) { reel += x.duree; prevu += x[cle]; }
    return prevu >= 1 ? reel / prevu : 1;
  }
  /** Prix payé par les lots passés ; `essai` : l'essai y compte aussi, de moins en moins à mesure qu'ils avancent. Null si rien n'est su. */
  prixPaye(avecEssai = true): number | null {
    const v = this.fil('bareme'), essai = avecEssai ? POIDS_ESSAI * (1 - Math.max(...this.u.map(x => x.dessines))) : 0; let ms = 0, n = 0;
    for (const x of this.u) if (x.genre === 'graphique' && x.poids && x.dessines > 0) { ms += (x.duree >= 0 ? x.duree : x.vu - x.debut) - x.ms * v * x.fraction; n += x.poids * x.dessines; }
    if (this.prix !== null) { ms += this.prix * this.rapport * essai; n += essai; }
    return n ? Math.max(0, ms / n) : null;
  }
  private connu(): boolean {
    return this.u.reduce((s, x) => s + (x.genre === 'calcul' && x.duree >= 0 ? x.bareme : 0), 0) >= CONNU_MS && (this.prix !== null || this.u.some(x => x.genre === 'graphique' && x.dessines > 0.1));
  }
  /** Temps qui reste à une unité (ms), les vitesses étant données. */
  private resteDe(x: Suivi, t: number, v: number, vb: number, prix: number): number {
    if (x.duree >= 0) return 0;
    if (x.genre === 'horloge') return Math.max(0, x.ms - (x.debut < 0 ? 0 : t - x.debut));
    const fil = x.genre === 'calcul' ? x.ms * v : x.genre === 'programmes' ? x.ms * (PART_FIL * vb + (1 - PART_FIL) * this.liaison) : x.ms * vb;
    let r = fil * (1 - x.fraction) + Math.min(x.max ?? Infinity, (x.poids ?? 0) * (1 - x.dessines) * prix * (x.dessines > 0 ? SUITE : 1));
    if (x.debut < 0) return r;
    // ce qui est fait dit la vitesse du reste (pour un programme dessiné : `prix`) ; l'estimation d'avant pèse un huitième
    if (x.genre !== 'graphique' && x.fraction > 0) { const a = fil / 8 + 50; r *= (x.vu - x.debut + a) / (fil * x.fraction + a); }
    return Math.max(r / 2, r - (t - x.vu));
  }
  /** Temps qui reste en tout (ms). */
  reste(t: number): number {
    const v = this.fil('ms'), vb = this.fil('bareme'), prix = this.prixPaye() ?? PRIX_SUPPOSE;
    let r = 0;
    for (const x of this.u) r = x.genre === 'reseau' ? Math.max(r, Math.min(this.resteReseau(x, t), r + this.plafond)) : r + this.resteDe(x, t, v, vb, prix);
    return r;
  }
  /** L'étape à montrer : celle de l'unité en cours, ou son thème du moment, d'après son temps passé et celui qui lui reste. */
  private montree(t: number): string {
    const x = this.enCours; if (!x?.themes) return this.etape;
    const n = x.themes.length, r = this.resteDe(x, t, this.fil('ms'), this.fil('bareme'), this.prixPaye() ?? PRIX_SUPPOSE), p = (t - x.debut) / Math.max(1, t - x.debut + r);
    this.theme = Math.max(this.theme, Math.min(n - 1, Math.floor(p * n))); return x.themes[this.theme];
  }
  private resteReseau(x: Suivi, t: number): number { return x.duree >= 0 ? 0 : this.reseauFin >= 0 ? Math.max(0, this.reseauFin - t) : x.ms; }
  /** À lire régulièrement ; `t` : ms depuis l'ouverture de la page. */
  lire(t: number): Lecture {
    const r = this.reste(t), dt = Math.max(0, t - this.avant), cible = t / (t + r), pas = (1 - this.part) * Math.min(1, dt / Math.max(1, r + dt)); this.avant = t;
    this.part = Math.min(PLAFOND_PART, Math.max(this.part + pas * (cible < this.part ? 1 : 0), this.part + (cible - this.part) * Math.min(1, dt / 300)));
    const etape = this.montree(t);
    if (!this.connu()) return { part: this.part, etape, resteS: null, plusLong: false };
    let plusLong = false;
    if (this.affiche === null) this.affiche = r;
    else {
      const a = this.affiche; this.affiche = r <= a ? Math.max(r, a - dt - (a - r) * Math.min(1, dt / 700)) : Math.max(a / 2, a - dt * 0.15);
      const loin = r > this.affiche * 1.2 + 1200 && r > COURT_MS;
      if (!loin) { this.doute = -1; if (this.muet && r <= this.affiche * 1.15 + 1000) this.muet = false; }
      else if (this.doute < 0) this.doute = t;
      else if (!this.muet && t - this.doute >= DOUTE_MS) { this.doute = -1; if (this.corrige) this.muet = true; else { this.corrige = plusLong = true; this.affiche = r * 1.1; } }
    }
    return { part: this.part, etape, resteS: this.muet ? null : Math.max(1, Math.round(this.affiche / 1000)), plusLong };
  }
}
