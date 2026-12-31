// T1248 : la descente à ski sur bosses de la Butte, règle seule (ni rendu, ni hasard, ni allocation par pas). Tout est dans le repère du
// lieu `butte` : u vers la droite, v vers la basilique, hauteurs en mètres sur le bas du square, comme la grille de relief du paquet.
// La descente va vers les v décroissants. Règle, interface de branchement et choix du profil : docs/domaines/jeu/bosses.md.
import * as det from './maths';

// ------------------------------------------------------------------ repère du lieu (`style.repere` de tools/lieux/butte/fiche.json)
export const REPERE = { x: 526, y: 2639, cap: 120.25 - 90 } as const;
const CA = det.cos(REPERE.cap * Math.PI / 180), SA = det.sin(REPERE.cap * Math.PI / 180);
export interface Point2 { x: number; y: number }
export const versJeu = (u: number, v: number, out: Point2): Point2 => { out.x = REPERE.x + u * CA - v * SA; out.y = REPERE.y + u * SA + v * CA; return out; };
export const versLieu = (x: number, y: number, out: Point2): Point2 => { out.x = (x - REPERE.x) * CA + (y - REPERE.y) * SA; out.y = -(x - REPERE.x) * SA + (y - REPERE.y) * CA; return out; };

// ------------------------------------------------------------------ la piste
/** Couloir (`COULOIR` de butte_plan.py), portillon et ligne d'arrivée. */
export const PISTE = { u0: 4, u1: 16, v0: -20, v1: 140, depart: 140, arrivee: -16, milieu: 10, marge: 0.4 } as const;
/** Altitude de la neige sans les bosses, [v, z] de v croissant à décroissant ; droite entre deux points. Elle couvre le relief, les
 *  garde-corps des deux volées (v 108 à 119 et 129 à 147), la balustrade du grand mur (v 96,5) et celle du fer à cheval (v 0,5). */
export const PROFIL: readonly (readonly [number, number])[] = [
  [140, 49.45], [134, 47.25], [130.8, 46.05], [129, 46.65], [128.5, 44], [119.4, 44], [118.8, 44.95], [113.5, 43.75], [108, 42.4],
  [101, 41], [98.5, 40.8], [96, 41.6], [95.5, 39.6], [78, 31.2], [76, 30.6], [52, 22.5], [46, 21.9], [22, 14.9], [16, 14.45], [1, 12.75], [0, 12.35],
  [-12, 6.6], [-20, 6.2],
];
/** Les deux sauts : bord de l'appel (v), pente qui le lance, longueur de la zone d'appel. Le premier passe la rue du Cardinal-Dubois,
 *  le second la terrasse du milieu depuis le haut du grand mur. */
export const SAUTS = [{ v: 129, pente: 0.58, appel: 6 }, { v: 96, pente: 0.38, appel: 6 }] as const;
/** Les trois champs de bosses [v haut, v bas]. */
export const CHAMPS: readonly (readonly [number, number])[] = [[113, 103], [72, 48], [43, 4]];
export const BOSSES = { pas: 3.5, creux: 0.45, colonne: 3, fondu: 1.75 } as const;

/** Altitude du profil en v (sans bosses), bornée aux deux bouts. */
export function profil(v: number): number {
  if (v >= PROFIL[0][0]) return PROFIL[0][1];
  for (let i = 1; i < PROFIL.length; i++) {
    const b = PROFIL[i]; if (v >= b[0]) { const a = PROFIL[i - 1]; return b[1] + (a[1] - b[1]) * (v - b[0]) / (a[0] - b[0]); }
  }
  return PROFIL[PROFIL.length - 1][1];
}
/** 1 au cœur d'un champ, 0 hors des champs, fondu sur `BOSSES.fondu` aux deux bouts. */
function champ(v: number): number {
  for (let i = 0; i < CHAMPS.length; i++) { const c = CHAMPS[i]; if (v < c[0] && v > c[1]) return Math.min(1, (c[0] - v) / BOSSES.fondu, (v - c[1]) / BOSSES.fondu); }
  return 0;
}
/** Hauteur de la bosse seule (0 à 0,45 m) : en quinconce, colonnes de 3 m, sommets tous les 3,5 m décalés d'une demie d'une colonne à l'autre. */
export function bosse(u: number, v: number): number {
  const f = champ(v); if (f === 0) return 0;
  return BOSSES.creux * f * (0.5 + 0.5 * det.cos(2 * Math.PI * v / BOSSES.pas) * det.cos(Math.PI * (u - PISTE.milieu) / BOSSES.colonne));
}
/** Altitude de la neige en (u, v) du couloir : ce que dessine le maillage et ce que lit le skieur. */
export const altitudeNeige = (u: number, v: number): number => profil(v) + bosse(u, v);
export const dansPiste = (u: number, v: number): boolean => u >= PISTE.u0 && u <= PISTE.u1 && v >= PISTE.v0 && v <= PISTE.v1;
/** Épaisseur de neige au-dessus du relief `sol` (altitude de la grille du lieu en ce point) ; 0 hors du couloir. */
export const hauteurBosses = (u: number, v: number, sol: number): number => dansPiste(u, v) ? Math.max(0, altitudeNeige(u, v) - sol) : 0;

