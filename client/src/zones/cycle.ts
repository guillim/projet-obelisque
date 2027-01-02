// Cycle de vie d'une zone (T190, docs/domaines/zones.md) : machine à états pure, sans rendu ni réseau, testée dans vitest.
// Le jeu lui donne à chaque pas où est mon joueur et ce qui est arrivé (paquet reçu, chantier fini, lisses baissées) ; elle
// répond par un ordre, que client/src/zones/zones.ts exécute.
import { PLACE, type Passage, type ZoneCat } from '@shared/zones';
import { hypot } from '@shared/maths';

export type Etat = 'repos' | 'charge' | 'chantier' | 'ouverte' | 'dedans' | 'echec';
export type Ordre = 'rien' | 'charger' | 'abandonner' | 'ouvrir' | 'veille' | 'reveil' | 'liberer';
export interface Cycle { etat: Etat; depuis: number; echecs: number; loin: number }
export const cycleNeuf = (): Cycle => ({ etat: 'repos', depuis: 0, echecs: 0, loin: -1 });

export interface Entree {
  /** Horloge du jeu (s). */ t: number;
  /** Mon joueur (ou la voiture que je conduis) et sa vitesse. */ x: number; y: number; vx: number; vy: number;
  /** Rien n'interdit de charger : jour, pas de banc, finesse au-dessus du minimum, paquets photo et personnes arrivés ou écartés. */ peutCharger: boolean;
  /** La zone doit se fermer dès que possible : passage vers la nuit ou le monde de Noël, banc de mesure. */ doitFermer: boolean;
  /** Paquet : en cours, reçu et décodé, en échec, ou coupé par un passage de la page en arrière-plan (T441 : redemandé, sans compter d'échec). */ paquet: 'attente' | 'recu' | 'echec' | 'coupe';
  /** Tous les maillages sont sur la carte graphique. */ chantierFini: boolean;
  /** Quelque chose de mobile, autre que mon joueur, est dans la zone au-delà du bord de la place (voiture partagée, promeneur,
   *  autre joueur) : la zone ne se ferme pas d'elle-même sous lui (T195 : rien ne saute au bord de la place). */ occupee: boolean;
  /** T192 : une autre zone est voulue (sa règle d'approche joue) : celle-ci, vide et hors d'approche, se ferme sans attendre. T441 : son chargement aussi s'arrête. */ ceder?: boolean;
  // T381, chaîne de zones ; absents, les règles d'une zone qui ne tient qu'à la place :
  /** La porte par où mon joueur entrerait dans la zone d'où il est (la sienne, ou celle de sa voisine s'il est au-delà, ou un lien). */ lien?: Passage;
  /** Mon joueur est dans cette zone, ou n'y est pas (la profondeur derrière la porte ne le dit plus : il peut être dans la suivante). */ ici?: boolean;
  /** Zone qui ne touche pas celle où est mon joueur : elle ne s'approche pas d'ici. */ hors?: boolean;
  /** B882 : avec `ceder`, une barrière fermée attend cette place à deux pas : la zone la rend même si sa règle d'approche joue encore. */ presse?: boolean;
  /** T481 : voulue d'emblée (le joueur va y être posé) : la règle d'approche joue où qu'il soit. */ vise?: boolean;
  /** T499 : rien ne cache la porte (chaîne sans murs) : la voisine prend la place de son image de loin (LARGE m), pas à PRES m, en pleine vue. */ large?: boolean;
  /** Le chemin du retour : la zone s'ouvre quel que soit le nombre d'échecs, sans attendre REPRISE. */ retour?: boolean;
  /** T737b : gardée, mais montée avec un autre déblai que celui qu'il lui faut : elle se referme et se recharge, même avec mon joueur dedans (il est dans la cabine, écran noir). */ refaire?: boolean;
  /** T735 : gardée pour la course, qui l'attend pour partir : après un échec, nouvel essai au bout d'INSISTE s. */ insiste?: boolean;
  /** T651 : distance d'approche propre à ce passage (m), à la place de PRES et de LARGE : le `retourA` du lieu où est mon joueur, pour sa parente. */ pres?: number;
  /** T625 : mon joueur conduit une voiture (un lieu `pietons` d'une chaîne, derrière des murs, ne charge pas à son seul passage). */ roule?: boolean;
}
/** Règles (m, s). Chaque seuil d'entrée a son seuil de sortie : rien ne clignote autour d'une distance. */
/** Ce qui gèle les zones, écrit par le jeu sans que jeu/zones.ts ait à l'importer : le banc de mesure en cours (jeu/banc.ts),
 *  un passage en cours ou un autre monde que la place de jour (jeu/passage.ts, à chaque pas). */
