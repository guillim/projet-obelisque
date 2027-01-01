// Policiers de la Butte, côté jeu (T1252) : prêt des corps, pas de la règle (shared/comportements/police.ts) et ce qu'elle
// demande au jeu. Sans rendu ni page : le jeu donne un « hôte » (jeu/police.ts), les essais le leur.
import { creerEsquive, creerPolice, esquiver, frapper, intouchable, pasEsquive, pasPolice, rendrePolice, ETALE_S, PLONGE_S, RAMASSE_S, type EntreePolice, type Police, type TypeEvenement } from '@shared/comportements/police';
import { BUTTE_POLICE, PIED_BUTTE } from '@shared/comportements/police-butte';
import type { CarState } from '@shared/car';
import type { Disc, DuoAnchor } from '@shared/duo';
import type { Autre, Ped } from '@shared/peds';
import { razBouscule } from '@shared/bousculade';
import { heurtsCoureur, surSesJambes, type Heurts } from '@shared/comportements/bousculade-pnj';
import { flying } from '@shared/balloon';
import { hypot } from '@shared/maths';

/** Au-delà de cette distance du pied de la butte (m), j'ai quitté le lieu : les corps sont rendus. */
export const HORS_BUTTE_M = 300;
/** Rangs des promeneurs prêtés à la police : ils ne sont ni à l'arrêt comme les autres ni disponibles pour eux (jeu/pnj.ts). */
export const pretes = new Uint8Array(64);
/** Le « ! » reste au-dessus de la tête (s) ; les mains passent dans le dos en (s) ; bascule au plus (rad/s). */
export const ALERTE_S = 0.9, MAINS_S = 0.3, BASCULE_V = 6;
const COUCHE = Math.PI / 2;

export interface Hote {
  peds: readonly Ped[];
  /** mon corps à pied (son `st` est le marcheur) */
  moi: Ped;
  /** ce promeneur peut-il prêter son corps ? */
  prenable(i: number): boolean;
  /** prêt (tenue, silence) ou rendu */
  preter(i: number, oui: boolean): void;
  aPied(): boolean; abri(): boolean;
  cars(): readonly CarState[]; discs(): readonly Disc[];
  /** T1318 : les personnes à éviter de ce pas (moi d'abord), et qui se touche sans se bousculer */
  eviter?(): readonly Autre[]; heurts?: Heurts;
  /** plaquage à deux, sans étranglement ni message */
  plaquer(i: number, a: DuoAnchor): void;
  /** fin de la prise si elle dure encore, et me voici debout */
  relacher(): void;
  verrouiller(oui: boolean): void;
  /** reprise au pied de la butte */
  replacer(x: number, y: number, h: number): void;
  /** son, carton, fondu ; `loin` : distance du policier (m) */
  effet(type: TypeEvenement, loin: number, amende: number): void;
}

export interface Chasse {
  hote: Hote; regle: Police; rangs: number[];
  /** par policier : bascule dessinée (rad), « ? » (1) ou « ! » (2) */
  bascule: Float32Array; signe: Uint8Array; alerte: Float32Array;
  /** vitesse de chaque policier selon la règle : hors d'elle son corps est à l'arrêt, sinon le pas des promeneurs le déplacerait aussi */
  vit: Float64Array;
  /** pendant ma descente : le policier qui applaudit (-1 : aucun) et depuis combien de temps (s) */
  bravo: number; bravoT: number;
  /** poids des mains dans le dos, 0 à 1 */
  mains: number;
  esquive: ReturnType<typeof creerEsquive>; entree: EntreePolice; appui: boolean; verrou: boolean;
}

/** Démarre la chasse : cinq corps empruntés (moins s'il en manque) ; null sans aucun corps. */
export function creerChasse(hote: Hote, elance: boolean, arrestations: number, graine = 9157): Chasse | null {
  const rangs: number[] = [];
  for (let i = 0; i < hote.peds.length && rangs.length < BUTTE_POLICE.rondes.length; i++) if (hote.prenable(i)) rangs.push(i);
  if (!rangs.length) return null;
  const tirage = { r: graine };
  const regle = creerPolice(BUTTE_POLICE, rangs.map(i => hote.peds[i].st), tirage, arrestations);
  for (let k = 0; k < regle.agents.length; k++) regle.agents[k].bo = hote.peds[rangs[k]].bo;
  for (let k = 0; k < rangs.length; k++) if (k < regle.effectif) hote.preter(rangs[k], true); else rendreUn(regle, k);
  return {
    hote, regle, rangs, bascule: new Float32Array(rangs.length), signe: new Uint8Array(rangs.length), alerte: new Float32Array(rangs.length), vit: new Float64Array(rangs.length * 2), bravo: -1, bravoT: 0, mains: 0, esquive: creerEsquive(), appui: false, verrou: false,
    entree: { cible: hote.moi.st, present: true, libre: false, intouchable: false, elance, appui: false, tirage, cars: hote.cars(), props: hote.discs() },
  };
}

