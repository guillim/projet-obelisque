// T1284 : le jeu de l'Arc, étape par étape (ESCALADER, monter, la terrasse, S'ÉQUIPER, SAUTER, OUVRIR, se poser, ranger la voile). Pur : ni page, ni
// dessin, ni réseau. La règle est dans shared/arc.ts ; l'écran, les boutons et les caméras dans arc-vue.ts. Notice : docs/domaines/jeu/arc.md.
import { ARC, bordSaut, ESCALIER, ETAPE_ARC, EVT_GRIMPE, EVT_SAUT, noterSaut, nouveauGrimpeur, nouveauSaut, nouvelOu, ouGrimpe, piedVoie, SAC, stepGrimpe, stepSaut, tenirTerrasse, type EntreeGrimpe, type EntreeSaut, type Grimpeur, type NoteSaut, type OuGrimpe, type Saut } from '@shared/arc';
import { hypot } from '@shared/maths';
import { filmSaut, noterSautPas, preuveSaut, reprendreFilmSaut } from '@shared/trace/jeux';
import { avancer, makeWalker, WALKER_R, type WalkerConfig } from '@shared/walker';

/** `equipe` : il enfile le sac. `fondu` : l'écran noir de la descente (escalier, ou renoncement sur un rebord). `pose` : au sol, le temps de finir le geste d'arrivée ; `range` : il ramasse sa voile. */
export type Etape = 'non' | 'grimpe' | 'terrasse' | 'equipe' | 'saut' | 'pose' | 'range' | 'fondu';
/** Durées (s) : le sac s'enfile ; le noir monte ; ce qui reste du geste d'arrivée une fois la règle finie (debout 0,8 s, roulade 1,3 s dont
 *  1,1 par la règle, boule 4 s dont 2,4) ; la voile se ramasse. */
export const DUREES = { equipe: 1, noir: 0.25, pose: { debout: 0.8, roule: 0.3, boule: 1.6 }, range: 1.2 } as const;
/** Stick (`x` à droite, `y` en avant), le même tourné dans le monde, et les appuis (seul le front compte). */
export interface EntreeArc { x: number; y: number; mx: number; my: number; saut: boolean; lacher: boolean; ouvrir: boolean }

export const arc = {
  etape: 'non' as Etape, t: 0,
  g: null as Grimpeur | null, s: null as Saut | null,
  /** le sac sur le dos */
  sac: false,
  /** la reprise au bord de cette montée est prise */
  repris: false,
  /** montée de cette partie (s) */
  montee: 0,
  note: { valide: false, hauteur: 0, medaille: 0, raison: '' } as NoteSaut,
  /** T1370 : les gestes de ce saut jusqu'à l'ouverture, en texte (posé quand le saut est noté) */
  preuve: null as string | null,
  /** évènements de la règle à ce pas */
  evtsG: 0, evtsS: 0,
};
/** Ma place à ce pas ; mains et pieds (`mg`…) ne valent qu'au mur. */
export const lieu: OuGrimpe = nouvelOu();
/** Sur la terrasse, je marche. */
export const marcheur = makeWalker(0, 0, 0);
const MARCHE: WalkerConfig = { speed: 5, accel: 30 }, RAYON = WALKER_R, eg: EntreeGrimpe = { x: 0, y: 0, saut: false, lacher: false }, es: EntreeSaut = { x: 0, y: 0, ouvrir: false }, film = filmSaut();

/** `note` : le saut est noté (record gardé) ; `fiche` : libre, la fiche se montre ; `sortie` : `auSol`, il était posé d'un saut. */
interface Branche { haut(montee: number): void; note(n: NoteSaut): void; fiche(): void; sortie(tombe: boolean, auSol: boolean): void }
let suite: Branche = { haut() {}, note() {}, fiche() {}, sortie() {} };
export const brancherArc = (b: Branche): void => { suite = b; };
export const arcTient = (): boolean => arc.etape !== 'non';
const etape = (e: Etape): void => { arc.etape = e; arc.t = 0; };