export const GEL = { banc: false, ailleurs: false };
/** Ce que le jeu permet aux zones à cet instant. En ligne, seulement si le serveur joint les connaît (sinon il ramènerait sur la
 *  place, pour les autres, quiconque entre dans une rue) : sorties fermées, rien de chargé. Hors ligne, rien ne dépend du serveur. */
export interface Droits { peutCharger: boolean; doitFermer: boolean; raison: string }
/** `vers` : objet à remplir (le jeu en garde un : rien n'est alloué à chaque pas). */
export function droits(o: { enLigne: boolean; serveurZones: boolean; ailleurs: boolean; banc: boolean; attente: string }, vers: Droits = { peutCharger: false, doitFermer: false, raison: '' }): Droits {
  const sourd = o.enLigne && !o.serveurZones, doitFermer = sourd || o.ailleurs || o.banc;
  vers.peutCharger = !doitFermer && o.attente === ''; vers.doitFermer = doitFermer; vers.raison = sourd ? 'serveur sans zones' : o.attente;
  return vers;
}
/** Distance de la porte au bord de la place, le long de la sortie (1,7 m rue Royale ; 0 pour une zone autonome hors de la place). */
export const bordPlace = (z: ZoneCat): number => Math.max(0, (z.nx ? PLACE.halfW : PLACE.halfH) - Math.abs(z.x * z.nx + z.y * z.ny));
export const REGLES = {
  /** Charge à moins de PRES m de la porte… */ PRES: 60, /** T499 : …de LARGE dans une chaîne sans murs (10 m sous FERME_D : rien ne clignote). */ LARGE: 140,
  /** T582 : un carrefour charge toutes ses voisines à moins de CARREFOUR m d'une de ses portes, et les garde jusqu'à LOIN_M. */ CARREFOUR: 90,
  /** T608 : au carrefour plein, une voisine vide à plus de CEDE m de sa porte peut céder sa place à celle dont la règle d'approche joue ; la
   *  différence avec PRES est la marge sans laquelle deux voisines se chasseraient. */ CEDE: 80,
  /** …ou si le joueur l'atteindrait en moins de TEMPS s à la vitesse dont il s'en approche, à moins de PORTEE m. */ TEMPS: 6, PORTEE: 260,
  /** T550 : …ou, au-dessus de VITE m/s, si son chemin (`chemin`) y mène en moins de TEMPS_V s : le paquet, le chantier et la barrière en prennent 4 à 7. */ TEMPS_V: 9, VITE: 6,
  /** Ferme après FERME_S s passées à plus de FERME_D m de la porte sans que la règle d'approche ne joue et sans rien de mobile dans la zone.
   *  T288 : 150 m (230 avant : le bord ouest de la place est à 211,8 m de la grille, le jardin ne fermait presque jamais et coûtait 4 à
   *  19 appels et 28 000 à 54 000 triangles sur la place). C'est la distance de « en vue » (VUE_M) ; elle rouvre à PRES : 90 m d'écart. */ FERME_D: 150, FERME_S: 20,
  /** Ligne de veille : à VEILLE m au-delà de la porte on est « dedans » ; on en ressort à VEILLE - MARGE. */ VEILLE: 30, MARGE: 2.5,
  /** Signe à la porte d'une zone retenue : SIGNE_S s au plus, puis lisse immobile. */ SIGNE_S: 20,
  /** T1401 : retenue par la finesse minimale, une zone se charge quand même après PATIENCE s devant sa porte. */ PATIENCE: 3,
  /** Après un échec, nouvel essai au bout de REESSAI s ; à ECHECS échecs de suite, un seul essai toutes les REESSAI + REPRISE s (T441 :
   *  la porte ne se ferme jamais pour de bon). */ REESSAI: 30, ECHECS: 3, REPRISE: 120, /** T735 */ INSISTE: 4,
  /** T441 : un chargement échoue après ARRET s sans rien recevoir ni décoder, ou LONG s en tout, comptées en temps de jeu : la page en
   *  arrière-plan ne compte pas. */ ARRET: 20, LONG: 120,
  /** T600 : le paquet du lieu reçu, ses annexes ont encore ANNEXE s (de jeu) ; au-delà il s'ouvre sans elles. */ ANNEXE: 8,
};
/** Distance à la porte, et profondeur au-delà d'elle le long de la sortie (négative : côté place). */
export const distancePorte = (z: Passage, x: number, y: number) => hypot(x - z.x, y - z.y);
export const profondeur = (z: ZoneCat, x: number, y: number) => (x - z.x) * z.nx + (y - z.y) * z.ny;
/** T550 : ce qui reste à faire (m) pour passer la porte, au cap où l'on va : elle peut être la plus proche sans être sur la route (trois
 *  portes tiennent en 110 m devant les grands magasins). À pied, la distance ; de VITE à deux fois VITE, on passe au chemin : l'écart de
 *  côté compte triple au-delà de la demi-largeur d'une rue, et reculer quatre fois. */