// ------------------------------------------------------------------ règle
export const H = 1 / 120;
export const REGLES = {
  g: 9.81, frottement: 0.35, trainee: 0.035, carre: 0.32, capMax: 1.1, capTaux: 3.2,
  vDepart: 7, vMin: 3, vMax: 14,
  parfait: 0.12, correct: 0.25, blocage: 0.3,
  secousse: 0.24, raideur: 0.04, bonParfait: 0.08, bonVirage: 0.1, calme: 0.02, filet: 0.15, plat: 0.5,
  roulade: 1.2, releve: 0.8,
  detenteParfaite: 2.5, detenteCorrecte: 1.7,
  /** Durée des figures (s) : écart, croix, demi-tour des skis, saut périlleux arrière. */
  figures: [0, 0.45, 0.55, 0.7, 0.95],
  /** Temps (s) au-dessus duquel la note de vitesse est nulle, en dessous duquel elle est pleine. */
  lent: 36, rapide: 23,
} as const;
export const ECART = 1, CROIX = 2, DEMI_TOUR = 3, PERILLEUX = 4;
/** Points d'une figure finie (sur 4). */
const FIGURE_PTS = [0, 2, 2.5, 3, 4];
/** Évènements du dernier appel (bits) : pour les sons, la neige, le carton. */
export const EVT = { parfait: 1, correct: 2, secoue: 4, virage: 8, filet: 16, saut: 32, figure: 64, reception: 128, chute: 256, debout: 512, arrivee: 1024, raide: 2048 } as const;

/** Les deux pouces. `x` : stick, > 0 à la droite du skieur vu de dos (vers les u décroissants) ; `y` : > 0 vers l'avant ;
 *  `absorber` : bouton tenu. La vue de face (bouton VUE) inverse `x` avant d'appeler. */
export interface Entree { x: number; y: number; absorber: boolean }
export type Phase = 'course' | 'air' | 'chute' | 'fini';
export interface Descente {
  phase: Phase;
  u: number; v: number; z: number;
  /** Écart de cap à la ligne de pente (rad), > 0 vers les u décroissants. */
  cap: number;
  vitesse: number; vz: number;
  /** Chrono (s), du départ à la ligne. */
  t: number; reste: number;
  desequilibre: number;
  evts: number;
  // ABSORBER : bouton au pas d'avant, appui en attente, sommet en attente, raideur après un appui dans le vide
  tenu: boolean; appui: number; sommet: number; dernierSommet: number; raide: number;
  // détente : instant du relâcher dans l'appel
  lacher: number; envol: number; elan: boolean; detente: number; saut: number;
  // figure en cours, part faite, stick revenu au neutre depuis l'envol
  figure: number; faite: number; neutre: boolean;
  // virages
  cote: number; propre: boolean;
  tChute: number;
  // notes
  sommets: number; qualite: number; virages: number; chutes: number; ptsSauts: number;
}
export function nouvelleDescente(): Descente {
  return { phase: 'course', u: PISTE.milieu, v: PISTE.depart, z: profil(PISTE.depart), cap: 0, vitesse: REGLES.vDepart, vz: 0, t: 0, reste: 0, desequilibre: 0, evts: 0,
    tenu: false, appui: -1, sommet: -1, dernierSommet: 1e9, raide: -1, lacher: -1, envol: -1, elan: false, detente: 0, saut: -1, figure: 0, faite: 0, neutre: false,
    cote: 0, propre: true, tChute: 0, sommets: 0, qualite: 0, virages: 0, chutes: 0, ptsSauts: 0 };
}

