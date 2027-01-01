// Synthèse des sons de l'Assaut (T1434) : chaque bruit est calculé une fois, en mono, dans un tableau de nombres. Aucune dépendance au navigateur : testable.
export type Onde = Float32Array<ArrayBuffer>;
/** Rang du bip de la charge pour un temps restant : il change à chaque bip, de 1 s à 0,14 s d'intervalle. Le voyant et le son le lisent tous deux. */
export const rangBip = (restant: number): number => Math.floor(-Math.log(0.14 + Math.min(40, Math.max(0, restant)) * 0.0215) / 0.0215 - Math.max(0, restant - 40));
const TAU = Math.PI * 2;
/** Atelier d'un son : on y ajoute des couches, puis on le finit (niveau, saturation, fondu de fin). */
export class Atelier {
  readonly d: Onde; private g: number;
  constructor(readonly fe: number, duree: number, graine = 1) { this.d = new Float32Array(Math.ceil(fe * duree)); this.g = graine * 7919 + 13; }
  private blanc(): number { this.g = (this.g * 16807) % 2147483647; return this.g / 1073741823.5 - 1; }
  /** Souffle filtré (passe-haut puis passe-bas à deux pôles), coupure qui glisse de `b0` à `b1`, décroissance `dec` (s, à −60 dB). */
  souffle(t: number, dec: number, haut: number, b0: number, b1: number, a: number, montee = 0.0004): this {
    const n0 = Math.floor(t * this.fe), N = Math.min(this.d.length - n0, Math.ceil(dec * 1.3 * this.fe)), kh = Math.exp(-TAU * haut / this.fe); let x1 = 0, h = 0, p1 = 0, p2 = 0;
    for (let i = 0; i < N; i++) { const s = i / this.fe, x = this.blanc(), c = b1 + (b0 - b1) * Math.exp(-s * 5 / dec), k = 1 - Math.exp(-TAU * Math.min(c, this.fe * 0.45) / this.fe); h = kh * (h + x - x1); x1 = x; p1 += (h - p1) * k; p2 += (p1 - p2) * k; this.d[n0 + i] += p2 * a * Math.exp(-6.9 * s / dec) * Math.min(1, s / montee); }
    return this;
  }
  /** Son pur dont la hauteur glisse de `f0` à `f1` en `gl` secondes. */
  ton(t: number, dec: number, f0: number, f1: number, gl: number, a: number, montee = 0.0008): this {
    const n0 = Math.floor(t * this.fe), N = Math.min(this.d.length - n0, Math.ceil(dec * 1.3 * this.fe)); let ph = 0;
    for (let i = 0; i < N; i++) { const s = i / this.fe; ph += TAU * (f1 + (f0 - f1) * Math.exp(-s / gl)) / this.fe; this.d[n0 + i] += Math.sin(ph) * a * Math.exp(-6.9 * s / dec) * Math.min(1, s / montee); }
    return this;
  }
  /** Pièce de métal frappée : partiels désaccordés. */
  metal(t: number, f: number, dec: number, a: number): this { for (const [r, g] of [[1, 1], [2.76, 0.6], [4.07, 0.35], [5.4, 0.3]]) if (f * r < this.fe * 0.42) this.ton(t, dec / Math.sqrt(r), f * r, f * r, 1, a * g * 0.5, 0.0003); return this; }
  clic(t: number, f: number, a: number): this { return this.souffle(t, 0.014, f * 0.5, f * 1.7, f, a * 1.6).metal(t, f * 0.9, 0.035, a * 0.35); }
  /** Cour de pierre : premiers échos sur les façades, puis traîne diffuse de plus en plus sourde. */
  cour(a: number, traine: number): this {
    const s = this.d.slice(), fe = this.fe;
    for (const [t, g, c] of [[0.031, 0.5, 5200], [0.057, 0.38, 3900], [0.094, 0.3, 2900], [0.151, 0.24, 2100], [0.243, 0.17, 1500], [0.37, 0.1, 1000]]) { const r = Math.floor(t * fe), k = 1 - Math.exp(-TAU * c / fe); let p = 0; for (let i = r; i < s.length; i++) { p += (s[i - r] - p) * k; this.d[i] += p * g * a; } }
    return this.souffle(0.045, traine, 130, 2600, 420, a * 0.42, 0.05);
  }
  fin(niveau: number, durete = 1): Onde {
    const d = this.d; let m = 1e-6; for (let i = 0; i < d.length; i++) { const v = d[i] < 0 ? -d[i] : d[i]; if (v > m) m = v; }
    const k = durete / m, t = Math.tanh(durete), f = Math.min(d.length, Math.floor(0.03 * this.fe)); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k) / t * niveau * Math.min(1, (d.length - 1 - i) / f); return d;
  }
}

