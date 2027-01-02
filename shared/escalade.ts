// T56a — escalade : passer par-dessus les obstacles, monter dessus, marcher là-haut, redescendre. La même règle pour tous les
// corps (joueur, piéton, joueur relayé) : module déterministe (det.*), sans rendu. T56a : mon personnage seul ; T56b :
// piétons, amis, autres joueurs ; T56c : les gestes dessinés.
//
// Aucun bouton : pousser le stick droit contre l'obstacle pendant PUSH_S déclenche.
//
// CONTRAT (ce qu'une couche de pose ou un message réseau lit, dans `Grimpe` et le corps) :
//  - mv : AUCUN, ENJAMBER (≤ 0,5 m), APPUI (≤ 1,3 m), GRIMPER (≤ 2,2 m), DESCENDRE ;
//  - t : avancement 0..1 du geste, dur : sa durée (s) ;
//  - h : hauteur de l'obstacle franchi au-dessus du départ (m) ;
//  - z1 : hauteur d'arrivée des pieds : > 0, on monte SUR l'obstacle ; 0, on passe PAR-DESSUS (ou on descend au sol) ;
//  - (ex, ey) : point du bord touché, (dx, dy) : direction unitaire du geste ;
//  - p.fly.alt : hauteur des pieds (m), pendant le geste comme debout sur un obstacle (mv = AUCUN). C'est la hauteur du
//    ballon : aloft() (BAL_REACH_Z) et le `fy` du réseau la suivent sans seconde règle.
//  - T56c, lu par la couche de pose (client/src/personnages/escalade.ts) : z0 et z1 (hauteur des pieds au départ et à l'arrivée :
//    z1 > z0 on monte dessus, z1 = z0 on passe par-dessus), l (longueur du chemin au sol), et les deux courbes coursGeste et
//    hauteurGeste. `vueGrimpe` remplit ce que la pose demande (Pose.grimpe) pour n'importe quel corps. Aussi : b, la part du
//    chemin d'un saut en bas faite avant le bord (la chute commence là) ; (px, py, pr), le centre et le rayon du poteau
//    franchi (borne, potelet : saute-mouton), pr = 0 pour tout autre obstacle. T246 : va et vb, la vitesse au sol au départ et à
//    l'arrivée en parts de la moyenne (coursGeste) ; ua et ub, les parts du chemin où le centre du corps entre au-dessus de
//    l'obstacle franchi et en sort (hauteurGeste) ; (nx, ny), la perpendiculaire au bord, vers l'obstacle (les mains se rangent
//    le long du bord, pas du geste). Rien de tout cela ne voyage sur le réseau.
// Entour : `gens` sont les AUTRES corps (soi-même absent, ou désigné par `moi`), en (x, y) seulement, sans hauteur.
// Un corps que l'escalade conduit (stepEscalade rend true) ne doit être déplacé par rien d'autre ce pas, p.lock compris
// (stepLunge le prendrait pour un blocage et le repousserait au sol) : c'est l'ordre de `stepPied`, en fin de module.
// Pendant un geste et debout là-haut, p.lock > 0 : ni coup donné, ni câlin ou plaquage reçu. Un coup reçu près du sol, une
// voiture, une prise au sol, un ballon ou un câlin interrompt : le corps sort de tout obstacle et retombe (p.z).
import * as det from './maths';
import { BORNE_M, dansAire } from './zones';
// T190 : un geste relayé peut venir d'une zone ; le serveur vérifie qu'il est à 5 m du joueur
import { avancer, stepWalker, WALKER_R, type WalkerConfig, type WalkerState } from './walker';
import { estMarchable } from './pentes';
import { PARKED, PARKED_R, PK, halfX, halfY, propNearest, pushFromProps, reliefEn, staticGap, staticZ, revSolides, STATICS, STATICS_UP, type Prop, type SolidShape, type StaticShape } from './world';
import { ASSISE_Z, type Assise } from './siege';
import { MIC, SINGER, STAGE } from './concert';
import { auRepos, CORPS_R, degage, depart, LONG } from './gisant';
import { knockPed, stepFlightBody, stepKnocked, type Ped } from './peds';
import { stepLunge } from './actor';
import { floorPed, stepStagger } from './punch';
import { TILT_CHUTE } from './chute';
import type { Seg } from './duo';
import { RISE_RATE } from './takedown';
import { BAL_REACH_Z } from './balloon';
import type { CarState } from './car';

export const AUCUN = 0, ENJAMBER = 1, APPUI = 2, GRIMPER = 3, DESCENDRE = 4;
export const PUSH_S = 0.2;
export const H_BAS = 0.5, H_MOYEN = 1.3, H_HAUT = 2.2;
const FRANC = 0.94;         // cosinus : « presque droit » (moins de 20°), seul cas où un obstacle moyen se compte en approchant
const CONTACT = 0.1;        // m : au contact (obstacles hauts et voitures : le compte ne commence qu'ici)
export const PUSH_VOITURE = 0.5;   // s : courir vers une voiture pour y monter ne doit pas la faire escalader
const PAS_SORTIE = 0.15;    // m : plus grand déplacement par pas pour ressortir d'un obstacle après une interruption
const DROIT = 0.8;          // cosinus : au-delà de ~37° de la perpendiculaire, on longe ou on frôle
// T64d : les marches du cube s'abordent de travers (60°), et l'arrivée s'y décale de côté (jusqu'à 0,6 m) quand une joue est trop près
const DROIT_LARGE = 0.5, DE_COTE = [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6], TOUT_DROIT = [0];
const DEPART = 0.35;        // m : le geste commence au plus à cette distance du contact
// T246 : lancé, on part de plus loin et on retombe plus loin (m, à pleine course), au lieu de passer en un tiers de seconde ;
// SURVOL : vitesse moyenne du geste, en part de la course ; GARDE : part de la vitesse rendue à l'arrivée ; en dessous de TROT m/s rien ne s'allonge
export const TROT = 3.5;
// LOIN_AVANT 0,25 et non 0,4 : relâcher à temps devant une balustrade doit rester possible (jeu.md)
const LOIN_AVANT = 0.25, LOIN_APRES = 0.45, PLEINE = 6.2, GARDE = 0.8, SURVOL = 0.77;
const lance = (v: number) => Math.max(0, Math.min(1, (v - TROT) / (PLEINE - TROT)));
// Manche relâché pendant un passage : le corps freine au plus de FREIN m/s² vers la première place libre, dont il s'approche d'une part RAPPEL par pas
const FREIN = 30, RAPPEL = 0.2;
const PAS = 1 / 60;         // s : la durée d'un geste est un nombre entier de pas, sinon le dernier n'avance presque pas
const ARRET = 0.3;          // m/s : une voiture plus rapide ne se grimpe pas, et fait tomber qui est dessus
const R_POTEAU = 0.2;       // m : un obstacle rond au plus de ce rayon est un poteau (saute-mouton, mains sur sa tête)
const G_CHUTE = 16;         // m/s² : la chute d'un saut en bas
const CHUTE_DURE = 2.5;     // m : au-delà, on titube à l'arrivée

/** Classe d'un obstacle : on monte dessus, on passe par-dessus, ou il bloque. */
export type Classe = 'dessus' | 'fin' | 'non';
// Table par famille (docs/domaines/jeu.md). Toute famille absente bloque : fermetures des bords, chantiers (intérieur encombré),
// socle de l'obélisque (une grille à pointes ceint sa première marche, monuments.ts),
// tranchée et bouche de métro (trous), fontaines (eau), mâts, cabines, édicules, camion, looping.
export const CLASSES: Record<string, Classe> = {
  scene: 'dessus', bloc: 'dessus', voiture: 'dessus',
  balustrade: 'fin', heras: 'fin', bin: 'fin', rack: 'fin', scooter: 'fin', mobilier: 'fin',
  // T64d : le cube de la nuit, dont chaque boîte porte sa hauteur (shared/cube.ts)
  cube: 'dessus',
  // T301 : les bancs des zones, debout sur l'assise ; jamais par le dossier (`Forme.dos`)
  'zone-banc': 'dessus',
  // T123 : paquet de barrières Vauban rangées contre la clôture des Tuileries (1,15 m, `STATIC_Z`) : franchi de face avec la
  // clôture, d'un seul geste (5 cm entre les deux : aucune place où retomber) ; par ses bouts (2,5 m de long) il bloque
  pile: 'fin',
};
// T1402 : dans les lieux, ce qui sépare sans fermer se passe d'un bond, s'il est assez bas et assez mince (`MINCE`, m d'épaisseur : ni la
// bouche de métro, ni un parterre profond). Jamais les murs, façades, bassins, tables, grilles hautes ; `tenter` cherche la place derrière.
const BASSES: ReadonlySet<string> = new Set(['zone-potelet', 'zone-borne', 'zone-arceaux', 'zone-barriere', 'zone-haie', 'zone-parapet', 'zone-muret', 'zone-balustrade',
  'zone-grille', 'zone-cloture', 'zone-jardiniere', 'zone-bac', 'zone-massif', 'zone-corbeille', 'zone-velos', 'zone-chaines', 'zone-lice']);
