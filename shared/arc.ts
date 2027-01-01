// T1281 : escalader l'Arc de triomphe, puis sauter en parachute ; règle seule (ni rendu, ni hasard, ni allocation par pas).
// Repère du jeu (m) : x vers les Tuileries, y vers la Madeleine, hauteurs sur le dallage de la place. Cotes : `tools/lieux/commun/arc_etoile.py`,
// contrôlées sur le maillage du paquet `etoile` par client/test/arc.test.ts. Contrat, boucle et réglages : docs/domaines/jeu/arc.md.
import * as det from './maths';
import { RELIEF_H, RELIEF_L, RELIEF_PAS, RELIEFS } from './arc-relief';

/** Sous-pas fixe (s) des deux règles : même partie à 30, 60 ou 120 images par seconde. */
export const H = 1 / 120;
const DT_MAX = 0.1;

// ------------------------------------------------------------------ le monument
/** `demiX` : dans l'axe des Champs (épaisseur) ; `demiY` : nord-sud (longueur) ; `saillie` : la corniche, le point le plus au-dehors en hauteur. */
export const ARC = { x: -2124.7, y: -3.5, demiX: 11.105, demiY: 22.41, haut: 49.54, saillie: 1.5, pile: 14.86, socleL: 3.3, socleP: 2, socleH: 5.9 } as const;
/** Replats où l'on se tient debout : piédestal d'un groupe, imposte, dessus de la corniche, terrasse. */
export const REPLATS = { socle: 5.9, imposte: 22.25, corniche: 41, terrasse: 49.54 } as const;
export interface Face { nom: string; /** normale sortante */ nx: number; ny: number; /** sens de `s` : vers la droite de qui regarde le mur */ tx: number; ty: number; /** demi-longueur ; du centre au nu du mur */ demi: number; fond: number }
/** Champs-Élysées, Grande-Armée, nord (avenue de Wagram), sud (avenue Kléber). */
export const FACES: readonly Face[] = [
  { nom: 'champs', nx: 1, ny: 0, tx: 0, ty: 1, demi: ARC.demiY, fond: ARC.demiX },
  { nom: 'armee', nx: -1, ny: 0, tx: 0, ty: -1, demi: ARC.demiY, fond: ARC.demiX },
  { nom: 'nord', nx: 0, ny: 1, tx: -1, ty: 0, demi: ARC.demiX, fond: ARC.demiY },
  { nom: 'sud', nx: 0, ny: -1, tx: 1, ty: 0, demi: ARC.demiX, fond: ARC.demiY },
];

// ------------------------------------------------------------------ la terrasse
export interface Boite { x: number; y: number; hw: number; hh: number; z: number }
/** Rectangle où l'on marche, à `ARC.haut` : jusqu'à 0,5 m du bord. */
export const TERRASSE = { x: ARC.x, y: ARC.y, hw: ARC.demiX - 0.5, hh: ARC.demiY - 0.5, z: ARC.haut } as const;
/** Le présentoir du parachute (centre, demi-cotes, hauteur) : on s'équipe à moins de `portee`. */
export const SAC = { x: ARC.x + 4, y: ARC.y + 12.5, hw: 0.6, hh: 0.4, z: 1.5, portee: 2.6 } as const;
/** L'édicule de l'escalier ; sa porte est au sud, on descend à moins de `portee` de (`px`, `py`) et l'on ressort au sol en (`bx`, `by`). */
export const ESCALIER = { x: ARC.x - 5, y: ARC.y - 12.6, hw: 1.5, hh: 2, z: 2.4, portee: 1.6, px: ARC.x - 5, py: ARC.y - 15.2, bx: ARC.x + 15.5, by: ARC.y + 5 } as const;
/** Le bloc central et sa coupole basse (T1294) : un chemin de ronde de 4,7 m au moins en fait le tour, plus que l'élan d'un saut. */
export const BLOC = { x: ARC.x, y: ARC.y, hw: 5.9, hh: 8.5, z: 1.95 } as const;
/** Tout ce qui arrête un marcheur là-haut : T1283 n'y dessine aucun autre obstacle de plus de 0,3 m sans l'ajouter ici. */
export const OBSTACLES: readonly Boite[] = [SAC, ESCALIER, BLOC];
/** Point du dessus de l'Arc où l'on peut se tenir : dans le rectangle, hors des obstacles. */
export function surTerrasse(x: number, y: number): boolean {
  if (Math.abs(x - TERRASSE.x) > TERRASSE.hw + 1e-6 || Math.abs(y - TERRASSE.y) > TERRASSE.hh + 1e-6) return false;
  for (let i = 0; i < OBSTACLES.length; i++) { const b = OBSTACLES[i]; if (Math.abs(x - b.x) < b.hw && Math.abs(y - b.y) < b.hh) return false; }
  return true;
}
/** Retient un marcheur de rayon `r` sur la terrasse et hors des obstacles (il glisse le long). */
export function tenirTerrasse(p: { x: number; y: number }, r: number): void {
  for (let i = 0; i < OBSTACLES.length; i++) {
    const b = OBSTACLES[i], dx = p.x - b.x, dy = p.y - b.y, ex = b.hw + r - Math.abs(dx), ey = b.hh + r - Math.abs(dy);
    if (ex <= 0 || ey <= 0) continue;
    if (ex < ey) p.x += dx < 0 ? -ex : ex; else p.y += dy < 0 ? -ey : ey;
  }
  p.x = Math.max(TERRASSE.x - TERRASSE.hw, Math.min(TERRASSE.x + TERRASSE.hw, p.x));
  p.y = Math.max(TERRASSE.y - TERRASSE.hh, Math.min(TERRASSE.y + TERRASSE.hh, p.y));
}
/** Bord d'où l'on sauterait de (`x`, `y`) en regardant vers `h` : indice de `FACES`, ou -1 à plus de `REGLES_SAUT.bord` de tout bord. */
export function bordSaut(x: number, y: number, h: number): number {
  const co = det.cos(h), si = det.sin(h); let k = -1, mieux = Infinity;
  for (let i = 0; i < FACES.length; i++) {
    const f = FACES[i], e = f.fond - (x - ARC.x) * f.nx - (y - ARC.y) * f.ny; if (e > REGLES_SAUT.bord) continue;
    // dans un angle, le regard départage
    const note = e - 3 * (co * f.nx + si * f.ny); if (note < mieux) { mieux = note; k = i; }
  }
  return k;
}

// ------------------------------------------------------------------ la surface de la pierre
export type Genre = 'main' | 'rebord' | 'friable';
export interface Prise {
  /** le long de la face, hauteur, avancée hors du nu du mur (m) ; sur un rebord : où se posent les pieds */
  s: number; z: number; d: number;
  genre: Genre;
  /** étage : entre deux replats, 0 au sol ; un rebord porte celui qu'il ouvre */
  etage: number;
  /** dernière prise avant le rebord (on s'y rétablit) ; juste sous la corniche ; sur sa lèvre */
  bord: boolean; plafond: boolean; levre: boolean;
  /** prise suivante du chemin sûr vers le replat du dessus, vers celui du dessous (-2 : le sol) ; où l'on se rattrape si celle-ci cède (-1 : nulle part) */
  haut: number; bas: number; repli: number;
  /** bit d'une prise friable dans `Grimpeur.casse` */
  bit: number;
  /** avancée (m) du corps, de la main gauche, de la main droite, du pied gauche, du pied droit */
  corps: number; mg: number; md: number; pg: number; pd: number;
}
export interface Voie { face: number; /** milieu de la pile sur la face, demi-largeur */ s0: number; large: number; /** groupe sculpté, ou -1 */ groupe: number; prises: Prise[] }

