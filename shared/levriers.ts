// Les courses de lévriers de l'esplanade des Invalides (docs/domaines/jeu/levriers.md) : la piste, l'écurie, les cotes, le tirage de
// l'arrivée et le déroulé de la course. Tout sort du numéro de la course, tiré de l'heure commune : tous les joueurs voient la même course
// sans que le serveur en sache rien. L'arrivée est tirée d'abord, selon les forces qui font les cotes ; la course est ensuite écrite pour
// y mener. Les chutes et les bêtises ne tombent que sur des chiens déjà tirés derniers : elles ne faussent donc aucune cote.
import { cos, exp, sin } from './maths';

// ------------------------------------------------------------------ piste (repère : x vers l'est de l'esplanade, y vers le dôme)
const CAP = -68.6 * Math.PI / 180, CA = cos(CAP), SA = sin(CAP), OX = -379, OY = -510;
/** Anneau : milieu, demi-longueur des lignes droites, rayon à la lice intérieure, largeur. */
export const ANNEAU = { x: -38.05, y: 385, a: 40, r: 12.5, l: 7 } as const;
const VIRAGE = Math.PI * ANNEAU.r;
export const TOUR = 4 * ANNEAU.a + 2 * VIRAGE;
/** Longueur courue ; l'arrivée est à s = 0 de l'anneau, sur la ligne droite de l'allée centrale ; `CHENIL` : la tente d'où sortent les chiens, fermée par un rideau à `rideau` m de part et d'autre de son milieu. */
export const DISTANCE = 382, ARRIVEE_Y = ANNEAU.y + 18, CHENIL = { s: 50, l: 6, rideau: 1.35 } as const;
export const N_CHIENS = 10;
export interface Lieu { x: number; y: number; h: number }
/** Repère de l'esplanade → jeu. */
export function versJeu(x: number, y: number, o: { x: number; y: number }): typeof o { o.x = OX + x * SA + y * CA; o.y = OY - x * CA + y * SA; return o; }
export function versPiste(X: number, Y: number, o: { x: number; y: number }): typeof o { const dx = X - OX, dy = Y - OY; o.x = dx * SA - dy * CA; o.y = dx * CA + dy * SA; return o; }
/** Le point à l'abscisse `s` (m depuis l'arrivée, à la lice) et à `lat` m de la lice, dans le repère de l'esplanade ; `h` : angle tourné depuis la ligne d'arrivée. */
export function surAnneau(s: number, lat: number, o: Lieu): Lieu {
  // la ligne droite de l'allée court vers le dôme ; le virage du dôme tourne vers l'ouest, la lice à main gauche
  const D = 2 * ANNEAU.a; let u = (s + ARRIVEE_Y - (ANNEAU.y - ANNEAU.a)) % TOUR; if (u < 0) u += TOUR;
  const r = ANNEAU.r + lat; let x: number, y: number, a: number;
  if (u < D) { x = ANNEAU.x + r; y = ANNEAU.y - ANNEAU.a + u; a = 0; }
  else if (u < D + VIRAGE) { a = (u - D) / ANNEAU.r; x = ANNEAU.x + r * cos(a); y = ANNEAU.y + ANNEAU.a + r * sin(a); }
  else if (u < 2 * D + VIRAGE) { a = Math.PI; x = ANNEAU.x - r; y = ANNEAU.y + ANNEAU.a - (u - D - VIRAGE); }
  else { a = Math.PI + (u - 2 * D - VIRAGE) / ANNEAU.r; x = ANNEAU.x + r * cos(a); y = ANNEAU.y - ANNEAU.a + r * sin(a); }
  o.x = x; o.y = y; o.h = a; return o;
}
/** Le même point dans le jeu ; `h` : cap de la course. */
export function surPiste(s: number, lat: number, o: Lieu): Lieu { surAnneau(s, lat, o); versJeu(o.x, o.y, o); o.h += CAP; return o; }

/** Le guichet et le tableau des cotes, entre la piste et l'allée (repère de l'esplanade) ; `devant` : où l'on se tient pour parier. */
export const GUICHET = { x: -16.95, y: 391, hx: 1.05, hy: 1.7, z: 2.9 } as const, TABLEAU = { x: -16.9, y: 379, l: 8, h: 4.6, bas: 1.5 } as const;
export const auGuichet = (X: number, Y: number): boolean => { const p = versPiste(X, Y, tmp); return p.x > GUICHET.x && p.x < GUICHET.x + 4.4 && Math.abs(p.y - GUICHET.y) < 2.6; };
const tmp = { x: 0, y: 0 };
export const LICE_DEDANS = -0.4, LICE_DEHORS = ANNEAU.l + 0.35;
/** Les tribunes, sur les deux lignes droites, derrière la lice du dehors : de `s0` à `s1` (m), et leurs rangs. */
export const TRIBUNES = [{ s0: 82, s1: 140, rangs: 6 }, { s0: -57, s1: -30, rangs: 4 }, { s0: 4, s1: 22, rangs: 4 }] as const;
/** Profondeur d'une tribune (m), à partir de la lice. */
export const profondeur = (rangs: number): number => 1.35 + 0.8 * rangs;
interface Boite { kind: 'box'; x: number; y: number; hw: number; hh: number; tag: string; z: number; ca: number; sa: number }
/** Ce qu'on ne traverse pas : les deux lices (par tronçons), le guichet, les poteaux du tableau et de l'arche. */
export function solidesLevriers(): Boite[] {
  const o: Boite[] = [], p = { x: 0, y: 0, h: 0 }, q = { x: 0, y: 0, h: 0 }, D = 2 * ANNEAU.a, coins: number[] = [], d0 = ANNEAU.y - ANNEAU.a - ARRIVEE_Y;
  // la ligne droite d'un seul tenant, le virage en neuf cordes
  for (const b of [0, D + VIRAGE]) { coins.push(d0 + b); for (let i = 0; i <= 9; i++) if (i < 9) coins.push(d0 + b + D + VIRAGE * i / 9); }
  const barre = (x0: number, y0: number, x1: number, y1: number, hh: number, z: number, tag = 'levriers'): void => { const a = versJeu(x0, y0, { x: 0, y: 0 }), b = versJeu(x1, y1, { x: 0, y: 0 }), dx = b.x - a.x, dy = b.y - a.y, l = Math.sqrt(dx * dx + dy * dy); o.push({ kind: 'box', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, hw: l / 2, hh, tag, z, ca: dx / l, sa: dy / l }); };
  coins.forEach((s, i) => { const e = i < coins.length - 1 ? coins[i + 1] : d0 + TOUR; for (const [lat, z] of [[LICE_DEDANS, 0.58], [LICE_DEHORS, 1.04]]) { surAnneau(s, lat, p); surAnneau(e - 1e-6, lat, q); barre(p.x, p.y, q.x, q.y, 0.08, z, 'zone-lice'); } });   // s'enjambe (T1403) ; hauteurs des lisses dessinées
  barre(GUICHET.x, GUICHET.y - GUICHET.hy, GUICHET.x, GUICHET.y + GUICHET.hy, GUICHET.hx, GUICHET.z);
  for (const c of [-1, 1]) barre(TABLEAU.x, TABLEAU.y + c * (TABLEAU.l / 2 - 0.4) - 0.15, TABLEAU.x, TABLEAU.y + c * (TABLEAU.l / 2 - 0.4) + 0.15, 0.15, 6);
  for (const t of TRIBUNES) { const d = profondeur(t.rangs), m = LICE_DEHORS + 0.4 + (d - 0.4) / 2; surAnneau(t.s0 - 1.3, m, p); surAnneau(t.s1 + 1.3, m, q); barre(p.x, p.y, q.x, q.y, (d - 0.4) / 2, 0.95 + 0.5 * t.rangs); }
  return o;
}

