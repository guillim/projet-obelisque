// Rame banlieue visitable à pied et trajet cadencé Saint-Lazare ↔ Pont-Cardinet (PR 2 & PR 3).
// Géométrie locale, solides fixes/mobiles, aire marchable, cinématique douce et cycle horaire déterministe partagé.
import { atan2, hypot } from './maths';
import type { BoxShape, SolidShape } from './world';

export interface RepereGare {
  readonly x: number;
  readonly y: number;
  readonly ca: number;
  readonly sa: number;
  readonly deg: number;
}

/** Repère local de `lazare` : origine au nu extérieur de la travée 7 (Cour de Rome), axe +y vers les voies (cap 126,54°). */
export const LAZARE_O: RepereGare = {
  x: -229.74,
  y: 1189.756,
  ca: 0.803441,
  sa: 0.595384,
  deg: 36.54,
};

/** Repère local de `cardinet` : origine au sud du quai A (côté tunnel des Batignolles, cap 158,56°), +y vers Clichy-Levallois. */
export const CARDINET_O: RepereGare = {
  x: -1560.0,
  y: 2033.6,
  ca: 0.3655275410786416,
  sa: 0.9308005246630464,
  deg: 68.56,
};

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

/** Coordonnées locales de `cardinet` → coordonnées monde. */
export function cardinetMonde(lx: number, ly: number): { x: number; y: number } {
  return {
    x: CARDINET_O.x + lx * CARDINET_O.ca - ly * CARDINET_O.sa,
    y: CARDINET_O.y + lx * CARDINET_O.sa + ly * CARDINET_O.ca,
  };
}

/** Coordonnées monde → coordonnées locales de `cardinet`. */
export function mondeCardinet(wx: number, wy: number): { lx: number; ly: number } {
  const dx = wx - CARDINET_O.x;
  const dy = wy - CARDINET_O.y;
  return {
    lx: dx * CARDINET_O.ca + dy * CARDINET_O.sa,
    ly: dy * CARDINET_O.ca - dx * CARDINET_O.sa,
  };
}

export type GareTrain = 'lazare' | 'cardinet';

/** Point monde situé dans l'aire statique du catalogue de la gare (sur le quai), pour `allerZones` avant ouverture. */
export function pointChargementGare(gare: GareTrain): { x: number; y: number } {
  return gare === 'cardinet' ? cardinetMonde(0, 24) : lazareMonde(-14, 75);
}

/** Dimensions de la rame banlieue voie 2 (3 voitures « boa » sur Z_HAUT = 3,70 m à Saint-Lazare). */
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

/** Position de la même rame voie 2 lorsqu'elle est à quai à Pont-Cardinet (Quai A à l'ouest, Z0 = 0,10 m). */
export const RAME_CARDINET = {
  xVoie: 4.25,
  y0: -4.0,
  zPlancher: 0.14,
  zToit: 2.96,
  zRail: -0.68,
  dz: -3.6,
} as const;

/** Distance parcourue entre Saint-Lazare (s = 0) et le quai provisoire Pont-Cardinet (s = 470 m). */
export const TRAJET_M = 470;
/** Distance de recul dans le tunnel des Batignolles côté Pont-Cardinet (m) lors de l'arrivée/départ. */
export const TUNNEL_CARDINET_M = 85;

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

/** Centres locaux `y` des 3 doubles portes côté quai 1-2 à Saint-Lazare (une au milieu de chaque voiture). */
export const PORTES_Y: readonly number[] = Array.from(
  { length: RAME_V2.voitures },
  (_, k) => RAME_V2.y0 + k * (L_VOIT + RAME_V2.soufflet) + L_VOIT / 2,
);

/** Centres locaux `y` des 3 doubles portes côté quai A à Pont-Cardinet. */
export const PORTES_Y_CARDINET: readonly number[] = Array.from(
  { length: RAME_V2.voitures },
  (_, k) => RAME_CARDINET.y0 + k * (L_VOIT + RAME_V2.soufflet) + L_VOIT / 2,
);

/** Limites locales de l'intérieur marchable de la rame voie 2 à Saint-Lazare (à quai, s = 0). */
export const INTERIEUR_V2 = {
  xMin: RAME_V2.xVoie - RAME_V2.hw + 0.05,
  xMax: RAME_V2.xVoie + RAME_V2.hw - 0.12,
  yMin: RAME_V2.y0 + 1.4,
  yMax: RAME_V2.y0 + RAME_V2.longueur - 1.4,
  zMin: 2.8,
} as const;