/** Profil de la pile (hauteur, avancée) : soubassement, imposte, architrave, frise, corniche, attique, couronnement. */
const PROFIL = [0, 0.14, 0.8, 0.14, 0.95, 0, 21.15, 0, 21.55, 0.34, 22.25, 0.42, 22.251, 0, 33.299, 0, 33.3, 0.14, 34.9, 0.2, 34.901, 0.02, 37.1, 0.02, 37.9, 0.3, 38.75, 0.5, 38.9, 1.4, 39.9, 1.5, 40.75, 1.25, 41, 1.25,
  41.001, -0.35, 48, -0.35, 48.3, 0.15, 49, 0.25, 49.001, -0.45, 49.54, -0.45];
const SOCLE = [0, 0.16, 0.85, 0.16, 1, 0, 5.1, 0, 5.35, 0.2, 5.9, 0.25];
function lire(t: readonly number[], z: number): number {
  if (z <= t[0]) return t[1];
  for (let i = 2; i < t.length; i += 2) if (z <= t[i]) return t[i - 1] + (t[i + 1] - t[i - 1]) * (z - t[i - 2]) / (t[i] - t[i - 2]);
  return t[t.length - 1];
}
/** Avancée (m) de la pierre hors du nu du mur, à `s` et `z` sur la pile de cette voie : le point le plus au-dehors. */
export function surface(v: Voie, s: number, z: number): number {
  let d = lire(PROFIL, z); const u = s - v.s0;
  if (v.groupe < 0) return d;
  if (z <= ARC.socleH && Math.abs(u) <= ARC.socleL) d = Math.max(d, ARC.socleP + lire(SOCLE, z));
  const a = (u / 6.4 + 0.5) * (RELIEF_L - 1), b = (z - ARC.socleH) / 11.8 * (RELIEF_H - 1);
  if (a >= 0 && a <= RELIEF_L - 1 && b >= 0 && b <= RELIEF_H - 1) {
    const i = Math.min(RELIEF_L - 2, Math.floor(a)), j = Math.min(RELIEF_H - 2, Math.floor(b)), p = a - i, q = b - j, g = RELIEFS[v.groupe], o = j * RELIEF_L + i;
    d = Math.max(d, RELIEF_PAS * ((g[o] * (1 - p) + g[o + 1] * p) * (1 - q) + (g[o + RELIEF_L] * (1 - p) + g[o + RELIEF_L + 1] * p) * q));
  }
  return d;
}

/** Plus grande avancée de chaque rangée du relief de chaque groupe, un rien au-dessus (arrondi de l'interpolation). */
const RANGEES = RELIEFS.map(g => { const o = new Float64Array(RELIEF_H); for (let j = 0; j < RELIEF_H; j++) { let m = 0; for (let i = 0; i < RELIEF_L; i++) m = Math.max(m, g[j * RELIEF_L + i]); o[j] = RELIEF_PAS * m * (1 + 1e-12); } return o; });
/** Borne de `surface(v, s, z)` quel que soit `s` : ce que la pierre avance au plus à cette hauteur (le dessin y élague sa recherche). */
export function surfaceMax(v: Voie, z: number): number {
  let d = lire(PROFIL, z);
  if (v.groupe < 0) return d;
  if (z <= ARC.socleH) d = Math.max(d, ARC.socleP + lire(SOCLE, z));
  const b = (z - ARC.socleH) / 11.8 * (RELIEF_H - 1);
  if (b >= 0 && b <= RELIEF_H - 1) { const j = Math.min(RELIEF_H - 2, Math.floor(b)), r = RANGEES[v.groupe]; d = Math.max(d, r[j], r[j + 1]); }
  return d;
}

// ------------------------------------------------------------------ les prises
/** Réglages de l'escalade (m, s, part du souffle). */
export const GRIMPE = {
  bras: 1.5, saut: 3.2, coneSaut: 0.8, epaules: 1, mains: 0.17, corps: 1.75,
  tMain: 0.62, tMainM: 0.17, tSaut: 0.62, tSautM: 0.1, tRetablit: 0.95, tForce: 1.7, tPause: 0.1, tPas: 1.5, tGlisse: 0.45,
  perte: 0.035, pendu: 3, coutMain: 0.006, coutSaut: 0.2, coutElan: 0.11, coutVide: 0.08, coutRattrape: 0.25, repos: 2, aisance: 0.2, plancher: 0.4,
  /** écart (s) entre l'appui et l'arrivée sur une prise qui vaut un élan ; appuis plus serrés que `martele` : jamais */
  elan: 0.15, martele: 0.35, memoire: 0.25,
  aide: 0.35, aidePlafond: 0.8, friable: 1.5, craque: 0.5, etourdi: 0.9, portee: 2.5, lacher: 6,
} as const;
/** Pieds d'un grimpeur debout : avancée sur le piédestal, l'imposte, la corniche, la terrasse. */
const DEBOUT = { [REPLATS.socle]: 2, [REPLATS.imposte]: 0.3, [REPLATS.corniche]: 0.6, [REPLATS.terrasse]: -0.9 } as Record<number, number>;
const LEVRE = 39.9, PLAFOND = 38.7;
/** Hauteur d'où l'on tend le bras : la prise, ou les épaules de qui est debout sur un rebord. */
const portee = (p: Prise): number => (p.genre === 'rebord' ? p.z + GRIMPE.epaules : p.z);
const ecart = (a: Prise, b: Prise): number => det.hypot(b.s - a.s, portee(b) - portee(a));
/** Un bras suffit-il pour passer de `a` à `b` ? (prises d'un même étage, ou rebords d'un même replat) */
function lie(a: Prise, b: Prise): boolean {
  if (a.etage !== b.etage || (a.genre === 'rebord' && b.genre === 'rebord' && a.z !== b.z)) return false;
  // le surplomb ne se passe que d'une prise de plafond à la lèvre au-dessus d'elle
  if (a.levre !== b.levre) return (a.plafond || b.plafond) && Math.abs(a.s - b.s) < 0.3;
  return ecart(a, b) <= GRIMPE.bras;
}

