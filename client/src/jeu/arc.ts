// T1284 : le jeu de l'Arc, étape par étape (ESCALADER, monter, la terrasse, S'ÉQUIPER, SAUTER, OUVRIR, se poser, la note). Pur : ni page, ni
// dessin, ni réseau. La règle est dans shared/arc.ts ; l'écran, les boutons et les caméras dans arc-vue.ts. Notice : docs/domaines/jeu/arc.md.
import { ARC, bordSaut, ESCALIER, ETAPE_ARC, EVT_GRIMPE, EVT_SAUT, noterSaut, nouveauGrimpeur, nouveauSaut, nouvelOu, ouGrimpe, piedVoie, SAC, stepGrimpe, stepSaut, tenirTerrasse, type EntreeGrimpe, type EntreeSaut, type Grimpeur, type NoteSaut, type OuGrimpe, type Saut } from '@shared/arc';
import { hypot } from '@shared/maths';
import { avancer, makeWalker, WALKER_R, type WalkerConfig } from '@shared/walker';

/** `equipe` : il enfile le sac. `fondu` : l'écran noir de l'escalier et de REMONTER. `pose` : debout au sol, avant la note. */
export type Etape = 'non' | 'grimpe' | 'terrasse' | 'equipe' | 'saut' | 'pose' | 'note' | 'fondu';
/** Durées (s) : le sac s'enfile ; le noir monte, puis se lève ; le temps de souffler avant la note. */
export const DUREES = { equipe: 1, noir: 0.25, fondu: 0.6, pose: 0.7 } as const;
/** Stick (`x` à droite, `y` en avant), le même tourné dans le monde, et les appuis (seul le front compte). */
export interface EntreeArc { x: number; y: number; mx: number; my: number; saut: boolean; lacher: boolean; ouvrir: boolean }

export const arc = {
  etape: 'non' as Etape, t: 0,
  g: null as Grimpeur | null, s: null as Saut | null,
  /** le sac sur le dos ; où mène le fondu */
  sac: false, vers: 'bas' as 'haut' | 'bas',
  /** meilleure montée de cette partie (s), 0 après REMONTER ; `monte` : l'Arc a été escaladé depuis l'ouverture de la page */
  montee: 0, monte: false,
  note: { valide: false, hauteur: 0, medaille: 0, raison: '' } as NoteSaut,
  /** évènements de la règle à ce pas */
  evtsG: 0, evtsS: 0,
};
/** Ma place à ce pas ; mains et pieds (`mg`…) ne valent qu'au mur. */
export const lieu: OuGrimpe = nouvelOu();
/** Sur la terrasse, je marche. */
export const marcheur = makeWalker(0, 0, 0);
const MARCHE: WalkerConfig = { speed: 5, accel: 30 }, RAYON = WALKER_R, eg: EntreeGrimpe = { x: 0, y: 0, saut: false, lacher: false }, es: EntreeSaut = { x: 0, y: 0, ouvrir: false };

interface Branche { haut(montee: number): void; note(n: NoteSaut): void; sortie(tombe: boolean): void }
let suite: Branche = { haut() {}, note() {}, sortie() {} };
export const brancherArc = (b: Branche): void => { suite = b; };
export const arcTient = (): boolean => arc.etape !== 'non';
const etape = (e: Etape): void => { arc.etape = e; arc.t = 0; };