/** Limites locales de l'intérieur marchable de la rame voie 2 à Pont-Cardinet (Quai A, z = 0,10 m). */
export const INTERIEUR_CARDINET = {
  xMin: RAME_CARDINET.xVoie - RAME_V2.hw + 0.05,
  xMax: RAME_CARDINET.xVoie + RAME_V2.hw - 0.12,
  yMin: RAME_CARDINET.y0 + 1.4,
  yMax: RAME_CARDINET.y0 + RAME_V2.longueur - 1.4,
  zMax: 1.8,
} as const;

/** Limites et cinématique de la marche à pied dans le couloir central des 3 voitures pendant le trajet. */
export const MARCHE_RAME = {
  dxMax: 0.62,
  dyMin: 1.85,
  dyMax: RAME_V2.longueur - 1.85,
  vitesse: 3.2,
  accel: 18,
  rot: 10,
} as const;

export interface EtatMarcheRame {
  /** Décalage transversal depuis l'axe de la voie (m). */
  dx: number;
  /** Décalage longitudinal depuis le nez sud `y0` de la rame (m). */
  dy: number;
  /** Vitesse locale transversale (m/s). */
  vx: number;
  /** Vitesse locale longitudinale (m/s). */
  vy: number;
  /** Cap local dans le repère de la rame (0 = +x local, π/2 = +y local). */
  capLocal: number;
}

/** Convertit un cap local dans la rame en cap monde pour le repère de gare donné. */
export function capMondeRame(o: RepereGare, capLocal: number): number {
  return atan2(o.sa, o.ca) + capLocal;
}

/** Fait avancer le joueur d'un pas dans le repère local de la rame en mouvement, borné au couloir entre banquettes et cloisons. */
export function pasMarcheRame(e: EtatMarcheRame, localMx: number, localMy: number, dt: number): void {
  const norm = hypot(localMx, localMy);
  const scale = norm > 1 ? 1 / norm : 1;
  const tx = localMx * scale * MARCHE_RAME.vitesse;
  const ty = localMy * scale * MARCHE_RAME.vitesse;
  const k = Math.min(1, MARCHE_RAME.accel * dt);
  e.vx += (tx - e.vx) * k;
  e.vy += (ty - e.vy) * k;
  if (norm < 0.01 && hypot(e.vx, e.vy) < 0.04) {
    e.vx = 0;
    e.vy = 0;
  }

  let nx = e.dx + e.vx * dt;
  let ny = e.dy + e.vy * dt;
  if (nx < -MARCHE_RAME.dxMax) { nx = -MARCHE_RAME.dxMax; if (e.vx < 0) e.vx = 0; }
  else if (nx > MARCHE_RAME.dxMax) { nx = MARCHE_RAME.dxMax; if (e.vx > 0) e.vx = 0; }
  if (ny < MARCHE_RAME.dyMin) { ny = MARCHE_RAME.dyMin; if (e.vy < 0) e.vy = 0; }
  else if (ny > MARCHE_RAME.dyMax) { ny = MARCHE_RAME.dyMax; if (e.vy > 0) e.vy = 0; }
  e.dx = nx;
  e.dy = ny;

  if (hypot(e.vx, e.vy) > 0.15) {
    const cible = atan2(e.vy, e.vx);
    let diff = cible - e.capLocal;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    e.capLocal += diff * Math.min(1, MARCHE_RAME.rot * dt);
  }
}

/** Vrai si le point monde `(wx, wy, z)` se trouve à l'intérieur de la rame voie 2 à Saint-Lazare. */
export function dansRame(wx: number, wy: number, z: number = RAME_V2.zPlancher): boolean {
  if (z < INTERIEUR_V2.zMin) return false;
  const { lx, ly } = mondeLazare(wx, wy);
  return lx >= INTERIEUR_V2.xMin && lx <= INTERIEUR_V2.xMax && ly >= INTERIEUR_V2.yMin && ly <= INTERIEUR_V2.yMax;
}

/** Vrai si le point monde `(wx, wy, z)` se trouve à l'intérieur de la rame voie 2 à Pont-Cardinet. */
export function dansRameCardinet(wx: number, wy: number, z: number = RAME_CARDINET.zPlancher): boolean {
  if (z > INTERIEUR_CARDINET.zMax) return false;
  const { lx, ly } = mondeCardinet(wx, wy);
  return lx >= INTERIEUR_CARDINET.xMin && lx <= INTERIEUR_CARDINET.xMax && ly >= INTERIEUR_CARDINET.yMin && ly <= INTERIEUR_CARDINET.yMax;
}

/** Vrai si le joueur est tout près de la rame voie 2 à Saint-Lazare (quai 1-2 ou intérieur). */
export function presRame(wx: number, wy: number): boolean {
  const { lx, ly } = mondeLazare(wx, wy);
  return lx >= -18.0 && lx <= -4.0 && ly >= 42.0 && ly <= 112.0;
}