/** T1318 : rendu à sa promenade, plus rien ne le freine. */
const liberer = (p: Ped) => { razBouscule(p.bo, 0); p.cvx = p.cvy = 0; };
function rendreUn(p: Police, k: number): void { const a = p.agents[k], s = a.corps; s.x = a.avant.x; s.y = a.avant.y; s.h = a.avant.h; s.vx = s.vy = 0; }

/** Rend la police : chaque corps à sa place, la commande au joueur. */
export function rendreChasse(c: Chasse): void {
  const n = c.regle.effectif, pris = c.regle.prise.phase !== 'aucune';
  if (pris) c.hote.relacher();
  rendrePolice(c.regle);
  for (let k = 0; k < n; k++) { const i = c.rangs[k], p = c.hote.peds[i]; p.amp = 0; liberer(p); c.hote.preter(i, false); }
  if (c.verrou) { c.verrou = false; c.hote.verrouiller(false); }
  c.mains = 0; c.hote.effet('annule', 0, 0);
}

/** ESQUIVER : pas de côté du côté du stick (mx, my, monde), sans stick à l'opposé du policier le plus proche. */
export function esquiverChasse(c: Chasse, mx: number, my: number): boolean {
  const p = c.regle, me = c.hote.moi;
  if (p.verrou || c.entree.elance || !c.entree.libre) return false;
  let menace = -1, dm = Infinity;
  for (let k = 0; k < p.effectif; k++) { const s = p.agents[k].corps, d = hypot(s.x - me.st.x, s.y - me.st.y); if (d < dm) { dm = d; menace = k; } }
  return esquiver(c.esquive, me.st, mx, my, menace < 0 ? undefined : p.agents[menace].corps);
}

/** Le stick ne mène plus le marcheur : arrêté, ou porté par son pas de côté. */
export const figeChasse = (c: Chasse): boolean => c.regle.verrou || c.esquive.t > 0;

/** Un pas, après celui des promeneurs. Faux : j'ai quitté le lieu, à l'appelant de rendre la police. */
export function pasChasse(c: Chasse, elance: boolean, dt: number): boolean {
  const h = c.hote, p = c.regle, me = h.moi, e = c.entree, phase = p.prise.phase;
  if (hypot(me.st.x - PIED_BUTTE.x, me.st.y - PIED_BUTTE.y) > HORS_BUTTE_M) return false;
  e.cible = me.st; e.present = h.aPied(); e.elance = elance; e.appui = c.appui; c.appui = false; e.cars = h.cars(); e.props = h.discs();
  e.libre = e.present && !elance && me.down <= 0 && me.duo === 0 && me.tk === 0 && me.tilt <= 0 && me.stag <= 0 && me.lock <= 0 && !flying(me.fly);
  e.intouchable = intouchable(c.esquive) || h.abri();
  if (e.present && !p.verrou) pasEsquive(c.esquive, me.st, e.cars, dt);
  // un policier renversé (coup, plaquage, voiture) : la règle le laisse au jeu ; de même si je suis renversé pendant la prise.
  // Ce que `frapper` annonce est traité ici : le pas de la règle vide la liste
  p.n = 0;
  for (let k = 0; k < p.effectif; k++) {
    const b = h.peds[c.rangs[k]];
    if (p.agents[k].etat !== 'terre' && (b.down > 0 || b.tk > 0 || b.stag > 0)) frapper(p, k, me.st);
  }
  // lâché par la prise, je suis au sol avec `tk` : ce n'est pas un choc
  if (phase !== 'aucune' && p.plaqueur >= 0 && renverse(me)) frapper(p, p.plaqueur, me.st);
  traiter(c);
  const debout = p.effectif;
  for (let k = 0; k < debout; k++) if (p.agents[k].etat !== 'terre') { const s = p.agents[k].corps; s.vx = c.vit[2 * k]; s.vy = c.vit[2 * k + 1]; }
  pasPolice(p, e, dt);
  // T1318 : qui court après moi paie les gens qu'il percute, et la foule aussi (foule.ts lit son élan)
  for (let k = 0; k < p.effectif; k++) {
    const i = c.rangs[k], a = p.agents[k], b = h.peds[i], court = a.etat === 'poursuite' && surSesJambes(b);
    b.cvx = court ? a.corps.vx : 0; b.cvy = court ? a.corps.vy : 0;
    if (court && h.heurts) heurtsCoureur(h.peds, i, h.eviter?.() ?? [], h.heurts);
  }
  // après trois arrestations de suite, deux corps repartent chez eux
  for (let k = p.effectif; k < debout; k++) { const i = c.rangs[k]; h.peds[i].amp = 0; liberer(h.peds[i]); h.preter(i, false); }
  traiter(c);
  if (p.verrou !== c.verrou) { c.verrou = p.verrou; h.verrouiller(p.verrou); }
  const menotte = p.prise.phase === 'menottes' || p.prise.phase === 'carton' || p.prise.phase === 'fondu';
  c.mains = menotte ? Math.min(1, c.mains + dt / MAINS_S) : 0;
  applaudir(c, dt);
  for (let k = 0; k < p.effectif; k++) animer(c, k, dt);
  for (let k = 0; k < p.effectif; k++) if (p.agents[k].etat !== 'terre') { const s = p.agents[k].corps; c.vit[2 * k] = s.vx; c.vit[2 * k + 1] = s.vy; s.vx = s.vy = 0; }
  return true;
}