const MINCE = 1.3;
/** Plus grand écart (m) entre les sols des deux côtés d'un obstacle franchi, là où un lieu a du relief. */
const MARCHE = 1.5;
// Hauteurs d'après les maillages, là où elles diffèrent de STATIC_Z (le plancher du vol au ballon)
// heras (T147) : la lisse haute dessinée est à 2,15–2,165 m du sol (rayons sur le maillage), les mains étaient 12 cm dessous
const HAUT: Record<string, number> = { scene: STAGE.z, balustrade: 1.08, heras: 2.16, 'zone-banc': ASSISE_Z };
/** Mobilier renversable encore debout : potelet, borne, musoir, barrière Vauban ; le feu tricolore bloque. */
export const PROP_TOP: Record<number, number> = { [PK.POST]: 0.67, [PK.BORNE]: 0.9, [PK.MUSOIR]: 0.95, [PK.VAUBAN]: 1.1 };
// Voitures : capot puis toit, par modèle (cars.ts : 0 crossover, 1 citadine) : [u0, u1, hauteur, a0, a1, av]. De u0 à u1 le long
// de la caisse : l'emprise qui se grimpe et qui arrête. De a0 à a1 et à ±av en travers : là où l'on tient debout, relevé au rayon
// sur le maillage dessiné (T56c, 23 déc.) : la tôle y est à 3 cm au plus de la hauteur. Pare-brise, lunette arrière et bords
// arrondis sont trop en pente : on n'y tient pas, on y passe pendant un geste. La monoplace, la moto : absentes de la liste
// passée, donc bloquantes.
// La règle tient le corps à la hauteur plate ; `tole` donne au dessin l'écart à la tôle, dont la place du capot suit tout le plan (T147).
export const PROFILS: [number, number, number, number, number, number][][] = [
  [[1.1, 2.3, 1.06, 1.3, 2.1, 0.5], [-2.25, 0.7, 1.59, -1.1, 0.2, 0.4]],
  [[0.9, 1.97, 0.9, 1.0, 1.7, 0.45], [-1.95, 0.55, 1.44, -1.1, -0.15, 0.35]],
];
// T246 : la tôle dessinée (capot, toit) autour du milieu de la place, pour le dessin seulement : écart à la hauteur plate (m), pente le
// long de la caisse (m/m), bombé le long puis en travers (1/m). Relevés au rayon sur `buildModel` (t246-mains.test.ts : 1,2 cm près).
export const TOLES: [number, number, number, number][][] = [
  [[0.011, -0.095, -0.094, -0.055], [0.026, 0.015, -0.06, -0.13]],
  [[0.005, -0.154, -0.016, -0.055], [0.03, 0.02, -0.078, -0.155]],
];
const NEZ = 0.6;            // m : arrêté par les cercles d'une voiture à moins de cette distance de son capot, on est « au contact »
const REBORD = 0.2;         // m : la tôle d'une voiture continue jusque-là autour de la place où l'on tient (la chute commence au-delà)
const GLISSE = 0.5;         // m : on arrive sur une voiture au plus à cette distance d'en face de là où on l'a touchée

/** Empreinte verticale : rectangle tourné (hw, hh) ou cercle (r > 0). */
export interface Forme {
  x: number; y: number; c: number; s: number; hw: number; hh: number; r: number; top: number; cl: Classe; voit: number;
  // où l'on tient debout sur le dessus : centre décalé de `ou` le long de la forme, demi-côtés (pw, ph) ; rb : le dessus dessiné
  // dépasse d'autant. Tout sauf les voitures : l'emprise entière, sans rebord.
  ou: number; pw: number; ph: number; rb: number;
  // tôle d'un dessus de voiture (TOLES), null partout ailleurs
  pp: readonly number[] | null;
  // abord large (les marches du cube, T64d) : angle d'approche et arrivée tolérants
  large?: boolean;
  /** T301 : devant d'un banc (vecteur unité) ; son dossier est de l'autre côté. */
  dos?: [number, number];
}
const forme = (x: number, y: number, hw: number, hh: number, r: number, top: number, cl: Classe, h = 0, voit = -1): Forme =>
  ({ x, y, c: h ? det.cos(h) : 1, s: h ? det.sin(h) : 0, hw, hh, r, top, cl, voit, ou: 0, pw: hw, ph: hh, rb: 0, pp: null });
const deStatic = (o: StaticShape, top: number, cl: Classe): Forme => {
  if (o.kind === 'circle') return forme(o.x, o.y, o.r, o.r, o.r, top, cl);
  const f = forme(o.x, o.y, o.hw, o.hh, 0, top, cl);
  if (o.ca !== undefined) { f.c = o.ca; f.s = o.sa!; }
  return f;
};

export interface Grimpe {
  mv: number; t: number; dur: number; h: number; ex: number; ey: number; dx: number; dy: number;
  x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; v0: number; l: number;
  b: number; px: number; py: number; pr: number; va: number; vb: number; ua: number; ub: number; nx: number; ny: number;
  pousse: number; voit: number; kx: number; ky: number; lx: number; ly: number;
  // piéton calme qui rentre (T56b) : il passe par-dessus du fin, il ne monte sur rien
  calme: boolean;
  // T64d : le stick vient d'être relâché puis poussé au bord même ; seule une poussée neuve fait sauter d'au moins CHUTE_DURE
  frais: boolean;
  // T147 : compte (s) auquel le geste partira, d'après l'essai à blanc de ce pas ; 0 : il serait refusé, ou trop tôt pour le
  // montrer. faux : secondes sans élan qui restent après un faux départ ou un refus. Rien de la simulation ne les lit : seul
  // l'élan dessiné
  seuil: number; faux: number;
  // en train de ressortir d'un obstacle vers (sx, sy), après une interruption
  // (sz : hauteur du dessus où il arrive, 0 au sol ; sp : son pas, m)
  sortie: boolean; sx: number; sy: number; sz: number; sp: number;
}
export const makeGrimpe = (): Grimpe => ({ mv: AUCUN, t: 0, dur: 0, h: 0, ex: 0, ey: 0, dx: 0, dy: 0, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, v0: 0, l: 0, b: 0, px: 0, py: 0, pr: 0, va: 1, vb: 1, ua: 0.38, ub: 0.62, nx: 1, ny: 0, pousse: 0, voit: -1, kx: 0, ky: 0, lx: 0, ly: 0, calme: false, frais: false, seuil: 0, faux: 0, sortie: false, sx: 0, sy: 0, sz: 0, sp: PAS_SORTIE });

/** Une voiture qui peut se grimper (à l'arrêt), avec son modèle de carrosserie. */
export interface VoitureHaute { st: CarState; model: number }
export interface Entour {
  // Indices stables : null pour une voiture qui ne se grimpe pas (monoplace, moto, épave, partie)
  voitures: readonly (VoitureHaute | null)[];
  // Toutes les voitures mobiles, pour les trois cercles de collision au sol
  cars: readonly CarState[];
  props: readonly Prop[];
  // Les autres corps (promeneurs, joueurs)
  gens: readonly { x: number; y: number }[];
  // le corps qui grimpe, s'il figure dans `gens`
  moi?: { x: number; y: number };
}

