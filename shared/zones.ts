// Zones au-delà de la place (T190, docs/domaines/zones.md). Un seul repère : celui de la place (origine = obélisque).
// Ce module ne porte que des nombres et un registre : le catalogue (dans la page ET dans le serveur, qui doit admettre un
// joueur dans une zone sans jamais charger son paquet), les zones ouvertes sur ce téléphone, et l'aire de jeu = la place
// plus les boîtes des zones ouvertes. Aucun import de valeur depuis world.ts (qui importe celui-ci) : pas de cycle.
// Déterministe, sans rendu ; ouvrir et fermer sont des appels du client, la simulation ne télécharge rien.
import type { BoxShape, SolidShape } from './world';

/** La place : limites jouables de toujours (world.ts : `WORLD` est ce même objet). */
export const PLACE = { halfW: 106.5, halfH: 172 };

/** Entrée de catalogue : ce que la page et le serveur savent d'une zone avant tout chargement. */
export interface ZoneCat {
  nom: string; version: number;
  /** Octets au plus du paquet (base64) : au-delà il est refusé avant décodage. */
  octetsMax: number;
  /** Fermeture de la sortie : lisses levantes (`porte` : rang dans `GATES`, world.ts), ou grille dont le portail s'ouvre (T192, `porte` = -1). */
  fermeture: 'lisses' | 'grille'; porte: number;
  /** À pied seulement (T192) : l'aire n'existe pas pour les voitures, arrêtées au bord de la place. */
  pietons?: boolean;
  /** `ZONES_PROTO` au moins qu'un serveur en ligne doit annoncer pour que cette zone ouvre. */
  proto: number;
  /** Point de la porte et direction de sortie. */
  x: number; y: number; nx: number; ny: number;
  /** Aire de jeu : boîtes [x, y, demi-largeur, demi-hauteur], les mêmes que celles du paquet (zones.test.ts). */
  aire: [number, number, number, number][];
  /** T281 : murs de la page de base que l'aire dépasse (flancs des palais à la porte) : solides tant que la zone est ouverte. */
  murs?: { x: number; y: number; hw: number; hh: number }[];
  /** Pièces du lointain de la place cachées tant que la zone est montrée (noms de maillages). */
  remplace: string[];
  /** T286 : au-dessus de chaque solide du paquet de marque `sur`, un solide en hauteur seulement (`ZoneSim.dessus`), carré de
   *  demi-côté `demi`, sommet à `z`. */
  coiffes?: { sur: string; demi: number; z: number }[];
  /** T283 : pièces basses ou plates de la place qui ne sont plus dessinées quand mon joueur est à plus de `recul` mètres hors de la
   *  place dans cette zone : cachées par ses murs, ou de moins de quelques pixels par sa seule ouverture. `noms` : le nom du maillage,
   *  ou celui du matériau d'un maillage sans nom. Un palier par recul. */
  voile?: { recul: number; noms: string[] }[];
  /** T288 : les murs de la zone, opaques jusqu'à `haut` mètres, ne laissent voir la place qu'au travers de `baies` [profondeur
   *  derrière la porte, demi-largeur] (m) : ce que la place a de plus bas et hors de leur secteur n'est pas dessiné (zones/ecran.ts). */
  ecran?: { haut: number; baies: [number, number][] };
}
/** Murs de la rue Royale relevés par tools/map/zones.py : [y0, y1, |x| ouest, x est]. Le lointain de la place
 *  (decor/palais.ts, lointain.ts) et le paquet de la zone les lisent tous deux : même plan de façade des deux côtés du relais. */