const colonne = (u: number): number => Math.round((u - PISTE.milieu) / BOSSES.colonne);
/** Décalage (m) des sommets de la colonne sous `u`. */
const phaseDe = (u: number): number => (colonne(u) & 1) * BOSSES.pas / 2;
/** v du prochain sommet de bosse sous les skis (celui où appuyer), ou NaN s'il n'y en a plus : repère de l'affichage et du robot. */
export function prochainSommet(d: Descente): number {
  const p = phaseDe(d.u);
  for (let k = Math.ceil((d.v - p) / BOSSES.pas) - 1; k >= 0; k--) {
    const s = k * BOSSES.pas + p;
    if (d.dernierSommet - s >= 2.5 && champ(s) >= 0.5) return s;
  }
  return NaN;
}

function tomber(d: Descente): void {
  d.phase = 'chute'; d.tChute = 0; d.chutes++; d.evts |= EVT.chute; d.vitesse = 0; d.vz = 0; d.z = altitudeNeige(d.u, d.v);
  d.figure = 0; d.faite = 0; d.sommet = -1; d.appui = -1; d.lacher = -1; d.envol = -1; d.elan = false; d.propre = false;
}
function secouer(d: Descente, x: number): void { d.desequilibre += x; if (d.desequilibre >= 1) { d.desequilibre = 1; tomber(d); } }
/** Un sommet est jugé : `e` écart entre l'appui et le sommet (s), ou Infinity sans appui. */
function juger(d: Descente, e: number): void {
  // tout droit sur la bosse : l'absorption compte moitié, c'est une épreuve de virages
  const carre = Math.abs(d.cap) > 0.15 ? 1 : 0.5;
  d.sommets++;
  if (e <= REGLES.parfait) { d.qualite += carre; d.evts |= EVT.parfait; d.vitesse += 0.2; d.desequilibre = Math.max(0, d.desequilibre - REGLES.bonParfait); }
  else if (e <= REGLES.correct) { d.qualite += 0.6 * carre; d.evts |= EVT.correct; }
  else { d.evts |= EVT.secoue; d.vitesse *= 0.9; d.propre = false; secouer(d, REGLES.secousse); }
}

function appuyer(d: Descente): void {
  if (d.phase !== 'course') return;
  const bosses = champ(d.v) > 0;
  // marteler le bouton ne sert à rien : raide, chaque nouvel appui prolonge la raideur
  if (d.t < d.raide) { if (bosses) d.raide = d.t + REGLES.blocage; return; }
  if (d.sommet >= 0) { juger(d, d.t - d.sommet); d.sommet = -1; }
  else if (d.appui >= 0 && bosses) raidir(d);
  else d.appui = d.t;
}
/** Appui dans le vide (ou doublé) : les jambes restent raides un instant. */
function raidir(d: Descente): void { d.appui = -1; d.raide = d.t + REGLES.blocage; d.evts |= EVT.raide; secouer(d, REGLES.raideur); }

function detente(d: Descente, age: number): void {
  const q = age <= REGLES.parfait ? 2 : age <= REGLES.correct ? 1 : 0; if (!q) return;
  d.detente = q; d.vz += q === 2 ? REGLES.detenteParfaite : REGLES.detenteCorrecte;
}