function monterVoie(face: number, s0: number, large: number, groupe: number, rang: number): Voie {
  const prises: Prise[] = [], v: Voie = { face, s0, large, groupe, prises };
  const surf = (s: number, z: number) => surface(v, s, z);
  const poser = (s: number, z: number, genre: Genre, etage: number, o: { bord?: boolean; plafond?: boolean; levre?: boolean; bit?: number } = {}) => {
    const m = GRIMPE.mains;
    let corps = -9; for (let i = 0; i <= 8; i++) corps = Math.max(corps, surf(s, Math.max(0.1, z - 1.7 + i * 0.22)));
    prises.push({ s, z, d: surf(s, z), genre, etage, bord: !!o.bord, plafond: !!o.plafond, levre: !!o.levre, haut: -1, bas: -1, repli: -1, bit: o.bit ?? 0, corps: corps + 0.3,
      mg: surf(s - m, z), md: surf(s + m, z), pg: surf(s - m, Math.max(0.1, z - 1.3)), pd: surf(s + m, Math.max(0.1, z - 1.55)) });
  };
  const rebords = (z: number, etage: number) => {
    for (let i = -2; i <= 2; i++) {
      const s = s0 + i * 1.2, d = DEBOUT[z];
      prises.push({ s, z, d, genre: 'rebord', etage, bord: false, plafond: false, levre: false, haut: -1, bas: -1, repli: -1, bit: 0, corps: d, mg: d, md: d, pg: d, pd: d });
    }
  };
  // sculpture : la prise va au point le plus saillant près de sa place, là où la pierre est large, sans s'éloigner de la précédente ni, pour la rapide, de la ligne d'à côté
  const place = (s: number, z: number, avant: Prise | null, dehors: number): [number, number] => {
    if (groupe < 0 || z < ARC.socleH + 0.5 || z > 17.4) return [s, z];
    let mieux = -9, S = s, Z = z;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const a = s + i * 0.12, b = z + j * 0.1; if (i * dehors > 0 || (avant && det.hypot(a - avant.s, b - avant.z) > 1.4)) continue;
      const n = Math.min(surf(a, b), surf(a - 0.12, b), surf(a + 0.12, b), surf(a, b - 0.1), surf(a, b + 0.1));
      if (n > mieux + 0.01) { mieux = n; S = a; Z = b; }
    }
    return [S, Z];
  };
  const etages: number[][] = groupe >= 0 ? [[0, 5.9, 5.75], [5.9, 22.25, 22.1], [22.25, 41, PLAFOND], [41, 49.54, 48.85]] : [[0, 22.25, 22.1], [22.25, 41, PLAFOND], [41, 49.54, 48.85]];
  etages.forEach(([bas, haut, fin], e) => {
    const cote = (rang + e) % 2 ? 1 : -1, zf = bas + 1.9, corniche = haut === REPLATS.corniche;
    // trois lignes : la sûre (serrée, en lacets), la droite (plus longue de bras, une prise sur deux s'effrite), la rapide (à sauter)
    for (let c = -1; c <= 1; c++) {
      const n = Math.ceil((fin - zf) / (c < 0 ? 1.03 : c === 0 ? 1.32 : 2.75) - 1e-9), lacet = c < 0 ? 0.3 : 0.08; let bit = 1;
      for (let i = 0; i <= n; i++) {
        const s = s0 + cote * c * (c < 0 ? 1.3 : 1.1) + (i % 2 ? lacet : -lacet) + ((i * 7 + rang * 3 + e * 5) % 5 - 2) * 0.03, z = zf + (fin - zf) * i / n;
        const friable = c === 0 && i % 2 === 1 && i < n - 1; if (friable) bit *= 2;
        const [a, b] = i === n ? [s, z] : place(s, z, i > 0 && c <= 0 ? prises[prises.length - 1] : null, c > 0 ? cote : 0);
        poser(a, b, friable ? 'friable' : 'main', e, { bord: i === n && !corniche, plafond: i === n && corniche, bit: friable ? bit : 0 });
        if (i === n && corniche) poser(s, LEVRE, 'main', e, { bord: true, levre: true });
      }
    }
    rebords(haut, e + 1);
  });
  // chemins sûrs : plus court chemin de prise en prise vers le replat du dessus, puis vers celui du dessous
  const N = prises.length, cout = new Float64Array(N), vu = new Uint8Array(N);
  const chemins = (cle: 'haut' | 'bas', but: (p: Prise) => number) => {
    vu.fill(0); for (let i = 0; i < N; i++) { cout[i] = but(prises[i]); }
    for (;;) {
      let k = -1; for (let i = 0; i < N; i++) if (!vu[i] && cout[i] < 1e8 && (k < 0 || cout[i] < cout[k])) k = i;
      if (k < 0) return; vu[k] = 1;
      for (let i = 0; i < N; i++) if (!vu[i] && lie(prises[i], prises[k])) { const c = cout[k] + 0.4 + ecart(prises[i], prises[k]) + (prises[k].genre === 'friable' ? 4 : 0); if (c < cout[i]) { cout[i] = c; prises[i][cle] = k; } }
    }
  };
  const rebordPres = (p: Prise, etage: number) => { let k = -1; for (let i = 0; i < N; i++) if (prises[i].genre === 'rebord' && prises[i].etage === etage && (k < 0 || Math.abs(prises[i].s - p.s) < Math.abs(prises[k].s - p.s))) k = i; return k; };
  chemins('haut', p => (p.bord ? 0 : 1e9));
  chemins('bas', p => (p.genre === 'rebord' || (p.etage === 0 && p.z < 2.2) ? 0 : 1e9));
  prises.forEach((p, i) => {
    if (p.bord) p.haut = rebordPres(p, p.etage + 1);
    if (p.etage === 0 && p.z < 2.2) p.bas = -2;
    if (p.genre === 'rebord') { let k = -1; prises.forEach((q, j) => { if (q.bord && q.etage === p.etage - 1 && (k < 0 || Math.abs(q.s - p.s) < Math.abs(prises[k].s - p.s))) k = j; }); p.bas = k; }
    if (p.genre !== 'friable') return;
    prises.forEach((q, j) => { if (j !== i && q.genre === 'main' && q.etage === p.etage && q.z < p.z - 0.2 && ecart(p, q) < 2.3 && (p.repli < 0 || ecart(p, q) < ecart(p, prises[p.repli]))) p.repli = j; });
  });
  return v;
}
/** Une voie par pile : deux par grande face (sur un groupe), deux par petit côté (de part et d'autre de l'arcade). */
export const VOIES: readonly Voie[] = [
  monterVoie(0, ARC.pile, 7.55, 0, 0), monterVoie(0, -ARC.pile, 7.55, 1, 1), monterVoie(1, ARC.pile, 7.55, 2, 2), monterVoie(1, -ARC.pile, 7.55, 3, 3),
  monterVoie(2, 7.66, 3.44, -1, 1), monterVoie(2, -7.66, 3.44, -1, 2), monterVoie(3, 7.66, 3.44, -1, 3), monterVoie(3, -7.66, 3.44, -1, 0),
];
/** Voie devant un piéton au sol en (`x`, `y`), tourné vers `h` : à moins de 2,5 m du mur ou du piédestal, face à lui ; -1 sinon. */
export function voieSous(x: number, y: number, h: number): number {
  const co = det.cos(h), si = det.sin(h); let k = -1, mieux = Infinity;
  for (let i = 0; i < VOIES.length; i++) {
    const v = VOIES[i], f = FACES[v.face], d = (x - ARC.x) * f.nx + (y - ARC.y) * f.ny - f.fond, u = Math.abs((x - ARC.x) * f.tx + (y - ARC.y) * f.ty - v.s0);
    const devant = v.groupe >= 0 && u <= ARC.socleL + 0.5;
    if (d < 0 || d > GRIMPE.portee + (devant ? ARC.socleP : 0) || u > v.large + 0.5 || -(co * f.nx + si * f.ny) < 0.5) continue;
    if (u + d < mieux) { mieux = u + d; k = i; }
  }
  return k;
}

