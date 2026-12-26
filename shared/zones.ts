// Zones au-delà de la place (T190, docs/domaines/zones.md). Un seul repère : celui de la place (origine = obélisque).
// Ce module ne porte que des nombres et un registre : le catalogue (dans la page ET dans le serveur, qui doit admettre un
// joueur dans une zone sans jamais charger son paquet), les zones ouvertes sur ce téléphone, et l'aire de jeu = la place
// plus les boîtes des zones ouvertes. Aucun import de valeur depuis world.ts (qui importe celui-ci) : pas de cycle.
// Déterministe, sans rendu ; ouvrir et fermer sont des appels du client, la simulation ne télécharge rien.
import type { BoxShape, SolidShape } from './world';
import { LIEUX } from './lieux';
import * as det from './maths';

/** La place : limites jouables de toujours (world.ts : `WORLD` est ce même objet). */
export const PLACE = { halfW: 106.5, halfH: 172 };

export type BoiteCat = [number, number, number, number] | [number, number, number, number, number];
/** Entrée de catalogue : ce que la page et le serveur savent d'une zone avant tout chargement. */
export interface ZoneCat {
  nom: string; version: number;
  /** Octets au plus du paquet (base64) : au-delà il est refusé avant décodage. */
  octetsMax: number;
  /** T381 : zone derrière laquelle celle-ci s'ouvre (nom) ; absent : la place. Sa porte est sur le bord de l'aire de cette zone. */
  parent?: string;
  /** Fermeture de la sortie : lisses levantes (`porte` : rang dans `GATES`, world.ts), grille dont le portail s'ouvre (T192, `porte` = -1),
   *  ou, entre deux zones (T381, `porte` = -2), une barrière dessinée par les deux paquets, qui s'enfonce dans le sol. */
  fermeture: 'lisses' | 'grille' | 'barriere'; porte: number;
  /** À pied seulement (T192) : l'aire n'existe pas pour les voitures, arrêtées au bord de la place. */
  pietons?: boolean;
  /** `ZONES_PROTO` au moins qu'un serveur en ligne doit annoncer pour que cette zone ouvre. */
  proto: number;
  /** Point de la porte et direction de sortie. */
  x: number; y: number; nx: number; ny: number;
  /** Aire de jeu : boîtes [x, y, demi-largeur, demi-hauteur], les mêmes que celles du paquet (zones.test.ts). T381 : cinquième nombre
   *  facultatif, l'angle (degrés, sens inverse des aiguilles d'une montre) dont la boîte tourne autour de son centre. */
  aire: BoiteCat[];
  /** T281 : murs de la page de base que l'aire dépasse (flancs des palais à la porte) : solides tant que la zone est ouverte. */
  murs?: { x: number; y: number; hw: number; hh: number }[];
  /** T381, zone d'une chaîne : profondeur (m) derrière la porte d'où les murs de la zone parente cachent toute la place : au-delà, rien
   *  de fixe de la place n'est dessiné (restent le ciel, l'horizon peint, les gens et les voitures). Vaut aussi pour les zones suivantes. */
  sansPlace?: number;
  /** T381 : maillages de ce paquet montrés seulement quand la zone parente ne l'est pas (sa vue lointaine, qui ferme la rue). */
  repli?: string[];
  /** Pièces du lointain de la place cachées tant que la zone est montrée (noms de maillages). T381 : ou du paquet de la zone parente
   *  (`zone-<parent>-<maille>`). */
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
  /** T471 : ce que la carte du joueur (jeu/carte.ts) écrit et dessine ici, en plus de l'aire. */
  carte: CarteLieu;
}
/** `noms` : en toutes lettres, avec leur point (x, y du jeu), le principal d'abord. `jardin` : peint en vert. `reperes` : un signe de `SIGNES`
 *  (jeu/carte-plan.ts), un nom, un point. `dessin` : `eau` (x, y, rayon) ; `bati`, `allee`, `pelouse` (boîtes comme dans `aire`). */
export interface CarteLieu { noms: [string, number, number][]; jardin?: boolean; reperes?: [string, string, number, number][]; dessin?: [string, ...number[]][] }
/** Le catalogue vient des fiches des lieux (tools/lieux/<nom>/fiche.json → shared/lieux/<nom>.ts, généré : docs/lieux/fiche.md). */
export const ZONES: ZoneCat[] = LIEUX;
export { ROYALE_MURS } from './lieux/royale';
export const nomPaquet = (z: ZoneCat) => `${z.nom}-v${z.version}.txt`;

/** Ce qu'une zone ouverte inscrit dans la simulation (décodé de son paquet par le client). */
/** `dessus` (T286) : solides « en hauteur seulement », que la règle de la caméra voit (SOLIDS) et sous lesquels on passe (absents
 *  de STATICS et de `solides`). */
export interface ZoneSim { pietons?: boolean; nom: string; aire: BoxShape[]; solides: SolidShape[]; dessus?: SolidShape[]; trottoirs: [number, number][][] }
export const boiteAire = ([x, y, hw, hh, a]: readonly number[]): BoxShape => (a ? { kind: 'box', x, y, hw, hh, tag: 'zone-aire', ca: det.cos(a * Math.PI / 180), sa: det.sin(a * Math.PI / 180) }
  : { kind: 'box', x, y, hw, hh, tag: 'zone-aire' });

