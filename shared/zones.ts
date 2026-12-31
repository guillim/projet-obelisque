// Zones au-delà de la place (T190, docs/domaines/zones.md). Un seul repère : celui de la place (origine = obélisque).
// Ce module ne porte que des nombres et un registre : le catalogue (dans la page ET dans le serveur, qui doit admettre un
// joueur dans une zone sans jamais charger son paquet), les zones ouvertes sur ce téléphone, et l'aire de jeu = la place
// plus les boîtes des zones ouvertes. Aucun import de valeur depuis world.ts (qui importe celui-ci) : pas de cycle.
// Déterministe, sans rendu ; ouvrir et fermer sont des appels du client, la simulation ne télécharge rien.
import { METIERS } from './lieux/metiers';
import type { BoxShape, SolidShape } from './world';
import type { ReliefGrille } from './relief';
import { LIEUX } from './lieux';
import * as det from './maths';

/** La place : limites jouables de toujours (world.ts : `WORLD` est ce même objet). */
export const PLACE = { halfW: 106.5, halfH: 172 };
/** T611 : aucune coordonnée reçue du réseau ne dépasse ceci (m, sur x comme sur y) : le serveur borne les positions, les pages relisent
 *  les gestes. Un lieu doit tenir en deçà (l'Étoile finit à x = -2 300, la rue de Maubeuge à y = 2 956, T650). Plus loin : monter la borne, `ZONES_PROTO`, redéployer. */
export const BORNE_M = 3500;

/** Un passage sur le plan : son milieu et sa direction (normée). */
export interface Passage { x: number; y: number; nx: number; ny: number; rasante?: number }
export type BoiteCat = [number, number, number, number] | [number, number, number, number, number];
/** Entrée de catalogue : ce que la page et le serveur savent d'une zone avant tout chargement. */
/** T600 : un passage d'une annexe : le lieu `voisin` (et le `nom` de la porte, quand la paire en a plusieurs). `portee` : distance (m) à la
 *  porte sous laquelle sa vue lointaine est dessinée, au-delà c'est le bout fermé du lieu. */
export interface AnnexeCat { voisin: string; porte?: string; version: number; portee?: number; octetsMax?: number }
/** Plafonds par lieu, toutes annexes comprises (docs/lieux/rues-liaison.md) ; portée d'office, au-delà de laquelle rien ne change en vue
 *  (`VUE_M`), et sa marge. */
export const ANNEXE = { OCTETS: 400_000, TEXTURES: 4 * 1024 * 1024, PORTEE: 150, MARGE: 3 };
export const cleAnnexe = (a: Pick<AnnexeCat, 'voisin' | 'porte'>): string => (a.porte ? `${a.voisin}-${a.porte}` : a.voisin);
/** Le paquet d'une annexe du lieu `zone`, vu comme un paquet : nom, version, plafond. */
export const paquetAnnexe = (zone: string, a: AnnexeCat) => ({ nom: `${zone}-${cleAnnexe(a)}`, version: a.version, octetsMax: a.octetsMax ?? ANNEXE.OCTETS });
/** T736 (docs/lieux/devantures-hd.md) : une devanture en haute définition : milieu de son pied, normale vers la rue, demi-longueur (m). */
export interface PresCat { cle: string; version: number; x: number; y: number; nx: number; ny: number; demi: number; octetsMax?: number; /** T741 : son dedans est celui de ce métier. */ metier?: string }
/** Chargée sous CHARGE m et VITESSE m/s, montrée sous MONTRE, retirée au-delà de CACHE, rendue au-delà de LIBERE ; MONTREES à la fois ;
 *  VITESSE ne vaut pas à pied (T744) ; ATTENTE : secondes de jeu laissées au téléchargement. Puis les plafonds d'une devanture, dedans
 *  du métier compris (T741 : un appel de plus avec un métier). MEMOIRE : tout ce que les devantures et les métiers gardés tiennent,
 *  textures et géométrie, avec la place d'une qui arrive (ARRIVEE : ses images décodées en plus) ;
 *  RESERVE : métiers gardés sans que personne ne s'en serve. T744 : retirées après PEINE s de peine (finesse au minimum ; 20 : bien au-delà
 *  des 11 s que le garde-fou de `finesse.ts` met à retirer photos, ombre et foule, puis à remonter, T749) ; permises de nouveau TREVE s plus tard au plus tôt (deux
 *  fois plus à chaque retrait), après CALME s de suite sans peine. */