// ------------------------------------------------------------------ l'escalade
/** `x` > 0 à droite de qui regarde le mur, `y` > 0 vers le haut ; `saut` : bouton tenu ; `lacher` : se laisser tomber (sous 6 m). */
export interface EntreeGrimpe { x: number; y: number; saut: boolean; lacher?: boolean }
/** `approche` : du sol à la première prise ; `glisse` : la main lâche, le corps descend ; `tombe` : chute jusqu'au dernier replat, ou au sol. */
export type Geste = 'approche' | 'tient' | 'main' | 'saut' | 'retablit' | 'repos' | 'glisse' | 'tombe';
/** Évènements du dernier appel (bits) : sons, poussière, vibration. `vide` : plus de souffle ; `rate` : saut sans prise ; `aide` : le chemin sûr prend le relais. */
export const EVT_GRIMPE = { prise: 1, saut: 2, elan: 4, rate: 8, craque: 16, casse: 32, vide: 64, glisse: 128, tombe: 256, replat: 512, retablit: 1024, aide: 2048, force: 4096, sol: 8192, haut: 16384 } as const;
export interface Grimpeur {
  voie: number;
  /** prise tenue, prise visée (-1 : aucune), part faite du geste, sa durée (s) */
  de: number; vers: number; k: number; dur: number;
  geste: Geste;
  souffle: number;
  /** dernier rebord atteint (-1 : le sol) */
  replat: number;
  /** chrono (s) ; chutes ; prises cédées de l'étage (bits) */
  t: number; chutes: number; casse: number;
  /** '' : en cours ; 'sol' : redescendu ou tombé au sol ; 'haut' : debout sur la terrasse */
  issue: '' | 'sol' | 'haut';
  evts: number;
  reste: number;
  // temps sur la prise ; depuis le dernier appui ; demande de saut encore valable ; appui isolé ; bouton au pas d'avant
  tPrise: number; tAppui: number; demande: number; net: boolean; tenu: boolean;
  // attente sans prise dans la direction ; chemin sûr suivi (1 monte, -1 descend) et hauteur où il a pris le relais ; étourdi après une chute
  attente: number; fil: number; filZ: number; etourdi: number;
  // départ d'une approche ou d'une chute, dans le repère de la face
  os: number; od: number; oz: number;
  /** LÂCHER demandé pendant un geste : fait à la prise suivante */
  lache: boolean;
  /** chutes depuis le dernier nouveau replat : chacune rend l'effort plus léger (`GRIMPE.aisance`), on ne bute jamais sans fin */
  essais: number;
}
/** Prise en main au pied de la voie : la première prise de la ligne la plus proche du joueur. */
export function nouveauGrimpeur(voie: number, x: number, y: number): Grimpeur {
  const v = VOIES[voie], f = FACES[v.face], s = (x - ARC.x) * f.tx + (y - ARC.y) * f.ty, d = (x - ARC.x) * f.nx + (y - ARC.y) * f.ny - f.fond; let k = 0;
  for (let i = 0; i < v.prises.length; i++) if (v.prises[i].bas === -2 && Math.abs(v.prises[i].s - s) < Math.abs(v.prises[k].s - s)) k = i;
  return { voie, de: k, vers: k, k: 0, dur: 0.6 + 0.2 * Math.abs(v.prises[k].s - s), geste: 'approche', souffle: 1, replat: -1, t: 0, chutes: 0, casse: 0, issue: '', evts: 0, reste: 0,
    tPrise: 0, tAppui: 9, demande: 0, net: false, tenu: true, attente: 0, fil: 0, filZ: 0, etourdi: 0, os: s, od: d, oz: 0, lache: false, essais: 0 };
}

function arriver(g: Grimpeur, i: number): void {
  const P = VOIES[g.voie].prises, p = P[i];
  g.de = i; g.vers = -1; g.k = 0; g.tPrise = 0; g.attente = 0;
  if (p.genre !== 'rebord') {
    // redescendu sous le dernier replat : une chute ramène désormais à celui d'en dessous, ou au sol
    if (g.replat >= 0 && P[g.replat].etage > p.etage) { let k = i; while (k >= 0 && P[k].genre !== 'rebord') k = P[k].bas; g.replat = Math.max(-1, k); }
    g.geste = 'tient'; g.evts |= EVT_GRIMPE.prise; return; }
  if (g.geste === 'retablit') { g.evts |= EVT_GRIMPE.replat; if (g.replat < 0 || p.z > VOIES[g.voie].prises[g.replat].z) g.essais = 0; }
  g.geste = 'repos'; g.replat = i; g.casse = 0; g.fil = 0;
  if (p.z === REPLATS.terrasse) { g.issue = 'haut'; g.evts |= EVT_GRIMPE.haut; }
}
function partir(g: Grimpeur, geste: Geste, vers: number, dur: number): void { g.geste = geste; g.vers = vers; g.k = 0; g.dur = dur; g.attente = 0; }
const oter = (g: Grimpeur, x: number): void => { g.souffle = Math.max(0, g.souffle - x * Math.max(GRIMPE.plancher, 1 - GRIMPE.aisance * g.essais)); };

