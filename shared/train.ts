// Rame banlieue visitable à pied et trajet cadencé Saint-Lazare ↔ Pont-Cardinet (PR 2 & PR 3).
// Géométrie locale, solides fixes/mobiles, aire marchable, cinématique douce et cycle horaire déterministe partagé.
import type { BoxShape, SolidShape } from './world';

/** Repère local de `lazare` : origine au nu extérieur de la travée 7 (Cour de Rome), axe +y vers les voies (cap 126,54°). */
export const LAZARE_O = {
  x: -229.74,
  y: 1189.756,
  ca: 0.803441,
  sa: 0.595384,
  deg: 36.54,
} as const;

/** Coordonnées locales de `lazare` → coordonnées monde. */
export function lazareMonde(lx: number, ly: number): { x: number; y: number } {
  return {
    x: LAZARE_O.x + lx * LAZARE_O.ca - ly * LAZARE_O.sa,
    y: LAZARE_O.y + lx * LAZARE_O.sa + ly * LAZARE_O.ca,
  };
}

/** Coordonnées monde → coordonnées locales de `lazare`. */
export function mondeLazare(wx: number, wy: number): { lx: number; ly: number } {
  const dx = wx - LAZARE_O.x;
  const dy = wy - LAZARE_O.y;
  return {
    lx: dx * LAZARE_O.ca + dy * LAZARE_O.sa,
    ly: dy * LAZARE_O.ca - dx * LAZARE_O.sa,
  };
}

/** Dimensions de la rame banlieue voie 2 (3 voitures « boa » sur Z_HAUT = 3,70 m). */
export const RAME_V2 = {
  /** Axe de la voie 2 dans le repère local de `lazare`. */
  xVoie: -9.6,
  /** Axe de la voie 3 (rame croisée en sens inverse). */
  xVoieCroisee: -4.4,
  /** Bord sud (nez vers le quai transversal) et longueur totale (m). */
  y0: 48.4,
  longueur: 56.0,
  /** Demi-largeur extérieure de la caisse (bord ouest à -11,08 m, à 12 cm du quai 1-2). */
  hw: 1.48,
  /** Épaisseur de paroi latérale (m). */
  epParoi: 0.14,
  /** Altitude du plancher intérieur (aligné au quai à +4 cm) et du toit (m). */
  zPlancher: 3.74,
  zToit: 6.56,
  /** Altitude des rails sous les bogies (m). */
  zRail: 2.92,
  /** Nombre de voitures articulées et intercirculation. */
  voitures: 3,
  soufflet: 0.8,
  /** Demi-ouverture libre de chaque double porte coulissante côté quai (ouverture totale 2,10 m). */
  porteDemi: 1.05,
  /** Course de chaque vantail lors de l'ouverture (m). */
  courseVantail: 0.96,
} as const;

/** Distance parcourue entre Saint-Lazare (s = 0) et le quai provisoire Pont-Cardinet (s = 470 m). */
export const TRAJET_M = 470;

/** Repères longitudinaux `y` locaux le long du couloir ferroviaire Saint-Lazare → Pont-Cardinet. */
export const COULOIR = {
  yDebut: 114,
  pontY0: 225,
  pontY1: 275,
  trancheeY0: 285,
  trancheeY1: 435,
  tunnelY0: 435,
  tunnelY1: 525,
  cardinetY0: 525,
  cardinetY1: 595,
} as const;

const L_VOIT = (RAME_V2.longueur - RAME_V2.soufflet * (RAME_V2.voitures - 1)) / RAME_V2.voitures;

/** Centres locaux `y` des 3 doubles portes côté quai 1-2 (une au milieu de chaque voiture). */
export const PORTES_Y: readonly number[] = Array.from(
  { length: RAME_V2.voitures },
  (_, k) => RAME_V2.y0 + k * (L_VOIT + RAME_V2.soufflet) + L_VOIT / 2,
);

/** Limites locales de l'intérieur marchable de la rame voie 2 (à quai, s = 0). */
export const INTERIEUR_V2 = {
  xMin: RAME_V2.xVoie - RAME_V2.hw + 0.05,
  xMax: RAME_V2.xVoie + RAME_V2.hw - 0.12,
  yMin: RAME_V2.y0 + 1.4,
  yMax: RAME_V2.y0 + RAME_V2.longueur - 1.4,
  zMin: 2.8,
} as const;

/** Vrai si le point monde `(wx, wy, z)` se trouve à l'intérieur de la rame voie 2 à quai. */
export function dansRame(wx: number, wy: number, z: number = RAME_V2.zPlancher): boolean {
  if (z < INTERIEUR_V2.zMin) return false;
  const { lx, ly } = mondeLazare(wx, wy);
  return lx >= INTERIEUR_V2.xMin && lx <= INTERIEUR_V2.xMax && ly >= INTERIEUR_V2.yMin && ly <= INTERIEUR_V2.yMax;
}