// ------------------------------------------------------------------ écurie
/** Une robe : dos, ventre, museau (couleurs), et le motif posé dessus. */
export interface Robe { dos: number; ventre: number; museau: number; motif: 'uni' | 'bringe' | 'taches' | 'chaussettes' }
export interface Chien { nom: string; /** Force de fond, ajoutée à la forme du jour. */ fond: number; robe: Robe }
const R = (dos: number, ventre: number, museau: number, motif: Robe['motif'] = 'uni'): Robe => ({ dos, ventre, museau, motif });
const NOIR = R(0x23242a, 0x33343b, 0x17181c), FAUVE = R(0xc78a4c, 0xe6c79a, 0x5a3a24), BLEU = R(0x6d7684, 0x8b94a1, 0x4a515c), BRINGE = R(0x8a5c34, 0xb98a58, 0x33231a, 'bringe'), CAILLE = R(0xf0ebe0, 0xf7f4ec, 0x8a5b3c, 'taches'),
  SABLE = R(0xe2c08c, 0xf3e2c0, 0x8b6644), GANTE = R(0x2c2d33, 0xf1eee6, 0xe9e4d8, 'chaussettes'), ROUX = R(0xa5532b, 0xd99a68, 0x4a2417, 'chaussettes');
/** L'écurie : aucun vrai chien, aucune personne, aucune marque. Les noms ne se traduisent pas. */
export const ECURIE: readonly Chien[] = [
  { nom: 'Croquette Royale', fond: 0.4, robe: SABLE }, { nom: 'Papy Turbo', fond: -0.1, robe: R(0x9a9ca0, 0xd8d8d4, 0xe6e4de) }, { nom: 'Maître Renifleur', fond: -0.4, robe: CAILLE }, { nom: 'Pas Moi l’Autre', fond: -0.3, robe: GANTE },
  { nom: 'Couscous Boulette', fond: 0.2, robe: SABLE }, { nom: 'Jambon Beurre', fond: 0.3, robe: CAILLE }, { nom: 'Sieste Olympique', fond: -0.8, robe: FAUVE }, { nom: 'Patte Folle', fond: -0.5, robe: BRINGE },
  { nom: 'Mou du Genou', fond: -0.7, robe: BLEU }, { nom: 'La Baronne', fond: 0.5, robe: R(0xf4f1ea, 0xffffff, 0xd9b9a0) }, { nom: 'Cacahuète Atomique', fond: 0.6, robe: FAUVE }, { nom: 'Demain J’arrête', fond: -0.2, robe: NOIR },
  { nom: 'Dernier Métro', fond: -0.3, robe: BLEU }, { nom: 'Grève Surprise', fond: -0.2, robe: ROUX }, { nom: 'Contrôle Fiscal', fond: 0.5, robe: NOIR }, { nom: 'Belle-Maman', fond: 0.3, robe: GANTE },
  { nom: 'Vent Contraire', fond: 0, robe: BLEU }, { nom: 'Pneu Crevé', fond: -0.6, robe: NOIR }, { nom: 'Code Promo', fond: 0.2, robe: SABLE }, { nom: 'Mode Avion', fond: 0.4, robe: R(0xdfe3e8, 0xf6f8fa, 0x7d8794) },
  { nom: 'Batterie Faible', fond: -0.5, robe: BRINGE }, { nom: 'Raclette en Juillet', fond: 0, robe: FAUVE }, { nom: 'Chou-Fleur Cosmique', fond: 0.2, robe: CAILLE }, { nom: 'Bouchon du Périph', fond: -0.6, robe: BLEU },
  { nom: 'Coup de Mou', fond: -0.5, robe: SABLE }, { nom: 'Tartine Supersonique', fond: 0.7, robe: ROUX }, { nom: 'Chaussette Seule', fond: -0.1, robe: GANTE }, { nom: 'Plan B', fond: 0.1, robe: BRINGE },
  { nom: 'Monsieur Glaçon', fond: 0.3, robe: R(0xe9eef2, 0xffffff, 0x9fb0bd) }, { nom: 'Petit Pipi', fond: -0.3, robe: FAUVE },
  // choisis par le propriétaire
  { nom: 'Merguez Party', fond: 0.5, robe: ROUX }, { nom: 'Tajine Turbo', fond: 0.6, robe: FAUVE }, { nom: 'Blanquette Express', fond: 0.4, robe: R(0xeee6d4, 0xfaf6ec, 0xb79a78) }, { nom: 'Cassoulet Nerveux', fond: 0.2, robe: BRINGE },
  { nom: 'Chipolata Fatale', fond: 0.7, robe: ROUX }, { nom: 'Boudin Volant', fond: 0.3, robe: NOIR }, { nom: 'Tiramisu Tragique', fond: -0.3, robe: R(0x5b4030, 0xe9d9bd, 0x3a271c, 'chaussettes') }, { nom: 'Andouillette Sauvage', fond: 0, robe: BLEU },
  { nom: 'Pastèque Furieuse', fond: 0.4, robe: BRINGE }, { nom: 'Tata Monique', fond: 0.1, robe: CAILLE }, { nom: 'Gendre Idéal', fond: 0.3, robe: SABLE }, { nom: 'Le Petit Dernier', fond: -0.6, robe: FAUVE },
  { nom: 'Slip Kangourou', fond: 0, robe: CAILLE }, { nom: 'Colis Perdu', fond: -0.7, robe: SABLE }, { nom: 'Claquettes-Chaussettes', fond: -0.1, robe: GANTE }, { nom: 'Gérard la Foudre', fond: 0.6, robe: NOIR },
  { nom: 'Jean-Michel Virage', fond: -0.2, robe: BLEU }, { nom: 'Docteur Gamelle', fond: -0.4, robe: GANTE }, { nom: 'Baron von Papatte', fond: 0.2, robe: NOIR }, { nom: 'Kiki la Terreur', fond: -0.5, robe: BRINGE },
  { nom: 'Moustache Clandestine', fond: -0.1, robe: GANTE }, { nom: 'Pigeon Mécanique', fond: -0.4, robe: R(0x8d939c, 0xc9ced4, 0x5d636c) },
];