function glisser(d: Descente, x: number): void {
  const R = REGLES, but = x * R.capMax, pas = R.capTaux * H;
  d.cap += Math.max(-pas, Math.min(pas, but - d.cap));
  // virage propre : on change de carre, sans secousse depuis le précédent
  const c = d.cap > 0.25 ? 1 : d.cap < -0.25 ? -1 : 0;
  if (c !== 0 && c !== d.cote) {
    if (d.cote !== 0 && d.propre && champ(d.v) > 0) { d.virages++; d.evts |= EVT.virage; d.desequilibre = Math.max(0, d.desequilibre - R.bonVirage); }
    d.cote = c; d.propre = true;
  }
  const pente = (profil(d.v + 0.1) - profil(d.v - 0.1)) / 0.2, co = det.cos(d.cap), si = det.sin(d.cap);
  const a = R.g * pente / Math.sqrt(1 + pente * pente) * co - R.frottement - R.trainee * d.vitesse * d.vitesse - R.carre * si * si * d.vitesse;
  d.vitesse = Math.max(R.vMin, Math.min(R.vMax, d.vitesse + a * H));
  d.desequilibre = Math.max(0, d.desequilibre - R.calme * H);
  const u = d.u - si * d.vitesse * H, v = d.v - co * d.vitesse * H;
  const bord = PISTE.milieu + Math.max(PISTE.u0 + PISTE.marge - PISTE.milieu, Math.min(PISTE.u1 - PISTE.marge - PISTE.milieu, u - PISTE.milieu));
  d.u = bord;
  if (bord !== u) {
    // filet : il renvoie vers le milieu
    d.cap = (bord > PISTE.milieu ? 1 : -1) * Math.max(0.3, Math.abs(d.cap) * 0.5); d.vitesse = Math.max(R.vMin, d.vitesse * 0.8); d.evts |= EVT.filet; d.propre = false; secouer(d, R.filet);
    if ((d.phase as Phase) === 'chute') return;
  }
  // sommet franchi sous les skis
  const p = phaseDe(d.u), s = Math.floor((d.v - p) / BOSSES.pas) * BOSSES.pas + p;
  if (v <= s && d.v > s && d.dernierSommet - s >= 2.5 && champ(s) >= 0.5) {
    d.dernierSommet = s;
    if (d.sommet >= 0) { juger(d, Infinity); d.sommet = -1; if ((d.phase as Phase) === 'chute') return; }
    if (d.appui >= 0 && d.t - d.appui <= R.correct) { juger(d, d.t - d.appui); d.appui = -1; } else d.sommet = d.t;
    if ((d.phase as Phase) === 'chute') return;
  }
  for (let i = 0; i < SAUTS.length; i++) {
    const k = SAUTS[i];
    if (d.v > k.v && v <= k.v) {
      d.phase = 'air'; d.saut = i; d.evts |= EVT.saut; d.v = v; d.vz = d.vitesse * co * k.pente; d.z = profil(k.v); d.envol = d.t; d.elan = d.tenu; d.detente = 0; d.figure = 0; d.faite = 0; d.neutre = false; d.sommet = -1; d.appui = -1;
      if (d.lacher >= 0) detente(d, d.t - d.lacher);
      d.lacher = -1;
      return;
    }
  }
  d.v = v; d.z = altitudeNeige(d.u, v);
}

function voler(d: Descente, e: Entree): void {
  const R = REGLES, x = e.x, y = e.y, m = Math.max(Math.abs(x), Math.abs(y));
  if (m < 0.3) d.neutre = true;
  else if (m > 0.6 && d.neutre && d.figure === 0) d.figure = Math.abs(y) >= Math.abs(x) ? (y > 0 ? ECART : PERILLEUX) : (x > 0 ? DEMI_TOUR : CROIX);
  if (d.figure !== 0 && d.faite < 1) { d.faite = Math.min(1, d.faite + H / R.figures[d.figure]); if (d.faite >= 1) d.evts |= EVT.figure; }
  d.vz -= R.g * H; d.z += d.vz * H;
  const co = det.cos(d.cap);
  d.u = Math.max(PISTE.u0 + PISTE.marge, Math.min(PISTE.u1 - PISTE.marge, d.u - det.sin(d.cap) * d.vitesse * H));
  d.v -= co * d.vitesse * H;
  const sol = altitudeNeige(d.u, d.v);
  if (d.z > sol) return;
  const pente = (profil(d.v + 0.1) - profil(d.v - 0.1)) / 0.2;
  d.z = sol; d.phase = 'course'; d.vz = 0; d.envol = -1; d.evts |= EVT.reception;
  // sommets passés en vol : ni comptés ni manqués
  d.dernierSommet = d.v;
  if (d.figure !== 0 && d.faite < 1) { tomber(d); return; }
  // à plat (la rue, ou le talus manqué) : la réception secoue et la figure comme la détente ne valent rien
  if (pente < 0.15) { d.figure = 0; d.faite = 0; d.vitesse *= 0.6; d.propre = false; secouer(d, R.plat); return; }
  d.ptsSauts += Math.min(10, 3 + d.detente * 1.5 + (d.figure ? FIGURE_PTS[d.figure] : 0));
  d.figure = 0; d.faite = 0;
}