const ouvertes: ZoneSim[] = [];
/** Boîtes des zones ouvertes sur ce téléphone (vide au démarrage : la place seule, calculs d'avant T190). */
export const AIRES: BoxShape[] = [];
/** T192 : les mêmes sans les zones à pied, seules que connaissent les voitures. */
export const AIRES_V: BoxShape[] = [];
const TROTTOIRS: [number, number][][] = [];
let rev = 0;
/** Change à chaque ouverture et fermeture (la grille des marcheurs s'y fie : deux zones d'une chaîne peuvent se relayer). */
export const revAires = (): number => rev;
export const zonesOuvertes = (): readonly ZoneSim[] => ouvertes;
export const zoneOuverte = (nom: string): boolean => { for (let i = 0; i < ouvertes.length; i++) if (ouvertes[i].nom === nom) return true; return false; };
function refaire(): void {
  rev++; AIRES.length = 0; AIRES_V.length = 0; TROTTOIRS.length = 0;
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
/** Les boîtes de chaque zone du catalogue, tournées s'il le faut. */
const BOITES: BoxShape[][] = ZONES.map(z => z.aire.map(boiteAire));
/** T381, l'arbre des zones : rang dans `ZONES` de la zone parente (-1 : la place), et niveau (1 : derrière une sortie de la place). */
export const PARENT: number[] = ZONES.map(z => (z.parent === undefined ? -1 : ZONES.findIndex(p => p.nom === z.parent)));
export const NIVEAU: number[] = ZONES.map((_, k) => { let n = 1; for (let p = PARENT[k]; p >= 0 && n < ZONES.length; p = PARENT[p]) n++; return n; });
/** Rang de la zone où est (x, y), -1 sur la place ; `avant` : la réponse précédente, gardée hors de toute aire et sur le dernier mètre
 *  en deçà d'une porte (deux aires s'y recouvrent). */
export function rangEn(x: number, y: number, avant: number): number {
  if (dansPlace(x, y, 0)) return -1;
  let r = -2;
  for (let k = 0; k < ZONES.length; k++) {
    if ((r >= 0 && NIVEAU[k] <= NIVEAU[r]) || !dansZone(x, y, 0, BOITES[k])) continue;
    const z = ZONES[k], p = PARENT[k];
    if (p >= 0 && (x - z.x) * z.nx + (y - z.y) * z.ny <= (avant === k ? -1 : 0) && dansZone(x, y, 0, BOITES[p])) continue;
    r = k;
  }
  return r === -2 ? avant : r;
}
/** La porte (rang de sa zone) par où l'on entre dans la zone k depuis la zone `ici` : la sienne, ou, si `ici` est plus loin dans la
 *  chaîne, celle de sa voisine sur le chemin. */
export function porteVers(k: number, ici: number): number { for (let c = ici; c >= 0; c = PARENT[c]) if (PARENT[c] === k) return c; return k; }
/** Zone du catalogue dont l'aire contient (x, y), ouverte ou non ; null sur la place ou nulle part. `voiture` (T494) : un lieu à
 *  voitures passe devant un lieu à pied qui le recouvre (le recouvrement de 3 m à leur porte), quel que soit leur rang. */
export function zoneEn(x: number, y: number, voiture = false): ZoneCat | null {
  if (dansPlace(x, y, 0)) return null;
  let pied: ZoneCat | null = null;
  for (let k = 0; k < ZONES.length; k++) if (dansZone(x, y, 0, BOITES[k])) { if (!voiture || !ZONES[k].pietons) return ZONES[k]; pied ??= ZONES[k]; }
  return pied;
}
/** Vrai si un lieu à voitures du catalogue arrive à moins de e mètres de (x, y) : un solide d'un lieu à pied y arrête les voitures. */
export const voituresPres = (x: number, y: number, e: number): boolean => ZONES.some((z, k) => !z.pietons && dansZone(x, y, -e, BOITES[k]));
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
/** Vrai si la porte de z, sur 8 m de part et d'autre de son milieu, peut être vue de (px, py). */
export const porteEnVue = (px: number, py: number, z: ZoneCat): boolean => enVue(px, py, z.x, z.y) || enVue(px, py, z.x - z.ny * 8, z.y + z.nx * 8) || enVue(px, py, z.x + z.ny * 8, z.y - z.nx * 8);
/** Position admise par le relais : telle quelle sur la place ou dans une zone du catalogue, sinon ramenée sur la place. */
export function admettre(x: number, y: number, out: { x: number; y: number }, voiture = false): void {
  const z = zoneEn(x, y, voiture);
  if (z && !(voiture && z.pietons)) { out.x = x; out.y = y; return; }
  out.x = Math.max(-PLACE.halfW, Math.min(PLACE.halfW, x)); out.y = Math.max(-PLACE.halfH, Math.min(PLACE.halfH, y));
}