export function chemin(z: Passage, x: number, y: number, vx: number, vy: number): number {
  const dx = z.x - x, dy = z.y - y, d = hypot(dx, dy), v = hypot(vx, vy), part = Math.min(1, (v - REGLES.VITE) / REGLES.VITE); if (part <= 0) return d;
  const long = (dx * vx + dy * vy) / v, cote = Math.abs(dx * vy - dy * vx) / v;
  return d + part * ((long < 0 ? -4 * long : long) + 3 * Math.max(0, cote - 10) - d);
}
/** La règle d'approche : près de la porte, ou en route vers elle. */
export function approche(zone: ZoneCat, e: Entree): boolean {
  if (e.vise) return true;
  if (e.hors) return false;
  const z = e.lien ?? zone;
  // T625 : dans une chaîne, une voiture lancée (au-dessus de VITE) qui longe la porte d'un lieu où l'on n'entre qu'à pied ne le charge pas : il
  // prenait la seconde place 6,5 s, en vue donc sans pouvoir la céder, et la porte où mène la route chargeait 5,5 s plus tard (mesuré à 8 m/s
  // devant la rue Scribe). Arrêtée ou au pas, à pied, ou lancée droit sur la porte (règle suivante), rien ne change.
  // T626 : seulement derrière des murs. Dans une chaîne sans murs (`large` : le Louvre), le voisin remplace son image en pleine vue : il se
  // charge à LARGE qu'on conduise ou non (sans cela la cour Carrée n'était demandée qu'à 45,5 m de sa porte à 8 m/s, au lieu de 139,8).
  const d = distancePorte(z, e.x, e.y), vite = hypot(e.vx, e.vy);
  if (d < (e.pres ?? (e.large ? REGLES.LARGE : REGLES.PRES)) && !(e.roule && e.lien && !e.large && (zone.pietons || zone.aCote) && vite > REGLES.VITE)) return true;
  if (d >= REGLES.PORTEE) return false;
  const v = ((z.x - e.x) * e.vx + (z.y - e.y) * e.vy) / d;   // vitesse de rapprochement
  // une porte sur le côté (`aCote`) n'est jamais sur ma route avant le dernier virage : on la demande de plus loin à qui s'en rapproche en voiture
  if (v > 0 && d < v * (e.roule && zone.aCote ? REGLES.TEMPS_V : REGLES.TEMPS)) return true;
  // pas vers un jardin où l'on n'entre pas en voiture, ni vers une porte sur le côté (règle d'au-dessus)
  return vite > REGLES.VITE && !zone.pietons && !zone.aCote && chemin(z, e.x, e.y, e.vx, e.vy) < vite * REGLES.TEMPS_V;
}