/** Le sol le plus haut au pied d'une forme, en son milieu et à ses bouts : dans un lieu en relief, `z` est compté depuis le point bas du lieu. */
function solAutour(f: Forme): number {
  const a = f.hw > f.hh, l = f.r ? 0 : a ? f.hw : f.hh, ux = a ? f.c : -f.s, uy = a ? f.s : f.c;
  return Math.max(reliefEn(f.x, f.y), reliefEn(f.x + ux * l, f.y + uy * l), reliefEn(f.x - ux * l, f.y - uy * l));
}
let fixes: Forme[] = [], fixesN = -1;
function formesFixes(): Forme[] {
  if (fixesN === revSolides()) return fixes;
  fixesN = revSolides(); fixes = [];
  for (const o of STATICS) {
    if (o.tag === 'garee' || estMarchable(o.tag)) continue;
    const haut = HAUT[o.tag] ?? (o as Partial<SolidShape>).z ?? staticZ(o), assise = (o as { assise?: Assise }).assise;
    if (o.tag === 'zone-banc' && assise) { fixes.push(...assises(o, assise, haut)); continue; }
    // un banc sans devant connu n'est pas praticable
    const f = deStatic(o, haut, o.tag === 'zone-banc' ? 'non' : CLASSES[o.tag] ?? 'non');
    if (BASSES.has(o.tag) && f.top - solAutour(f) <= H_MOYEN && 2 * Math.min(f.hw, f.hh) <= MINCE) { f.top -= solAutour(f); f.cl = 'fin'; }
    if (o.tag === 'cube') f.large = true;
    fixes.push(f);
  }
  for (const o of STATICS_UP) fixes.push(deStatic(o, o.z, 'non'));
  // Sur le plateau : la chanteuse et son pied de micro
  fixes.push(forme(SINGER.x, SINGER.y, 0.3, 0.3, 0.3, STAGE.z + 1.8, 'non'), forme(MIC.x, MIC.y, 0.14, 0.14, 0.14, STAGE.z + 1.5, 'non'));
  return fixes;
}
/** T301 : le dessus d'un banc est son assise, devant le dossier (au milieu d'un banc de pierre, qui n'en a pas) ; un long banc double en a deux, dos à dos. */
function assises(o: (typeof STATICS)[number], a: Assise, haut: number): Forme[] {
  const cotes: [number, number][] = a.double ? [[1, 0], [-1, 0]] : [a.avant];
  return cotes.map(([ax, ay]) => {
    const f = deStatic(o, haut, 'dessus');
    if (a.double) { f.x += ax * 0.36; f.hw = f.pw = 0.22; }
    else { if (!a.sansDos) { f.x += ax * 0.06; f.y += ay * 0.06; } if (Math.abs(ax) > Math.abs(ay)) f.hw = f.pw = 0.24; else f.hh = f.ph = 0.24; }
    if (!a.sansDos) f.dos = [ax, ay];
    return f;
  });
}
const PRES = 8, CASE = 16;
const q = { x: 0, y: 0 };
// Les formes fixes rangées par case (bâties à la première visite) : on ne parcourt pas tout le décor à chaque pas
const cases = new Map<number, Forme[]>(); let casesN = -1;
const demi = (f: Forme, a: number, b: number) => f.r || Math.abs(f.c) * a + Math.abs(f.s) * b;
function voisines(cx: number, cy: number): Forme[] {
  if (casesN !== revSolides()) { cases.clear(); casesN = revSolides(); }
  const k = cx * 4096 + cy;
  let l = cases.get(k);
  if (!l) {
    const x = (cx + 0.5) * CASE, y = (cy + 0.5) * CASE, m = PRES + CASE / 2;
    l = formesFixes().filter(f => Math.abs(x - f.x) < demi(f, f.hw, f.hh) + m && Math.abs(y - f.y) < demi(f, f.hh, f.hw) + m);
    cases.set(k, l);
  }
  return l;
}
// Réserve des formes mobiles (voitures, mobilier) et liste rendue : réutilisées d'un appel à l'autre, rien n'est alloué par pas
const reserve: Forme[] = [], proches: Forme[] = [];
let pris = 0;
function prend(x: number, y: number, c: number, s: number, hw: number, hh: number, r: number, top: number, cl: Classe, voit: number): Forme {
  const f = reserve[pris] ??= { x, y, c, s, hw, hh, r, top, cl, voit, ou: 0, pw: hw, ph: hh, rb: 0, pp: null };
  pris++; f.x = x; f.y = y; f.c = c; f.s = s; f.hw = hw; f.hh = hh; f.r = r; f.top = top; f.cl = cl; f.voit = voit; f.ou = 0; f.pw = hw; f.ph = hh; f.rb = 0; f.pp = null; f.dos = undefined;
  proches.push(f);
  return f;
}
function auto(x: number, y: number, st: { x: number; y: number; h: number }, model: number, voit: number): void {
  if (Math.abs(x - st.x) > PRES || Math.abs(y - st.y) > PRES) return;
  const c = det.cos(st.h), s = det.sin(st.h), profil = PROFILS[model];
  for (let i = 0; i < profil.length; i++) {
    const [u0, u1, top, a0, a1, av] = profil[i], u = (u0 + u1) / 2;
    const f = prend(st.x + c * u, st.y + s * u, c, s, (u1 - u0) / 2, PARKED_R - 0.05, 0, top, 'dessus', voit);
    f.ou = (a0 + a1) / 2 - u; f.pw = (a1 - a0) / 2; f.ph = av; f.rb = REBORD; f.pp = TOLES[model][i];
  }
}
/** Tout ce qui est à portée de (x, y). La liste et ses formes ne valent que jusqu'à l'appel suivant. */
export function formesPres(x: number, y: number, e: Entour): Forme[] {
  proches.length = 0; pris = 0;
  const l = voisines(Math.floor(x / CASE), Math.floor(y / CASE));
  for (let i = 0; i < l.length; i++) { const f = l[i]; if (Math.abs(x - f.x) < demi(f, f.hw, f.hh) + PRES && Math.abs(y - f.y) < demi(f, f.hh, f.hw) + PRES) proches.push(f); }
  for (let i = 0; i < e.voitures.length; i++) { const v = e.voitures[i]; if (v && det.hypot(v.st.vx, v.st.vy) <= ARRET) auto(x, y, v.st, v.model, i); }
  for (let i = 0; i < PARKED.length; i++) if (!PARKED[i].vide) auto(x, y, PARKED[i], PARKED[i].model & 1, e.voitures.length + i);
  for (let i = 0; i < e.props.length; i++) {
    const p = e.props[i];
    if (p.down || Math.abs(x - p.x) > PRES || Math.abs(y - p.y) > PRES) continue;
    const top = PROP_TOP[p.kind], cl: Classe = top === undefined ? 'non' : 'fin';
    if (p.l > 0) prend(p.x, p.y, det.cos(p.h), det.sin(p.h), p.l + p.r, p.r, 0, top ?? 3, cl, -1); else prend(p.x, p.y, 1, 0, p.r, p.r, p.r, top ?? 3, cl, -1);
  }
  return proches;
}
/** La voiture sous mes pieds est-elle toujours là où le geste l'a prise (centre de l'une de ses deux parties) ? */
function enPlace(g: Grimpe, v: VoitureHaute): boolean {
  const c = det.cos(v.st.h), s = det.sin(v.st.h), profil = PROFILS[v.model];
  for (let i = 0; i < profil.length; i++) { const u = (profil[i][0] + profil[i][1]) / 2; if ((v.st.x + c * u - g.kx) ** 2 + (v.st.y + s * u - g.ky) ** 2 < 0.04) return true; }
  return false;
}

// Distance du corps (disque) au bord de la forme (négative : il empiète), et normale sortante
const gap = { d: 0, nx: 0, ny: 0 };
function gapTo(f: Forme, x: number, y: number): typeof gap {
  const dx = x - f.x, dy = y - f.y;
  if (f.r) { const d = det.hypot(dx, dy) || 1e-6; gap.d = d - f.r - WALKER_R; gap.nx = dx / d; gap.ny = dy / d; return gap; }
  const u = dx * f.c + dy * f.s, v = -dx * f.s + dy * f.c;
  let nu = 0, nv = 0;
  if (Math.abs(u) <= f.hw && Math.abs(v) <= f.hh) {
    const eu = f.hw - Math.abs(u), ev = f.hh - Math.abs(v);
    if (eu < ev) { nu = Math.sign(u) || 1; gap.d = -eu - WALKER_R; } else { nv = Math.sign(v) || 1; gap.d = -ev - WALKER_R; }
  } else {
    const a = u - Math.max(-f.hw, Math.min(u, f.hw)), b = v - Math.max(-f.hh, Math.min(v, f.hh)), d = det.hypot(a, b) || 1e-6;
    gap.d = d - WALKER_R; nu = a / d; nv = b / d;
  }
  gap.nx = nu * f.c - nv * f.s; gap.ny = nu * f.s + nv * f.c; return gap;
}
/** Le centre (x, y) est-il là où l'on tient debout sur la forme (élargi de `m`) ? */
function sous(f: Forme, x: number, y: number, m = 0): boolean {
  const dx = x - f.x, dy = y - f.y;
  return f.r ? dx * dx + dy * dy <= f.r * f.r : Math.abs(dx * f.c + dy * f.s - f.ou) <= f.pw + m && Math.abs(-dx * f.s + dy * f.c) <= f.ph + m;
}
/** Hauteur du sol sous (x, y) pour un corps à la hauteur z : le plus haut dessus praticable qu'il n'a pas à escalader. */
export function appui(fs: readonly Forme[], x: number, y: number, z: number): number {
  let h = 0;
  for (const f of fs) if (f.cl === 'dessus' && f.top > h && f.top <= z + 0.05 && sous(f, x, y)) h = f.top;
  return h;
}
/** Tôle d'une voiture sous un corps debout à la hauteur z (T147, T246), pour le dessin seulement : écart de la tôle à z sous (x, y), sa
 * pente dans le monde, au point demandé de la tôle bombée. */
export interface Tole { dz: number; gx: number; gy: number }
export function tole(x: number, y: number, z: number, e: Entour, out: Tole): boolean {
  if (z <= 0) return false;
  const fs = formesPres(x, y, e);
  for (let i = 0; i < fs.length; i++) {
    const f = fs[i];
    if (!f.pp || Math.abs(f.top - z) > 0.05 || !sous(f, x, y, f.rb)) continue;
    const u = (x - f.x) * f.c + (y - f.y) * f.s - f.ou, v = (y - f.y) * f.c - (x - f.x) * f.s, d0 = f.pp[0], p = f.pp[1], kl = f.pp[2], kt = f.pp[3];
    const gu = p + 2 * kl * u, gv = 2 * kt * v;
    out.dz = d0 + (p + kl * u) * u + kt * v * v; out.gx = gu * f.c - gv * f.s; out.gy = gu * f.s + gv * f.c;
    return true;
  }
  return false;
}
const dansLeMonde = (x: number, y: number) => dansAire(x, y, WALKER_R);
const personne = (e: Entour, x: number, y: number) => e.gens.some(g => g !== e.moi && (g.x - x) ** 2 + (g.y - y) ** 2 < 0.75 * 0.75);
/** Place libre au sol : ni décor, ni voiture, ni mobilier debout, ni le bord de la carte (les personnes à part). */
export function libreAuSol(x: number, y: number, e: Entour): boolean {
  if (!dansLeMonde(x, y)) return false;
  const M = WALKER_R - 0.01;
  for (const o of STATICS) {
    // rejet rapide par l'encombrement, puis distance à l'objet (boîte droite ou tournée)
    if (Math.abs(x - o.x) >= (o.kind === 'circle' ? o.r : halfX(o)) + M || Math.abs(y - o.y) >= (o.kind === 'circle' ? o.r : halfY(o)) + M) continue;
    if (staticGap(o, x, y) < M) return false;
  }
  for (const k of e.cars) {
    if (Math.abs(x - k.x) > 5 || Math.abs(y - k.y) > 5) continue;
    const c = det.cos(k.h) * (k.fin ? 0.6 : 1.35), s = det.sin(k.h) * (k.fin ? 0.6 : 1.35), r = (k.fin ? 0.4 : 0.9) + M;
    for (const n of [-1, 0, 1]) if ((x - k.x - n * c) ** 2 + (y - k.y - n * s) ** 2 < r * r) return false;
  }
  for (const p of e.props) {
    if (p.down || Math.abs(x - p.x) > 3 || Math.abs(y - p.y) > 3) continue;
    propNearest(p, x, y, q);
    if ((x - q.x) ** 2 + (y - q.y) ** 2 < (p.r + M) ** 2) return false;
  }
  return true;
}
// Libre à la hauteur z : au sol, les vrais obstacles ; plus haut, tout ce qui dépasse z
function libre(fs: readonly Forme[], x: number, y: number, z: number, e: Entour): boolean {
  if (personne(e, x, y)) return false;
  if (z === 0) return libreAuSol(x, y, e);
  return dansLeMonde(x, y) && !fs.some(f => f.top > z + 0.05 && gapTo(f, x, y).d < -0.01);
}