function tomber(g: Grimpeur): void {
  const p = VOIES[g.voie].prises[g.de], z1 = g.replat < 0 ? 0 : VOIES[g.voie].prises[g.replat].z;
  const bas = g.geste === 'glisse' ? 1 : 0;
  g.os = p.s; g.od = p.corps + 0.12 * bas; g.oz = Math.max(0, p.z - GRIMPE.corps - 0.4 * bas); g.lache = false; g.essais++; g.chutes++; g.evts |= EVT_GRIMPE.tombe;
  partir(g, 'tombe', g.replat, Math.max(0.5, Math.min(1.9, Math.sqrt(2 * Math.max(0, g.oz - z1) / 9.81))));
}
/** Aller d'un bras à `j` (prise liée, rebord au-dessus d'un bord, bord sous un rebord). */
function passer(g: Grimpeur, j: number): void {
  const P = VOIES[g.voie].prises, a = P[g.de], b = P[j];
  if (a.genre === 'rebord' && b.genre === 'rebord') { partir(g, 'repos', j, Math.abs(b.s - a.s) / GRIMPE.tPas); return; }
  oter(g, GRIMPE.coutMain);
  if (b.genre === 'rebord' ? a.bord : a.genre === 'rebord' && b.etage < a.etage) { partir(g, 'retablit', j, GRIMPE.tRetablit); g.evts |= EVT_GRIMPE.retablit; return; }
  const force = a.levre !== b.levre; if (force) g.evts |= EVT_GRIMPE.force;
  partir(g, 'main', j, force ? GRIMPE.tForce : GRIMPE.tMain + GRIMPE.tMainM * ecart(a, b));
}
/** Meilleure prise dans la direction (`x`, `y`), unitaire : à bout de bras, ou à portée de saut ; -1 : aucune. */
function viser(g: Grimpeur, x: number, y: number, saut: boolean, de = g.de): number {
  const P = VOIES[g.voie].prises, a = P[de]; let k = -1, mieux = -1e9;
  for (let j = 0; j < P.length; j++) {
    const b = P[j]; if (j === de || b.etage !== a.etage || (b.bit & g.casse) !== 0) continue;
    if (saut ? b.genre === 'rebord' || (a.levre !== b.levre && !lie(a, b)) : a.levre !== b.levre || !lie(a, b)) continue;
    const ds = b.s - a.s, dz = portee(b) - portee(a), long = ds * x + dz * y, travers = Math.abs(ds * y - dz * x);
    if (saut ? long < 1.1 || travers > long * GRIMPE.coneSaut || det.hypot(ds, dz) > GRIMPE.saut : long < 0.3 || travers > long * 1.75) continue;
    const note = long - (saut ? 1.1 : 0.7) * travers; if (note > mieux) { mieux = note; k = j; }
  }
  return k;
}
/** Où SAUTER enverrait, stick vers (`x`, `y`) (sans stick : vers le haut), de la prise tenue ou de celle où la main arrive ; -1 : nulle part. */
export function cibleSaut(g: Grimpeur, x: number, y: number): number {
  const de = g.geste === 'main' || g.geste === 'saut' || g.geste === 'approche' ? g.vers : g.geste === 'tient' || (g.geste === 'repos' && g.vers < 0) ? g.de : -1, m = det.hypot(x, y);
  return de < 0 ? -1 : m > 0.35 ? viser(g, x / m, y / m, true, de) : viser(g, 0, 1, true, de);
}
function sauter(g: Grimpeur, x: number, y: number, franc: boolean): boolean {
  const P = VOIES[g.voie].prises, a = P[g.de], j = viser(g, x, y, true), elan = g.net && Math.abs(g.tAppui - g.tPrise) <= GRIMPE.elan;
  g.demande = 0;
  // rien à portée : le stick garde la main ; sans stick, un rebond sur place qui coûte du souffle
  if (j < 0) { if (franc) return false; oter(g, GRIMPE.coutVide); g.evts |= EVT_GRIMPE.rate; partir(g, 'saut', g.de, 0.5); return true; }
  g.evts |= EVT_GRIMPE.saut | (elan ? EVT_GRIMPE.elan : 0); oter(g, elan ? GRIMPE.coutElan : GRIMPE.coutSaut); g.fil = 0;
  partir(g, 'saut', j, (GRIMPE.tSaut + GRIMPE.tSautM * ecart(a, P[j])) * (elan ? 0.88 : 1)); return true;
}
/** Accroché ou debout : le stick choisit, le bouton lance ; sans prise dans la direction, le chemin sûr prend le relais après un temps perdu. */
function choisir(g: Grimpeur, e: EntreeGrimpe): void {
  const m = det.hypot(e.x, e.y), franc = m > 0.35, x = franc ? e.x / m : 0, y = franc ? e.y / m : 1, a = VOIES[g.voie].prises[g.de];
  if (g.demande > 0) { if (sauter(g, x, y, franc)) return; }
  if (!franc) { g.attente = 0; g.fil = 0; return; }
  if (g.tPrise < GRIMPE.tPause) return;
  const sens = y > 0.35 ? 1 : y < -0.35 ? -1 : 0;
  if (g.fil !== 0 && (sens !== g.fil || (a.z - g.filZ) * g.fil > 0.5)) g.fil = 0;
  if (g.fil === 0) {
    if (a.bord && sens > 0) { passer(g, a.haut); return; }
    const j = viser(g, x, y, false); if (j >= 0) { passer(g, j); return; }
    if (sens === 0) return;
    g.attente += H; if (g.attente < (a.plafond && sens > 0 ? GRIMPE.aidePlafond : GRIMPE.aide)) return;
    g.fil = sens; g.filZ = a.z; g.evts |= EVT_GRIMPE.aide;
  }
  const j = g.fil > 0 ? a.haut : a.bas;
  if (j === -2) { g.issue = 'sol'; g.evts |= EVT_GRIMPE.sol; } else if (j >= 0) passer(g, j);
}

function pasGrimpe(g: Grimpeur, e: EntreeGrimpe, appui: boolean): void {
  const P = VOIES[g.voie].prises, a = P[g.de];
  g.t += H; g.tAppui += H; g.tPrise += H; if (g.demande > 0) g.demande -= H;
  if (appui) { g.net = g.tAppui > GRIMPE.martele; g.tAppui = 0; g.demande = GRIMPE.memoire; }
  const debout = g.geste === 'repos';
  if (debout || g.geste === 'retablit') g.souffle = Math.min(1, g.souffle + H / GRIMPE.repos);
  else if (g.geste === 'tient' || g.geste === 'main') oter(g, GRIMPE.perte * (a.levre || a.plafond && g.vers >= 0 ? GRIMPE.pendu : 1) * H);
  if (g.etourdi > 0) { g.etourdi -= H; g.demande = 0; return; }
  if (e.lacher) g.lache = true;
  if (g.lache && g.vers < 0) { if (g.geste === 'tient' && a.etage === 0 && a.z <= GRIMPE.lacher) { tomber(g); return; } g.lache = false; }
  if (g.vers < 0 && (g.geste === 'tient' || debout)) {
    if (g.souffle <= 0) { g.evts |= EVT_GRIMPE.vide | EVT_GRIMPE.glisse; partir(g, 'glisse', -1, GRIMPE.tGlisse); return; }
    if (a.genre === 'friable') {
      if (g.tPrise >= GRIMPE.friable) { g.casse |= a.bit; g.evts |= EVT_GRIMPE.casse | EVT_GRIMPE.glisse; partir(g, 'glisse', g.souffle > GRIMPE.coutRattrape ? a.repli : -1, GRIMPE.tGlisse); return; }
      if (g.tPrise >= GRIMPE.craque && g.tPrise - H < GRIMPE.craque) g.evts |= EVT_GRIMPE.craque;
    }
    choisir(g, e); return;
  }
  g.k += H / g.dur; if (g.k < 1 - 1e-9) return;
  if (g.geste === 'glisse') { if (g.vers < 0) tomber(g); else { oter(g, GRIMPE.coutRattrape); arriver(g, g.vers); } }
  else if (g.geste === 'tombe') {
    if (g.vers < 0) { g.k = 1; g.issue = 'sol'; g.evts |= EVT_GRIMPE.sol; return; }
    arriver(g, g.vers); g.souffle = 1; g.etourdi = GRIMPE.etourdi;
  } else arriver(g, g.vers);
}
/** Avance l'escalade de `dt` (s). Une fois `issue` posée, plus rien ne bouge. */
export function stepGrimpe(g: Grimpeur, e: EntreeGrimpe, dt: number): void {
  g.evts = 0; if (g.issue !== '') return;
  g.reste += Math.max(0, Math.min(DT_MAX, dt)); let appui = e.saut && !g.tenu;
  while (g.reste >= H - 1e-9) {
    g.reste -= H; g.tenu = e.saut; pasGrimpe(g, e, appui); appui = false;
    if ((g.issue as string) !== '') { g.reste = 0; return; }
  }
  // appui tombé entre deux sous-pas : gardé pour le prochain
  if (appui) g.tenu = false;
}