// ------------------------------------------------------------------ hasard
/** Une suite reproductible par course et par usage. */
function suite(n: number, usage: number): () => number {
  let a = (Math.imul(n | 0, 0x9e3779b1) ^ Math.imul(usage + 1, 0x85ebca6b)) >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** À peu près normale, centrée réduite : somme de six tirages. */
const cloche = (r: () => number): number => (r() + r() + r() + r() + r() + r() - 3) * 1.4142135623730951;

// ------------------------------------------------------------------ partants et cotes
export type Forme = 'feu' | 'forme' | 'moyen' | 'mou' | 'siesteux';
export interface Partant { /** Rang dans l'écurie. */ chien: number; /** Chance de gagner, 0 à 1 ; la somme des dix fait 1. */ p: number; /** Rapport du gagnant et du placé : ce que rend 1 croquette misée, mise comprise. */ gagnant: number; place: number; forme: Forme }
/** Part des mises rendue aux joueurs ; `PLAFOND` : le plus haut rapport d'un tiercé. */
export const RENDU = 0.92, PLAFOND = 5000;
/** Une cote lisible : 0,1 près sous 10, 0,5 près sous 20, l'entier au-delà ; jamais moins de 1,1. */
export const arrondir = (c: number): number => Math.max(1.1, c < 10 ? Math.round(c * 10) / 10 : c < 20 ? Math.round(c * 2) / 2 : c < 100 ? Math.round(c) : Math.round(c / 5) * 5);
/** Chance que a, b, c arrivent dans cet ordre (le premier selon les forces, puis le deuxième selon les forces restantes, etc.). */
const ordre = (p: readonly number[], a: number, b: number, c: number): number => p[a] * p[b] / (1 - p[a]) * p[c] / (1 - p[a] - p[b]);
export function chancesPlace(p: readonly number[]): number[] {
  const o = p.map(() => 0);
  for (let a = 0; a < p.length; a++) for (let b = 0; b < p.length; b++) if (b !== a) for (let c = 0; c < p.length; c++) if (c !== a && c !== b) { const q = ordre(p, a, b, c); o[a] += q; o[b] += q; o[c] += q; }
  return o;
}
export function partants(n: number): Partant[] {
  const r = suite(n, 0), pot = ECURIE.map((_, i) => i), l: { chien: number; f: number }[] = [];
  for (let k = 0; k < N_CHIENS; k++) { const [chien] = pot.splice(Math.floor(r() * pot.length), 1); l.push({ chien, f: 0.75 * ECURIE[chien].fond + 0.55 * cloche(r) }); }
  const w = l.map(x => exp(x.f)), t = w.reduce((a, b) => a + b, 0), p = w.map(x => x / t), place = chancesPlace(p);
  return l.map((x, i) => {
    const jour = x.f - 0.75 * ECURIE[x.chien].fond, forme: Forme = jour > 0.6 ? 'feu' : jour > 0.18 ? 'forme' : jour > -0.25 ? 'moyen' : jour > -0.65 ? 'mou' : 'siesteux';
    return { chien: x.chien, p: p[i], gagnant: arrondir(RENDU / p[i]), place: arrondir(RENDU / place[i]), forme };
  });
}
/** Rapports du tiercé a-b-c : dans l'ordre, et dans le désordre ; chacun rend la moitié de `RENDU`. */
export function rapportsTierce(l: readonly Partant[], a: number, b: number, c: number): { ordre: number; desordre: number } {
  const p = l.map(x => x.p), o = ordre(p, a, b, c), tout = o + ordre(p, a, c, b) + ordre(p, b, a, c) + ordre(p, b, c, a) + ordre(p, c, a, b) + ordre(p, c, b, a);
  return { ordre: Math.min(PLAFOND, arrondir(RENDU / 2 / o)), desordre: Math.min(PLAFOND, arrondir(RENDU / 2 / (tout - o))) };
}
/** L'arrivée, du premier au dernier (rangs des partants) : tirée selon les chances, avant que la course ne soit écrite. */
export function arrivee(n: number, l: readonly Partant[] = partants(n)): number[] {
  const r = suite(n, 1), reste = l.map((_, i) => i), o: number[] = [];
  while (reste.length) {
    let t = 0; for (const i of reste) t += l[i].p;
    let x = r() * t, k = 0; while (k < reste.length - 1 && (x -= l[reste[k]].p) >= 0) k++;
    o.push(...reste.splice(k, 1));
  }
  return o;
}

// ------------------------------------------------------------------ paris
export type Genre = 'gagnant' | 'place' | 'tierce';
export interface Pari { /** Numéro de la course. */ n: number; genre: Genre; /** Rangs des partants : un, ou trois dans l'ordre joué. */ chiens: number[]; mise: number }
export const MISES = [10, 50, 100] as const, PARIS_MAX = 5, BOURSE = 200, SECOURS = 100;
/** Ce que rend un pari, mise comprise (0 : perdu). */
export function gain(p: Pari, l: readonly Partant[] = partants(p.n), a: readonly number[] = arrivee(p.n, l)): number {
  if (p.genre === 'gagnant') return p.chiens[0] === a[0] ? Math.round(p.mise * l[a[0]].gagnant) : 0;
  if (p.genre === 'place') return a.indexOf(p.chiens[0]) < 3 ? Math.round(p.mise * l[p.chiens[0]].place) : 0;
  const [x, y, z] = p.chiens, q = rapportsTierce(l, x, y, z);
  if (a[0] === x && a[1] === y && a[2] === z) return Math.round(p.mise * q.ordre);
  return p.chiens.every(i => a.indexOf(i) < 3) ? Math.round(p.mise * q.desordre) : 0;
}

// ------------------------------------------------------------------ horaire
/** Le cycle d'une course (s) : paris et défilé, mise en boîtes (paris fermés), départ, puis l'arrivée fêtée. */
export const HORAIRE = { cycle: 100, defile: 34, ferme: 42, depart: 50, retour: 92 } as const;
export const numeroCourse = (heure: number): number => Math.floor(heure / HORAIRE.cycle);
export const dansCycle = (heure: number): number => heure - numeroCourse(heure) * HORAIRE.cycle;

// ------------------------------------------------------------------ la course écrite
export type Betise = 'chute' | 'pipi' | 'demiTour' | 'assis' | 'trebuche';
export type Evt = 'depart' | 'tete' | 'chute' | 'pipi' | 'demiTour' | 'assis' | 'trebuche' | 'remonte' | 'tour' | 'droite' | 'photo' | 'gagne' | 'echappe' | 'creuse' | 'craque' | 'lache' | 'avale' | 'duel' | 'facile' | 'revenant';
/** Comment la course se raconte. Le scénario habille une arrivée déjà tirée, il ne la choisit pas. */
export type Scenario = 'photo' | 'peloton' | 'echappee' | 'rattrape' | 'remontee' | 'duel';
const SCENARIOS: readonly [Scenario, number][] = [['photo', 0.15], ['peloton', 0.24], ['echappee', 0.16], ['rattrape', 0.14], ['remontee', 0.19], ['duel', 0.12]];
export interface Moment { /** Temps de course (s). */ t: number; quoi: Evt; chien: number }
export interface Incident { quoi: Betise; chien: number; t0: number; t1: number }
export const HZ = 20, DUREE = 44, PAS = DUREE * HZ + 1;
export interface Course { n: number; partants: Partant[]; arrivee: number[]; /** Abscisse et écart à la lice, par chien puis par pas de 1/20 s. */ s: Float32Array; lat: Float32Array; /** Temps de passage de la ligne, par chien. */ temps: number[]; incidents: Incident[]; moments: Moment[]; photo: boolean; scenario: Scenario; /** Le chien du scénario : l'échappé, ou celui qui revient de loin ; −1 : personne. */ heros: number }
/** Vitesse du peloton (m/s) : départ arrêté, puis régulière. */
const V = 16.2, LANCE = 1.5;
/** Chemin du peloton (m) à `t` : la vitesse monte de 0 à V selon V(1 − e^(−t/LANCE)). */
const peloton = (t: number): number => t <= 0 ? 0 : V * (t - LANCE * (1 - exp(-t / LANCE)));
/** Le temps où le peloton passe la ligne. */
export const T_LIGNE = (() => { let a = 0, b = 60; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (peloton(m) < DISTANCE) a = m; else b = m; } return a; })();
const doux = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** Part de la vitesse gardée pendant une bêtise, `u` s après son début. */
const FACTEUR: Record<Betise, { duree: number; f: (u: number) => number }> = {
  chute: { duree: 2.5, f: u => u < 0.7 ? 1 - 0.95 * doux(u / 0.7) : u < 1.3 ? 0.05 : 0.05 + 0.95 * doux((u - 1.3) / 1.2) },
  pipi: { duree: 4, f: u => u < 0.7 ? 1 - doux(u / 0.7) : u < 2.8 ? 0 : doux((u - 2.8) / 1.2) },
  demiTour: { duree: 4.2, f: u => u < 0.7 ? 1 - doux(u / 0.7) : u < 3 ? -0.28 * sin(Math.PI * (u - 0.7) / 2.3) : doux((u - 3) / 1.2) },
  assis: { duree: 3.8, f: u => u < 0.8 ? 1 - doux(u / 0.8) : u < 2.6 ? 0 : doux((u - 2.6) / 1.2) },
  trebuche: { duree: 1.1, f: u => 1 - 0.3 * sin(Math.PI * u / 1.1) },
};
/** Écart au peloton (m) du chien du scénario, à chaque point de passage : largué puis revenu, échappé puis repris, seul devant. */
const DERRIERE = [-1.6, -5.5, -10, -13, -11.5, -7.2], DEVANT = [1.2, 4.5, 8, 10, 10.5, 8.5], SEUL = [1, 2.2, 2, 1.4, 0.8, 0.6];
/** Part du retard final déjà prise par le peloton distancé. */
const RECUL = [0, 0.25, 0.6, 0.85, 1, 1.05];
/** Quand la caméra va chercher celui qui revient de loin (temps de course, s). */
export const REVIENT = 16.8;
/** Mètres perdus sur le peloton lancé. */
export const PERTE = Object.fromEntries((Object.keys(FACTEUR) as Betise[]).map(b => { const { duree, f } = FACTEUR[b]; let p = 0; for (let k = 0; k < 400; k++) p += (1 - f((k + 0.5) * duree / 400)) * V * duree / 400; return [b, p]; })) as Record<Betise, number>;
/** Largeur et longueur qu'un chien occupe. */
export const GABARIT = { l: 0.5, L: 1.6 } as const;