export const PRES = { CHARGE: 30, VITESSE: 4.2, MONTRE: 12, CACHE: 15, LIBERE: 45, MONTREES: 3, ATTENTE: 20, TRIANGLES: 6000, APPELS: 2, TEXTURES: 4 * 1024 * 1024, OCTETS: 400_000, MEMOIRE: 24 * 1024 * 1024, ARRIVEE: 8 * 1024 * 1024, RESERVE: 3, PEINE: 20, CALME: 10, TREVE: 60 };
/** La clé, dans `coupes` du paquet du lieu, des triangles de la devanture simple qu'elle remplace. */
export const coupePres = (cle: string): string => `pres/${cle}`;
export const paquetPres = (zone: string, p: PresCat) => ({ nom: `${zone}-pres-${p.cle}`, version: p.version, octetsMax: Math.min(p.octetsMax ?? PRES.OCTETS, PRES.OCTETS) });
/** T741 : le paquet d'un métier, le même pour tous les lieux. */
export const paquetMetier = (nom: string) => ({ nom: `metier-${nom}`, version: METIERS[nom], octetsMax: PRES.OCTETS });
export interface ZoneCat {
  nom: string; version: number;
  /** T563 : vélos garés du paquet, [x, y, cap] (généré) : des engins que le jeu pose tant que la zone est ouverte. */
  velos?: [number, number, number][];
  /** T563 : de même pour les scooters (`vie.scooters`). */
  scooters?: [number, number, number][];
  /** Octets au plus du paquet (base64) : au-delà il est refusé avant décodage. */
  octetsMax: number;
  /** T381 : zone derrière laquelle celle-ci s'ouvre (nom) ; absent : la place. Sa porte est sur le bord de l'aire de cette zone. */
  parent?: string;
  /** T1241 : lieu sans rue : ni parent, ni porte, ni lien. On n'y vient que par un saut depuis la carte, ou à la reprise si l'on y était ; il ne
   *  charge jamais à l'approche, et rien de la place n'est dessiné d'ici (que ses pièces d'`horizon`). `x, y, nx, ny` : un point de son aire et une
   *  direction, sans barrière. Le jour où une rue y mène, la marque s'enlève et il prend un `parent`. */
  sansRue?: true;
  /** T500 : portes de plus, vers d'autres zones (`avec` : leur nom) que la parente : les zones forment alors un graphe. Même convention que
   *  `x, y, nx, ny` : la direction va de `avec` vers celle-ci. Déclarée d'un seul côté, toujours fermée par une barrière. Une zone peut tenir à
   *  la place (`porte` ≥ -1) et porter des liens. T582 : une paire de zones (parente comprise) peut avoir plusieurs portes ; la première est sans
   *  `nom`, chacune des autres en a un, qui nomme ses deux barrières (`porte-<autre>-<nom>`). */
  liens?: ({ avec: string; nom?: string } & Passage)[];
  /** T600 : les paquets annexes du lieu, un par passage qu'il dessine (généré d'après `paquet.annexes`), téléchargés et bâtis avec lui. */
  annexes?: AnnexeCat[];
  /** T736 : ses devantures en haute définition (généré d'après `paquet.pres`), chacune chargée et rendue à part. */
  pres?: PresCat[];
  /** T582, carrefour : noms des voisines de cette zone dont les portes, au même endroit, chargent ensemble (`CARREFOUR_MAX` au plus). Un nom
   *  absent du catalogue est ignoré (lieu pas encore construit). */
  carrefour?: string[];
  /** Fermeture de la sortie : lisses levantes (`porte` : rang dans `GATES`, world.ts), grille dont le portail s'ouvre (T192, `porte` = -1),
   *  ou, entre deux zones (T381, `porte` = -2), une barrière dessinée par les deux paquets, qui s'enfonce dans le sol ; `aucune` (`porte` = -2) :
   *  lieu sans rue (T1241). */
  fermeture: 'lisses' | 'grille' | 'barriere' | 'aucune'; porte: number;
  /** À pied seulement (T192) : l'aire n'existe pas pour les voitures, arrêtées au bord de la place. */
  pietons?: boolean;
  /** La porte donne sur le côté d'une rue (`garnier`) : une voiture lancée qui passe devant ne charge pas le lieu (zones/cycle.ts), qui prendrait la place du suivant. */
  aCote?: boolean;
  /** `ZONES_PROTO` au moins qu'un serveur en ligne doit annoncer pour que cette zone ouvre. */
  proto: number;
  /** Point de la porte et direction de sortie. */
  x: number; y: number; nx: number; ny: number;
  /** Aire de jeu : boîtes [x, y, demi-largeur, demi-hauteur], les mêmes que celles du paquet (zones.test.ts). T381 : cinquième nombre
   *  facultatif, l'angle (degrés, sens inverse des aiguilles d'une montre) dont la boîte tourne autour de son centre. */
  aire: BoiteCat[];
  /** T281 : murs de la page de base que l'aire dépasse (flancs des palais à la porte) : solides tant que la zone est ouverte. */
  murs?: { x: number; y: number; hw: number; hh: number }[];
  /** T996 : solides qu'un lieu voisin dresse dans l'aire, que le paquet de celui-ci n'a pas : ses passants les contournent
   *  (`t996-voisins.test.mjs`). `plein` : ce lieu le dessine aussi quand le voisin manque, il y est alors solide pour tous. */
  solidesVoisins?: { x: number; y: number; hw: number; hh: number; z: number; ca?: number; sa?: number; plein?: boolean }[];
  /** T381, zone d'une chaîne : profondeur (m) derrière la porte d'où les murs de la zone parente cachent toute la place : au-delà, rien
   *  de fixe de la place n'est dessiné (restent le ciel, l'horizon peint, les gens et les voitures). Vaut aussi pour les zones suivantes.
   *  T500 : à LOIN_M ou plus, aucun mur ne cache la place : elle et la zone parente, vues d'ici, sont peintes dans `repli`, et la place sort
   *  du dessin dans l'image même où la zone parente en sort. Plus grand que la profondeur de l'aire : la place se voit de partout (`sansMurs`). */
  sansPlace?: number;
  /** T702 : la vue lointaine que ma parente donne de moi porte déjà mes voitures garées (`vue.silhouettes`) : les vraies sont entières dès l'image
   *  de l'échange ; leur fondu d'entrée laisserait la rue vide deux secondes. */
  gareesVues?: number;
  /** T668b : la porte est percée dans une façade (la salle des pas perdus) : à plus de RASANTE_M et sous cet angle avec le mur (son sinus), l'épaisseur
   *  du mur la cache. Sans cela, `lazare` restait en vue de toute la cour du Havre, ne cédait jamais, et la rue d'Amsterdam n'ouvrait pas. */
  rasante?: number;
  /** T499 : dans une chaîne sans murs, les pièces du lointain de la place (noms de maillages) qui restent dans l'image une fois la place et la
   *  zone parente retirées : la ville au loin, et le jardin de loin qu'elle remplaçait. Déjà en mémoire, elles ne coûtent rien au paquet. Vaut
   *  pour les zones suivantes, jusqu'à la première qui dit son propre `sansPlace`. */
  horizon?: string[];
  /** T381 : maillages de ce paquet montrés seulement quand la zone parente ne l'est pas (sa vue lointaine, qui ferme la rue). */
  repli?: string[];
  /** T651 : ma parente garde des fronts le long de ma rue (je n'en ai que le repli, en couleurs de sommet) : au retour elle est redemandée à
   *  cette distance de la porte (m), au lieu de PRES, pour être ouverte avant qu'on arrive à ses fronts. Sous PORTEE. */
  retourA?: number;
  /** T652 : quand on remonte la rue de ma parente vers la sienne, je cède ma place dès cette distance de ma porte (m), au lieu de VUE_M : entre
   *  mes deux voisines la rue est trop courte (311 m pour `fayette`) pour garder l'une à 150 m et rouvrir l'autre avant ses fronts. */
  cedeA?: number;
  /** T924 : une voisine hors de vue, que son `retourA` ou sa règle d'approche garde ouverte, me rend la seconde place dès que je suis demandée à moins
   *  de cette distance de ma porte (m), au lieu de 40 : une voiture arrive sur la barrière de `capucines` pendant qu'`opera` tient encore la place. */
  prendA?: number;
  /** T706 : demi-largeur (m) autour de l'axe de la porte (une rue droite) hors de laquelle, d'un lieu voisin, les immeubles cachent tout ce que
   *  `repli` montre à l'autre bout : il n'est alors pas dessiné. */
  axe?: number;
  /** T709 : boîtes [x0, y0, x1, y1] de la caméra d'où des immeubles cachent tout ce lieu : ni lui, ni la vue lointaine qui le remplace, n'est dessiné. */
  masque?: readonly (readonly [number, number, number, number])[];
  /** T1055 : ce lieu est bordé d'une longue façade opaque percée d'un seul passage ; de devant, on ne voit des `lieux` d'en face que ce que montre
   *  le passage (client/src/zones/porche.ts). Repère de ma porte : `yeux` [s0, s1, t0, t1, z0, z1], la région de la caméra ; `murs`, du plus proche
   *  au plus lointain, chacun avec les deux bouts de son passage (`face`, `fond`), sa demi-largeur, sa hauteur, le sommet opaque du mur, et ses
   *  `bouts` en travers pour le premier. */
  porche?: { lieux: string[]; yeux: readonly [number, number, number, number, number, number]; murs: readonly { face: number; fond: number; demi: number; haut: number; sommet: number; bouts?: readonly [number, number] }[] };
  /** Pièces du lointain de la place cachées tant que la zone est montrée (noms de maillages). T381 : ou du paquet de la zone parente
   *  (`zone-<parent>-<maille>`). */
  remplace: string[];
  /** T1101 : murs du paquet rendus à un voisin montré : triangles de `maille` entièrement dans `boite` [x0, y0, x1, y1] (zones/rendus.ts). */
  rendus?: { maille: string; voisin: string; boite: [number, number, number, number] }[];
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
/** Paquets gardés par le téléphone : une entrée de cache par fichier. */
export const CACHE_ZONES = 'obelisque-zones-';
export const nomPaquet = (z: Pick<ZoneCat, 'nom' | 'version'>) => `${z.nom}-v${z.version}.txt`;

/** Ce qu'une zone ouverte inscrit dans la simulation (décodé de son paquet par le client). */
/** `dessus` (T286) : solides « en hauteur seulement », que la règle de la caméra voit (SOLIDS) et sous lesquels on passe (absents
 *  de STATICS et de `solides`). `relief` (T1240) : grille des hauteurs du sol du lieu (relief.ts) ; absente, il est plat. */
export interface ZoneSim { relief?: ReliefGrille; pietons?: boolean; nom: string; aire: BoxShape[]; solides: SolidShape[]; dessus?: SolidShape[]; trottoirs: [number, number][][] }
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
  // T499 : seule la part de la vitesse qui sort est ôtée : le long d'un bord de biais (passage de l'Horloge, 6,8°), l'annuler axe par axe arrêtait le joueur
  const ex = P.x - s.x, ey = P.y - s.y, e = ex * ex + ey * ey, sort = e > 0 ? Math.min(0, s.vx * ex + s.vy * ey) / e : 0;
  s.vx -= sort * ex; s.vy -= sort * ey; s.x = P.x; s.y = P.y;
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
/** T1201 : le rectangle aux axes `[x0, x1, y0, y1]` qui contient une boîte, tournée ou non, à 1 cm près de rab. */
export function empriseBoite(b: BoxShape): [number, number, number, number] {
  const c = b.ca ?? 1, s = b.sa ?? 0, n = c * c + s * s, w = (Math.abs(c) * b.hw + Math.abs(s) * b.hh) / n + 0.01, h = (Math.abs(s) * b.hw + Math.abs(c) * b.hh) / n + 0.01;
  return [b.x - w, b.x + w, b.y - h, b.y + h];
}
/** T1201 : quadrillage du catalogue (cases de `CASE` mètres), pour ne lire que les zones voisines d'un point, comme `collide` (T1024). Une
 *  case donne, rang croissant, les zones dont une emprise la touche. Il ne dépend que du catalogue, fixé au chargement : zone ouverte, fermée ou
 *  en chargement ne le périment pas. Chaque case se remplit à sa première lecture, et jamais hors du catalogue (le relais lit des positions reçues). */
const CASE = 16;
const EMPRISES = BOITES.map(l => l.map(empriseBoite));
const TOUTE = EMPRISES.flat().reduce((t, e) => [Math.min(t[0], e[0]), Math.max(t[1], e[1]), Math.min(t[2], e[2]), Math.max(t[3], e[3])], [Infinity, -Infinity, Infinity, -Infinity]);
const CASES = new Map<number, number[]>(), AUCUNE: number[] = [];
function voisines(x: number, y: number): number[] {
  if (!(x >= TOUTE[0] && x <= TOUTE[1] && y >= TOUTE[2] && y <= TOUTE[3])) return AUCUNE;
  const i = Math.floor(x / CASE), j = Math.floor(y / CASE), cle = i * 65536 + j;
  let l = CASES.get(cle);
  if (l === undefined) {
    l = [];
    for (let k = 0; k < EMPRISES.length; k++) if (EMPRISES[k].some(e => e[0] < (i + 1) * CASE && e[1] >= i * CASE && e[2] < (j + 1) * CASE && e[3] >= j * CASE)) l.push(k);
    CASES.set(cle, l);
  }
  return l;
}
/** T381, l'arbre des zones : rang dans `ZONES` de la zone parente (-1 : la place, ou aucune : `sansRue`), et niveau (1 : derrière une sortie de la
 *  place ; un lieu sans rue suit les règles de la chaîne : 2 au moins). */
export const PARENT: number[] = ZONES.map(z => (z.parent === undefined ? -1 : ZONES.findIndex(p => p.nom === z.parent)));
export const NIVEAU: number[] = ZONES.map((z, k) => { let n = z.sansRue ? 2 : 1; for (let p = PARENT[k]; p >= 0 && n < ZONES.length; p = PARENT[p]) n++; return n; });
/** T1241 : le côté « d'où l'on vient » d'un lieu sans rue : ni la place (-1), ni une zone. */
const SANS_RUE = -2;
/** T500, la table unique des portes : celle qui mène à chaque zone depuis sa parente (même rang que la zone dans `ZONES`), puis les liens. On va
 *  de `a` (-1 : la place) vers `b` dans le sens de (nx, ny). T1241 : un lieu sans rue garde sa ligne (les rangs suivent `ZONES`), mais elle ne
 *  mène nulle part (`a` = SANS_RUE) : `porteEntre` ne la trouve jamais. Un lien vers une zone absente du catalogue n'existe pas. */
export interface Porte extends Passage { a: number; b: number; nom?: string }
export const PORTES: Porte[] = ZONES.map((z, k) => ({ a: z.sansRue ? SANS_RUE : PARENT[k], b: k, x: z.x, y: z.y, nx: z.nx, ny: z.ny, rasante: z.rasante }));
ZONES.forEach((z, b) => { for (const l of z.liens ?? []) { const a = ZONES.findIndex(q => q.nom === l.avec); if (a >= 0) PORTES.push({ a, b, x: l.x, y: l.y, nx: l.nx, ny: l.ny, nom: l.nom }); } });
/** T582 : par porte, toutes celles de la même paire de zones (elle comprise). */
export const PAIRE: number[][] = PORTES.map(p => PORTES.flatMap((q, j) => ((q.a === p.a && q.b === p.b) || (q.a === p.b && q.b === p.a) ? [j] : [])));
/** T582 : de la paire de la porte `i`, la plus proche de (x, y). */
export function porteProche(i: number, x: number, y: number): number {
  const l = PAIRE[i]; if (l.length < 2) return i;
  let r = i, d = Infinity; for (let k = 0; k < l.length; k++) { const p = PORTES[l[k]], e = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (e < d) { d = e; r = l[k]; } }
  return r;
}
/** Vrai si un lien touche la zone. */
export const LIEE: boolean[] = ZONES.map((_, k) => PORTES.some((p, i) => i >= ZONES.length && (p.a === k || p.b === k)));
/** Rang dans `PORTES` de la porte commune à deux zones (-1 : la place), ou -1. */
export const porteEntre = (i: number, j: number): number => PORTES.findIndex(p => (p.a === i && p.b === j) || (p.a === j && p.b === i));
/** T582 : au plus CARREFOUR_MAX voisines par carrefour, et CHARGES_MAX zones chargées autour de lui (la zone du carrefour comprise) : T608,
 *  à quatre voisines l'une reste close, et une vide cède sa place à celle dont on s'approche (`REGLES.CEDE`, zones/cycle.ts). */
export const CARREFOUR_MAX = 4, CHARGES_MAX = 4;
/** Par zone, les rangs de ses voisines en carrefour (vide : pas de carrefour). */
export const CARREFOURS: number[][] = ZONES.map((z, h) => (z.carrefour ?? []).map(n => ZONES.findIndex(q => q.nom === n)).filter(m => m >= 0 && porteEntre(h, m) >= 0));
/** Pour chaque départ (la place d'abord), la porte par où le plus court chemin entre dans chaque zone (parcours en largeur, le rang départage). */
const VERS: number[][] = [-1, ...ZONES.keys()].map(ici => {
  const v = ZONES.map((_, k) => k), vus = new Set([ici]), file = [ici];
  for (const n of file) PORTES.forEach((p, i) => { if (p.a === SANS_RUE) return; const m = p.a === n ? p.b : p.b === n ? p.a : n; if (!vus.has(m)) { vus.add(m); file.push(m); if (m >= 0) v[m] = i; } });
  return v;
});
/** La porte (rang dans `PORTES`) par où l'on entre dans la zone k depuis la zone `ici` par le plus court chemin ; la sienne si l'on y est. */
export const porteVers = (k: number, ici: number): number => VERS[ici + 1][k];
/** La zone k, qui contient (x, y), le partage-t-elle avec une voisine dont la porte dit que l'on est de l'autre côté ? */
function delaPorte(k: number, x: number, y: number, avant: number): boolean {
  for (let i = 0; i < PORTES.length; i++) {
    const p = PORTES[i], autre = p.a === k ? p.b : p.b === k ? p.a : -1; if (autre < 0 || porteProche(i, x, y) !== i) continue;
    if (((x - p.x) * p.nx + (y - p.y) * p.ny > (avant === p.b ? -1 : 0)) !== (k === p.b) && dansZone(x, y, 0, BOITES[autre])) return true;
  }
  return false;
}
/** Rang de la zone où est (x, y), -1 sur la place ; `avant` : la réponse précédente, gardée hors de toute aire et sur le dernier mètre
 *  en deçà d'une porte (deux aires s'y recouvrent : le plan de leur porte commune décide). */
export function rangEn(x: number, y: number, avant: number): number {
  if (dansPlace(x, y, 0)) return -1;
  let r = -2;
  const l = voisines(x, y);
  for (let n = 0; n < l.length; n++) { const k = l[n]; if ((r < 0 || NIVEAU[k] > NIVEAU[r]) && dansZone(x, y, 0, BOITES[k]) && !delaPorte(k, x, y, avant)) r = k; }
  return r === -2 ? avant : r;
}
/** Zone du catalogue dont l'aire contient (x, y), ouverte ou non ; null sur la place ou nulle part. `voiture` (T494) : un lieu à
 *  voitures passe devant un lieu à pied qui le recouvre (le recouvrement de 3 m à leur porte), quel que soit leur rang. */
export function zoneEn(x: number, y: number, voiture = false): ZoneCat | null {
  if (dansPlace(x, y, 0)) return null;
  let pied: ZoneCat | null = null;
  const l = voisines(x, y);
  for (let n = 0; n < l.length; n++) { const k = l[n]; if (dansZone(x, y, 0, BOITES[k])) { if (!voiture || !ZONES[k].pietons) return ZONES[k]; pied ??= ZONES[k]; } }
  return pied;
}
/** Vrai si un lieu à voitures du catalogue arrive à moins de e mètres de (x, y) : un solide d'un lieu à pied y arrête les voitures. */
export const voituresPres = (x: number, y: number, e: number): boolean => ZONES.some((z, k) => !z.pietons && dansZone(x, y, -e, BOITES[k]));
/** Portée de vue (m) retenue pour « personne ne le voit » (T195). À 150 m une voiture de 4,5 m tient dans 1,7° : c'est aussi la
 *  distance au-delà de laquelle docs/domaines/zones.md propose d'estomper piétons et petit mobilier (B441). */
export const VUE_M = 150;
/** Une voisine dessinée ne l'est plus à plus de LOIN_M de la porte commune (elle revient à VUE_M). */
export const LOIN_M = VUE_M + 30;
/** T500 : première zone d'une chaîne sans murs : `sansPlace` d'au moins LOIN_M, atteint dans son aire. T556 : au-delà de son aire (`madeleine`),
 *  il dit que la place se voit de partout : elle reste dessinée jusqu'à la porte suivante. */
export const sansMurs = (z: ZoneCat): boolean => z.parent !== undefined && (z.sansPlace ?? 0) >= LOIN_M && z.sansPlace! < Math.max(...z.aire.map(b => {
  const a = (b[4] ?? 0) * Math.PI / 180, c = det.cos(a), s = det.sin(a);
  return (b[0] - z.x) * z.nx + (b[1] - z.y) * z.ny + b[2] * Math.abs(c * z.nx + s * z.ny) + b[3] * Math.abs(c * z.ny - s * z.nx);
}));
/** Vrai si un joueur en (px, py) peut voir le point (x, y) : à moins de VUE_M, et la ligne droite entre eux ne sort pas de la place
 *  ni des aires du catalogue (les bords d'une aire SONT les murs des immeubles : ce qui est derrière un coin de rue n'est pas vu).
 *  Lu par le serveur (rappel d'une voiture) et par la page hors ligne : sur le catalogue, zone ouverte ou non. */
export function enVue(px: number, py: number, x: number, y: number): boolean {
  const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy; if (d2 >= VUE_M * VUE_M) return false;
  const n = Math.ceil(Math.sqrt(d2) / 2);
  for (let i = 1; i < n; i++) { const qx = px + dx * i / n, qy = py + dy * i / n; if (!dansPlace(qx, qy, 0) && !zoneEn(qx, qy)) return false; }
  return true;
}
/** T668b : la porte de z, percée dans une façade, est vue de trop biais et de trop loin pour montrer ce qu'il y a derrière (`rasante`). */
const RASANTE_M = 75;
export const deBiais = (px: number, py: number, z: Passage): boolean => { const dx = px - z.x, dy = py - z.y, d = Math.sqrt(dx * dx + dy * dy); return d > RASANTE_M && Math.abs(dx * z.nx + dy * z.ny) < d * (z.rasante ?? 0); };
/** Vrai si la porte de z, sur 8 m de part et d'autre de son milieu, peut être vue de (px, py). */
export const porteEnVue = (px: number, py: number, z: Passage): boolean => !deBiais(px, py, z) && (enVue(px, py, z.x, z.y) || enVue(px, py, z.x - z.ny * 8, z.y + z.nx * 8) || enVue(px, py, z.x + z.ny * 8, z.y - z.nx * 8));
/** Position admise par le relais : telle quelle sur la place ou dans une zone du catalogue, sinon ramenée sur la place. */
export function admettre(x: number, y: number, out: { x: number; y: number }, voiture = false): void {
  const z = zoneEn(x, y, voiture);
  if (z && !(voiture && z.pietons)) { out.x = x; out.y = y; return; }
  out.x = Math.max(-PLACE.halfW, Math.min(PLACE.halfW, x)); out.y = Math.max(-PLACE.halfH, Math.min(PLACE.halfH, y));
}