export const ROYALE_MURS: [number, number, number, number][] = [[199.5, 347.5, 13.9, 14.4], [365.5, 455.5, 21.4, 21.4]];
export const ZONES: ZoneCat[] = [
  { nom: 'royale', version: 17, octetsMax: 2 * 1024 * 1024, fermeture: 'lisses', porte: 0, proto: 1, x: 0, y: 170.3, nx: 0, ny: 1,
    aire: [[0.2, 185.75, 11.4, 16.75], [0.25, 275, 14.15, 75.5], [0.25, 356.5, 26.15, 9], [0, 410.25, 21.4, 47.75], [-0.15, 558.5, 64.65, 103.5]],
    // les flancs des palais sont à |x| = 10,69 jusqu'à y = 194,8, puis le mur à 11,4 : sans eux le corps entrait de 0,5 à 0,9 m
    murs: [{ x: -11.6, y: 183.4, hw: 0.91, hh: 11.4 }, { x: 11.6, y: 183.4, hw: 0.91, hh: 11.4 }, { x: 11.95, y: 197.15, hw: 0.55, hh: 2.35 }],
    remplace: ['royale-chaussee', 'royale-murs', 'royale-murs-dos', 'royale-murs-ombre', 'lointain-royale', 't210-massifs'],
    // baies, chacune juste avant que l'aire ne s'élargisse : le bord de la place et la fin des flancs des palais (y = 172,5 et 194,3), le
    // carrefour Saint-Honoré (347), la place de la Madeleine (454,5). Les façades font 19 m et plus.
    ecran: { haut: 17, baies: [[2.2, 11.4], [24, 11.4], [176.7, 14.4], [284.2, 21.4]] } },
  // T192 : l'aire est celle qu'affiche `python3 tools/map/zones.py tuileries` (gorge de la grille, couloir, fers à cheval et octogone, jardin jusqu'à x = 590)
  // coiffes : les parasols des buvettes, un par table (toile de 1,35 m de rayon, sommet à 2,55 m ; `zones_tuileries.py`, `kiosque`)
  { nom: 'tuileries', version: 19, octetsMax: 2 * 1024 * 1024, coiffes: [{ sur: 'zone-table', demi: 1.2, z: 2.55 }], fermeture: 'grille', porte: -1, proto: 2, pietons: true, x: 106.3, y: 0, nx: 1, ny: 0,
    aire: [[106.65, 0, 3.35, 2.9], [124.1, 0, 15.9, 14.5], [198.5, 0, 61.5, 90.6], [423.5, -8.5, 166.5, 121.5], [423.5, 123.75, 166.5, 13.75], [430.5, 146, 159.5, 11.5]],
    remplace: ['tuileries-loin', 'tuileries-massifs'],
    // à plat sur le sol de la place ou en contrebas (peinture, traces, taches d'ombre, bordures, eau des vasques, Seine et quai), puis ce
    // qui est bas ou menu (balustrades, cabines, lisses, drapeaux)
    voile: [{ recul: 120, noms: ['t163-peinture', 't244-traces', 'ombres-mobilier', 'bordure', 'eau-bassin', 't111-quai', 'royale-chaussee', 't38-seine'] },
      { recul: 200, noms: ['t64-mosaique', 't64-cabines', 't64-porte', 'noel-porte-cabine', 'd5-balpierre', 'd5-balustres', 'd5-drapeaux', 'ouv-lisses', 'moto-bequille'] }] },
];
export const nomPaquet = (z: ZoneCat) => `${z.nom}-v${z.version}.txt`;

/** Ce qu'une zone ouverte inscrit dans la simulation (décodé de son paquet par le client). */
/** `dessus` (T286) : solides « en hauteur seulement », que la règle de la caméra voit (SOLIDS) et sous lesquels on passe (absents
 *  de STATICS et de `solides`). */
export interface ZoneSim { pietons?: boolean; nom: string; aire: BoxShape[]; solides: SolidShape[]; dessus?: SolidShape[]; trottoirs: [number, number][][] }
export const boiteAire = ([x, y, hw, hh]: readonly number[]): BoxShape => ({ kind: 'box', x, y, hw, hh, tag: 'zone-aire' });

const ouvertes: ZoneSim[] = [];
/** Boîtes des zones ouvertes sur ce téléphone (vide au démarrage : la place seule, calculs d'avant T190). */
export const AIRES: BoxShape[] = [];
/** T192 : les mêmes sans les zones à pied, seules que connaissent les voitures. */
export const AIRES_V: BoxShape[] = [];
const TROTTOIRS: [number, number][][] = [];
export const zonesOuvertes = (): readonly ZoneSim[] => ouvertes;
export const zoneOuverte = (nom: string): boolean => { for (let i = 0; i < ouvertes.length; i++) if (ouvertes[i].nom === nom) return true; return false; };
function refaire(): void {
  AIRES.length = 0; AIRES_V.length = 0; TROTTOIRS.length = 0;
  for (const z of ouvertes) { AIRES.push(...z.aire); if (!z.pietons) AIRES_V.push(...z.aire); TROTTOIRS.push(...z.trottoirs); }
}
/** Inscrit l'aire et les trottoirs d'une zone (world.ts `ouvrirZone` pose aussi ses solides). Sans effet si déjà fait. */
export function inscrire(z: ZoneSim): void { if (!zoneOuverte(z.nom)) { ouvertes.push(z); refaire(); } }
export function desinscrire(nom: string): ZoneSim | null {
  const i = ouvertes.findIndex(z => z.nom === nom); if (i < 0) return null;
  const z = ouvertes.splice(i, 1)[0]; refaire(); return z;
}