function lancer(g: Grimpe, s: WalkerState, z0: number, x1: number, y1: number, z1: number, mv: number, h: number, ex: number, ey: number): void {
  const L = det.hypot(x1 - s.x, y1 - s.y) || 1e-6, v = det.hypot(s.vx, s.vy);
  g.mv = mv; g.t = 0; g.h = h; g.ex = ex; g.ey = ey; g.dx = (x1 - s.x) / L; g.dy = (y1 - s.y) / L; g.v0 = v;
  g.x0 = s.x; g.y0 = s.y; g.z0 = z0; g.x1 = x1; g.y1 = y1; g.z1 = z1; g.l = L; g.b = 0; g.pr = 0; g.pousse = 0; g.voit = -1; g.frais = false;
  g.va = g.vb = 1; g.ua = 0.38; g.ub = 0.62; g.nx = g.dx; g.ny = g.dy;
  // monter dessus prend le temps de poser un pied ou les mains (T56c) ; passer par-dessus garde l'élan
  g.dur = z1 > z0 && mv !== GRIMPER ? 0.45 + 0.4 * h : mv === ENJAMBER ? Math.max(0.25, Math.min(0.5, L / Math.max(3, v))) : mv === APPUI ? Math.max(0.3, Math.min(Math.max(0.55, L / (SURVOL * PLEINE)), L / Math.max(1, SURVOL * v))) : mv === GRIMPER ? 1 : Math.sqrt(2 * Math.max(0, z0 - z1) / G_CHUTE);
  g.dur = Math.ceil(g.dur / PAS - 1e-6) * PAS;
  // T246 : le corps garde l'élan de sa course au départ, et repart avec ; arrêté, il s'élance doucement
  if (mv === ENJAMBER || mv === APPUI) { g.va = Math.max(0.8, Math.min(z1 > z0 ? 2.5 : 1.5, v * g.dur / L)); g.vb = z1 > z0 ? 1 : mv === ENJAMBER ? g.va : Math.max(0.8, GARDE * g.va); }
}
const geste = (h: number) => (h <= H_BAS ? ENJAMBER : h <= H_MOYEN ? APPUI : GRIMPER);

// Ce que le corps a devant lui dans la direction (dx, dy), à moins de `portee` : la forme touchée en premier, si elle est abordée
// de face. s : distance restant à parcourir avant le contact. Le résultat est réutilisé d'un appel à l'autre.
interface Devant { f: Forme; s: number; nx: number; ny: number }
const vu = { s: 0, nx: 0, ny: 0 } as Devant;
function devant(fs: readonly Forme[], x: number, y: number, z: number, dx: number, dy: number, portee: number): Devant | null {
  for (let s = 0; s <= portee + 1e-9; s += 0.05) {
    let trouve = false, bd = 0.02;
    for (let i = 0; i < fs.length; i++) {
      const f = fs[i];
      if (f.top <= z + 0.05) continue;
      const g = gapTo(f, x + dx * s, y + dy * s);
      // ce qui est déjà au contact mais derrière ou de côté ne compte pas
      // (entre deux boîtes du cube à égalité, au millimètre : la plus en face — dans un angle rentrant c'est la marche, pas le flanc ;
      // pour les autres familles rien ne change : la plus proche, strictement)
      const face = -(g.nx * dx + g.ny * dy);
      if (face > 0.3 && (g.d < bd || (trouve && f.large && vu.f.large && g.d < bd + 1e-3 && face > -(vu.nx * dx + vu.ny * dy)))) { trouve = true; vu.f = f; bd = Math.min(bd, g.d); vu.nx = g.nx; vu.ny = g.ny; }
    }
    if (trouve) { vu.s = s; return -(vu.nx * dx + vu.ny * dy) >= (vu.f.large ? DROIT_LARGE : DROIT) ? vu : null; }
  }
  return null;
}

/** T246 : d'où part, au plus loin, le compte d'un geste pris à pleine course (m). */
export const PORTEE_LANCE = DEPART + LOIN_AVANT + PLEINE * PUSH_S;
/** T246 : y a-t-il devant (x, y), à moins de `portee`, un obstacle qui se franchit en courant ? (un coup d'œil, pas la règle) */
export function finDevant(x: number, y: number, dx: number, dy: number, portee: number, e: Entour): boolean {
  const fs = formesPres(x, y, e);
  for (let i = 0; i < fs.length; i++) {
    if (fs[i].cl !== 'fin' || fs[i].top > H_MOYEN) continue;
    const g = gapTo(fs[i], x, y);
    if (g.d < portee && -(g.nx * dx + g.ny * dy) > 0.5) return true;
  }
  return false;
}

// Choisit et lance le geste contre la forme abordée ; false : refusé (trop haut, pas de place, de l'eau, un mur derrière…)
function tenter(g: Grimpe, s: WalkerState, z: number, fs: readonly Forme[], hit: Devant, dx: number, dy: number, e: Entour): boolean {
  const { f, nx, ny } = hit, cx = s.x + dx * hit.s, cy = s.y + dy * hit.s, ix = -nx, iy = -ny;
  if (f.cl === 'dessus') {
    if (g.calme || f.top - z > H_HAUT) return false;
    // T301 : par le dossier d'un banc, on ne monte pas
    if (f.dos && nx * f.dos[0] + ny * f.dos[1] < -0.35) return false;
    for (const k of [0.75, 0.65, 0.55, 0.9, 1.1]) for (const l of f.large ? DE_COTE : TOUT_DROIT) {
      let x = cx + ix * k - iy * l, y = cy + iy * k + ix * l;
      if (f.voit >= 0) {
        // sur une voiture, l'arrivée glisse (GLISSE au plus) jusqu'à la place où l'on tient
        const ax = x - f.x, ay = y - f.y, u = ax * f.c + ay * f.s, v = -ax * f.s + ay * f.c;
        const gu = Math.max(f.ou - f.pw + 1e-6, Math.min(u, f.ou + f.pw - 1e-6)) - u, gv = Math.max(1e-6 - f.ph, Math.min(v, f.ph - 1e-6)) - v;
        if (Math.abs(gu) > GLISSE || Math.abs(gv) > GLISSE) continue;
        x += gu * f.c - gv * f.s; y += gu * f.s + gv * f.c;
      }
      if (!sous(f, x, y) || appui(fs, x, y, f.top) !== f.top || !libre(fs, x, y, f.top, e)) continue;
      // rien de plus haut en travers du chemin
      if ([0.3, 0.6].some(u => fs.some(o => o.top > f.top + 0.05 && gapTo(o, s.x + (x - s.x) * u, s.y + (y - s.y) * u).d < -0.01))) { if (f.large) continue; return false; }
      lancer(g, s, z, x, y, f.top, geste(f.top - z), f.top - z, cx + ix * WALKER_R, cy + iy * WALKER_R); g.nx = ix; g.ny = iy;
      if (g.mv !== GRIMPER) g.ua = Math.min(1, (hit.s + WALKER_R) / g.l);
      if (f.voit >= 0) { g.voit = f.voit; g.kx = f.x; g.ky = f.y; }
      return true;
    }
    return false;
  }
  if (f.cl !== 'fin' || z > 0) return false;
  let haut = f.top, dedans = false;
  for (let k = 0; k <= 2.6; k += 0.05) {
    const x = cx + ix * k, y = cy + iy * k;
    let touche = false;
    for (const o of fs) {
      if (gapTo(o, x, y).d >= -0.01) continue;
      // on ne franchit que des choses fines et pas trop hautes, jamais un mur ni un mât
      if (o.cl !== 'fin' || o.top > H_HAUT) return false;
      touche = true; haut = Math.max(haut, o.top);
    }
    if (touche) { dedans = true; continue; }
    if (!dedans || !libre(fs, x, y, 0, e)) continue;
    // T1402 : derrière, le vide d'une terrasse ou un talus : on reste
    if (Math.abs(reliefEn(x, y) - reliefEn(s.x, s.y)) > MARCHE) return false;
    // T246 : lancé, on retombe plus loin tant que la place reste libre d'un bout à l'autre
    let q = k;
    if (haut <= H_MOYEN) for (const loin = k + LOIN_APRES * lance(det.hypot(s.vx, s.vy)); q + 0.05 <= loin && libre(fs, cx + ix * (q + 0.05), cy + iy * (q + 0.05), 0, e);) q += 0.05;
    lancer(g, s, 0, cx + ix * q, cy + iy * q, 0, geste(haut), haut, cx + ix * WALKER_R, cy + iy * WALKER_R);
    g.nx = ix; g.ny = iy;
    g.ua = (hit.s + WALKER_R) / g.l; g.ub = Math.max(g.ua, 1 - (q - k + WALKER_R) / g.l);
    if (f.r > 0 && f.r <= R_POTEAU) { g.pr = f.r; g.px = f.x; g.py = f.y; }
    return true;
  }
  return false;
}
// Sauter en bas, depuis le bord, dans la direction poussée
function descendre(g: Grimpe, s: WalkerState, z: number, fs: readonly Forme[], dx: number, dy: number, e: Entour): boolean {
  // T301 : ni descendre à travers le dossier
  if (fs.some(o => o.dos && Math.abs(o.top - z) <= 0.05 && dx * o.dos[0] + dy * o.dos[1] < -0.35 && sous(o, s.x, s.y, 1e-9))) return false;
  for (let k = 0.3; k <= 2.4; k += 0.05) {
    const x = s.x + dx * k, y = s.y + dy * k, bas = appui(fs, x, y, z);
    if (bas >= z - 0.05 || !libre(fs, x, y, bas, e)) continue;
    // T64d : un grand vide ne se saute que d'une poussée neuve (stick relâché, puis poussé au bord) ; le tenir n'y fait jamais tomber
    if (z - bas >= CHUTE_DURE && !g.frais) return false;
    // rien de plus haut que moi entre les deux (un muret sur le toit, un voisin)
    for (let u = 0; u < k; u += 0.1) if (fs.some(o => o.top > z + 0.05 && gapTo(o, s.x + dx * u, s.y + dy * u).d < -0.01)) return false;
    lancer(g, s, z, x, y, bas, DESCENDRE, z - bas, s.x + dx * WALKER_R, s.y + dy * WALKER_R);
    // la chute commence quand les pieds quittent le bord : b, la part du chemin encore au-dessus du dessus ; la vitesse au sol
    // est constante, la chute dure ce que dure une chute
    const sup = fs.find(o => o.cl === 'dessus' && Math.abs(o.top - z) <= 0.05 && sous(o, s.x, s.y, 1e-9));
    let kb = 0; while (sup && kb < k / 2 && sous(sup, s.x + dx * (kb + 0.02), s.y + dy * (kb + 0.02), sup.rb)) kb += 0.02;
    g.b = kb / k; g.dur = Math.sqrt(2 * (z - bas) / G_CHUTE) / (1 - g.b);
    return true;
  }
  return false;
}