/** Prise en main au pied d'une voie. */
export function escaladerArc(voie: number, x: number, y: number): boolean {
  if (arcTient() || voie < 0) return false;
  arc.g = nouveauGrimpeur(voie, x, y); arc.s = null; arc.sac = false; arc.montee = 0; etape('grimpe'); placerGrimpe(); return true;
}
function placerGrimpe(): void { ouGrimpe(arc.g!, arc.g!.k, lieu); }
function placerPied(): void { lieu.x = marcheur.x; lieu.y = marcheur.y; lieu.z = ARC.haut; lieu.h = marcheur.h; }
function surLeToit(x: number, y: number, h: number): void {
  marcheur.x = x; marcheur.y = y; marcheur.h = h; marcheur.vx = marcheur.vy = 0; tenirTerrasse(marcheur, RAYON); arc.g = null; arc.s = null; etape('terrasse'); placerPied();
}
const libre = (): boolean => arc.etape === 'terrasse';
export const presDuSac = (): boolean => libre() && !arc.sac && hypot(marcheur.x - SAC.x, marcheur.y - SAC.y) < SAC.portee;
export const presEscalier = (): boolean => libre() && hypot(marcheur.x - ESCALIER.px, marcheur.y - ESCALIER.py) < ESCALIER.portee;
/** Le bord devant moi, ou le plus proche ; -1 : trop loin. */
export const auBord = (): number => (libre() ? bordSaut(marcheur.x, marcheur.y, marcheur.h) : -1);
export function sEquiper(): boolean { if (!presDuSac()) return false; marcheur.vx = marcheur.vy = 0; marcheur.h = Math.atan2(SAC.y - marcheur.y, SAC.x - marcheur.x); etape('equipe'); placerPied(); return true; }
export function sauterArc(): boolean {
  const f = arc.sac ? auBord() : -1; if (f < 0) return false;
  arc.s = nouveauSaut(marcheur.x, marcheur.y, f); etape('saut'); placerSaut(); return true;
}
function placerSaut(): void { const s = arc.s!; lieu.x = s.x; lieu.y = s.y; lieu.z = s.z; lieu.h = s.cap; }
const fondre = (vers: 'haut' | 'bas'): boolean => { arc.vers = vers; etape('fondu'); return true; };
export const descendreEscalier = (): boolean => presEscalier() && fondre('bas');
/** Renoncer, debout sur un rebord : l'écran noir ramène en bas. */
export const auRebord = (): boolean => arc.etape === 'grimpe' && arc.g!.geste === 'repos' && arc.g!.vers < 0;
export const renoncer = (): boolean => auRebord() && fondre('bas');
export const remonter = (): boolean => arc.etape === 'note' && arc.monte && fondre('haut');
export const quitterNote = (): boolean => arc.etape === 'note' && sortir();
/** Page cachée en pleine chute : personne ne doit la perdre pour un appel reçu ; retour au bord, sac au dos. */
export function reprendreSaut(): void {
  const s = arc.s; if (arc.etape !== 'saut' || !s || (s.etape !== 'elan' && s.etape !== 'chute')) return;
  surLeToit(s.x0, s.y0, s.cap);
}

/** Le jeu s'arrête, d'où que ce soit ; `lieu` devient une place libre au sol. Faux s'il ne tenait pas. */
export function sortir(tombe = false): boolean {
  if (!arcTient()) return false;
  if (arc.etape === 'grimpe') piedVoie(arc.g!, lieu);
  else if (arc.etape === 'pose' || arc.etape === 'note') { /* déjà debout au sol */ }
  else { lieu.x = ESCALIER.bx; lieu.y = ESCALIER.by; lieu.h = 0; }
  lieu.z = 0; arc.g = null; arc.s = null; arc.sac = false; etape('non'); suite.sortie(tombe); return true;
}

export function pasArc(e: EntreeArc, dt: number): void {
  arc.evtsG = arc.evtsS = 0; if (!arcTient()) return;
  arc.t += dt;
  if (arc.etape === 'grimpe') {
    const g = arc.g!; eg.x = e.x; eg.y = e.y; eg.saut = e.saut; eg.lacher = e.lacher; stepGrimpe(g, eg, dt); arc.evtsG = g.evts; placerGrimpe();
    if (g.issue === 'sol') sortir((g.evts & EVT_GRIMPE.sol) !== 0 && g.geste === 'tombe');
    else if (g.issue === 'haut') { arc.montee = g.t; arc.monte = true; surLeToit(lieu.x, lieu.y, lieu.h); suite.haut(arc.montee); }
  } else if (arc.etape === 'terrasse') { avancer(marcheur, e.mx, e.my, MARCHE, dt); tenirTerrasse(marcheur, RAYON); placerPied(); }
  else if (arc.etape === 'equipe') { if (arc.t >= DUREES.equipe) { arc.sac = true; etape('terrasse'); } }
  else if (arc.etape === 'saut') {
    const s = arc.s!; es.x = e.x; es.y = e.y; es.ouvrir = e.ouvrir; stepSaut(s, es, dt); arc.evtsS = s.evts; placerSaut();
    if (s.evts & EVT_SAUT.fini) { noterSaut(s, arc.note); arc.sac = false; etape('pose'); }
  } else if (arc.etape === 'pose') { if (arc.t >= DUREES.pose) { etape('note'); suite.note(arc.note); } }
  else if (arc.etape === 'fondu' && arc.t >= DUREES.noir) {
    if (arc.vers === 'bas') sortir(); else { arc.montee = 0; surLeToit(SAC.x, SAC.y - 1.6, Math.PI / 2); }
  }
}
/** L'étape dite aux autres joueurs (`st.ar`). */
export function etapeReseau(): number {
  const s = arc.s, E = ETAPE_ARC;
  switch (arc.etape) {
    case 'grimpe': return E.grimpe;
    case 'terrasse': case 'equipe': return E.terrasse;
    case 'fondu': return lieu.z > 1 ? (arc.g ? E.grimpe : E.terrasse) : E.rien;
    case 'saut': return s!.etape === 'elan' ? E.terrasse : s!.etape === 'chute' ? E.chute : s!.etape === 'boule' ? E.boule : E.voile;
    default: return E.rien;
  }
}