/** Vrai si le joueur est tout près de la rame voie 2 à Pont-Cardinet (quai A ou intérieur). */
export function presRameCardinet(wx: number, wy: number, z = 0): boolean {
  if (z > 2.2) return false;
  const { lx, ly } = mondeCardinet(wx, wy);
  return lx >= -3.5 && lx <= 7.0 && ly >= -6.0 && ly <= 54.0;
}

/** Phase du cycle horaire cadencé de la navette Saint-Lazare ↔ Pont-Cardinet. */
export type PhaseTrain = 'embarquement' | 'alerte' | 'aller' | 'terminus' | 'alerteCardinet' | 'retour';

export interface EtatCycleTrain {
  phase: PhaseTrain;
  /** Avancement longitudinal de la rame depuis Saint-Lazare (m, 0 = à quai voie 2, TRAJET_M = Pont-Cardinet). */
  s: number;
  /** Avancement longitudinal de la rame dans le repère de Pont-Cardinet (0 = à quai A, négatif vers le tunnel). */
  sCardinet: number;
  /** Vitesse algébrique (m/s, positive vers Pont-Cardinet, négative au retour vers Saint-Lazare). */
  v: number;
  /** Vrai quand la rame est arrêtée à quai à Saint-Lazare (s ≈ 0). */
  aQuai: boolean;
  /** Vrai quand la rame est arrêtée à quai à Pont-Cardinet (sCardinet ≈ 0). */
  aQuaiCardinet: boolean;
  /** Ouverture des portes à Saint-Lazare : 1 = grandes ouvertes, 0 = fermées. */
  ouverture: number;
  /** Ouverture des portes à Pont-Cardinet : 1 = grandes ouvertes, 0 = fermées. */
  ouvertureCardinet: number;
  /** Vrai tant que les portes laissent passer le joueur à pied sur le quai 1-2 de Saint-Lazare. */
  passable: boolean;
  /** Vrai tant que les portes laissent passer le joueur à pied sur le quai A de Pont-Cardinet. */
  passableCardinet: boolean;
  /** Secondes restantes jusqu'au prochain jalon (départ, arrivée Pont-Cardinet, retour Saint-Lazare). */
  secondes: number;
  /** Facteur d'ombre / résonance tunnel dans [0, 1] (Pont de l'Europe ≈ 0,35 ; tunnel Batignolles ≈ 0,9). */
  tunnel: number;
  /** Position longitudinale `s` de la rame croisée sur la voie 3 (m), ou null quand hors champ. */
  sCroisee: number | null;
  /** Temps dans le cycle courant (s). */
  dansCycle: number;
}