// Coincé en biais contre plus haut que soi (l'angle d'un capot et du pare-brise) : on essaie la descente en tournant un peu la poussée
const ECARTS = [0.4, -0.4, 0.8, -0.8];
function longer(g: Grimpe, s: WalkerState, z: number, fs: readonly Forme[], dx: number, dy: number, e: Entour): boolean {
  for (let i = 0; i < ECARTS.length; i++) {
    const c = det.cos(ECARTS[i]), n = det.sin(ECARTS[i]);
    if (descendre(g, s, z, fs, dx * c - dy * n, dx * n + dy * c, e)) return true;
  }
  return false;
}

/** Place libre au sol la plus proche (spirale) : où ressortir d'un geste interrompu ou d'un obstacle quitté. */
export function placeLibre(x: number, y: number, e: Entour): [number, number] {
  if (libreAuSol(x, y, e)) return [x, y];
  for (let r = 0.1; r < 12; r += 0.1) for (let k = 0; k < 32; k++) {
    const a = k * Math.PI / 16, u = x + r * det.cos(a), v = y + r * det.sin(a);
    if (libreAuSol(u, v, e)) return [u, v];
  }
  return [x, y];
}
// T147 : le geste partirait-il d'ici ? Le même choix que stepEscalade fera à la fin du compte, joué à blanc dans `essai` à chaque
// pas des PUSH_S dernières secondes du compte : rien de `g` ni du corps ne change. Sans cela les mains venaient devant puis
// retombaient à chaque compte refusé (portière d'une voiture, clôture sans place derrière, bord d'un grand vide manche tenu).
const FAUX = 1.5;           // s sans élan après un élan montré puis perdu sans geste (la réponse a changé en chemin) : jamais deux de suite
const REFUS = 0.8;          // s sans élan après un geste refusé : plus que le compte le plus long (0,5 s), donc rien entre deux refus de suite
const essai = makeGrimpe();
let glisse: WalkerState | null = null;
function partirait(g: Grimpe, s: WalkerState, z: number, fs: readonly Forme[], hit: Devant | null, dx: number, dy: number, e: Entour): number {
  essai.calme = g.calme; essai.frais = g.frais;
  const ok = hit ? tenter(essai, s, z, fs, hit, dx, dy, e) : descendre(essai, s, z, fs, dx, dy, e) || longer(essai, s, z, fs, dx, dy, e);
  return ok ? essai.mv : AUCUN;
}
function annoncer(g: Grimpe, seuil: number, s: WalkerState, z: number, fs: readonly Forme[], hit: Devant | null, dx: number, dy: number, e: Entour): void {
  g.seuil = 0;
  if (g.faux > 0 || g.pousse <= seuil - PUSH_S + 1e-9 || partirait(g, s, z, fs, hit, dx, dy, e) === AUCUN) return;
  // un corps qui glisse de côté (le coin d'une voiture, une poussée en biais) sera ailleurs à la fin du compte : le geste doit
  // partir de là aussi, sinon l'élan se montrait pour un geste refusé à l'arrivée
  const av = s.vx * dx + s.vy * dy, r = Math.max(0, seuil - g.pousse), lx = (s.vx - av * dx) * r, ly = (s.vy - av * dy) * r;
  if (lx * lx + ly * ly > 1e-4) {
    glisse ??= { ...s };
    glisse.x = s.x + lx; glisse.y = s.y + ly; glisse.h = s.h; glisse.vx = s.vx; glisse.vy = s.vy;
    if (partirait(g, glisse, z, fs, hit, dx, dy, e) === AUCUN) return;
  }
  g.seuil = seuil;
}
/** T147 : l'élan avant le geste, 0 à 1, pour la pose de tout corps (`Pose.elan`) : les PUSH_S dernières secondes du compte de la
 *  poussée, et seulement tant que le geste partirait (`seuil`). Contre une voiture (PUSH_VOITURE) rien ne se voit avant 0,3 s. */
export const elanGrimpe = (g: Grimpe): number =>
  g.mv === AUCUN && g.seuil > 0 && g.pousse > 0 ? Math.max(0, Math.min(1, 1 - (g.seuil - g.pousse) / PUSH_S)) : 0;
/** T147 : ce qui remet le compte de la poussée à zéro pour tout corps : à terre, titubant, plaqué, au ballon, en l'air, en plein
 *  geste. Le joueur y passe par stepEscalade à chaque pas ; un promeneur dans ces états n'arrive pas jusqu'à la règle (stepPeds). */
export const occupe = (p: Ped): boolean =>
  p.down > 0 || p.stag > 0 || p.tk > 0 || p.duo !== 0 || p.fly.ph !== 0 || p.z > 0 || p.lock > 0 || p.lg.t < p.lg.dur;
const zero = (g: Grimpe) => { g.mv = AUCUN; g.pousse = 0; g.t = 0; g.voit = -1; };
/** Geste ou toit abandonné : le corps ressort de l'obstacle par petits pas (PAS_SORTIE), puis la hauteur restante devient sa chute. */
export function lacher(g: Grimpe, p: Ped, e: Entour): void {
  const z = p.fly.alt;
  if (g.mv === AUCUN && !(z > 0 && p.fly.ph === 0)) { g.pousse = 0; return; }
  const debout = g.mv === AUCUN && p.down <= 0;
  zero(g);
  if (!p.duo) p.lock = 0;
  // au ballon, il tient la hauteur et passe au-dessus de tout : rien à ressortir
  if (p.fly.ph !== 0) return;
  // son pas vers une cible (stepLunge) partait d'ici : une fois au sol, il l'y ramènerait, dans la voiture
  p.lg.t = p.lg.dur = 0;
  // titubant là-haut, son élan aussi l'y ramènerait ; il finit de descendre sur ses pieds (un corps qui titube ignore les voitures)
  if (debout) p.st.vx = p.st.vy = p.stag = 0;
  p.z = Math.max(p.z, z); p.fly.alt = 0;
  [g.sx, g.sy] = placeLibre(p.st.x, p.st.y, e);
  g.sortie = g.sx !== p.st.x || g.sy !== p.st.y; g.sz = 0; g.sp = PAS_SORTIE;
}
/** Un pas de sortie ; true : le corps est encore conduit par l'escalade (l'appelant ne le déplace pas). */
function sortir(g: Grimpe, p: Ped, e: Entour, dt: number): boolean {
  if (!g.sortie) return false;
  if (p.fly.ph !== 0) { g.sortie = false; return false; }
  const s = p.st;
  // la voiture quittée a glissé jusqu'à la place choisie : une autre, sinon ses cercles l'en chasseraient d'un bond
  if (g.sz <= 0 && (g.sx - s.x) ** 2 + (g.sy - s.y) ** 2 < 0.09 && !libreAuSol(g.sx, g.sy, e)) [g.sx, g.sy] = placeLibre(s.x, s.y, e);
  const dx = g.sx - s.x, dy = g.sy - s.y, d = det.hypot(dx, dy);
  if (p.down > 0) { p.tilt = Math.min(Math.PI / 2, p.tilt + TILT_CHUTE * dt); s.h = p.spin; }
  // arrivé (depart) : la suite au sol compte d'ici ; le dernier départ connu, resté là-haut, l'y ramenait d'un bond (gisant.ts, degage)
  if (d <= g.sp) { s.x = g.sx; s.y = g.sy; g.sortie = false; if (g.sz > 0) { p.fly.alt = g.sz; p.z = Math.max(0, p.z - g.sz); } if (!p.duo) p.lock = 0; depart(p); }
  else { s.x += dx / d * g.sp; s.y += dy / d * g.sp; p.lock = Math.max(p.lock, 2 * dt); }
  g.lx = s.x; g.ly = s.y;
  return true;
}