// boîte tournée ou non : coordonnées dans son repère (mêmes formules que boxU, boxV de world.ts)
const bu = (b: BoxShape, x: number, y: number) => b.ca === undefined ? x - b.x : (x - b.x) * b.ca + (y - b.y) * b.sa!;
const bv = (b: BoxShape, x: number, y: number) => b.ca === undefined ? y - b.y : (y - b.y) * b.ca - (x - b.x) * b.sa!;
const dansBoite = (b: BoxShape, x: number, y: number, m: number) => Math.abs(bu(b, x, y)) <= b.hw - m && Math.abs(bv(b, x, y)) <= b.hh - m;
const dansPlace = (x: number, y: number, m: number) => Math.abs(x) <= PLACE.halfW - m && Math.abs(y) <= PLACE.halfH - m;

/** Vrai si (x, y) est dans la boîte d'une zone ouverte, à m du bord au moins. */
export function dansZone(x: number, y: number, m = 0, aires: readonly BoxShape[] = AIRES): boolean {
  for (let i = 0; i < aires.length; i++) if (dansBoite(aires[i], x, y, m)) return true;
  return false;
}
/** Vrai si (x, y) est dans l'aire de jeu : la place ou une zone ouverte, à m du bord au moins. */
export const dansAire = (x: number, y: number, m = 0): boolean => dansPlace(x, y, m) || dansZone(x, y, m);
/** Vrai si (x, y) est sur un trottoir (surélevé) d'une zone ouverte. */
export function trottoirZone(x: number, y: number): boolean {
  for (let k = 0; k < TROTTOIRS.length; k++) {
    const p = TROTTOIRS[k]; let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1];
      if ((yi > y) !== (yj > y) && x < xi + (y - yi) * (xj - xi) / (yj - yi)) c = !c;
    }
    if (c) return true;
  }
  return false;
}

/** Point de l'aire de jeu le plus proche de (x, y) pour un rond de rayon r. Renvoie false (et n'écrit rien) s'il y est déjà.
 *  `aires` : AIRES_V pour une voiture. */
export function versAire(x: number, y: number, r: number, out: { x: number; y: number }, aires: readonly BoxShape[] = AIRES): boolean {
  if (dansPlace(x, y, r) || dansZone(x, y, r, aires)) return false;
  const mx = PLACE.halfW - r, my = PLACE.halfH - r;
  let px = Math.max(-mx, Math.min(mx, x)), py = Math.max(-my, Math.min(my, y)), d = (px - x) * (px - x) + (py - y) * (py - y);
  for (let i = 0; i < aires.length; i++) {
    const b = aires[i], hu = Math.max(0, b.hw - r), hv = Math.max(0, b.hh - r);
    const u = Math.max(-hu, Math.min(hu, bu(b, x, y))), v = Math.max(-hv, Math.min(hv, bv(b, x, y)));
    const qx = b.x + (b.ca === undefined ? u : u * b.ca - v * b.sa!), qy = b.y + (b.ca === undefined ? v : u * b.sa! + v * b.ca);
    const e = (qx - x) * (qx - x) + (qy - y) * (qy - y);
    if (e < d) { d = e; px = qx; py = qy; }
  }
  out.x = px; out.y = py; return true;
}
const P = { x: 0, y: 0 };
/** Ramène un corps de rayon r dans l'aire de jeu et annule la vitesse qui en sort. Sans zone ouverte : le bornage de
 *  toujours, axe par axe, à l'opération près (les empreintes des simulations enregistrées n'en bougent pas). */