/** Vrai si le joueur est tout près de la rame voie 2 (quai 1-2 ou intérieur, pour le son et les animations). */
export function presRame(wx: number, wy: number): boolean {
  const { lx, ly } = mondeLazare(wx, wy);
  return lx >= -18.0 && lx <= -4.0 && ly >= 42.0 && ly <= 112.0;
}

/** Phase du cycle horaire cadencé de la navette Saint-Lazare ↔ Pont-Cardinet. */
export type PhaseTrain = 'embarquement' | 'alerte' | 'aller' | 'terminus' | 'retour';

export interface EtatCycleTrain {
  phase: PhaseTrain;
  /** Avancement longitudinal de la rame depuis Saint-Lazare (m, 0 = à quai voie 2, TRAJET_M = Pont-Cardinet). */
  s: number;
  /** Vitesse algébrique (m/s, positive vers Pont-Cardinet, négative au retour vers Saint-Lazare). */
  v: number;
  /** Vrai quand la rame est arrêtée à quai à Saint-Lazare (s ≈ 0). */
  aQuai: boolean;
  /** Ouverture des portes à Saint-Lazare : 1 = grandes ouvertes, 0 = fermées. */
  ouverture: number;
  /** Vrai tant que les portes laissent passer le joueur à pied sur le quai 1-2. */
  passable: boolean;
  /** Secondes restantes jusqu'au prochain jalon (départ, arrivée Pont-Cardinet, retour Saint-Lazare). */
  secondes: number;
  /** Facteur d'ombre / résonance tunnel dans [0, 1] (Pont de l'Europe ≈ 0,35 ; tunnel Batignolles ≈ 0,9). */
  tunnel: number;
  /** Position longitudinale `s` de la rame croisée sur la voie 3 (m), ou null quand hors champ. */
  sCroisee: number | null;
  /** Temps dans le cycle courant (s). */
  dansCycle: number;
}

/** Durées du cycle cadencé partagé (s) : 30 s à Saint-Lazare (26 s + 4 s alerte), 20 s aller, 30 s à Pont-Cardinet, 20 s retour. */
export const CYCLE_TRAIN = {
  embarquement: 26,
  alerte: 4,
  aller: 20,
  terminus: 30,
  retour: 20,
  total: 100,
} as const;

const smooth = (u: number): number => u * u * (3 - 2 * u);
const smoothD = (u: number): number => 6 * u * (1 - u);

/** Facteur de couverture au-dessus du centre de la rame (`y = 76,4 + s`) : Pont de l'Europe puis tunnel des Batignolles. */
export function facteurTunnel(s: number): number {
  const yc = RAME_V2.y0 + RAME_V2.longueur * 0.5 + s;
  const cloche = (y0: number, y1: number, marge: number): number => {
    if (yc <= y0 - marge || yc >= y1 + marge) return 0;
    const a = Math.min(1, Math.max(0, (yc - (y0 - marge)) / marge));
    const b = Math.min(1, Math.max(0, ((y1 + marge) - yc) / marge));
    return Math.min(a, b);
  };
  return Math.max(0.35 * cloche(COULOIR.pontY0, COULOIR.pontY1, 14), 0.9 * cloche(COULOIR.tunnelY0, COULOIR.tunnelY1, 18));
}

/** État déterministe du train à l'instant `tSec` (horloge commune en secondes, partagée entre tous les joueurs). */
export function cycleTrain(tSec: number): EtatCycleTrain {
  const T = CYCLE_TRAIN.total;
  const u = ((tSec % T) + T) % T;
  const tAlerte = CYCLE_TRAIN.embarquement;
  const tAller = tAlerte + CYCLE_TRAIN.alerte;
  const tTerm = tAller + CYCLE_TRAIN.aller;
  const tRetour = tTerm + CYCLE_TRAIN.terminus;

  if (u < tAlerte) {
    const ouv = Math.min(1, u / 1.2);
    return {
      phase: 'embarquement',
      s: 0,
      v: 0,
      aQuai: true,
      ouverture: ouv,
      passable: true,
      secondes: Math.ceil(tAller - u),
      tunnel: 0,
      sCroisee: null,
      dansCycle: u,
    };
  }
  if (u < tAller) {
    const tGlisse = (u - (tAlerte + 1.8)) / (CYCLE_TRAIN.alerte - 1.8);
    const ouv = tGlisse <= 0 ? 1 : Math.max(0, 1 - tGlisse);
    return {
      phase: 'alerte',
      s: 0,
      v: 0,
      aQuai: true,
      ouverture: ouv,
      passable: ouv > 0.45,
      secondes: Math.ceil(tAller - u),
      tunnel: 0,
      sCroisee: null,
      dansCycle: u,
    };
  }
  if (u < tTerm) {
    const f = (u - tAller) / CYCLE_TRAIN.aller;
    const s = TRAJET_M * smooth(f);
    const v = (TRAJET_M / CYCLE_TRAIN.aller) * smoothD(f);
    // Rame croisée sur voie 3 : descend de s = 470 vers s = 55 en sens inverse
    const sCroisee = f > 0.12 && f < 0.88 ? 470 - ((f - 0.12) / 0.76) * 415 : null;
    return {
      phase: 'aller',
      s,
      v,
      aQuai: false,
      ouverture: 0,
      passable: false,
      secondes: Math.ceil(tTerm - u),
      tunnel: facteurTunnel(s),
      sCroisee,
      dansCycle: u,
    };
  }
  if (u < tRetour) {
    return {
      phase: 'terminus',
      s: TRAJET_M,
      v: 0,
      aQuai: false,
      ouverture: 0,
      passable: false,
      secondes: Math.ceil(tRetour - u),
      tunnel: facteurTunnel(TRAJET_M),
      sCroisee: null,
      dansCycle: u,
    };
  }
  const f = (u - tRetour) / CYCLE_TRAIN.retour;
  const s = TRAJET_M * (1 - smooth(f));
  const v = -(TRAJET_M / CYCLE_TRAIN.retour) * smoothD(f);
  const sCroisee = f > 0.14 && f < 0.86 ? 60 + ((f - 0.14) / 0.72) * 410 : null;
  return {
    phase: 'retour',
    s,
    v,
    aQuai: false,
    ouverture: 0,
    passable: false,
    secondes: Math.ceil(T - u),
    tunnel: facteurTunnel(s),
    sCroisee,
    dansCycle: u,
  };
}