const lisse = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
/** Ce qu'une pose lit d'un geste (T56c) : le contrat, plus z0, z1 et la longueur du chemin ; t est l'avancement à l'instant dessiné. */
export type VueGrimpe = Pick<Grimpe, 'mv' | 't' | 'dur' | 'h' | 'ex' | 'ey' | 'dx' | 'dy' | 'z0' | 'z1' | 'l' | 'b' | 'px' | 'py' | 'pr' | 'va' | 'vb' | 'ua' | 'ub' | 'nx' | 'ny'>;
/** Remplit `v` pour la pose ; recul : temps (s) entre l'image dessinée et le dernier pas simulé. */
export function vueGrimpe(v: VueGrimpe, g: Grimpe, recul: number): VueGrimpe {
  v.mv = g.mv; v.t = Math.max(0, g.t - recul / (g.dur || 1)); v.dur = g.dur; v.h = g.h; v.ex = g.ex; v.ey = g.ey; v.dx = g.dx; v.dy = g.dy; v.z0 = g.z0; v.z1 = g.z1; v.l = g.l; v.b = g.b; v.px = g.px; v.py = g.py; v.pr = g.pr; v.va = g.va; v.vb = g.vb; v.ua = g.ua; v.ub = g.ub; v.nx = g.nx; v.ny = g.ny;
  return v;
}
/** Part du chemin au sol parcourue à l'avancement t : grimper, c'est d'abord se hisser sur place ; ailleurs, de la vitesse de la
 *  course (va) à celle de l'arrivée (vb) sans à-coup (T246 ; va = vb = 1 : vitesse constante). */
export function coursGeste(g: Pick<Grimpe, 'mv' | 'z0' | 'z1' | 'va' | 'vb'>, t: number): number {
  return g.mv !== GRIMPER ? t * (g.va * (1 - t) * (1 - t) + t * (3 - 2 * t) - g.vb * t * (1 - t)) : g.z1 > g.z0 ? lisse((t - 0.45) / 0.55) : lisse((t - 0.35) / 0.4);
}
/** Hauteur des pieds (m) à l'avancement t. */
export function hauteurGeste(g: Pick<Grimpe, 'mv' | 'h' | 'z0' | 'z1' | 'b' | 'va' | 'vb' | 'ua' | 'ub'>, t: number): number {
  if (g.mv === DESCENDRE) {
    // la chute commence au bord (b), jamais à travers le dessus
    const k = Math.max(0, (t - g.b) / (1 - g.b));
    return g.z0 + (g.z1 - g.z0) * k * k;
  }
  // dessus : en haut au plus tard quand le centre passe l'arête (ua ; la course l'y mène plus tôt, T246)
  if (g.z1 > g.z0) return g.z0 + (g.z1 - g.z0) * lisse(g.mv === GRIMPER ? t / 0.55 : Math.max(t / 0.55, coursGeste(g, t) / g.ua));
  // par-dessus, à deux mains : on se hisse devant, on passe, on se laisse tomber derrière
  if (g.mv === GRIMPER) { const c = Math.max(0, (t - 0.7) / 0.3); return g.z0 + (g.h + 0.1) * lisse(t / 0.42) * (1 - c * c); }
  // par-dessus : les pieds montent jusqu'au bord et ne redescendent qu'une fois l'obstacle passé, selon la place et non le temps
  // (T246 : ils montaient d'un mètre en 0,08 s dès le départ)
  const u = coursGeste(g, t);
  return g.z0 + (g.h + 0.1) * lisse(u / g.ua) * lisse((1 - u) / (1 - g.ub));
}
function avanceGeste(g: Grimpe, p: Ped, c: WalkerConfig, dt: number): void {
  const s = p.st;
  g.t = g.t + dt / g.dur; if (g.t > 1 - 1e-6) g.t = 1;
  const t = g.t, u = coursGeste(g, t), z = hauteurGeste(g, t);
  const x = g.x0 + (g.x1 - g.x0) * u, y = g.y0 + (g.y1 - g.y0) * u;
  s.vx = (x - s.x) / dt; s.vy = (y - s.y) / dt; s.x = x; s.y = y;
  let d = det.atan2(g.dy, g.dx) - s.h; d = det.atan2(det.sin(d), det.cos(d)); s.h += d * Math.min(1, 14 * dt);
  p.fly.alt = Math.max(0, z);
  if (t < 1) return;
  p.fly.alt = g.z1;
  // la vitesse de la fin du geste, sans à-coup (T246)
  const v = g.mv === ENJAMBER || g.mv === APPUI ? Math.min(c.speed, g.vb * g.l / g.dur) : 0;
  s.vx = g.dx * v; s.vy = g.dy * v;
  if (g.mv === DESCENDRE && g.z0 - g.z1 >= CHUTE_DURE) { p.stag = 0.6; s.vx = s.vy = 0; }
  g.mv = AUCUN; g.t = 0; g.pousse = 0; p.lock = 0;
}
// Manche relâché en plein passage : on retombe plus près, au plus près là où `tenter` a trouvé la première place libre (WALKER_R derrière
// l'obstacle). Le point d'arrivée recule d'autant que la vitesse change peu à chaque pas ; la place de l'obstacle ne bouge pas.
function retomberCourt(g: Grimpe, dt: number): void {
  const u = coursGeste(g, g.t), loin = (1 - g.ub) * g.l - WALKER_R;
  // `pousse` ne sert pas pendant un geste : temps depuis lequel le manche est relâché
  g.pousse += dt;
  const d = Math.min(FREIN * g.pousse * dt / Math.max(0.2, u), loin * RAPPEL);
  if (d < 1e-4) return;
  const l = g.l - d;
  g.x1 = g.x0 + (g.x1 - g.x0) * l / g.l; g.y1 = g.y0 + (g.y1 - g.y0) * l / g.l;
  g.ua *= g.l / l; g.ub = Math.max(g.ua, 1 - (loin - d + WALKER_R) / l); g.l = l;
}
// Le pas d'un geste en cours ; le premier avance dans le pas même où il est lancé (T246 : le corps s'arrêtait un pas, 10 cm en courant)
function pasGeste(g: Grimpe, p: Ped, c: WalkerConfig, dt: number, pousse: boolean): true {
  if (!pousse && g.mv === APPUI && g.z1 <= g.z0) retomberCourt(g, dt);
  avanceGeste(g, p, c, dt);
  if (g.mv !== AUCUN) p.lock = Math.max(2 * dt, (1 - g.t) * g.dur);
  g.lx = p.st.x; g.ly = p.st.y;
  return true;
}