export function ecrireCourse(n: number): Course {
  const l = partants(n), a = arrivee(n, l), r = suite(n, 2), incidents: Incident[] = [];
  // les bêtises : aux derniers, la plus coûteuse au dernier
  const tirage = r(), k = tirage < 0.12 ? 0 : tirage < 0.52 ? 1 : tirage < 0.88 ? 2 : 3, sac: Betise[] = ['chute', 'chute', 'pipi', 'demiTour', 'assis'], pris: Betise[] = [];
  while (pris.length < k) { const [b] = sac.splice(Math.floor(r() * sac.length), 1); pris.push(b); }
  pris.sort((x, y) => PERTE[x] - PERTE[y]);
  const inc: (Incident | null)[] = a.map(() => null);
  pris.forEach((quoi, j) => { const t0 = 7 + (T_LIGNE - 15) * (j + 0.15 + 0.7 * r()) / k; inc[a[N_CHIENS - k + j]] = { quoi, chien: a[N_CHIENS - k + j], t0, t1: t0 + FACTEUR[quoi].duree }; });
  const q = suite(n, 3); let z = q(), scenario: Scenario = 'duel'; for (const [nom, part] of SCENARIOS) { if (z < part) { scenario = nom; break; } z -= part; }
  // l'échappé tient ou se fait reprendre ; celui qui revient de loin gagne deux fois sur trois, et sinon échoue tout près
  const heros = scenario === 'echappee' ? a[0] : scenario === 'rattrape' ? a[1 + Math.floor(q() * 3)] : scenario === 'remontee' ? (q() < 0.67 ? a[0] : a[1 + Math.floor(q() * 2)]) : -1;
  // un des premiers trébuche et revient : le cœur s'arrête, l'arrivée ne change pas
  if (r() < 0.4) { const c = scenario === 'remontee' ? heros : a[Math.floor(r() * 3)], t0 = scenario === 'remontee' ? 7 + 2 * r() : 9 + 6 * r(); inc[c] = { quoi: 'trebuche', chien: c, t0, t1: t0 + FACTEUR.trebuche.duree }; }
  for (const x of inc) if (x) incidents.push(x); incidents.sort((x, y) => x.t0 - y.t0);
  // retards sur le premier quand il passe la ligne (m) : un souffle, ou un gouffre
  const photo = scenario === 'photo' || scenario === 'duel' && q() < 0.5, ecart = 8 + 6 * q(), etire = 0.7 + 1.3 * q(), retard = a.map(() => 0); let d = 0;
  for (let i = 1; i < N_CHIENS; i++) {
    d += i === 1 ? (photo ? 0.05 + 0.18 * r() : scenario === 'echappee' ? ecart : scenario === 'peloton' ? 1.6 + 2.6 * r() : 0.7 + 1.6 * r()) : i === 2 && scenario === 'duel' ? ecart : i < 4 ? (scenario === 'photo' ? 0.1 + 0.6 * r() : 0.3 + 1.3 * r() * etire) : 0.35 + 1.5 * r() * etire;
    const x = inc[a[i]]; if (x && x.quoi !== 'trebuche') d = Math.max(d, PERTE[x.quoi] - 5 + 3 * r() + (scenario === 'echappee' || scenario === 'duel' ? ecart : 0));
    retard[a[i]] = d;
  }
  // l'écart de chacun au peloton : des points de passage, reliés en douceur. Au milieu, rien ne dit qui va gagner ; à six secondes de la
  // ligne, le futur vainqueur est encore derrière un ou deux chiens.
  const s = new Float32Array(N_CHIENS * PAS), lat = new Float32Array(N_CHIENS * PAS), temps = new Array<number>(N_CHIENS).fill(0);
  const rangs = a.map(() => 0); a.forEach((c, i) => { rangs[c] = i; });
  for (let c = 0; c < N_CHIENS; c++) {
    const x = inc[c], perte = x ? PERTE[x.quoi] : 0, fin = -retard[c] + perte, distance = scenario === 'echappee' && c !== heros || scenario === 'duel' && rangs[c] > 1, style = 1.6 * (r() - 0.5), T: number[] = [-1, 0], E: number[] = [0, 0];
    const temps0 = [2.6, 6, 9.5, 13, 16.5, 20];
    temps0.forEach((t, i) => {
      // le peloton distancé perd son terrain peu à peu, du sixième au vingtième seconde
      const ampl = i === 0 ? 0.8 : 2.6, vers = i / 6, recul = distance ? -(x && x.quoi !== 'trebuche' ? ecart : retard[c]) * RECUL[i] : 0; let e = recul + ampl * (2 * r() - 1) + style * (1 - vers) * (i ? 1 : 0.4);
      // le malchanceux court souvent en tête avant sa bêtise ; après, son écart est celui de l'arrivée
      if (x && x.quoi !== 'trebuche') e = t < x.t0 ? e + 1.2 : fin + 0.8 * (r() - 0.5);
      else if (x) e = t < x.t0 ? e : recul + (e - recul) * 0.5 + perte * 0.8;
      if (c === heros) e = (scenario === 'remontee' ? DERRIERE : scenario === 'rattrape' ? DEVANT : SEUL)[i] * (0.85 + 0.3 * q()) + (x && t > x.t0 ? perte : 0);
      else if (scenario === 'duel' && rangs[c] < 2) e = 1.1 * (2 * q() - 1) + (x && t > x.t0 ? perte : 0);
      T.push(t + 0.9 * (r() - 0.5)); E.push(e);
    });
    if (!x || x.quoi === 'trebuche') {
      // l'arrivée : le vainqueur remonte dans les quatre dernières secondes, les battus d'un souffle ont mené
      const rg = rangs[c];
      if (c === heros) { T.push(T_LIGNE - 2.6); E.push((scenario === 'remontee' ? -2.2 : scenario === 'rattrape' ? 3.6 : 0.4) + perte); }
      else if (distance) { T.push(T_LIGNE - 2.6); E.push(fin + 0.8 * (r() - 0.5)); }
      else {
      E[E.length - 1] = rg === 0 ? -1.6 - 1.8 * r() + perte : rg < 4 ? 0.6 + 1.6 * r() - 0.5 * rg + perte : -0.8 - 0.4 * (rg - 4) + 1.6 * (r() - 0.5);
      T.push(T_LIGNE - 2.6); E.push(rg === 0 ? -0.9 - 0.7 * r() + perte : rg < 4 ? 0.5 + 0.7 * r() - 0.35 * rg + perte : 0.6 * fin - 0.4);
      }
    } else if (T[T.length - 1] < T_LIGNE - 3) { T.push(T_LIGNE - 2.6); E.push(fin); }
    T.push(T_LIGNE, T_LIGNE + 1, T_LIGNE + 30); E.push(fin, fin, fin);
    // tangentes (Catmull-Rom), nulles aux deux bouts
    const m = T.map((_, i) => i < 2 || i > T.length - 4 ? 0 : (E[i + 1] - E[i - 1]) / (T[i + 1] - T[i - 1]));
    let j = 0, perdu = 0, passe = false, vf = V, sf = 0, tf = 0;
    for (let i = 0; i < PAS; i++) {
      const t = i / HZ; while (j < T.length - 2 && t >= T[j + 1]) j++;
      if (x && t > x.t0 && t <= x.t1 + 1 / HZ) { const u = t - 0.5 / HZ - x.t0; if (u > 0 && u < x.t1 - x.t0) perdu += (1 - FACTEUR[x.quoi].f(u)) * V / HZ; }
      let q: number;
      if (!passe) {
        const h = T[j + 1] - T[j], u = (t - T[j]) / h, u2 = u * u, u3 = u2 * u;
        const e = (2 * u3 - 3 * u2 + 1) * E[j] + (u3 - 2 * u2 + u) * h * m[j] + (3 * u2 - 2 * u3) * E[j + 1] + (u3 - u2) * h * m[j + 1];
        q = Math.max(0, peloton(t) + e - perdu);
        const p = i ? s[c * PAS + i - 1] : 0; if (q < p && x?.quoi !== 'demiTour') q = p;
        // la ligne : l'heure exacte entre deux pas ; ensuite le chien ralentit jusqu'au pas
        if (i && q >= DISTANCE && p < DISTANCE) { passe = true; vf = (q - p) * HZ; tf = t - (q - DISTANCE) / vf; temps[c] = tf; sf = DISTANCE; }
      } else q = 0;
      if (passe) q = sf + apresLigne(t - tf, vf, rangs[c]);
      s[c * PAS + i] = q;
    }
  }
  placer(s, lat, inc); adoucir(lat);
  return { n, partants: l, arrivee: a, s, lat, temps, incidents, moments: raconter(s, a, temps, incidents, photo, scenario, heros), photo, scenario, heros };
}
/** Mètres courus après la ligne : le chien ralentit et s'arrête avant le chenil (à `CHENIL.s`), les derniers plus tôt. */
function apresLigne(t: number, v: number, rang: number): number { const D = 38 - 2.6 * rang, k = v / D; return D * (1 - exp(-k * t)); }

