/* Page d'essai (T1464) : le compte des images, par moment du match. Aucun objet créé par image. */
export const MOMENTS_NOMS = ['entrée', 'jeu', 'buts', 'fin'] as const;
export const LENTE = 20, TRES_LENTE = 34;
/** La plus basse cadence se lit sur une fenêtre glissante de cette durée (ms), entière dans un même moment. */
export const FENETRE = 1000;
export interface Moment { n: number; ms: number; lentes: number; tresLentes: number; basse: number; pire: number }
const vide = (): Moment => ({ n: 0, ms: 0, lentes: 0, tresLentes: 0, basse: Infinity, pire: 0 });
const ANNEAU = 512;

export class Mesure {
  readonly moments: Moment[] = MOMENTS_NOMS.map(vide);
  private heures = new Float64Array(ANNEAU);
  private tete = 0;
  private queue = 0;
  private moment = -1;
  private pleine = false;
  /** La suite ne se compare pas à l'image d'avant : page cachée, téléphone debout, écran noir. */
  coupure(): void { this.moment = -1; }
  /** Une image affichée à l'instant `t` (ms), dans le moment `k`. */
  image(t: number, k: number): void {
    const avant = this.tete > this.queue ? this.heures[(this.tete - 1) % ANNEAU] : t;
    if (this.moment < 0) { this.queue = this.tete; this.heures[this.tete++ % ANNEAU] = t; this.moment = k; this.pleine = false; return; }
    // l'image qui change de moment compte pour le nouveau ; la fenêtre d'une seconde repart
    if (k !== this.moment) { this.queue = this.tete - 1; this.moment = k; this.pleine = false; }
    const m = this.moments[k], d = t - avant;
    m.n++; m.ms += d; if (d > LENTE) m.lentes++; if (d > TRES_LENTE) m.tresLentes++; if (d > m.pire) m.pire = d;
    this.heures[this.tete++ % ANNEAU] = t;
    if (this.tete - this.queue > ANNEAU) this.queue = this.tete - ANNEAU;
    while (this.tete - this.queue > 2 && t - this.heures[(this.queue + 1) % ANNEAU] >= FENETRE) { this.queue++; this.pleine = true; }
    const duree = t - this.heures[this.queue % ANNEAU];
    if (duree >= FENETRE) this.pleine = true;
    if (this.pleine) { const ips = (this.tete - this.queue - 1) * 1000 / Math.max(FENETRE, duree); if (ips < m.basse) m.basse = ips; }
  }
  /** Tous les moments ensemble. */
  total(): Moment {
    const s = vide();
    for (const m of this.moments) { s.n += m.n; s.ms += m.ms; s.lentes += m.lentes; s.tresLentes += m.tresLentes; s.basse = Math.min(s.basse, m.basse); s.pire = Math.max(s.pire, m.pire); }
    return s;
  }
}
/** Les cases d'une ligne : images par seconde, plus basse sur 1 s, parts lentes, pire image, durée ; « – » sans mesure. */
export function cases(m: Moment): string[] {
  if (!m.n) return ['–', '–', '–', '–', '–', '0 s'];
  const part = (n: number) => `${(100 * n / m.n).toFixed(1).replace('.', ',')} %`;
  return [String(Math.round(m.n * 1000 / m.ms)), m.basse === Infinity ? '–' : String(Math.round(m.basse)), part(m.lentes), part(m.tresLentes), `${Math.round(m.pire)} ms`, `${Math.round(m.ms / 1000)} s`];
}