/** Prise en main au pied d'une voie. */
export function escaladerArc(voie: number, x: number, y: number): boolean {
  if (arcTient() || voie < 0) return false;
  arc.g = nouveauGrimpeur(voie, x, y); arc.s = null; arc.sac = false; arc.repris = false; arc.montee = 0; etape('grimpe'); placerGrimpe(); return true;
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
  arc.s = nouveauSaut(marcheur.x, marcheur.y, f); reprendreFilmSaut(film, arc.s); etape('saut'); placerSaut(); return true;
}
function placerSaut(): void { const s = arc.s!; lieu.x = s.x; lieu.y = s.y; lieu.z = s.z; lieu.h = s.cap; }
const fondre = (): boolean => { etape('fondu'); return true; };
export const descendreEscalier = (): boolean => presEscalier() && fondre();
/** Renoncer, debout sur un rebord : l'écran noir ramène en bas. */
export const auRebord = (): boolean => arc.etape === 'grimpe' && arc.g!.geste === 'repos' && arc.g!.vers < 0;
export const renoncer = (): boolean => auRebord() && fondre();
/** Page cachée pendant l'élan ou la chute : personne ne doit perdre son saut pour un appel reçu, retour au bord, sac au dos. Une seule fois par
 *  montée (T1292) : ensuite le jeu s'arrête au pied de l'Arc, sinon changer d'application ferait sauter sans fin. */
export function reprendreSaut(): void {
  const s = arc.s; if (arc.etape !== 'saut' || !s || (s.etape !== 'elan' && s.etape !== 'chute')) return;
  if (arc.repris) { sortir(); return; }
  arc.repris = true; surLeToit(s.x0, s.y0, s.cap);
}

/** Le jeu s'arrête, d'où que ce soit ; `lieu` devient une place libre au sol. Faux s'il ne tenait pas. */
export function sortir(tombe = false): boolean {
  if (!arcTient()) return false;
  const auSol = !!arc.s && arc.s.z <= 0;
  if (arc.g) piedVoie(arc.g, lieu);
  // déjà au sol : il reste où il s'est posé
  else if (!auSol) { lieu.x = ESCALIER.bx; lieu.y = ESCALIER.by; lieu.h = 0; }
  lieu.z = 0; arc.g = null; arc.s = null; arc.sac = false; etape('non'); suite.sortie(tombe, auSol); return true;
}

export function pasArc(e: EntreeArc, dt: number): void {
  arc.evtsG = arc.evtsS = 0; if (!arcTient()) return;
  arc.t += dt;
  if (arc.etape === 'grimpe') {
    const g = arc.g!; eg.x = e.x; eg.y = e.y; eg.saut = e.saut; eg.lacher = e.lacher; stepGrimpe(g, eg, dt); arc.evtsG = g.evts; placerGrimpe();
    if (g.issue === 'sol') sortir((g.evts & EVT_GRIMPE.sol) !== 0 && g.geste === 'tombe');
    else if (g.issue === 'haut') { arc.montee = g.t; surLeToit(lieu.x, lieu.y, lieu.h); suite.haut(arc.montee); }
  } else if (arc.etape === 'terrasse') { avancer(marcheur, e.mx, e.my, MARCHE, dt); tenirTerrasse(marcheur, RAYON); placerPied(); }
  else if (arc.etape === 'equipe') { if (arc.t >= DUREES.equipe) { arc.sac = true; etape('terrasse'); } }
  else if (arc.etape === 'saut') {
    const s = arc.s!; es.x = e.x; es.y = e.y; es.ouvrir = e.ouvrir; noterSautPas(film, s, es); stepSaut(s, es, dt); arc.evtsS = s.evts; placerSaut();
    if (s.evts & EVT_SAUT.fini) { noterSaut(s, arc.note); arc.preuve = preuveSaut(film); arc.sac = false; etape('pose'); suite.note(arc.note); }
  } else if (arc.etape === 'pose') { if (arc.t >= DUREES.pose[arc.s!.arrivee || 'debout']) etape('range'); }
  // rangé : il est libre sur-le-champ, là où il s'est posé
  else if (arc.etape === 'range') { if (arc.t >= DUREES.range) { sortir(); suite.fiche(); } }
  else if (arc.etape === 'fondu' && arc.t >= DUREES.noir) sortir();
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