/** Pose du grimpeur dans le jeu : pieds du corps (`x`, `y`, `z`), cap vers le mur (`h`), mains et pieds gauches et droits (x, y, z). */
export interface OuGrimpe { x: number; y: number; z: number; h: number; mg: [number, number, number]; md: [number, number, number]; pg: [number, number, number]; pd: [number, number, number] }
export const nouvelOu = (): OuGrimpe => ({ x: 0, y: 0, z: 0, h: 0, mg: [0, 0, 0], md: [0, 0, 0], pg: [0, 0, 0], pd: [0, 0, 0] });
const doux = (k: number): number => { const q = k < 0 ? 0 : k > 1 ? 1 : k; return q * q * (3 - 2 * q); };
const part = (k: number, a: number, b: number): number => doux((k - a) / (b - a));
const bosse = (u: number): number => 4 * u * (1 - u);
// poses de départ et d'arrivée, puis pose mêlée : corps, main gauche, main droite, pied gauche, pied droit, chacun (s, d, z)
const pA = new Float64Array(15), pB = new Float64Array(15), pM = new Float64Array(15);
function mettre(o: Float64Array, i: number, s: number, d: number, z: number): void { o[i] = s; o[i + 1] = d; o[i + 2] = z; }
/** Debout (pieds en `z`), mains le long du corps. */
function debout(o: Float64Array, s: number, d: number, z: number): void {
  mettre(o, 0, s, d, z); mettre(o, 3, s - 0.27, d, z + 0.85); mettre(o, 6, s + 0.27, d, z + 0.85); mettre(o, 9, s - 0.11, d, z); mettre(o, 12, s + 0.11, d, z);
}
function pose(o: Float64Array, p: Prise): void {
  if (p.genre === 'rebord') { debout(o, p.s, p.d, p.z); return; }
  const m = GRIMPE.mains;
  mettre(o, 0, p.s, p.corps, p.z - GRIMPE.corps); mettre(o, 3, p.s - m, p.mg, p.z); mettre(o, 6, p.s + m, p.md, p.z);
  // pendu à la lèvre : les pieds dans le vide, sous le corps
  if (p.levre) { mettre(o, 9, p.s - 0.12, p.corps, p.z - 1.7); mettre(o, 12, p.s + 0.12, p.corps, p.z - 1.75); }
  else { mettre(o, 9, p.s - m, p.pg, Math.max(0.05, p.z - 1.3)); mettre(o, 12, p.s + m, p.pd, Math.max(0.05, p.z - 1.55)); }
}
/** Mêle un membre de A vers B, écarté du mur de `out` au milieu. */
function mele(i: number, u: number, out: number): void {
  for (let j = i; j < i + 3; j++) pM[j] = pA[j] + (pB[j] - pA[j]) * u;
  pM[i + 1] += out * bosse(u);
}
function retablir(k: number, zr: number, dr: number): void {
  // monter d'abord, dehors, puis entrer ; les mains poussent sur l'arête avant de quitter la pierre
  const zu = part(k, 0, 0.6), du = part(k, 0.6, 1);
  for (let i = 0; i < 15; i += 3) {
    const main = i === 3 || i === 6, q = main ? part(k, 0.75, 1) : du, w = main ? part(k, 0.75, 1) : zu;
    pM[i] = pA[i] + (pB[i] - pA[i]) * q; pM[i + 1] = pA[i + 1] + (pB[i + 1] - pA[i + 1]) * q; pM[i + 2] = pA[i + 2] + (pB[i + 2] - pA[i + 2]) * w;
    if (!main) { const passe = dr * (1 - q) + pB[i + 1] * q; if (passe > pM[i + 1]) pM[i + 1] += (passe - pM[i + 1]) * (i === 0 ? 1 : part(k, 0, 0.3)); }
    else pM[i + 2] += (zr - pA[i + 2]) * part(k, 0.25, 0.45) * (1 - q);
  }
}
/** Où est le grimpeur, à la part `k` de son geste (`g.k`, ou interpolée). N'alloue rien. */
export function ouGrimpe(g: Grimpeur, k: number, out: OuGrimpe): void {
  const v = VOIES[g.voie], f = FACES[v.face], P = v.prises, a = P[g.de];
  pose(pA, a);
  if (g.vers >= 0) pose(pB, P[g.vers]);
  if (g.geste === 'tient' || (g.geste === 'repos' && g.vers < 0)) pM.set(pA);
  else if (g.geste === 'repos') for (let i = 0; i < 15; i += 3) mele(i, k, 0);
  else if (g.geste === 'main') {
    const b = P[g.vers], droite = b.s > a.s, un = droite ? 6 : 3, deux = droite ? 3 : 6;
    mele(0, doux(k), 0.05); mele(un, part(k, 0, 0.5), 0.12); mele(deux, part(k, 0.45, 0.95), 0.12); mele(droite ? 9 : 12, part(k, 0.25, 0.7), 0.1); mele(droite ? 12 : 9, part(k, 0.55, 1), 0.1);
  } else if (g.geste === 'saut') {
    // ramassé, lancé, reçu ; sans prise : un simple rebond sur place
    const u = part(k, 0.12, 0.9), creux = 0.18 * bosse(Math.min(1, k / 0.24)), vide = g.vers === g.de ? 0.35 * bosse(u) : 0;
    for (let i = 0; i < 15; i += 3) { mele(i, i === 0 || i > 6 ? u : part(k, 0.16, 0.82), i === 0 ? 0.25 : 0.2); pM[i + 2] += vide; }
    pM[2] = Math.max(0, pM[2] - creux);
  } else if (g.geste === 'retablit') {
    const b = P[g.vers];
    if (b.genre === 'rebord') retablir(k, b.z, g.vers >= 0 ? a.corps : 0);
    else { pose(pB, a); pose(pA, b); retablir(1 - k, a.z, b.corps); }
  } else if (g.geste === 'glisse') {
    if (g.vers >= 0) for (let i = 0; i < 15; i += 3) mele(i, k * k, 0.1);
    else { const bas = Math.min(0.4, pA[2]) * k * k; pM.set(pA); for (let i = 0; i < 15; i += 3) { pM[i + 1] += 0.12 * k; pM[i + 2] = Math.max(0, pM[i + 2] - bas); } }
  } else if (g.geste === 'tombe') {
    // un cran vers le vide, la chute, puis l'appui sur le replat
    const but = g.vers >= 0 ? P[g.vers] : null, z1 = but ? but.z : 0, d1 = but ? but.d : piedDe(v), large = Math.max(g.od, d1) + 0.45;
    const d = k < 0.75 ? g.od + (large - g.od) * part(k, 0, 0.35) : large + (d1 - large) * part(k, 0.75, 1);
    debout(pM, g.os + ((but ? but.s : g.os) - g.os) * k, d, g.oz + (z1 - g.oz) * k * k);
    const bras = 0.75 * bosse(k), quitte = 1 - part(k, 0, 0.3), dz = g.oz - pA[2], dd = g.od - pA[1]; pM[5] += bras; pM[8] += bras; pM[3] -= bras * 0.4; pM[6] += bras * 0.4;
    // les membres quittent la pierre sans à-coup : du corps suspendu au corps qui tombe
    for (let i = 3; i < 15; i += 3) { pM[i] += (pA[i] - g.os - (pM[i] - pM[0])) * quitte; pM[i + 1] += (pA[i + 1] + dd - g.od - (pM[i + 1] - pM[1])) * quitte; pM[i + 2] += (pA[i + 2] + dz - g.oz - (pM[i + 2] - pM[2])) * quitte; }
  } else {
    // du sol à la première prise : on s'écarte du mur, on longe, on tend les bras
    debout(pA, g.os, g.od, 0); const b = P[g.vers], garde = b.corps + 0.1, d = g.od + (Math.max(g.od, garde) - g.od) * part(k, 0, 0.4), s = g.os + (b.s - g.os) * part(k, 0.3, 0.85), fin = part(k, 0.75, 1);
    debout(pA, s, d, 0); for (let i = 0; i < 15; i += 3) mele(i, fin, 0);
  }
  out.h = det.atan2(-f.ny, -f.nx);
  out.x = ARC.x + f.nx * (f.fond + pM[1]) + f.tx * pM[0]; out.y = ARC.y + f.ny * (f.fond + pM[1]) + f.ty * pM[0]; out.z = pM[2];
  membre(f, 3, out.mg); membre(f, 6, out.md); membre(f, 9, out.pg); membre(f, 12, out.pd);
}
function membre(f: Face, i: number, o: [number, number, number]): void {
  o[0] = ARC.x + f.nx * (f.fond + pM[i + 1]) + f.tx * pM[i]; o[1] = ARC.y + f.ny * (f.fond + pM[i + 1]) + f.ty * pM[i]; o[2] = pM[i + 2];
}
/** Avancée d'un corps rendu au sol : devant le piédestal, ou devant le mur. */
const piedDe = (v: Voie): number => (v.groupe >= 0 ? ARC.socleP : 0) + 0.7;
/** Où rendre au piéton un grimpeur revenu au sol (`issue` 'sol'). */
export function piedVoie(g: Grimpeur, out: { x: number; y: number }): void {
  const v = VOIES[g.voie], f = FACES[v.face], s = v.prises[g.de].s, d = piedDe(v);
  out.x = ARC.x + f.nx * (f.fond + d) + f.tx * s; out.y = ARC.y + f.ny * (f.fond + d) + f.ty * s;
}