/** L'écart à la lice : chacun la serre, et passe au large de ceux qui le gênent. */
function placer(s: Float32Array, lat: Float32Array, inc: readonly (Incident | null)[]): void {
  const y = Array.from({ length: N_CHIENS }, (_, c) => ligneBoite(c)), vise = y.slice(), ordreS = y.map((_, c) => c);
  for (let i = 0; i < PAS; i++) {
    const t = i / HZ; for (let c = 0; c < N_CHIENS; c++) lat[c * PAS + i] = y[c];
    if (t < 1.1) continue;
    const S = (c: number): number => s[c * PAS + i];
    ordreS.sort((a, b) => S(b) - S(a) || a - b);
    // du premier au dernier : la place libre la plus proche de la lice, sans traverser quelqu'un
    for (let k = 0; k < N_CHIENS; k++) {
      const c = ordreS[k], x = inc[c], but = x && x.quoi === 'pipi' && t > x.t0 - 0.6 && t < x.t1 ? 6.45 : x && x.quoi === 'assis' && t > x.t0 - 0.3 && t < x.t1 ? 5.6 : 0.55; let v = but;
      for (let essai = 0; essai < 14; essai++) {
        let gene = -1; for (let q = 0; q < k; q++) { const o = ordreS[q]; if (S(o) - S(c) < 2.5 && Math.abs(vise[o] - v) < 0.66) { gene = o; break; } }
        if (gene < 0) break; v = vise[gene] + (but > 5 ? -0.67 : 0.67);
      }
      vise[c] = Math.max(0.45, Math.min(6.5, v));
    }
    for (let c = 0; c < N_CHIENS; c++) { const e = vise[c] - y[c], p = 1.9 / HZ; y[c] += Math.max(-p, Math.min(p, e * 0.16)); }
    // deux chiens côte à côte ne se traversent pas
    for (let tour = 0; tour < 4; tour++) for (let a = 0; a < N_CHIENS; a++) for (let b = a + 1; b < N_CHIENS; b++) {
      const dy = y[b] - y[a], ecart = GABARIT.l * Math.min(1, (GABARIT.L + 0.5 - Math.abs(S(a) - S(b))) / 0.5); if (Math.abs(dy) >= ecart) continue;
      const g = (ecart - Math.abs(dy)) / 2 * (dy < 0 ? -1 : 1); y[a] = Math.max(0.4, y[a] - g); y[b] = Math.max(0.4, y[b] + g);
    }
  }
}
/** L'écart à la lice, moyenné sur un quart de seconde : on se décale, on ne sursaute pas. */
function adoucir(lat: Float32Array): void {
  const F = [0.23, 0.2, 0.125, 0.045, 0.015], l = new Float32Array(PAS);
  for (let c = 0; c < N_CHIENS; c++) { const o = c * PAS; for (let i = 0; i < PAS; i++) { let v = F[0] * lat[o + i]; for (let k = 1; k < 5; k++) v += F[k] * (lat[o + Math.max(0, i - k)] + lat[o + Math.min(PAS - 1, i + k)]); l[i] = v; } lat.set(l, o); }
}
/** Écart à la lice de la boîte `c`. */
export const ligneBoite = (c: number): number => 0.55 + 0.65 * c;