/** T196 : la zone est voulue (la règle d'approche joue) mais retenue par une garde qui peut se lever d'elle-même (finesse au
 *  minimum, paquets qui l'attendent) : la porte fait le même signe qu'en chargement. Pas pendant un passage, la nuit, le banc ou
 *  face à un serveur sans zones (`doitFermer`), ni après un échec : là, la lisse immobile dit « fermée pour de bon ». */
export const retenue = (c: Cycle, z: ZoneCat, e: Entree): boolean => c.etat === 'repos' && !e.peutCharger && !e.doitFermer && c.echecs < REGLES.ECHECS && approche(z, e);

/** Fait avancer le cycle d'un pas et renvoie l'ordre à exécuter (un seul changement d'état par appel). */
export function avancer(c: Cycle, z: ZoneCat, e: Entree): Ordre {
  const va = (etat: Etat, o: Ordre): Ordre => { c.etat = etat; c.depuis = e.t; c.loin = -1; return o; };
  const p = profondeur(z, e.x, e.y), horsPlace = e.ici ?? p > bordPlace(z);
  if (e.refaire && (c.etat === 'chantier' || c.etat === 'ouverte' || c.etat === 'dedans')) return va('repos', 'liberer');
  switch (c.etat) {
    case 'repos':
      if (c.echecs >= REGLES.ECHECS && !e.retour && e.t - c.depuis >= REGLES.REPRISE) c.echecs = REGLES.ECHECS - 1;
      return e.peutCharger && !e.doitFermer && (c.echecs < REGLES.ECHECS || e.retour) && approche(z, e) ? va('charge', 'charger') : 'rien';
    case 'charge':
      if (e.doitFermer) return va('repos', 'abandonner');
      if (e.ceder || e.paquet === 'coupe') return va('repos', 'abandonner');
      if (e.paquet === 'echec') { c.echecs++; return va('echec', 'abandonner'); }
      return e.paquet === 'recu' ? va('chantier', 'rien') : 'rien';
    case 'chantier':
      if (e.doitFermer || e.ceder) return va('repos', 'liberer');
      if (e.chantierFini) c.echecs = 0;   // seuls des échecs de suite espacent les essais
      return e.chantierFini ? va('ouverte', 'ouvrir') : 'rien';
    case 'ouverte': {
      if (p > REGLES.VEILLE && e.ici !== false) return va('dedans', 'veille');
      if (horsPlace) { c.loin = -1; return 'rien'; }           // jamais fermée avec mon joueur dans la zone
      // T195 : fermeture immédiate, sans attendre les lisses (une voiture automatique les tient levées la moitié du temps) : l'aire,
      // les solides et les maillages partent dans le pas ; les lisses redescendent ensuite d'elles-mêmes, comme derrière une voiture.
      if (e.doitFermer) return va('repos', 'liberer');
      if (e.ceder && !e.occupee && (e.presse || !approche(z, e))) return va('repos', 'liberer');
      if (e.occupee || distancePorte(e.lien ?? z, e.x, e.y) <= REGLES.FERME_D || approche(z, e)) c.loin = -1;
      else { if (c.loin < 0) c.loin = e.t; if (e.t - c.loin >= REGLES.FERME_S) return va('repos', 'liberer'); }
      return 'rien';
    }
    case 'dedans':
      return p < REGLES.VEILLE - REGLES.MARGE || e.ici === false ? va('ouverte', 'reveil') : 'rien';
    case 'echec':
      return e.t - c.depuis >= (e.insiste ? REGLES.INSISTE : REGLES.REESSAI) ? va('repos', 'rien') : 'rien';
  }
}