// ------------------------------------------------------------------ le saut
/** Réglages du saut (m, s). `rayon` : le vol et la réception restent à l'intérieur de l'anneau de bornes (à 32 m), où rien d'autre que l'Arc n'est posé. */
export const REGLES_SAUT = {
  bord: 3, elan: 0.9, vSortie: 4.6, vHaut: 2, g: 9.81, vMax: 16, lateral: 3, avant: 2, air: 0.25,
  ralenti: 14, facteur: 0.6, rayon: 30, garde: 2.75, sortie: 2.5,
  tauOuvre: 0.16, vVoile: 5, chute: 3.6, tourne: 1.2, roule: 1.1, boule: 2.4, roulade: 6,
} as const;
/** Hauteur (m) la plus basse où ouvrir compte. */
export const H_MIN = 4;
/** Bronze, argent, or, et la plus belle : ouverture (m) à cette hauteur ou plus bas. */
export const MEDAILLES = [20, 12, 8, 5] as const;
/** `y` > 0 vers l'avant ; `ouvrir` : bouton ou doigt tenu, seul l'appui compte. */
export interface EntreeSaut { x: number; y: number; ouvrir: boolean }
export type EtapeSaut = 'elan' | 'chute' | 'ouvre' | 'voile' | 'roule' | 'boule' | 'fini';
export const EVT_SAUT = { pas: 1, bond: 2, ralenti: 4, ouvre: 8, gonfle: 16, pose: 32, roule: 64, boule: 128, tard: 256, fini: 512 } as const;
export interface Saut {
  etape: EtapeSaut;
  x: number; y: number; z: number; cap: number; vx: number; vy: number; vz: number;
  /** hauteur à l'ouverture (m), -1 avant */
  ouvert: number;
  /** temps réel depuis le début ; dans l'étape ; durée de la chute libre */
  t: number; tEtape: number; tChute: number;
  /** écoulement du temps du corps : 1, ou 0,6 près du sol */
  temps: number;
  /** comment il s'est posé */
  arrivee: '' | 'debout' | 'roule' | 'boule';
  evts: number; reste: number; tenu: boolean; pas: number;
  /** face quittée, point de départ de la course */
  face: number; x0: number; y0: number;
}
/** Départ de (`x`, `y`) sur la terrasse, vers le bord `face` (voir `bordSaut`). */
export const nouveauSaut = (x: number, y: number, face: number): Saut => ({ etape: 'elan', x, y, z: ARC.haut, cap: det.atan2(FACES[face].ny, FACES[face].nx), vx: 0, vy: 0, vz: 0, ouvert: -1, t: 0, tEtape: 0, tChute: 0,
  temps: 1, arrivee: '', evts: 0, reste: 0, tenu: true, pas: 0, face, x0: x, y0: y });