/** Les moments à annoncer, dans l'ordre. */
function raconter(s: Float32Array, a: readonly number[], temps: readonly number[], inc: readonly Incident[], photo: boolean, scenario: Scenario, heros: number): Moment[] {
  const o: Moment[] = [{ t: 0, quoi: 'depart', chien: 0 }]; let tete = -1, vu = 2;
  const premier = (i: number): number => { let m = 0; for (let c = 1; c < N_CHIENS; c++) if (s[c * PAS + i] > s[m * PAS + i]) m = c; return m; };
  for (const x of inc) o.push({ t: x.t0 + (x.quoi === 'pipi' ? 0.7 : 0.1), quoi: x.quoi, chien: x.chien });
  for (let i = 3 * HZ; i < (T_LIGNE - 1) * HZ; i++) { const m = premier(i); if (m !== tete && i / HZ > vu + 1.8) { tete = m; vu = i / HZ; o.push({ t: vu, quoi: 'tete', chien: m }); } }
  const v = a[0], w = T_LIGNE - 3.4, echappe = scenario === 'echappee' || scenario === 'rattrape';
  // dit quand on le voit : l'avance se mesure sur la course écrite, pas à l'heure du scénario
  const dire = (quoi: Evt, chien: number, de: number, vrai: (i: number) => boolean): void => { for (let i = Math.round(de * HZ); i < (T_LIGNE - 3) * HZ; i++) if (vrai(i)) { o.push({ t: i / HZ, quoi, chien }); return; } };
  const avance = (c: number, i: number, avec = -1): number => { let m = -1e9; for (let d = 0; d < N_CHIENS; d++) if (d !== c && d !== avec) m = Math.max(m, s[d * PAS + i]); return s[c * PAS + i] - m; };
  if (echappe) { dire('echappe', heros, 6, i => avance(heros, i) > 3.5); dire('creuse', heros, 12, i => avance(heros, i) > 7.5); }
  if (scenario === 'rattrape') dire('craque', heros, 19, i => avance(heros, i) < 5.5);
  if (scenario === 'remontee') { dire('lache', heros, 10.5, i => avance(heros, i) < -10); dire('avale', heros, REVIENT, () => true); }
  if (scenario === 'duel') dire('duel', v, 9, i => Math.min(avance(v, i, a[1]), avance(a[1], i, v)) > 3.5);
  if (scenario === 'remontee' || scenario === 'rattrape') o.push({ t: w, quoi: 'remonte', chien: scenario === 'remontee' ? heros : v });
  else if (scenario === 'photo' || scenario === 'peloton') o.push({ t: w, quoi: 'remonte', chien: a[1 + Math.floor(temps[v] * 1000) % 2] === premier(Math.floor(w * HZ)) ? v : a[1 + Math.floor(temps[v] * 1000) % 2] });
  const quand = (d: number): number => { let i = 0; while (i < PAS - 1 && s[premier(i) * PAS + i] < d) i++; return i / HZ; };
  o.push({ t: quand(DISTANCE - TOUR), quoi: 'tour', chien: 0 }, { t: quand(DISTANCE - 62), quoi: 'droite', chien: 0 });
  if (photo) o.push({ t: temps[v] + 0.05, quoi: 'photo', chien: v }); o.push({ t: temps[v] + (photo ? 1.2 : 0.05), quoi: photo ? 'gagne' : scenario === 'echappee' ? 'facile' : scenario === 'remontee' && heros === v ? 'revenant' : 'gagne', chien: v });
  // le tout-venant se tait quand il y a mieux à dire au même moment
  const banal = (e: Moment): boolean => e.quoi === 'tete' || e.quoi === 'tour' || e.quoi === 'droite';
  return o.filter(e => !banal(e) || !o.some(f => !banal(f) && f.quoi !== 'depart' && Math.abs(f.t - e.t) < 1.2)).sort((x, y) => x.t - y.t);
}