// --- B247 : ce que l'on vit debout sur un dessus. Les mêmes gestes, titubements et chutes qu'au sol, avec les bords pour limites ---
const surLui = (fs: readonly Forme[], x: number, y: number, z: number) => appui(fs, x, y, z) >= z - 0.05 && dansLeMonde(x, y);
/** Ce qui dépasse du dessus arrête le corps. */
function retenir(fs: readonly Forme[], s: WalkerState, z: number): void {
  for (let i = 0; i < fs.length; i++) {
    const f = fs[i]; if (f.top <= z + 0.05) continue;
    const k = gapTo(f, s.x, s.y); if (k.d >= 0) continue;
    s.x -= k.nx * k.d; s.y -= k.ny * k.d;
    const vn = s.vx * k.nx + s.vy * k.ny; if (vn < 0) { s.vx -= vn * k.nx; s.vy -= vn * k.ny; }
  }
}
/** Un pas de marche sur un dessus à la hauteur z : ce qui dépasse arrête, les rebords retiennent. */
export function marcherLaHaut(s: WalkerState, z: number, mx: number, my: number, c: WalkerConfig, e: Entour, dt: number): void {
  const fs = formesPres(s.x, s.y, e), px = s.x, py = s.y;
  avancer(s, mx, my, c, dt);
  retenir(fs, s, z);
  if (surLui(fs, s.x, s.y, z)) return;
  if (appui(fs, s.x, py, z) >= z - 0.05) { s.y = py; s.vy = 0; } else if (appui(fs, px, s.y, z) >= z - 0.05) { s.x = px; s.vx = 0; }
  else { s.x = px; s.y = py; s.vx = s.vy = 0; }
}
/** Le corps p, debout là-haut, y tient-il encore sans rien traverser (poussé par une autre personne) ? */
export function tientLaHaut(p: Ped, e: Entour): boolean {
  const x = p.st.x, y = p.st.y, z = p.fly.alt, fs = formesPres(x, y, e);
  if (!surLui(fs, x, y, z)) return false;
  for (let i = 0; i < fs.length; i++) if (fs[i].top > z + 0.05 && gapTo(fs[i], x, y).d < -0.01) return false;
  return true;
}
/** Place d'une prise au sol sur un dessus : toute l'empreinte y tient, à PLACE_BORD m des bords et à PLACE_HAUT m de ce qui dépasse. */
const PLACE_BORD = 0.3, PLACE_HAUT = 0.52;
export function placeDuo(segs: readonly Seg[], z: number, e: Entour): boolean {
  for (const g of segs) {
    const l = det.hypot(g.x1 - g.x0, g.y1 - g.y0), n = Math.max(1, Math.ceil(l / 0.25)), fs = formesPres(g.x0, g.y0, e);
    for (let k = 0; k <= n; k++) {
      const x = g.x0 + (g.x1 - g.x0) * k / n, y = g.y0 + (g.y1 - g.y0) * k / n, m = PLACE_BORD;
      if (!surLui(fs, x - m, y, z) || !surLui(fs, x + m, y, z) || !surLui(fs, x, y - m, z) || !surLui(fs, x, y + m, z)) return false;
      if (fs.some(f => f.top > z + 0.05 && gapTo(f, x, y).d + WALKER_R < PLACE_HAUT)) return false;
    }
  }
  return true;
}
// Un corps couché a sa longueur (gisant.ts) : tête et pieds restent sur le dessus. Trop petit (toit, capot, bloc) : il bascule.
const TETE = 0.85, PIEDS = 0.7;
const RAMENE = 0.025;       // m par pas : le corps qui tombe près d'un bord est ramené sans saut
const EMPORTE = 1.2;        // m/s vers le dehors : au-delà, le bord ne le retient pas
/** Range le corps couché sur son dessus ; faux : il n'y a pas la place. */
function coucher(fs: readonly Forme[], p: Ped, z: number): boolean {
  const s = p.st, k = det.sin(p.tilt) * (p.av ? -1 : 1), ax = det.cos(s.h) * k, ay = det.sin(s.h) * k;
  let f: Forme | null = null;
  for (let i = 0; i < fs.length; i++) { const o = fs[i]; if (o.cl === 'dessus' && Math.abs(o.top - z) <= 0.05 && sous(o, s.x, s.y) && (!f || o.pw * o.ph > f.pw * f.ph)) f = o; }
  if (!f) return false;
  const au = ax * f.c + ay * f.s, av = -ax * f.s + ay * f.c, dx = s.x - f.x, dy = s.y - f.y, u = dx * f.c + dy * f.s - f.ou, v = -dx * f.s + dy * f.c;
  const u0 = Math.min(-TETE * au, PIEDS * au), u1 = Math.max(-TETE * au, PIEDS * au), v0 = Math.min(-TETE * av, PIEDS * av), v1 = Math.max(-TETE * av, PIEDS * av);
  if (u1 - u0 > 2 * f.pw || v1 - v0 > 2 * f.ph) return false;
  const du = u + u0 < -f.pw ? -f.pw - u - u0 : u + u1 > f.pw ? f.pw - u - u1 : 0, dv = v + v0 < -f.ph ? -f.ph - v - v0 : v + v1 > f.ph ? f.ph - v - v1 : 0, d = det.hypot(du, dv);
  if (d > 1e-6) {
    const nx = (du * f.c - dv * f.s) / d, ny = (du * f.s + dv * f.c) / d, vn = s.vx * nx + s.vy * ny, m = Math.min(d, RAMENE);
    if (vn < -EMPORTE) return true;
    if (vn < 0) { s.vx -= vn * nx; s.vy -= vn * ny; }
    s.x += nx * m; s.y += ny * m;
  }
  // la chanteuse, son micro, la marche au-dessus : la longueur du corps les évite aussi
  for (let i = 0; i < fs.length; i++) {
    const o = fs[i]; if (o.top <= z + 0.05) continue;
    for (let j = 0; j < LONG.length; j++) {
      const g = gapTo(o, s.x + ax * LONG[j], s.y + ay * LONG[j]), pen = CORPS_R - WALKER_R - g.d; if (pen <= 0) continue;
      const m = Math.min(pen, RAMENE); s.x += g.nx * m; s.y += g.ny * m;
    }
  }
  return true;
}
/** Passe par-dessus bord dans la direction (dx, dy) (unitaire) : jusqu'au dessus plus bas ou au sol libre, puis il tombe ; il se relève en bas. */
function basculer(g: Grimpe, p: Ped, fs: readonly Forme[], z: number, dx: number, dy: number, e: Entour, dt: number): void {
  const s = p.st, v = det.hypot(s.vx, s.vy);
  if (p.down <= 0) { const pz = p.z; floorPed(p, dx, dy); p.z = pz; }
  let x = 0, y = 0, bas = 0, ok = false;
  for (let k = 0.05; k <= 3.4 && !ok; k += 0.05) {
    x = s.x + dx * k; y = s.y + dy * k;
    if (fs.some(o => o.top > z + 0.05 && gapTo(o, x, y).d < -0.01)) break;
    if (appui(fs, x, y, z) >= z - 0.05) continue;
    bas = appui(fs, x, y, z);
    ok = bas > 0 ? dansLeMonde(x, y) && !fs.some(o => o.top > bas + 0.05 && gapTo(o, x, y).d < -0.01) : libreAuSol(x, y, e);
  }
  if (!ok) { [x, y] = placeLibre(s.x, s.y, e); bas = 0; }
  p.z += z; p.fly.alt = 0; if (bas <= 0) g.voit = -1;
  g.pousse = 0; g.sortie = true; g.sx = x; g.sy = y; g.sz = bas; g.sp = Math.max(0.07, Math.min(PAS_SORTIE, v * dt));
}
/** Un pas de ce qui conduit le corps debout là-haut : prise à deux, chute, titubement, son propre geste. Faux : il est libre de marcher. */
function vitLaHaut(g: Grimpe, p: Ped, e: Entour, dt: number): boolean {
  if (p.duo !== 0) return true;
  const s = p.st, z = p.fly.alt, px = s.x, py = s.y, tombe = p.down > 0, titube = !tombe && p.stag > 0;
  if (tombe) stepKnocked(p, dt, false);
  else if (titube) stepStagger(p, e.cars, dt, false);
  else {
    if (p.z > 0) stepFlightBody(p, dt);
    if (p.tilt > 0) p.tilt = Math.max(0, p.tilt - RISE_RATE * dt);
    if (!stepLunge(p, dt)) return false;
  }
  const fs = formesPres(s.x, s.y, e);
  retenir(fs, s, z);
  let dx = s.vx, dy = s.vy;
  const place = !tombe || p.z > 0 || coucher(fs, p, z);
  if (place && surLui(fs, s.x, s.y, z)) return true;
  // le pas vers la cible s'arrête au bord
  if (!tombe && !titube) { s.x = px; s.y = py; p.lg.t = p.lg.dur = 0; return true; }
  let l = det.hypot(dx, dy); if (l < 0.3) { const k = p.av ? 1 : -1; dx = det.cos(s.h) * k; dy = det.sin(s.h) * k; l = 1; }
  basculer(g, p, fs, z, dx / l, dy / l, e, dt);
  return true;
}

/**
 * Un pas pour un corps à pied. (mx, my) : direction voulue (norme ≤ 1) ; gene : câlin, séquence… qui interdit ou interrompt.
 * true : l'escalade conduit le corps (l'appelant ne le fait pas marcher).
 * fige (B247) : câlin, engourdi, se relève. Là-haut il y reste (l'appelant tient (mx, my) sous 0,6), au sol il ne grimpe pas, en plein geste il lâche.
 */