function etape(s: Saut, e: EtapeSaut): void { s.etape = e; s.tEtape = 0; if (e === 'fini') { s.evts |= EVT_SAUT.fini; s.vx = s.vy = s.vz = 0; s.temps = 1; } }
/** Vitesse bornée par l'anneau et par l'Arc, position gardée hors de l'Arc. */
function contenir(s: Saut): void {
  const R = REGLES_SAUT, dx = s.x - ARC.x, dy = s.y - ARC.y, r = det.hypot(dx, dy);
  if (r > 1) { const nx = dx / r, ny = dy / r, vr = s.vx * nx + s.vy * ny, max = (R.rayon - r) * 1.5; if (vr > max) { s.vx += nx * (max - vr); s.vy += ny * (max - vr); } }
  const ox = Math.abs(dx) - ARC.demiX - R.garde, oy = Math.abs(dy) - ARC.demiY - R.garde, enX = ox > oy, o = enX ? ox : oy, n = (enX ? dx : dy) < 0 ? -1 : 1;
  // encore au-dessus de la corniche, juste après le bond : toujours vers le large
  const vn = (enX ? s.vx : s.vy) * n, min = o < 0 ? R.sortie : -2 * o;
  if (vn < min) { if (enX) s.vx = min * n; else s.vy = min * n; }
}
function atterrir(s: Saut): void {
  s.z = 0; s.vz = 0;
  const tard = s.ouvert < H_MIN;
  if (tard) { s.arrivee = 'boule'; s.evts |= EVT_SAUT.boule | EVT_SAUT.tard; etape(s, 'boule'); }
  else if (s.ouvert < REGLES_SAUT.roulade) { s.arrivee = 'roule'; s.evts |= EVT_SAUT.pose | EVT_SAUT.roule; etape(s, 'roule'); }
  else { s.arrivee = 'debout'; s.evts |= EVT_SAUT.pose; etape(s, 'fini'); }
}
function pasSaut(s: Saut, e: EntreeSaut, appui: boolean): void {
  const R = REGLES_SAUT, f = FACES[s.face]; s.t += H; s.tEtape += H;
  if (s.etape === 'elan') {
    const u = Math.min(1, s.tEtape / R.elan), q = u * u, l = f.fond - (s.x0 - ARC.x) * f.nx - (s.y0 - ARC.y) * f.ny;
    s.x = s.x0 + f.nx * l * q; s.y = s.y0 + f.ny * l * q;
    const n = Math.floor(u * 3 + 1e-9); if (n > s.pas) { s.pas = n; s.evts |= EVT_SAUT.pas; }
    if (u >= 1) { s.vx = f.nx * R.vSortie; s.vy = f.ny * R.vSortie; s.vz = R.vHaut; s.evts |= EVT_SAUT.bond; etape(s, 'chute'); }
    return;
  }
  if (s.etape === 'roule' || s.etape === 'boule') {
    const reste = 1 - s.tEtape / (s.etape === 'roule' ? R.roule : R.boule);
    if (reste <= 0) { etape(s, 'fini'); return; }
    s.vx -= s.vx * 3 * H; s.vy -= s.vy * 3 * H; contenir(s); s.x += s.vx * H; s.y += s.vy * H; return;
  }
  const chute = s.etape === 'chute', bas = s.z < R.ralenti;
  if (chute && bas && s.temps === 1) { s.temps = R.facteur; s.evts |= EVT_SAUT.ralenti; }
  if (s.etape === 'voile') s.temps = Math.min(1, s.temps + 0.8 * H);
  const h = H * s.temps, co = det.cos(s.cap), si = det.sin(s.cap);
  if (chute) {
    s.tChute += H;
    if (appui) { s.ouvert = Math.max(0, s.z); s.evts |= EVT_SAUT.ouvre; if (s.ouvert < H_MIN) s.evts |= EVT_SAUT.tard; etape(s, 'ouvre'); }
    s.vx += (e.x * si * R.lateral + e.y * co * R.avant - s.vx * R.air) * h; s.vy += (-e.x * co * R.lateral + e.y * si * R.avant - s.vy * R.air) * h;
    s.vz -= R.g * (1 - (s.vz < 0 ? 1 : -1) * s.vz * s.vz / (R.vMax * R.vMax)) * h;
  } else {
    const large = det.hypot(s.x - ARC.x, s.y - ARC.y), bord = Math.max(0, Math.min(1, (large - R.rayon + 5) / 5)), cote = (s.x - ARC.x) * si - (s.y - ARC.y) * co;
    s.cap -= e.x * R.tourne * h;
    // près de l'anneau, le vent rabat la voile le long du cercle
    if ((s.x - ARC.x) * co + (s.y - ARC.y) * si > 0) s.cap += (cote < 0 ? -1 : 1) * bord * 1.4 * h;
    const v = R.vVoile + 2 * e.y, tomb = R.chute + 0.9 * e.y, tauV = s.etape === 'ouvre' ? R.tauOuvre : 0.35;
    s.vx += (v * det.cos(s.cap) - s.vx) * h / 0.5; s.vy += (v * det.sin(s.cap) - s.vy) * h / 0.5;
    // ouvert trop tard : la toile n'a pas le temps de prendre l'air
    if (s.ouvert >= H_MIN) s.vz += (-tomb - s.vz) * h / tauV;
    if (s.etape === 'ouvre' && s.ouvert >= H_MIN && s.vz > -tomb - 0.5) { s.evts |= EVT_SAUT.gonfle; etape(s, 'voile'); }
  }
  contenir(s); s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
  if (s.z <= 0) atterrir(s);
}
/** Avance le saut de `dt` (s) ; après `fini`, plus rien ne bouge. */
export function stepSaut(s: Saut, e: EntreeSaut, dt: number): void {
  s.evts = 0; if (s.etape === 'fini') return;
  s.reste += Math.max(0, Math.min(DT_MAX, dt)); let appui = e.ouvrir && !s.tenu;
  while (s.reste >= H - 1e-9) {
    s.reste -= H; s.tenu = e.ouvrir; pasSaut(s, e, appui); appui = false;
    if ((s.etape as EtapeSaut) === 'fini') { s.reste = 0; return; }
  }
  if (appui) s.tenu = false;
}
/** `medaille` : 0 aucune, 1 bronze, 2 argent, 3 or, 4 la plus belle ; `raison` : 'tard' (ouvert sous 4 m), 'jamais'. */
export interface NoteSaut { valide: boolean; hauteur: number; medaille: number; raison: '' | 'tard' | 'jamais' }
export function noterSaut(s: Saut, out: NoteSaut): void {
  out.hauteur = Math.max(0, s.ouvert); out.valide = s.ouvert >= H_MIN; out.raison = out.valide ? '' : s.ouvert < 0 ? 'jamais' : 'tard'; out.medaille = 0;
  if (out.valide) for (let i = 0; i < MEDAILLES.length; i++) if (s.ouvert <= MEDAILLES[i]) out.medaille = i + 1;
}

// ------------------------------------------------------------------ le record de l'appareil
export const CLE_RECORD_ARC = 'obelisque.arc.1';
/** Plus basse ouverture valable (m) et meilleure montée (s) ; 0 : pas encore. */
export interface RecordArc { hauteur: number; montee: number }
const dans = (v: unknown, a: number, b: number): number => (typeof v === 'number' && v >= a && v <= b ? v : 0);
/** Relit le texte gardé par l'appareil ; toute valeur hors bornes vaut « pas encore ». */
export function lireRecordArc(texte: string | null): RecordArc {
  let o: unknown = null; try { o = JSON.parse(texte ?? ''); } catch { /* illisible : pas de record */ }
  const r = (typeof o === 'object' && o !== null ? o : {}) as Partial<RecordArc>;
  return { hauteur: dans(r.hauteur, H_MIN, 52), montee: dans(r.montee, 10, 3600) };
}
/** Le record après une partie (`hauteur` ou `montee` à 0 : non jouée) ; le même objet s'il ne change pas. */
export function mieuxArc(r: RecordArc, hauteur: number, montee: number): RecordArc {
  const h = hauteur >= H_MIN && (!r.hauteur || hauteur < r.hauteur) ? hauteur : r.hauteur, m = montee > 0 && (!r.montee || montee < r.montee) ? montee : r.montee;
  return h === r.hauteur && m === r.montee ? r : { hauteur: h, montee: m };
}

// ------------------------------------------------------------------ vu des autres (réseau)
/** Ce que fait un joueur à pied à l'Arc : champ `ar` de son état, puis dernier champ de sa ligne d'instantané (docs/domaines/reseau/relais.md). */
export const ETAPE_ARC = { rien: 0, grimpe: 1, terrasse: 2, chute: 3, voile: 4, boule: 5 } as const;
/** Hauteur (m) admise par le serveur pour qui est vraiment dans une étape de l'Arc (`etapeAdmise`). */
export const H_ARC = 52;
/** Au-dessus (m), on est en l'air ; dessous, la chute, la voile et la boule ne valent plus que RECEPTION_MS : finir, se recevoir, se relever (la boule de toile dure 2,4 s). */
export const EN_AIR = 3;
const RECEPTION_MS = 4000;
/** La paroi commence où l'on peut dire ESCALADER (`voieSous`), piédestal compris, avec une marge pour les sauts de côté. */
const PAROI = GRIMPE.portee + ARC.socleP + 0.5;
/**
 * T1285 : l'étape annoncée, si l'endroit et la hauteur la rendent possible ; sinon 0, et le joueur est un piéton comme un autre. La paroi : à portée
 * de la pierre. La terrasse : en haut. La chute, la voile et la boule : dans le cercle du saut, en l'air ou à peine posé (`air` : ms depuis qu'il était plus haut qu'EN_AIR).
 */
export function etapeAdmise(ar: number, x: number, y: number, z: number, air: number): number {
  const dx = Math.abs(x - ARC.x), dy = Math.abs(y - ARC.y), E = ETAPE_ARC;
  if (ar === E.grimpe || ar === E.terrasse) return dx <= ARC.demiX + PAROI && dy <= ARC.demiY + PAROI && (ar === E.grimpe || z >= ARC.haut - 1) ? ar : E.rien;
  return ar >= E.chute && ar <= E.boule && dx * dx + dy * dy <= (REGLES_SAUT.rayon + 3) ** 2 && (z > EN_AIR || air < RECEPTION_MS) ? ar : E.rien;
}