// ------------------------------------------------------------------ l'horloge de la course
/** Le ralenti de l'arrivée : la course passe à `K` de sa vitesse autour de la ligne. */
export const RALENTI = { avant: 0.55, apres: 0.35, k: 0.25 } as const;
const T0 = T_LIGNE - RALENTI.avant, T1 = T_LIGNE + RALENTI.apres, L1 = (T1 - T0) / RALENTI.k;
/** Temps de course (s, négatif avant le départ) à `c` s du début du cycle. */
export function tempsCourse(c: number): number { const t = c - HORAIRE.depart; return t < T0 ? t : t < T0 + L1 ? T0 + (t - T0) * RALENTI.k : T1 + t - T0 - L1; }
/** L'instant du cycle où la course en est à `t`. */
export function instantCycle(t: number): number { return HORAIRE.depart + (t < T0 ? t : t < T1 ? T0 + (t - T0) / RALENTI.k : T0 + L1 + t - T1); }
/** Le résultat est affiché, et les paris payés, à partir de là (s du cycle). */
export const RESULTAT = instantCycle(T_LIGNE + 2.4);

export type Allure = 'cache' | 'pas' | 'boite' | 'galop' | 'chute' | 'pipi' | 'assis' | 'arret';
export interface Etat { s: number; lat: number; /** Vitesse le long de la piste (m/s). */ v: number; /** Vitesse en travers, vers la lice du dehors (m/s). */ cote: number; /** Cap ajouté à celui de la piste (rad). */ tourne: number; allure: Allure; /** Secondes depuis le début de la bêtise. */ u: number }
export const etatNeuf = (): Etat => ({ s: 0, lat: 0, v: 0, cote: 0, tourne: 0, allure: 'cache', u: 0 });
/** Boîtes de départ, en abscisse de l'anneau : `DISTANCE` avant l'arrivée. */
export const BOITES = -DISTANCE;
// entre deux pas, une courbe (B-spline : place, vitesse et accélération sans saut), pas un segment : lu en ligne droite, le chien avançait par à-coups, vingt par seconde
const P0 = (t: Float32Array, o: number, i: number): number => t[o + (i < 0 ? 0 : i > PAS - 1 ? PAS - 1 : i)];
const lire = (t: Float32Array, c: number, x: number): number => { const i = Math.floor(x), k = x - i, o = c * PAS, a = P0(t, o, i - 1), b = P0(t, o, i), d = P0(t, o, i + 1), e = P0(t, o, i + 2), k2 = k * k, k3 = k2 * k; return (a * (1 - 3 * k + 3 * k2 - k3) + b * (4 - 6 * k2 + 3 * k3) + d * (1 + 3 * k + 3 * k2 - 3 * k3) + e * k3) / 6; };
/** La pente de la même courbe, par seconde. */
const vite = (t: Float32Array, c: number, x: number): number => { const i = Math.floor(x), k = x - i, o = c * PAS, a = P0(t, o, i - 1), b = P0(t, o, i), d = P0(t, o, i + 1), e = P0(t, o, i + 2), k2 = k * k; return (a * (-1 + 2 * k - k2) + b * (-4 * k + 3 * k2) + d * (1 + 2 * k - 3 * k2) + e * k2) * HZ / 2; };
// du chenil aux boîtes, dans le sens de la course
export const DEFILE = (() => { let d = (BOITES - CHENIL.s) % TOUR; while (d < 0) d += TOUR; return d; })();
/** Les boîtes gênent la piste au deuxième passage : 0 en travers de la piste, 1 rangées à l'intérieur de l'anneau. */
export const rangees = (cy: number): number => { const t = cy - HORAIRE.depart; return t < 0 ? 1 - doux((cy - 1) / 5) : doux((t - 2.2) / 4.5); };
/** Les rideaux du chenil, 1 levés : le temps que les chiens rentrent puis sortent ; à terre pendant la course, qui passe dessous. */
export const rideaux = (cy: number): number => cy < HORAIRE.depart ? 1 - doux((cy - HORAIRE.defile) / 2) : doux((cy - HORAIRE.retour + 5) / 2);
/** Où est le chien `c` à `cy` s du cycle : défilé, boîte, course, retour au chenil. Rien n'est alloué. */
export function etatChien(k: Course, c: number, cy: number, o: Etat): Etat {
  o.tourne = 0; o.u = 0; o.cote = 0;
  if (cy < HORAIRE.depart) {
    // en file, à 2,2 m l'un de l'autre, puis chacun rejoint sa boîte
    const v = 1.8, tArr = HORAIRE.defile - 8 + c * 1.3, D = DEFILE, q = D - (tArr - cy) * v, l = ligneBoite(c);
    if (q >= D) { o.s = BOITES; o.lat = l; o.v = 0; o.allure = 'boite'; return o; }
    if (q < 0) { o.s = BOITES - D; o.lat = 3.2; o.v = 0; o.allure = 'cache'; return o; }
    const e = doux((q - D + 9) / 7); o.s = BOITES - D + q; o.lat = 3.2 + 0.35 * sin(c * 2.1 + cy * 0.5) * (1 - e) + (l - 3.2) * e; o.v = v; o.allure = 'pas'; return o;
  }
  const t = tempsCourse(cy), x = Math.max(0, Math.min(PAS - 1, t * HZ)); o.s = BOITES + lire(k.s, c, x); o.lat = lire(k.lat, c, x);
  o.v = vite(k.s, c, x); o.cote = vite(k.lat, c, x);
  o.allure = o.v < 0.25 ? 'arret' : 'galop';
  for (let i = 0; i < k.incidents.length; i++) {
    const y = k.incidents[i]; if (y.chien !== c || t < y.t0 || t > y.t1) continue; const u = t - y.t0; o.u = u;
    if (y.quoi === 'chute') o.allure = 'chute'; else if (y.quoi === 'pipi') { if (u > 0.6 && u < 2.9) o.allure = 'pipi'; } else if (y.quoi === 'assis') { if (u > 0.7 && u < 2.7) o.allure = 'assis'; }
    else if (y.quoi === 'demiTour') { o.tourne = Math.PI * (doux((u - 0.4) / 0.6) - doux((u - 2.8) / 0.6)); o.v = Math.abs(o.v); if (o.v < 0.25) o.allure = 'pas'; }
  }
  // la fête finie, tout le monde rentre au chenil à la file, du premier au dernier, et s'arrête derrière le rideau
  if (cy > HORAIRE.retour) {
    const d = cy - HORAIRE.retour, but = CHENIL.s, reste = but - o.s, q = Math.max(0, d - k.arrivee.indexOf(c) * 0.12), p = 8 * (q - 0.8 * (1 - exp(-q / 0.8)));
    if (p > 0) { if (p >= reste) { o.s = but; o.lat = 3.2; o.v = 0; o.allure = 'cache'; } else { o.s += p; o.v = 8 * (1 - exp(-q / 0.8)); o.allure = 'galop'; o.lat += (3.2 - o.lat) * Math.min(1, p / 12); } }
  }
  return o;
}