/** Durées du cycle cadencé partagé (s) : 30 s à Saint-Lazare (26+4), 20 s aller, 30 s à Pont-Cardinet (26+4), 20 s retour. */
export const CYCLE_TRAIN = {
  embarquement: 26,
  alerte: 4,
  aller: 20,
  terminus: 26,
  alerteCardinet: 4,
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
  const tAlerteCard = tTerm + CYCLE_TRAIN.terminus;
  const tRetour = tAlerteCard + CYCLE_TRAIN.alerteCardinet;

  if (u < tAlerte) {
    const ouv = Math.min(1, u / 1.2);
    return {
      phase: 'embarquement',
      s: 0,
      sCardinet: -TUNNEL_CARDINET_M,
      v: 0,
      aQuai: true,
      aQuaiCardinet: false,
      ouverture: ouv,
      ouvertureCardinet: 0,
      passable: true,
      passableCardinet: false,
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
      sCardinet: -TUNNEL_CARDINET_M,
      v: 0,
      aQuai: true,
      aQuaiCardinet: false,
      ouverture: ouv,
      ouvertureCardinet: 0,
      passable: ouv > 0.45,
      passableCardinet: false,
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
      sCardinet: Math.max(-TUNNEL_CARDINET_M, s - TRAJET_M),
      v,
      aQuai: false,
      aQuaiCardinet: false,
      ouverture: 0,
      ouvertureCardinet: 0,
      passable: false,
      passableCardinet: false,
      secondes: Math.ceil(tTerm - u),
      tunnel: facteurTunnel(s),
      sCroisee,
      dansCycle: u,
    };
  }
  if (u < tAlerteCard) {
    const ouvC = Math.min(1, (u - tTerm) / 1.2);
    return {
      phase: 'terminus',
      s: TRAJET_M,
      sCardinet: 0,
      v: 0,
      aQuai: false,
      aQuaiCardinet: true,
      ouverture: 0,
      ouvertureCardinet: ouvC,
      passable: false,
      passableCardinet: true,
      secondes: Math.ceil(tRetour - u),
      tunnel: 0,
      sCroisee: null,
      dansCycle: u,
    };
  }
  if (u < tRetour) {
    const tGlisse = (u - (tAlerteCard + 1.8)) / (CYCLE_TRAIN.alerteCardinet - 1.8);
    const ouvC = tGlisse <= 0 ? 1 : Math.max(0, 1 - tGlisse);
    return {
      phase: 'alerteCardinet',
      s: TRAJET_M,
      sCardinet: 0,
      v: 0,
      aQuai: false,
      aQuaiCardinet: true,
      ouverture: 0,
      ouvertureCardinet: ouvC,
      passable: false,
      passableCardinet: ouvC > 0.45,
      secondes: Math.ceil(tRetour - u),
      tunnel: 0,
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
    sCardinet: Math.max(-TUNNEL_CARDINET_M, s - TRAJET_M),
    v,
    aQuai: false,
    aQuaiCardinet: false,
    ouverture: 0,
    ouvertureCardinet: 0,
    passable: false,
    passableCardinet: false,
    secondes: Math.ceil(T - u),
    tunnel: facteurTunnel(s),
    sCroisee,
    dansCycle: u,
  };
}

/** Boîte solide dans le repère monde à partir d'un rectangle local `[x0, y0]..[x1, y1]` d'une gare. */
function boiteGare(o: RepereGare, x0: number, y0: number, x1: number, y1: number, z: number, tag: string): SolidShape {
  const lx = (x0 + x1) / 2;
  const ly = (y0 + y1) / 2;
  const x = o.x + lx * o.ca - ly * o.sa;
  const y = o.y + lx * o.sa + ly * o.ca;
  return {
    kind: 'box',
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    hw: Math.round(((x1 - x0) / 2) * 100) / 100,
    hh: Math.round(((y1 - y0) / 2) * 100) / 100,
    ca: o.ca,
    sa: o.sa,
    tag,
    z,
  };
}

function construireSolidesRame(
  o: RepereGare,
  xVoie: number,
  y0: number,
  zToit: number,
  portesY: readonly number[],
): { fixes: SolidShape[]; portes: SolidShape[]; quaiVide: SolidShape[]; aire: BoxShape } {
  const { longueur, hw, epParoi, porteDemi } = RAME_V2;
  const y1 = y0 + longueur;
  const xO = xVoie - hw;
  const xE = xVoie + hw;
  const zH = zToit + 0.3;

  const fixes: SolidShape[] = [
    boiteGare(o, xE - epParoi, y0, xE + 0.04, y1, zH, 'zone-train'),
    boiteGare(o, xO, y0, xE, y0 + 1.35, zH, 'zone-train'),
    boiteGare(o, xO, y1 - 1.35, xE, y1, zH, 'zone-train'),
  ];

  let curY = y0 + 1.35;
  const portes: SolidShape[] = [];
  for (const py of portesY) {
    const pA = py - porteDemi;
    const pB = py + porteDemi;
    if (pA > curY + 0.05) fixes.push(boiteGare(o, xO - 0.04, curY, xO + epParoi, pA, zH, 'zone-train'));
    portes.push(boiteGare(o, xO - 0.04, pA, xO + epParoi, pB, zH, 'zone-train-porte'));
    curY = pB;
  }
  if (y1 - 1.35 > curY + 0.05) fixes.push(boiteGare(o, xO - 0.04, curY, xO + epParoi, y1 - 1.35, zH, 'zone-train'));

  const quaiVide: SolidShape[] = [boiteGare(o, xO - 0.14, y0, xO + 0.06, y1, zH, 'zone-train-vide')];

  const lx = xVoie - 0.7;
  const ly = (y0 + y1) / 2;
  const x = o.x + lx * o.ca - ly * o.sa;
  const y = o.y + lx * o.sa + ly * o.ca;
  const aire: BoxShape = {
    kind: 'box',
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    hw: 2.3,
    hh: Math.round((longueur / 2) * 100) / 100,
    ca: o.ca,
    sa: o.sa,
    tag: 'zone-aire',
  };

  return { fixes, portes, quaiVide, aire };
}

/** Solides de la rame voie 2 à Saint-Lazare (fixes + 3 portes amovibles + garde-bord quai vide) et aire marchable. */
export function solidesRame(): { fixes: SolidShape[]; portes: SolidShape[]; quaiVide: SolidShape[]; aire: BoxShape } {
  return construireSolidesRame(LAZARE_O, RAME_V2.xVoie, RAME_V2.y0, RAME_V2.zToit, PORTES_Y);
}

/** Solides de la rame voie 2 à Pont-Cardinet (Quai A) et aire marchable intérieure. */
export function solidesRameCardinet(): { fixes: SolidShape[]; portes: SolidShape[]; quaiVide: SolidShape[]; aire: BoxShape } {
  return construireSolidesRame(CARDINET_O, RAME_CARDINET.xVoie, RAME_CARDINET.y0, RAME_CARDINET.zToit, PORTES_Y_CARDINET);
}