export function borner(s: { x: number; y: number; vx: number; vy: number }, r: number): void {
  if (AIRES.length === 0) {
    const mxw = PLACE.halfW - r, myw = PLACE.halfH - r;
    if (s.x > mxw) { s.x = mxw; s.vx = Math.min(0, s.vx); } if (s.x < -mxw) { s.x = -mxw; s.vx = Math.max(0, s.vx); }
    if (s.y > myw) { s.y = myw; s.vy = Math.min(0, s.vy); } if (s.y < -myw) { s.y = -myw; s.vy = Math.max(0, s.vy); }
    return;
  }
  if (!versAire(s.x, s.y, r, P)) return;
  if (P.x < s.x) s.vx = Math.min(0, s.vx); else if (P.x > s.x) s.vx = Math.max(0, s.vx);
  if (P.y < s.y) s.vy = Math.min(0, s.vy); else if (P.y > s.y) s.vy = Math.max(0, s.vy);
  s.x = P.x; s.y = P.y;
}
/** Même bornage pour un corps au sol (renversé, poussé couché), sans toucher à sa vitesse. */
export function bornerCorps(s: { x: number; y: number }, r: number): void {
  if (AIRES.length === 0) {
    s.x = Math.max(-PLACE.halfW + r, Math.min(PLACE.halfW - r, s.x)); s.y = Math.max(-PLACE.halfH + r, Math.min(PLACE.halfH - r, s.y));
    return;
  }
  if (versAire(s.x, s.y, r, P)) { s.x = P.x; s.y = P.y; }
}
/** De combien un rond de rayon r centré en (x, y) dépasse de l'aire de jeu (≤ 0 : dedans). */
export function horsAire(x: number, y: number, r: number, aires: readonly BoxShape[] = AIRES): number {
  if (aires.length === 0) return Math.max(Math.abs(x) - PLACE.halfW + r, Math.abs(y) - PLACE.halfH + r);
  return versAire(x, y, r, P, aires) ? Math.sqrt((P.x - x) * (P.x - x) + (P.y - y) * (P.y - y)) : 0;
}
/** Jeu (m) entre un point et le bord de l'aire de jeu (négatif : dehors). Sans zone : la distance au bord de la place. */
export function margeAire(x: number, y: number): number {
  let m = Math.min(PLACE.halfW - Math.abs(x), PLACE.halfH - Math.abs(y));
  for (let i = 0; i < AIRES.length; i++) { const b = AIRES[i]; m = Math.max(m, Math.min(b.hw - Math.abs(bu(b, x, y)), b.hh - Math.abs(bv(b, x, y)))); }
  return m;
}

/** Vrai si (x, y) est dans une zone ouverte au-delà de la place : ce qui s'y trouve sauterait au bord de la place à la fermeture. */
export const horsPlaceEnZone = (x: number, y: number): boolean => AIRES.length > 0 && !dansPlace(x, y, 0) && dansZone(x, y);

// ---- catalogue : ce que lit le serveur (aucun paquet chez lui) ----
/** Zone du catalogue dont l'aire contient (x, y), ouverte ou non ; null sur la place ou nulle part. */
export function zoneEn(x: number, y: number): ZoneCat | null {
  if (dansPlace(x, y, 0)) return null;
  for (const z of ZONES) for (const [bx, by, hw, hh] of z.aire) if (Math.abs(x - bx) <= hw && Math.abs(y - by) <= hh) return z;
  return null;
}
/** Portée de vue (m) retenue pour « personne ne le voit » (T195). À 150 m une voiture de 4,5 m tient dans 1,7° : c'est aussi la
 *  distance au-delà de laquelle docs/domaines/zones.md propose d'estomper piétons et petit mobilier (B441). */
export const VUE_M = 150;
/** Vrai si un joueur en (px, py) peut voir le point (x, y) : à moins de VUE_M, et la ligne droite entre eux ne sort pas de la place
 *  ni des aires du catalogue (les bords d'une aire SONT les murs des immeubles : ce qui est derrière un coin de rue n'est pas vu).
 *  Lu par le serveur (rappel d'une voiture) et par la page hors ligne : sur le catalogue, zone ouverte ou non. */
export function enVue(px: number, py: number, x: number, y: number): boolean {
  const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy; if (d2 >= VUE_M * VUE_M) return false;
  const n = Math.ceil(Math.sqrt(d2) / 2);
  for (let i = 1; i < n; i++) { const qx = px + dx * i / n, qy = py + dy * i / n; if (!dansPlace(qx, qy, 0) && !zoneEn(qx, qy)) return false; }
  return true;
}
/** Position admise par le relais : telle quelle sur la place ou dans une zone du catalogue, sinon ramenée sur la place. */
export function admettre(x: number, y: number, out: { x: number; y: number }, voiture = false): void {
  const z = zoneEn(x, y);
  if (z && !(voiture && z.pietons)) { out.x = x; out.y = y; return; }
  out.x = Math.max(-PLACE.halfW, Math.min(PLACE.halfW, x)); out.y = Math.max(-PLACE.halfH, Math.min(PLACE.halfH, y));
}