/** Je me suis élancé : le plus proche de ceux qui tiennent debout m'applaudit, et le reste tant qu'il le peut. */
function applaudir(c: Chasse, dt: number): void {
  const p = c.regle, me = c.hote.moi.st;
  if (!p.elance) { c.bravo = -1; return; }
  if (c.bravo >= 0 && p.agents[c.bravo].etat !== 'terre') { c.bravoT += dt; return; }
  let dm = Infinity; c.bravo = -1; c.bravoT = 0;
  for (let k = 0; k < p.effectif; k++) { const a = p.agents[k], d = hypot(a.corps.x - me.x, a.corps.y - me.y); if (a.etat !== 'terre' && a.etat !== 'etale' && d < dm) { dm = d; c.bravo = k; } }
}

/** Coup ou voiture : sonné, ou au sol sans que ce soit la prise. */
const renverse = (b: Ped): boolean => b.stag > 0 || b.down > 0 && b.tk === 0;

/** Ce que la règle vient d'annoncer : au jeu. */
function traiter(c: Chasse): void {
  const h = c.hote, p = c.regle, me = h.moi;
  for (let j = 0; j < p.n; j++) {
    const ev = p.ev[j], k = ev.agent, s = k >= 0 && k < c.rangs.length ? h.peds[c.rangs[k]].st : me.st, loin = hypot(s.x - me.st.x, s.y - me.st.y);
    if (ev.type === 'alerte') c.alerte[k] = ALERTE_S;
    else if (ev.type === 'saisie' && !p.prise.debout && p.prise.ancre) h.plaquer(c.rangs[k], p.prise.ancre);
    else if (ev.type === 'reprise') { h.relacher(); h.replacer(PIED_BUTTE.x, PIED_BUTTE.y, PIED_BUTTE.h); c.mains = 0; }
    // un policier renversé pendant la prise : elle s'arrête ; renversé moi-même, mon corps suit son choc
    else if (ev.type === 'annule') { c.mains = 0; if (me.duo && !renverse(me)) h.relacher(); }
    h.effet(ev.type, loin, p.prise.amende);
  }
}

/** Jambes, bascule et signe au-dessus de la tête du policier k. */
function animer(c: Chasse, k: number, dt: number): void {
  const a = c.regle.agents[k], b = c.hote.peds[c.rangs[k]], s = a.corps;
  const saut = a.etat === 'terre';
  // la règle déplace le corps sans vitesse : la foulée suit sa propre marche
  const v = saut || a.etat === 'plonge' || a.etat === 'etale' ? 0 : hypot(s.vx, s.vy);
  if (!saut) { b.amp = v; b.phase += v * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (v - 2.2) / 3))); }
  // il se ramasse (le signal), plonge, reste étalé puis se relève
  const vise = a.etat === 'ramasse' ? 0.35 * Math.min(1, a.t / RAMASSE_S) : a.etat === 'plonge' ? 0.35 + (COUCHE - 0.35) * Math.min(1, a.t / PLONGE_S) : a.etat === 'etale' && a.t < ETALE_S - 0.4 ? COUCHE : 0;
  const d = vise - c.bascule[k], pas = BASCULE_V * dt;
  c.bascule[k] = saut || c.regle.prise.phase !== 'aucune' && c.regle.plaqueur === k && !c.regle.prise.debout ? 0 : c.bascule[k] + Math.max(-pas, Math.min(pas, d));
  if (c.alerte[k] > 0) c.alerte[k] -= dt;
  c.signe[k] = a.etat === 'soupcon' ? 1 : c.alerte[k] > 0 || a.etat === 'ramasse' ? 2 : 0;
}