/** Un coup de feu : claquement, corps grave, mécanique, puis la cour. */
function coup(fe: number, g: number, r: { duree: number; clac: number; bas: number; corps: number; grave: number; f: number; dur: number; cour: number; traine: number; mec?: number }): Onde {
  const a = new Atelier(fe, r.duree, g); a.souffle(0, 0.03, 900, 15000, 6000, r.clac * 2.2, 0.0002).souffle(0, r.corps, 90, r.bas, 380, 2.6).ton(0, r.corps * 1.1, r.f * 3.4, r.f, 0.016, r.grave); if (r.mec) a.clic(0.028, r.mec, 0.16).clic(0.061, r.mec * 0.8, 0.12);
  return a.cour(r.cour, r.traine).fin(0.9, r.dur);
}

/** Tous les sons, par nom. Les pas et impacts ont plusieurs variantes (`nom0`, `nom1`...). */
export const RECETTES: Record<string, (fe: number) => Onde> = {
  tir_pistolet: fe => coup(fe, 1, { duree: 0.8, clac: 1, bas: 5200, corps: 0.1, grave: 0.7, f: 105, dur: 1.8, cour: 0.5, traine: 0.55, mec: 3200 }),
  tir_pistolet_lourd: fe => coup(fe, 2, { duree: 1.2, clac: 0.9, bas: 3600, corps: 0.19, grave: 1.3, f: 62, dur: 2.6, cour: 0.65, traine: 0.9, mec: 2300 }),
  tir_pm: fe => coup(fe, 3, { duree: 0.6, clac: 0.7, bas: 3900, corps: 0.075, grave: 0.55, f: 125, dur: 1.5, cour: 0.38, traine: 0.4, mec: 3900 }),
  tir_pompe: fe => coup(fe, 4, { duree: 1.5, clac: 0.6, bas: 2600, corps: 0.3, grave: 1.6, f: 47, dur: 3, cour: 0.75, traine: 1.15 }),
  tir_assaut: fe => coup(fe, 5, { duree: 1.1, clac: 1.1, bas: 4300, corps: 0.145, grave: 1.15, f: 74, dur: 2.5, cour: 0.6, traine: 0.8, mec: 2600 }),
  tir_carabine: fe => coup(fe, 6, { duree: 0.9, clac: 1.35, bas: 6400, corps: 0.11, grave: 0.8, f: 96, dur: 2, cour: 0.55, traine: 0.65, mec: 4300 }),
  tir_precision: fe => coup(fe, 7, { duree: 2.3, clac: 1.5, bas: 3300, corps: 0.36, grave: 1.7, f: 41, dur: 3.4, cour: 0.95, traine: 1.9 }),
  lame: fe => new Atelier(fe, 0.25, 8).souffle(0, 0.16, 700, 1400, 5200, 1, 0.05).fin(0.35),
  pompe: fe => new Atelier(fe, 0.45, 9).clic(0, 1500, 1).souffle(0.02, 0.1, 500, 3000, 1500, 0.4, 0.03).clic(0.19, 1900, 1.1).fin(0.5),
  culasse: fe => new Atelier(fe, 0.6, 10).clic(0, 2100, 0.8).souffle(0.05, 0.12, 900, 4200, 2400, 0.3, 0.03).clic(0.17, 1600, 1).clic(0.38, 1900, 1.1).clic(0.43, 2600, 0.7).fin(0.5),
  chargeur_sort: fe => new Atelier(fe, 0.3, 11).clic(0, 2700, 0.8).souffle(0.02, 0.11, 600, 3100, 1500, 0.4, 0.02).ton(0.03, 0.05, 260, 170, 0.02, 0.3).fin(0.42),
  chargeur_entre: fe => new Atelier(fe, 0.35, 12).souffle(0, 0.07, 700, 2600, 1800, 0.3, 0.03).clic(0.07, 1700, 1.2).ton(0.07, 0.07, 210, 130, 0.02, 0.8).clic(0.1, 3000, 0.5).fin(0.5),
  cartouche: fe => new Atelier(fe, 0.2, 13).clic(0, 2300, 0.8).ton(0, 0.05, 240, 160, 0.02, 0.4).clic(0.05, 3300, 0.5).fin(0.4),
  goupille: fe => new Atelier(fe, 0.5, 14).clic(0, 3800, 0.8).metal(0.02, 2900, 0.25, 0.5).souffle(0.16, 0.14, 500, 1200, 3200, 0.5, 0.05).fin(0.35),
  rebond: fe => new Atelier(fe, 0.25, 15).metal(0, 1250, 0.14, 0.7).ton(0, 0.06, 320, 190, 0.02, 0.8).souffle(0, 0.03, 700, 4200, 2000, 0.6).fin(0.5),
  douille: fe => new Atelier(fe, 0.4, 16).metal(0, 4300, 0.1, 0.6).metal(0.13, 4700, 0.08, 0.35).metal(0.2, 4500, 0.05, 0.2).fin(0.16),
  chair: fe => new Atelier(fe, 0.2, 17).souffle(0, 0.07, 90, 1500, 380, 1.5).ton(0, 0.09, 190, 80, 0.02, 1).fin(0.6, 1.5),
  marqueur: fe => new Atelier(fe, 0.09, 18).ton(0, 0.05, 1750, 1500, 0.02, 0.7).clic(0, 3600, 0.5).fin(0.3),
  tete: fe => new Atelier(fe, 0.45, 19).metal(0, 2150, 0.38, 1).clic(0, 4200, 1).ton(0, 0.07, 330, 170, 0.02, 0.5).fin(0.48),
  tue: fe => new Atelier(fe, 0.35, 20).ton(0, 0.12, 880, 880, 1, 0.5).ton(0.07, 0.22, 1320, 1320, 1, 0.55).fin(0.3),
  blesse: fe => new Atelier(fe, 0.3, 21).ton(0, 0.16, 150, 58, 0.03, 1.2).souffle(0, 0.1, 120, 1700, 400, 1).fin(0.7, 1.7),
  chute: fe => new Atelier(fe, 0.9, 22).ton(0, 0.16, 120, 52, 0.03, 1).souffle(0, 0.15, 100, 1300, 350, 1.1).souffle(0.22, 0.2, 200, 1900, 600, 0.6, 0.02).ton(0.22, 0.12, 90, 50, 0.03, 0.6).clic(0.31, 1500, 0.3).fin(0.6),
  explosion: fe => new Atelier(fe, 2.6, 23).souffle(0, 0.05, 500, 14000, 3000, 2, 0.0002).souffle(0, 0.75, 35, 2600, 160, 4).ton(0, 0.7, 130, 33, 0.07, 2.2).cour(0.9, 2).fin(0.95, 3.2),
  grande_explosion: fe => new Atelier(fe, 5, 24).souffle(0, 0.06, 400, 12000, 2400, 1.8, 0.0002).souffle(0, 2, 24, 1900, 90, 6).ton(0, 1.9, 90, 24, 0.16, 2.8).souffle(0.35, 2.6, 60, 900, 140, 1.8, 0.3).cour(0.8, 3.8).fin(1, 3.6),
  eclair: fe => new Atelier(fe, 1.6, 25).souffle(0, 0.05, 1200, 16000, 7000, 2.6, 0.0002).souffle(0, 0.2, 90, 5200, 300, 2.4).ton(0, 0.2, 260, 70, 0.02, 1.2).cour(0.9, 1.2).fin(0.95, 2.6),
  sifflement: fe => new Atelier(fe, 4.5, 26).ton(0, 4.3, 3520, 3480, 1, 0.5, 0.04).ton(0, 3.4, 5270, 5240, 1, 0.22, 0.04).souffle(0, 1.2, 60, 320, 160, 1, 0.05).fin(0.26),
  fumigene: fe => new Atelier(fe, 2.6, 27).clic(0, 2000, 0.5).souffle(0.02, 2.4, 900, 6500, 2600, 1, 0.08).fin(0.4),
  bip: fe => new Atelier(fe, 0.16, 28).ton(0, 0.13, 2093, 2093, 1, 0.7, 0.002).ton(0, 0.08, 4186, 4186, 1, 0.2, 0.002).fin(0.5),
  pose: fe => new Atelier(fe, 0.9, 29).clic(0, 1400, 1).ton(0, 0.1, 170, 90, 0.03, 0.9).ton(0.2, 0.1, 1568, 1568, 1, 0.5).ton(0.34, 0.1, 1568, 1568, 1, 0.5).ton(0.48, 0.3, 2093, 2093, 1, 0.6).fin(0.45),
  touches: fe => { const a = new Atelier(fe, 2.9, 30); for (let k = 0; k < 11; k++) a.clic(0.05 + k * 0.25, 2200 + k % 3 * 500, 0.5).ton(0.06 + k * 0.25, 0.06, 1200 + k * 7 % 4 * 130, 1200 + k * 7 % 4 * 130, 1, 0.3); return a.fin(0.28); },
  desamorce: fe => new Atelier(fe, 1, 31).clic(0, 2500, 0.8).ton(0.06, 0.3, 1318, 1318, 1, 0.4).ton(0.18, 0.5, 1760, 1760, 1, 0.45).fin(0.42),
  achat: fe => new Atelier(fe, 0.3, 32).clic(0, 1900, 0.9).souffle(0.02, 0.1, 500, 2600, 1300, 0.35, 0.02).clic(0.09, 2600, 0.8).fin(0.35),
  sec: fe => new Atelier(fe, 0.06, 33).clic(0, 2900, 1).fin(0.35),
  // petites mélodies : cordes et cuivres approchés par des partiels qui s'ouvrent
  debut: fe => accord(fe, 34, 1.9, [[0, 146.8, 0.5], [0, 220, 0.5], [0.22, 293.7, 1.3], [0.22, 440, 1.3], [0.22, 73.4, 1.4]]).ton(0, 0.3, 110, 48, 0.04, 1.2).ton(0.22, 0.6, 120, 42, 0.05, 1.5).fin(0.5, 1.3),
  gagne: fe => accord(fe, 35, 3, [[0, 196, 0.4], [0, 293.7, 0.4], [0.18, 246.9, 0.4], [0.36, 293.7, 0.5], [0.36, 392, 0.5], [0.58, 392, 2.1], [0.58, 493.9, 2.1], [0.58, 587.3, 2.1], [0.58, 98, 2.2]]).ton(0.58, 0.7, 120, 45, 0.05, 1.3).fin(0.5, 1.3),
  perdu: fe => accord(fe, 36, 3, [[0, 220, 0.6], [0, 261.6, 0.6], [0.32, 207.7, 0.6], [0.32, 246.9, 0.6], [0.66, 174.6, 2], [0.66, 207.7, 2], [0.66, 87.3, 2.1]]).ton(0.66, 0.9, 80, 38, 0.06, 1.3).fin(0.46, 1.2),
};
function accord(fe: number, g: number, duree: number, notes: readonly (readonly [number, number, number])[]): Atelier { const a = new Atelier(fe, duree, g); for (const [t, f, d] of notes) for (let h = 1; h < 8; h++) a.ton(t, d / (0.6 + h * 0.4), f * h * (1 + 0.0008 * (h % 3)), f * h, 0.2, 0.42 / (h * 1.25), 0.01 + h * 0.006); return a; }
/** Pas et impacts : trois variantes par matière. */
for (let v = 0; v < 3; v++) {
  const k = 1 + (v - 1) * 0.09, P = (nom: string, f: (a: Atelier) => Atelier, n: number) => { RECETTES[nom + v] = fe => f(new Atelier(fe, 0.28, 50 + v * 20 + nom.length)).fin(n); };
  P('pas_pierre', a => a.souffle(0, 0.045, 250, 2300 * k, 800, 1).ton(0, 0.05, 170 * k, 90, 0.015, 0.7).souffle(0.05, 0.07, 900, 3800 * k, 2000, 0.3, 0.015), 0.5); P('pas_bois', a => a.souffle(0, 0.04, 150, 1500 * k, 500, 0.7).ton(0, 0.12, 195 * k, 118 * k, 0.03, 1.1).ton(0, 0.07, 410 * k, 330, 0.02, 0.35), 0.55);
  P('pas_metal', a => a.metal(0, 410 * k, 0.16, 0.6).souffle(0, 0.03, 300, 3000, 1200, 0.8), 0.5); P('pas_sable', a => a.souffle(0, 0.12, 500, 3600 * k, 1400, 1, 0.014).souffle(0.06, 0.1, 900, 4600, 2400, 0.5, 0.02), 0.4); P('pas_toile', a => a.souffle(0, 0.09, 120, 1100 * k, 400, 1, 0.006).ton(0, 0.05, 130 * k, 80, 0.02, 0.5), 0.4);
  P('choc_pierre', a => a.souffle(0, 0.05, 900, 9000, 2600 * k, 1.5).ton(0, 0.03, 900 * k, 400, 0.008, 0.6).souffle(0.05, 0.16, 1200, 4200, 1800, 0.35, 0.02), 0.6); P('choc_bois', a => a.souffle(0, 0.035, 300, 4200, 1200, 1).ton(0, 0.1, 480 * k, 230 * k, 0.015, 1.1), 0.6);
  P('choc_metal', a => a.metal(0, 980 * k, 0.24, 1).clic(0, 4200, 1).ton(0.01, 0.2, 3900 * k, 2100, 0.07, 0.3), 0.6); P('choc_sable', a => a.souffle(0, 0.09, 150, 2400 * k, 500, 1.3).souffle(0.03, 0.14, 1200, 4200, 2400, 0.35, 0.02), 0.5); P('choc_toile', a => a.souffle(0, 0.07, 120, 1500 * k, 380, 1.2).ton(0, 0.06, 180 * k, 95, 0.02, 0.6), 0.45);
}