export function stepEscalade(g: Grimpe, p: Ped, mx: number, my: number, c: WalkerConfig, e: Entour, gene: boolean, dt: number, fige = false): boolean {
  const montre = elanGrimpe(g), tenu = mx * mx + my * my > 0.36;
  // manche relâché : la prochaine poussée est une intention neuve
  g.faux = tenu ? Math.max(0, g.faux - dt) : 0;
  const conduit = pasEscalade(g, p, mx, my, c, e, gene, dt, fige);
  p.sur = g.mv === AUCUN && !g.sortie && p.fly.ph === 0 ? p.fly.alt : 0;
  // T147 : un élan montré puis perdu, manche tenu, sans que le geste parte : faux départ, les mains ne reviennent pas de sitôt
  if (montre > 0 && g.mv === AUCUN && elanGrimpe(g) === 0 && tenu) g.faux = FAUX;
  return conduit;
}
function pasEscalade(g: Grimpe, p: Ped, mx: number, my: number, c: WalkerConfig, e: Entour, gene: boolean, dt: number, fige: boolean): boolean {
  const s = p.st;
  // corps déplacé par autre chose (voiture quittée, téléportation) : on oublie tout
  if ((g.mv !== AUCUN || p.fly.alt > 0 || g.sortie) && p.fly.ph === 0 && (s.x - g.lx) ** 2 + (s.y - g.ly) ** 2 > 4) { p.fly.alt = 0; g.sortie = false; zero(g); }
  g.lx = s.x; g.ly = s.y;
  if (g.sortie) return sortir(g, p, e, dt);
  // B247 : debout là-haut, il y vit ce qu'il vivrait au sol (vitLaHaut) ; en plein geste, tout ce qui le prend le fait lâcher
  const haut = g.mv === AUCUN && p.fly.alt > 0;
  if (gene || p.fly.ph !== 0 || (!haut && (fige || p.down > 0 || p.stag > 0 || p.tk > 0 || p.duo !== 0))) { lacher(g, p, e); return sortir(g, p, e, dt); }
  // la voiture sous mes pieds (ou que je grimpe) démarre, est poussée, explose ou disparaît
  if (g.voit >= 0 && g.voit < e.voitures.length) {
    const w = e.voitures[g.voit], v = w?.st, vit = v ? det.hypot(v.vx, v.vy) : 0;
    if (!w || vit > ARRET || !enPlace(g, w)) { lacher(g, p, e); if (v && vit > 1.6) knockPed(p, v.vx, v.vy); return sortir(g, p, e, dt); }
  }
  if (g.mv !== AUCUN) return pasGeste(g, p, c, dt, mx * mx + my * my > 0.36);
  if (haut && vitLaHaut(g, p, e, dt)) { g.pousse = 0; g.lx = s.x; g.ly = s.y; return true; }
  const m = det.hypot(mx, my), pousse = m > 0.6, dx = pousse ? mx / m : 0, dy = pousse ? my / m : 0;
  let z = p.fly.alt;
  if (z === 0) {
    // aucun geste ne démarre pendant un autre (coup de poing, de pied, au sol, plaquage) : p.lock les couvre tous
    if (!pousse || p.z > 0 || p.lock > 0 || p.lg.t < p.lg.dur) { g.pousse = 0; return false; }
    // le compte commence en courant vers l'obstacle : un obstacle bas se passe sans s'arrêter
    const fs = formesPres(s.x, s.y, e), v = det.hypot(s.vx, s.vy), avant = LOIN_AVANT * lance(v);
    let hit = devant(fs, s.x, s.y, 0, dx, dy, DEPART + avant + v * PUSH_S), colle = false, depuis = DEPART;
    // T246 : lancé vers un obstacle moyen à franchir, le geste part de plus loin, sauf si quelqu'un est entre les deux
    if (hit && avant > 0) {
      if (hit.f.cl === 'fin' && hit.f.top <= H_MOYEN && !personne(e, s.x + dx * hit.s / 2, s.y + dy * hit.s / 2) && !personne(e, s.x + dx * hit.s, s.y + dy * hit.s)) depuis += avant;
      else if (hit.s > DEPART + v * PUSH_S) hit = null;
    }
    // T147 : devant le nez d'une voiture, ses cercles arrêtent le corps à un demi-mètre du capot : arrêté là, il est au contact
    if (!hit && v < ARRET) { hit = devant(fs, s.x, s.y, 0, dx, dy, NEZ); colle = !!hit && hit.f.voit >= 0; if (!colle) hit = null; }
    else if (hit && hit.f.voit >= 0 && v < ARRET) colle = true;
    if (!hit || hit.f.cl === 'non') { g.pousse = 0; return false; }
    // Bas : compté dès l'approche. Moyen : en approchant seulement presque droit. Haut et voitures : au contact.
    const h = hit.f.top, voiture = hit.f.voit >= 0, franc = -(hit.nx * dx + hit.ny * dy) >= FRANC;
    // (les marches du cube, T64d : comptées dès l'approche elles aussi, sinon qui arrive de travers glisse le long de la face et la manque)
    if (hit.s > CONTACT && !colle && !hit.f.large && (voiture || h > H_MOYEN || (h > H_BAS && !franc))) { g.pousse = 0; return false; }
    const seuil = voiture ? PUSH_VOITURE : PUSH_S;
    g.pousse += dt;
    annoncer(g, seuil, s, 0, fs, hit, dx, dy, e);
    if (g.pousse < seuil - 1e-9 || (hit.s > depuis && !colle)) return false;
    // de plus loin ne part qu'un appui : ce qui se cache derrière (la clôture derrière un paquet de barrières) peut changer le geste
    if (hit.s > DEPART && !colle) { const mv = partirait(g, s, 0, fs, hit, dx, dy, e); if (mv === AUCUN || mv === GRIMPER) return false; }
    g.voit = -1;
    if (!tenter(g, s, 0, fs, hit, dx, dy, e)) { g.pousse = 0; g.faux = REFUS; return false; }
    return pasGeste(g, p, c, dt, true);
  }
  // debout sur un obstacle : on marche, les rebords retiennent, tout ce qui dépasse arrête
  marcherLaHaut(s, z, mx, my, c, e, dt);
  const fs = formesPres(s.x, s.y, e);
  // plus rien sous les pieds
  const sol = appui(fs, s.x, s.y, z);
  if (sol < z - 0.05) { lacher(g, p, e); return sortir(g, p, e, dt); }
  z = p.fly.alt = sol;
  g.lx = s.x; g.ly = s.y;
  if (!pousse) { g.pousse = 0; g.frais = true; return true; }
  let hit = devant(fs, s.x, s.y, z, dx, dy, 0.1);
  // bord : le vide à un pas devant
  const bord = !hit && appui(fs, s.x + dx * 0.12, s.y + dy * 0.12, z) < z - 0.05;
  // au bout de la place où l'on tient sur un capot, le toit est un peu plus loin : le pare-brise, où l'on ne tient pas, les sépare
  if (bord) { const loin = devant(fs, s.x, s.y, z, dx, dy, 0.1 + GLISSE); if (loin && loin.f.voit >= 0 && loin.f.cl === 'dessus') hit = loin; }
  if (!bord) g.frais = false;
  if (!bord && !(hit && hit.f.cl === 'dessus')) { g.pousse = 0; return true; }
  g.pousse += dt;
  annoncer(g, PUSH_S, s, z, fs, hit, dx, dy, e);
  if (g.pousse < PUSH_S - 1e-9) return true;
  const ok = hit ? tenter(g, s, z, fs, hit, dx, dy, e) : descendre(g, s, z, fs, dx, dy, e) || longer(g, s, z, fs, dx, dy, e);
  if (ok) return pasGeste(g, p, c, dt, true);
  g.pousse = 0; g.faux = REFUS;
  return true;
}

// --- T56b : le geste d'un autre joueur. Un message au début du geste, un autre (mv 0) à sa fin ou son interruption ; la hauteur,
// elle, voyage déjà dans l'état (`fy`). Le serveur relit le message avec la même fonction avant de le relayer.
export const H_PIEDS_MAX = H_HAUT + 0.1;   // hauteur la plus grande à pied sans ballon : le haut d'un passage par-dessus
export const msgGrimpe = (g: Grimpe) => ({ t: 'grimpe', mv: g.mv, d: +g.dur.toFixed(2), h: +g.h.toFixed(2), z: +g.z1.toFixed(2), x: +g.ex.toFixed(2), y: +g.ey.toFixed(2), dx: +g.dx.toFixed(2), dy: +g.dy.toFixed(2) });
/** Remplit g d'après un message ; false : message refusé (g inchangé). */
export function lireGrimpe(g: Grimpe, m: Record<string, unknown>): boolean {
  const n = (v: unknown, a: number, b: number) => (typeof v === 'number' && v >= a && v <= b ? v : NaN);
  const mv = n(m.mv, AUCUN, DESCENDRE);
  if (mv === AUCUN) { g.mv = AUCUN; g.t = 0; return true; }
  const d = n(m.d, 0.1, 2), h = n(m.h, 0, H_PIEDS_MAX), z = n(m.z, 0, H_PIEDS_MAX), x = n(m.x, -BORNE_M, BORNE_M), y = n(m.y, -BORNE_M, BORNE_M), dx = n(m.dx, -1.01, 1.01), dy = n(m.dy, -1.01, 1.01);
  if (!Number.isInteger(mv) || Number.isNaN(d + h + z + x + y + dx + dy)) return false;
  g.mv = mv; g.t = 0; g.dur = d; g.h = h; g.z1 = z; g.ex = x; g.ey = y; g.dx = dx; g.dy = dy;
  // pour la pose (T56c) : le départ se déduit de l'arrivée ; la longueur du chemin ne voyage pas, valeur courante
  g.z0 = mv === DESCENDRE ? z + h : z > 0 ? z - h : 0; g.l = 1.1; g.b = 0; g.pr = 0; g.va = g.vb = 1; g.ua = 0.38; g.ub = 0.62; g.nx = dx; g.ny = dy;
  return true;
}
/** Avancement d'un geste relayé, `age` s après son début (négatif : pas encore commencé, les autres sont vus en retard) ; fini : mv = AUCUN. */
export function ageGrimpe(g: Grimpe, age: number): void {
  g.t = Math.max(0, Math.min(1, age / g.dur));
  if (age >= g.dur) { g.mv = AUCUN; g.t = 0; }
}

// --- Le pas d'un corps à pied conduit au stick (mon personnage), dans l'ordre où le jeu l'enchaîne ---
export interface Pied {
  // une séquence conduit le corps (passage secret) ; câlin : stick gelé
  conduit: boolean; gele: boolean;
  // au ballon : dérive ; repousse : promeneurs et autres joueurs ; percute : voitures de la circulation
  vol(): void; repousse(): void; percute(): void;
}
/** À appeler après stepEscalade, dont `grimpe` est le retour. */
export function stepPied(p: Ped, grimpe: boolean, mx: number, my: number, c: WalkerConfig, cars: readonly CarState[], props: Prop[], h: Pied, dt: number): void {
  const s = p.st;
  // AVANT stepLunge : p.lock, que l'escalade pose, n'est pas un blocage qui repousse au sol
  if (grimpe) { if (p.sur > 0 && !p.duo) h.repousse(); if (p.fly.alt <= BAL_REACH_Z) h.percute(); return; }
  if (h.conduit || p.duo) { /* la séquence, ou la prise au sol, conduit le corps */ }
  else if (stepFlightBody(p, dt)) h.vol();
  else if (p.down > 0) { stepKnocked(p, dt); h.repousse(); }
  else if (p.stag > 0) { stepStagger(p, cars, dt); h.repousse(); }
  // pas vers la cible (poing, plaquage) ; après un plaquage, plus de contrôle : le décor et les voitures repoussent toujours
  else if (stepLunge(p, dt)) { const cap = s.h; stepWalker(s, 0, 0, c, cars, dt); s.h = cap; }
  else {
    if (p.tilt > 0) { depart(p); p.tilt = Math.max(0, p.tilt - RISE_RATE * dt); }
    if (!h.gele) stepWalker(s, mx, my, c, cars, dt);
    // rien ne se traverse : les promeneurs cèdent, les autres joueurs me repoussent
    h.repousse(); h.percute();
  }
  // le mobilier arrête dans tous les états (marche, titube, tombe, se fend)
  if (!auRepos(p)) pushFromProps(props, s, 0.42, p.lg);
  degage(p, props, dt);                                                              // allongé, il ne finit dans rien (B410)
}