function sousPas(d: Descente, e: Entree, presse: boolean, relache: boolean): void {
  const R = REGLES;
  d.t += H;
  if (d.phase === 'chute') {
    d.tChute += H;
    if (d.tChute >= R.roulade + R.releve) { d.phase = 'course'; d.vitesse = R.vDepart; d.cap = 0; d.cote = 0; d.desequilibre = 0.2; d.dernierSommet = d.v; d.evts |= EVT.debout; }
    return;
  }
  if (presse) appuyer(d);
  if (relache) {
    if (d.phase === 'air') { if (d.elan && d.t - d.envol <= R.correct) detente(d, d.t - d.envol); d.elan = false; }
    else for (let i = 0; i < SAUTS.length; i++) if (d.v > SAUTS[i].v && d.v - SAUTS[i].v <= SAUTS[i].appel) d.lacher = d.t;
  }
  if (d.sommet >= 0 && d.t - d.sommet > R.correct) { d.sommet = -1; juger(d, Infinity); }
  if (d.appui >= 0 && d.t - d.appui > R.correct) {
    if (champ(d.v) > 0) raidir(d); else d.appui = -1;
  }
  if ((d.phase as Phase) === 'chute') return;
  if (d.phase === 'air') voler(d, e); else glisser(d, Math.max(-1, Math.min(1, e.x || 0)));
  if (d.v <= PISTE.arrivee && d.phase === 'course') { d.phase = 'fini'; d.evts |= EVT.arrivee; }
}

/** Avance la descente de `dt` secondes par pas fixes de 1/120 s : le résultat ne dépend pas de la cadence d'image. `dt` est borné à 0,1 s
 *  (retour d'arrière-plan). N'alloue rien. */
export function stepDescente(d: Descente, e: Entree, dt: number): Descente {
  d.evts = 0;
  if (d.phase === 'fini' || !(dt > 0)) return d;
  d.reste += Math.min(dt, 0.1);
  let presse = e.absorber && !d.tenu, relache = !e.absorber && d.tenu;
  while (d.reste >= H - 1e-9 && (d.phase as Phase) !== 'fini') {
    d.reste -= H;
    d.tenu = e.absorber; sousPas(d, e, presse, relache); presse = false; relache = false;
  }
  return d;
}

// ------------------------------------------------------------------ note et record
export interface Note { virages: number; sauts: number; vitesse: number; total: number; t: number }
/** Sommets attendus et virages propres d'une bonne descente : en dessous, la note de virages baisse. */
const SOMMETS = 16, VIRAGES = 8, PAR_CHUTE = 8;
/** Virages sur 60 (absorption 45, enchaînement 15), sauts sur 20, vitesse sur 20 ; chaque chute retire 8 points au total. */
export function noter(d: Descente, out: Note = { virages: 0, sauts: 0, vitesse: 0, total: 0, t: 0 }): Note {
  const fini = d.phase === 'fini';
  out.virages = Math.round(45 * d.qualite / Math.max(SOMMETS, d.sommets) + 15 * Math.min(1, d.virages / VIRAGES));
  out.sauts = Math.round(Math.min(20, d.ptsSauts));
  out.vitesse = fini ? Math.round(20 * Math.max(0, Math.min(1, (REGLES.lent - d.t) / (REGLES.lent - REGLES.rapide)))) : 0;
  out.total = Math.max(0, out.virages + out.sauts + out.vitesse - PAR_CHUTE * d.chutes);
  out.t = Math.round(d.t * 100) / 100;
  return out;
}

/** Clé du record gardé sur le téléphone. */
export const CLE_RECORD = 'obelisque.bosses.1';
/** Le record relu du téléphone : un texte abîmé, `null`, une valeur hors bornes ou une entrée bancale sont oubliés, jamais suivis. */
export function lireRecordBosses(texte: string | null): Note | null {
  let o: unknown = null; try { o = JSON.parse(texte ?? 'null'); } catch { /* ignoré */ }
  if (!o || typeof o !== 'object') return null;
  const n = o as Partial<Note>, dans = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
  if (!dans(n.virages, 60) || !dans(n.sauts, 20) || !dans(n.vitesse, 20) || !dans(n.total, 100) || !dans(n.t, 3600) || n.t === 0) return null;
  return { virages: n.virages, sauts: n.sauts, vitesse: n.vitesse, total: n.total, t: n.t };
}