/** Boîte solide dans le repère monde à partir d'un rectangle local `[x0, y0]..[x1, y1]` de `lazare`. */
function boiteLocale(x0: number, y0: number, x1: number, y1: number, z: number, tag: string): SolidShape {
  const { x, y } = lazareMonde((x0 + x1) / 2, (y0 + y1) / 2);
  return {
    kind: 'box',
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    hw: Math.round(((x1 - x0) / 2) * 100) / 100,
    hh: Math.round(((y1 - y0) / 2) * 100) / 100,
    ca: LAZARE_O.ca,
    sa: LAZARE_O.sa,
    tag,
    z,
  };
}

/** Solides de la rame voie 2 (fixes + 3 portes amovibles + garde-bord quand voie 2 vide) et aire marchable intérieure. */
export function solidesRame(): { fixes: SolidShape[]; portes: SolidShape[]; quaiVide: SolidShape[]; aire: BoxShape } {
  const { xVoie, y0, longueur, hw, epParoi, zToit, porteDemi } = RAME_V2;
  const y1 = y0 + longueur;
  const xO = xVoie - hw;
  const xE = xVoie + hw;
  const zH = zToit + 0.3;

  const fixes: SolidShape[] = [
    // Paroi est pleine (côté voie 3)
    boiteLocale(xE - epParoi, y0, xE + 0.04, y1, zH, 'zone-train'),
    // Cabine sud (nez face au quai transversal)
    boiteLocale(xO, y0, xE, y0 + 1.35, zH, 'zone-train'),
    // Cloison nord (bout de rame)
    boiteLocale(xO, y1 - 1.35, xE, y1, zH, 'zone-train'),
  ];

  // Paroi ouest (côté quai 1-2) découpée autour des 3 ouvertures de portes
  let curY = y0 + 1.35;
  const portes: SolidShape[] = [];
  for (const py of PORTES_Y) {
    const pA = py - porteDemi;
    const pB = py + porteDemi;
    if (pA > curY + 0.05) fixes.push(boiteLocale(xO - 0.04, curY, xO + epParoi, pA, zH, 'zone-train'));
    portes.push(boiteLocale(xO - 0.04, pA, xO + epParoi, pB, zH, 'zone-train-porte'));
    curY = pB;
  }
  if (y1 - 1.35 > curY + 0.05) fixes.push(boiteLocale(xO - 0.04, curY, xO + epParoi, y1 - 1.35, zH, 'zone-train'));

  // Barrière invisible au bord est du quai 1-2 uniquement quand la rame est partie (empêche de marcher dans le vide voie 2)
  const quaiVide: SolidShape[] = [boiteLocale(xO - 0.14, y0, xO + 0.06, y1, zH, 'zone-train-vide')];

  // Aire marchable recouvrant largement le bord du quai 1-2 (x = -11,72) et l'intérieur de la rame (x = -12,60..-8,00)
  const { x, y } = lazareMonde(xVoie - 0.7, (y0 + y1) / 2);
  const aire: BoxShape = {
    kind: 'box',
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    hw: 2.3,
    hh: Math.round((longueur / 2) * 100) / 100,
    ca: LAZARE_O.ca,
    sa: LAZARE_O.sa,
    tag: 'zone-aire',
  };

  return { fixes, portes, quaiVide, aire };
}
